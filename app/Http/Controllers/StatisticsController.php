<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\EmployeePayrollService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

class StatisticsController extends Controller
{
    /**
     * Verify admin credentials and return stats inline — no page reload needed.
     */
    public function verifyAdmin(Request $request)
    {
        $request->validate([
            'password' => 'required|string',
        ]);

        $user = User::where('role', 'admin')->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            return response()->json(['ok' => false, 'message' => 'كلمة المرور غير صحيحة.'], 401);
        }

        // Store session so the range endpoint keeps working during this visit
        session(['stats_unlocked' => true]);

        // Return stats inline — frontend shows data without a full reload
        $stats = $this->buildStats(today(), today());

        return response()->json(['ok' => true, 'stats' => $stats]);
    }

    /**
     * Main statistics page — always clears the session so password is required every visit.
     */
    public function index(Request $request)
    {
        session()->forget('stats_unlocked');

        return Inertia::render('statistics/Index', [
            'unlocked' => false,
            'stats'    => null,
        ]);
    }

    /**
     * AJAX: get stats for a custom date range (requires active session unlock).
     */
    public function range(Request $request)
    {
        if (!session('stats_unlocked', false)) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $request->validate([
            'from' => 'required|date',
            'to'   => 'required|date|after_or_equal:from',
        ]);

        return response()->json($this->buildStats($request->from, $request->to));
    }

    // ── Private helpers ────────────────────────────────────────────────────────

    private function buildStats($from, $to): array
    {
        $totalCapital = Product::selectRaw('SUM(stock * cost_price) as cap')->value('cap') ?? 0;

        $todaySales    = $this->salesInRange(today(), today());
        $todayProfit   = $this->profitInRange(today(), today());
        $todayOrders   = Order::whereDate('created_at', today())->count();
        $todayDiscount = $this->discountInRange(today(), today());
        $todayReturns  = $this->returnsInRange(today(), today());

        $monthSales    = $this->salesInRange(now()->startOfMonth(), now()->endOfMonth());
        $monthProfit   = $this->profitInRange(now()->startOfMonth(), now()->endOfMonth());
        $monthDiscount = $this->discountInRange(now()->startOfMonth(), now()->endOfMonth());
        $monthReturns  = $this->returnsInRange(now()->startOfMonth(), now()->endOfMonth());

        $rangeSales    = $this->salesInRange($from, $to);
        $rangeProfit   = $this->profitInRange($from, $to);
        $rangeDiscount = $this->discountInRange($from, $to);
        $rangeReturns  = $this->returnsInRange($from, $to);
        $rangeOrders   = Order::whereBetween('created_at', [
            \Carbon\Carbon::parse($from)->startOfDay(),
            \Carbon\Carbon::parse($to)->endOfDay(),
        ])->count();

        $payrollService = app(EmployeePayrollService::class);
        $currentSalarySummary = $payrollService->getMonthSummary(now()->year, now()->month, true);

        $last12Months = [];
        for ($i = 0; $i < 12; $i++) {
            $monthStart = now()->subMonths($i)->startOfMonth();
            $monthEnd   = now()->subMonths($i)->endOfMonth();
            $label      = $monthStart->locale('ar')->translatedFormat('F Y');
            $profit     = $this->profitInRange($monthStart, $monthEnd);
            $sales      = $this->salesInRange($monthStart, $monthEnd);
            $returns    = $this->returnsInRange($monthStart, $monthEnd);
            $salaries   = $payrollService->getMonthSummary($monthStart->year, $monthStart->month, $i === 0)['total_monthly_salaries'];

            $last12Months[] = [
                'label'    => $label,
                'profit'   => $this->fmt($profit),
                'sales'    => $this->fmt($sales),
                'returns'  => $this->fmt($returns),
                'salaries' => $this->fmt($salaries),
            ];
        }

        return [
            'total_capital' => $this->fmt($totalCapital),
            'today' => [
                'sales'    => $this->fmt($todaySales),
                'profit'   => $this->fmt($todayProfit),
                'orders'   => $todayOrders,
                'discount' => $this->fmt($todayDiscount),
                'returns'  => $this->fmt($todayReturns),
            ],
            'month' => [
                'sales'    => $this->fmt($monthSales),
                'profit'   => $this->fmt($monthProfit),
                'discount' => $this->fmt($monthDiscount),
                'returns'  => $this->fmt($monthReturns),
            ],
            'employees' => [
                'total_salaries'   => $this->fmt($currentSalarySummary['total_monthly_salaries']),
                'gross_salaries'   => $this->fmt($currentSalarySummary['gross_monthly_salaries']),
                'total_deductions' => $this->fmt($currentSalarySummary['total_deductions']),
                'paid_salaries'    => $this->fmt($currentSalarySummary['paid_salaries']),
                'unpaid_salaries'  => $this->fmt($currentSalarySummary['unpaid_salaries']),
                'net_profit_after' => $this->fmt($monthProfit - $currentSalarySummary['total_monthly_salaries']),
                'total_count'      => $currentSalarySummary['total_employees'],
                'paid_count'       => $currentSalarySummary['paid_count'],
                'deductions_count' => $currentSalarySummary['deductions_count'],
            ],
            'last_12_months' => $last12Months,
            'range' => [
                'sales'    => $this->fmt($rangeSales),
                'profit'   => $this->fmt($rangeProfit),
                'orders'   => $rangeOrders,
                'discount' => $this->fmt($rangeDiscount),
                'returns'  => $this->fmt($rangeReturns),
                'from'     => $from,
                'to'       => $to,
            ],
        ];
    }

    private function salesInRange($from, $to): float
    {
        $start = \Carbon\Carbon::parse($from)->startOfDay();
        $end   = \Carbon\Carbon::parse($to)->endOfDay();

        // For orders created in this range, use their ORIGINAL total (before any edits).
        // original_sales = current total_price - SUM(all adjustment deltas ever applied to that order)
        // This prevents double-counting: when updateOrder changes total_price AND writes an adjustment,
        // we reverse the adjustment out of the original-day gross so it only appears on the edit day.
        $gross = (float) DB::table('orders')
            ->leftJoin(
                DB::raw('(SELECT order_id, SUM(sales_delta) as total_delta FROM order_adjustments GROUP BY order_id) as adj'),
                'adj.order_id', '=', 'orders.id'
            )
            ->whereBetween('orders.created_at', [$start, $end])
            ->selectRaw('SUM((orders.total_price - COALESCE(adj.total_delta, 0)) - COALESCE(orders.discount, 0)) as s')
            ->value('s');

        // Subtract refund amounts from returns attributed to original order date
        $returns = (float) DB::table('order_returns')
            ->join('orders', 'orders.id', '=', 'order_returns.order_id')
            ->whereBetween('orders.created_at', [$start, $end])
            ->selectRaw('SUM(COALESCE(order_returns.refund_amount, 0)) as r')
            ->value('r');

        // Add edit-day adjustments (delta attributed to the day the edit was made, not original order day)
        $adjustments = (float) DB::table('order_adjustments')
            ->whereBetween('adjustment_date', [$start, $end])
            ->selectRaw('SUM(sales_delta) as a')
            ->value('a');

        return $gross - $returns + $adjustments;
    }

    private function discountInRange($from, $to): float
    {
        return (float) Order::whereBetween('created_at', [
            \Carbon\Carbon::parse($from)->startOfDay(),
            \Carbon\Carbon::parse($to)->endOfDay(),
        ])->selectRaw('SUM(COALESCE(discount,0)) as d')->value('d');
    }

    private function profitInRange($from, $to): float
    {
        $start = \Carbon\Carbon::parse($from)->startOfDay();
        $end   = \Carbon\Carbon::parse($to)->endOfDay();

        // For orders created in this range, use their ORIGINAL profit (before any edits).
        // original_profit = current profit - SUM(all profit adjustment deltas ever applied to that order)
        $grossProfit = (float) DB::table('orders')
            ->leftJoin(
                DB::raw('(SELECT order_id, SUM(profit_delta) as total_pdelta FROM order_adjustments GROUP BY order_id) as padj'),
                'padj.order_id', '=', 'orders.id'
            )
            ->whereBetween('orders.created_at', [$start, $end])
            ->selectRaw('SUM(orders.profit - COALESCE(padj.total_pdelta, 0)) as p')
            ->value('p');

        // Subtract profit lost to returns attributed to original order date
        $returnedProfit = (float) DB::table('order_returns')
            ->join('orders', 'orders.id', '=', 'order_returns.order_id')
            ->join('products_orders', function ($join) {
                $join->on('products_orders.order_id', '=', 'order_returns.order_id')
                     ->on('products_orders.product_id', '=', 'order_returns.product_id');
            })
            ->join('products', 'products.id', '=', 'order_returns.product_id')
            ->whereBetween('orders.created_at', [$start, $end])
            ->selectRaw('SUM((products_orders.price - products.cost_price) * order_returns.quantity) as rp')
            ->value('rp');

        // Add edit-day profit adjustments (attributed to the day the edit was made)
        $adjustments = (float) DB::table('order_adjustments')
            ->whereBetween('adjustment_date', [$start, $end])
            ->selectRaw('SUM(profit_delta) as a')
            ->value('a');

        $productAdjustmentsProfit = $this->productAdjustmentsInRange($from, $to);

        return $grossProfit - $returnedProfit + $adjustments + $productAdjustmentsProfit;
    }

    private function productAdjustmentsInRange($from, $to): float
    {
        if (!\Illuminate\Support\Facades\Schema::hasTable('product_adjustments')) {
            return 0.0;
        }

        return (float) DB::table('product_adjustments')
            ->whereBetween('adjustment_date', [
                \Carbon\Carbon::parse($from)->toDateString(),
                \Carbon\Carbon::parse($to)->toDateString(),
            ])
            ->sum('profit_impact');
    }

    private function returnsInRange($from, $to): float
    {
        // Returns are attributed to the original order's date (orders.created_at),
        // not the date the return was recorded.
        return (float) DB::table('order_returns')
            ->join('orders', 'orders.id', '=', 'order_returns.order_id')
            ->whereBetween('orders.created_at', [
                \Carbon\Carbon::parse($from)->startOfDay(),
                \Carbon\Carbon::parse($to)->endOfDay(),
            ])
            ->selectRaw('SUM(COALESCE(order_returns.refund_amount, 0)) as r')
            ->value('r');
    }

    private function fmt(float $value): string
    {
        return number_format($value, 2) . ' ج.م';
    }
}
