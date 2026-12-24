<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Employee;
use App\Models\Order;
use App\Models\Product;
use App\Models\Supplier;
use App\Models\User;
use Inertia\Inertia;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index()
    {
        // ── Sales chart: total revenue per month for the last 7 months ──────
        $arabicMonths = [
            1 => 'يناير', 2 => 'فبراير', 3 => 'مارس',    4 => 'أبريل',
            5 => 'مايو',  6 => 'يونيو',  7 => 'يوليو',   8 => 'أغسطس',
            9 => 'سبتمبر',10 => 'أكتوبر',11 => 'نوفمبر', 12 => 'ديسمبر',
        ];
        $salesData = collect();
        for ($i = 6; $i >= 0; $i--) {
            $month = now()->subMonths($i);
            $salesData->push([
                'month' => $arabicMonths[(int) $month->format('n')],
                'sales' => (float) Order::whereYear('created_at', $month->year)
                                        ->whereMonth('created_at', $month->month)
                                        ->sum('total_price'),
            ]);
        }

        // ── Top 5 best-selling products ──────────────────────────────────────
        $topProducts = DB::table('products_orders')
            ->join('products', 'products.id', '=', 'products_orders.product_id')
            ->join('categories', 'categories.id', '=', 'products.category_id')
            ->select(
                'products.id',
                'products.name',
                'categories.name as category',
                DB::raw('SUM(products_orders.quantity) as total_sold'),
                DB::raw('SUM(products_orders.total_price) as total_revenue')
            )
            ->groupBy('products.id', 'products.name', 'categories.name')
            ->orderByDesc('total_sold')
            ->limit(5)
            ->get()
            ->map(fn($p) => [
                'id'      => $p->id,
                'name'    => $p->name,
                'category'=> $p->category ?? '—',
                'sales'   => (int) $p->total_sold,
                'revenue' => number_format($p->total_revenue, 2) . ' ج.م',
            ]);

        // ── Recent orders (last 8) ────────────────────────────────────────────
        $recentOrders = Order::with(['user.profile', 'shift:id,employee_name,opened_at,status', 'products'])
            ->orderByDesc('id')
            ->limit(8)
            ->get()
            ->map(fn($order) => [
                'id'               => (string) $order->id,
                'raw_id'           => $order->id,
                'customer'         => $order->user?->name ?? 'غير معروف',
                'customer_address' => $order->user?->profile?->address ?? '',
                'customer_phone'   => $order->user?->profile?->phone_number ?? '',
                'items'            => $order->products->count(),
                'total'            => number_format(floatval($order->total_price), 2) . ' ج.م',
                'discount'         => floatval($order->discount ?? 0),
                'net_total'        => number_format(max(0, floatval($order->total_price) - floatval($order->discount ?? 0)), 2) . ' ج.م',
                'return_status'    => $order->return_status,
                'payment_type'     => $order->payment_type ?? 'كاش',
                'paid_amount'      => floatval($order->paid_amount ?? 0),
                'profit'           => floatval($order->profit ?? 0),
                'date'             => $order->created_at ? $order->created_at->locale('ar')->translatedFormat('Y-m-d g:i a') : '—',
                'previous_balance' => floatval($order->previous_balance ?? 0),
                'credit_used'      => floatval($order->credit_used ?? 0),
                'shift_id'         => $order->shift_id,
                'shift'            => $order->shift ? [
                    'id'            => $order->shift->id,
                    'day_label'     => $order->shift->dayLabel(),
                    'employee_name' => $order->shift->employee_name,
                    'opened_time'   => $order->shift->opened_at?->locale('ar')->translatedFormat('g:i a'),
                    'status'        => $order->shift->status,
                ] : null,
            ]);

        // ── Product stock summary cards ──────────────────────────────────────
        $totalProducts      = Product::visible()->count();
        $lowStockProducts   = Product::visible()->where('stock', '>', 0)->where('stock', '<=', 5)->count();
        $outOfStockProducts = Product::visible()->where('stock', '<=', 0)->count();

        // ── Quick summary counts (under product cards) ───────────────────────
        $quickStats = [
            'products_count'          => $totalProducts,
            'categories_count'        => Category::count(),
            'customers_count'         => User::where('role', 'customer')->count(),
            'suppliers_count'         => Supplier::count(),
            'active_employees_count'  => Employee::where('is_active', true)->count(),
            'total_employees_count'   => Employee::count(),
        ];

        return Inertia::render('dashboard/Index', [
            'salesData'    => $salesData,
            'topProducts'  => $topProducts,
            'recentOrders' => $recentOrders,
            'quickStats'   => $quickStats,
            'productStats' => [
                'total_products'        => $totalProducts,
                'low_stock_products'    => $lowStockProducts,
                'out_of_stock_products' => $outOfStockProducts,
            ],
        ]);
    }
}
