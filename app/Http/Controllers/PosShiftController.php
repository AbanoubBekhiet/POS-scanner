<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\Order;
use App\Models\PosShift;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class PosShiftController extends Controller
{
    public function index(Request $request)
    {
        $search = trim((string) $request->input('search', ''));
        $status = (string) $request->input('status', 'all');

        $query = PosShift::with('openedBy:id,name')
            ->orderByDesc('opened_at')
            ->orderByDesc('id');

        if ($status === 'open' || $status === 'closed') {
            $query->where('status', $status);
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('employee_name', 'like', '%' . $search . '%')
                  ->orWhere('opened_at', 'like', '%' . $search . '%')
                  ->orWhere('id', 'like', '%' . $search . '%');
            });
        }

        $paginator = $query->simplePaginate(15);
        $shiftItems = collect($paginator->items());
        $shiftIds   = $shiftItems->pluck('id')->all();

        $statsByShift = [];
        if (!empty($shiftIds)) {
            $aggRows = Order::whereIn('shift_id', $shiftIds)
                ->groupBy('shift_id')
                ->selectRaw(
                    "shift_id,
                     COUNT(*) as orders_count,
                     SUM(COALESCE(total_price, 0) - COALESCE(discount, 0)) as total_sales,
                     SUM(CASE WHEN payment_type = 'كاش' THEN COALESCE(total_price, 0) - COALESCE(discount, 0) ELSE 0 END) as cash_sales,
                     SUM(CASE WHEN payment_type = 'آجل' THEN COALESCE(total_price, 0) - COALESCE(discount, 0) ELSE 0 END) as credit_sales,
                     SUM(COALESCE(paid_amount, 0)) as collected_cash"
                )
                ->get();

            foreach ($aggRows as $row) {
                $statsByShift[$row->shift_id] = [
                    'orders_count'   => (int) $row->orders_count,
                    'total_sales'    => (float) $row->total_sales,
                    'cash_sales'     => (float) $row->cash_sales,
                    'credit_sales'   => (float) $row->credit_sales,
                    'collected_cash' => (float) $row->collected_cash,
                ];
            }
        }

        $shifts = $shiftItems->map(function (PosShift $shift) use ($statsByShift) {
            $stats = $statsByShift[$shift->id] ?? [
                'orders_count'   => 0,
                'total_sales'    => 0.0,
                'cash_sales'     => 0.0,
                'credit_sales'   => 0.0,
                'collected_cash' => 0.0,
            ];

            return $shift->toSummaryArray(false, $stats);
        })->values();

        return Inertia::render('shifts/Index', [
            'shifts' => [
                'data'         => $shifts,
                'current_page' => $paginator->currentPage(),
                'next_page'    => $paginator->hasMorePages() ? $paginator->currentPage() + 1 : null,
            ],
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
        ]);
    }

    public function orders(PosShift $shift)
    {
        $orders = Order::with(['user:id,name', 'products:id'])
            ->where('shift_id', $shift->id)
            ->orderByDesc('id')
            ->get()
            ->map(fn (Order $order) => [
                'id'            => (string) $order->id,
                'raw_id'        => $order->id,
                'customer'      => $order->user?->name ?? 'غير معروف',
                'items'         => $order->products->count(),
                'total'         => number_format(floatval($order->total_price), 2) . ' ج.م',
                'discount'      => floatval($order->discount ?? 0),
                'net_total'     => number_format(max(0, floatval($order->total_price) - floatval($order->discount ?? 0)), 2) . ' ج.م',
                'paid_amount'   => floatval($order->paid_amount ?? 0),
                'payment_type'  => $order->payment_type ?? 'كاش',
                'return_status' => $order->return_status,
                'date'          => $order->created_at ? $order->created_at->locale('ar')->translatedFormat('Y-m-d g:i a') : '—',
            ]);

        return response()->json([
            'orders' => $orders,
        ]);
    }

    public function open(Request $request)
    {
        $request->validate([
            'employee_id'  => ['required', 'integer', Rule::exists('employees', 'id')->where('is_active', true)],
            'opening_cash' => 'nullable|numeric|min:0',
            'notes'        => 'nullable|string|max:500',
        ], [
            'employee_id.required' => 'يرجى اختيار موظف من الموظفين المسجلين لفتح الشفت.',
            'employee_id.integer'  => 'يرجى اختيار موظف صحيح لفتح الشفت.',
            'employee_id.exists'   => 'الموظف المختار غير موجود أو غير نشط.',
        ]);

        $employee = Employee::where('is_active', true)->findOrFail($request->input('employee_id'));
        $employeeName = $employee->name;

        if (PosShift::where('status', 'open')->exists()) {
            return redirect()->route('pos')->with('error', 'يوجد شفت مفتوح حالياً، يرجى تقفيله أولاً قبل فتح شفت جديد.');
        }

        DB::transaction(function () use ($employee, $employeeName, $request) {
            PosShift::create([
                'employee_id'       => $employee->id,
                'employee_name'     => $employeeName,
                'opened_by_user_id' => auth()->id(),
                'opened_at'         => now(),
                'status'            => 'open',
                'opening_cash'      => floatval($request->input('opening_cash', 0)),
                'notes'             => $request->filled('notes') ? trim((string) $request->input('notes')) : null,
            ]);
        });

        return redirect()->route('pos')->with('success', "تم فتح الشفت بنجاح باسم الموظف: {$employeeName}");
    }

    public function close(Request $request, PosShift $shift)
    {
        if ($shift->status !== 'open') {
            return redirect()->route('pos')->with('error', 'هذا الشفت مغلق بالفعل.');
        }

        $request->validate([
            'closing_cash' => 'nullable|numeric|min:0',
            'notes'        => 'nullable|string|max:500',
        ]);

        $shift->update([
            'status'       => 'closed',
            'closed_at'    => now(),
            'closing_cash' => $request->filled('closing_cash') ? floatval($request->input('closing_cash')) : null,
            'notes'        => $request->filled('notes') ? trim((string) $request->input('notes')) : $shift->notes,
        ]);

        return redirect()->route('pos')->with('success', "تم تقفيل {$shift->dayLabel()} ({$shift->employee_name}) بنجاح.");
    }
}
