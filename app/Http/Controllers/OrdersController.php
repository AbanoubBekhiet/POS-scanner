<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Order;
use App\Models\OrderReturn;
use App\Models\OrderAdjustment;
use App\Models\PosShift;
use App\Models\Product;
use App\Models\CustomerTransaction;
use Inertia\Inertia;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class OrdersController extends Controller
{
    public function index(Request $request)
    {
        $search  = $request->input('search');
        $shiftId = $request->input('shift_id');

        $query = Order::with(['user.profile', 'shift:id,employee_name,opened_at,closed_at,status', 'products', 'returns'])
            ->orderByDesc('id');

        if ($shiftId !== null && $shiftId !== '') {
            if ($shiftId === 'none') {
                $query->whereNull('shift_id');
            } else {
                $query->where('shift_id', (int) $shiftId);
            }
        }

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('id', 'like', '%' . $search . '%')
                  ->orWhereHas('user', fn($uq) => $uq->where('name', 'like', '%' . $search . '%'))
                  ->orWhereHas('products', fn($pq) => $pq->where('name', 'like', '%' . $search . '%'))
                  ->orWhereHas('shift', fn($sq) => $sq->where('employee_name', 'like', '%' . $search . '%'));
            });
        }

        $paginator = $query->simplePaginate(15);

        $orders = collect($paginator->items())->map(fn($order) => $this->formatOrder($order, true));

        $shifts = PosShift::withCount('orders')
            ->orderByDesc('opened_at')
            ->orderByDesc('id')
            ->limit(150)
            ->get()
            ->map(fn (PosShift $s) => [
                ...$s->toSummaryArray(false),
                'orders_count' => $s->orders_count,
            ]);

        $selectedShift = ($shiftId !== null && $shiftId !== '' && $shiftId !== 'none')
            ? PosShift::find((int) $shiftId)?->toSummaryArray(true)
            : null;

        return Inertia::render('orders/Index', [
            'orders' => [
                'data'         => $orders,
                'next_page'    => $paginator->hasMorePages() ? $paginator->currentPage() + 1 : null,
                'current_page' => $paginator->currentPage(),
            ],
            'shifts'        => $shifts,
            'selectedShift' => $selectedShift,
            'filters'       => [
                'search'   => $search,
                'shift_id' => $shiftId !== null && $shiftId !== '' ? (string) $shiftId : '',
            ],
        ]);
    }

    /**
     * Return a single order's full details (for the details modal).
     */
    public function show($id)
    {
        $order = Order::with(['user.profile', 'shift:id,employee_name,opened_at,closed_at,status', 'products', 'returns.product', 'adjustments'])->findOrFail($id);

        return response()->json([
            'order' => $this->formatOrder($order, true),
        ]);
    }

    /**
     * Apply a discount to an order.
     */
    public function applyDiscount(Request $request, $id)
    {
        $request->validate([
            'discount' => 'required|numeric|min:0',
        ]);

        $order = Order::findOrFail($id);

        if ($request->discount > floatval($order->total_price)) {
            return back()->withErrors(['discount' => 'الخصم لا يمكن أن يكون أكبر من إجمالي الطلب.']);
        }

        try {
            DB::beginTransaction();

            $oldDiscount = floatval($order->discount ?? 0);
            $newDiscount = floatval($request->discount);
            $discountDelta = $newDiscount - $oldDiscount;

            $order->load(['products', 'returns']);
            $newProfit = 0;
            foreach ($order->products as $p) {
                $returnedQty = $order->returns->where('product_id', $p->id)->sum('quantity');
                $netQty = max(0, $p->pivot->quantity - $returnedQty);
                $newProfit += ($p->pivot->price - floatval($p->cost_price)) * $netQty;
            }
            $newProfit -= $newDiscount;

            $order->update([
                'discount' => $newDiscount,
                'profit'   => $newProfit,
            ]);

            DB::commit();
            session()->flash('success', 'تم تطبيق الخصم بنجاح.');
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error("Failed to apply discount on order {$id}: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء تطبيق الخصم.');
        }

        return redirect()->route('orders');
    }

    /**
     * Return one or more items (or the whole order).
     * Restores stock for returned quantities.
     */
    public function returnItems(Request $request, $id)
    {
        $request->validate([
            'items'          => 'required|array|min:1',
            'items.*.product_id' => 'required|exists:products,id',
            'items.*.quantity'   => 'required|numeric',
            'reason'         => 'nullable|string|max:500',
        ]);

        $order = Order::with('products')->findOrFail($id);

        DB::beginTransaction();
        try {
            $totalRefund = 0;

            foreach ($request->items as $item) {
                // Find the pivot record to verify quantity
                $pivot = $order->products->firstWhere('id', $item['product_id']);

                if (!$pivot) {
                    throw new \Exception("المنتج غير موجود في هذا الطلب.");
                }

                $orderedQty = $pivot->pivot->quantity;

                // Check already returned quantity for this product
                $alreadyReturned = OrderReturn::where('order_id', $order->id)
                    ->where('product_id', $item['product_id'])
                    ->sum('quantity');

                $available = $orderedQty - $alreadyReturned;

                if ($item['quantity'] > $available) {
                    throw new \Exception("الكمية المطلوبة للمرتجع أكبر من الكمية المتاحة للمنتج.");
                }

                $unitPrice = floatval($pivot->pivot->price);
                $refund = $unitPrice * $item['quantity'];
                $totalRefund += $refund;

                // Create return record
                OrderReturn::create([
                    'order_id'      => $order->id,
                    'product_id'    => $item['product_id'],
                    'quantity'      => $item['quantity'],
                    'refund_amount' => $refund,
                    'reason'        => $request->reason,
                ]);

                // Restore stock
                Product::where('id', $item['product_id'])->increment('stock', $item['quantity']);
            }

            // Determine if the order is fully or partially returned
            $order->refresh()->load('products', 'returns');
            $isFullReturn = $order->products->every(function ($product) use ($order) {
                $orderedQty = $product->pivot->quantity;
                $returnedQty = $order->returns->where('product_id', $product->id)->sum('quantity');
                return $returnedQty >= $orderedQty;
            });

            $newProfit = 0;
            foreach ($order->products as $p) {
                $returnedQty = $order->returns->where('product_id', $p->id)->sum('quantity');
                $netQty = max(0, $p->pivot->quantity - $returnedQty);
                $newProfit += ($p->pivot->price - floatval($p->cost_price)) * $netQty;
            }
            $newProfit -= floatval($order->discount ?? 0);

            $order->update([
                'return_status' => $isFullReturn ? 'full' : 'partial',
                'profit'        => $newProfit,
            ]);

            DB::commit();
            session()->flash('success', 'تم تسجيل المرتجع بنجاح. مبلغ الاسترداد: ' . number_format($totalRefund, 2) . ' ج.م');
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error("Failed to return items for order {$id}: " . $e->getMessage());
            session()->flash('error', $e->getMessage() ?: 'حدث خطأ أثناء تسجيل المرتجع.');
        }

        return redirect()->route('orders');
    }

    public function store(Request $request)
    {
        $request->validate([
            'user_id'     => 'required|exists:users,id',
            'product_id'  => 'required|exists:products,id',
            'total_price' => 'required|numeric|min:0',
        ]);

        DB::beginTransaction();
        try {
            $product = Product::findOrFail($request->product_id);
            $profit = floatval($request->total_price) - floatval($product->cost_price);

            $order = Order::create([
                'user_id'     => $request->user_id,
                'shift_id'    => PosShift::active()?->id,
                'product_id'  => $request->product_id,
                'total_price' => $request->total_price,
                'status'      => 'pending',
                'profit'      => $profit,
            ]);

            DB::commit();
            session()->flash('success', 'تم إنشاء الطلب بنجاح!');
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error("Failed to create order: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء إنشاء الطلب.');
        }

        return redirect()->route('orders');
    }

    public function update(Request $request, $id)
    {
        $request->validate([
            'status' => 'required|in:pending,processing,completed,delivered,cancelled',
        ]);

        $order = Order::findOrFail($id);
        try {
            $order->update(['status' => $request->status]);
            session()->flash('success', 'تم تحديث حالة الطلب بنجاح!');
        } catch (\Exception $e) {
            Log::error("Failed to update order {$id}: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء تحديث الطلب.');
        }

        return redirect()->route('orders');
    }

    public function deleteAll()
    {
        try {
            Order::query()->delete();
            session()->flash('success', 'تم حذف جميع الطلبات بنجاح!');
        } catch (\Exception $e) {
            Log::error("Failed to delete all orders: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء حذف جميع الطلبات.');
        }

        return redirect()->back();
    }

    public function destroy($id)
    {
        $order = Order::with(['products', 'returns'])->findOrFail($id);
        
        \Illuminate\Support\Facades\DB::beginTransaction();
        try {
            // Restore stock for products (excluding what was already returned)
            foreach ($order->products as $product) {
                $orderedQty = $product->pivot->quantity;
                $returnedQty = $order->returns->where('product_id', $product->id)->sum('quantity');
                $netQty = $orderedQty - $returnedQty;

                if ($netQty > 0) {
                    \App\Models\Product::where('id', $product->id)->increment('stock', $netQty);
                }
            }

            // Delete associated customer transactions (to revert credit balance)
            \App\Models\CustomerTransaction::where('order_id', $order->id)->delete();

            $order->delete();
            
            \Illuminate\Support\Facades\DB::commit();
            session()->flash('success', 'تم حذف الطلب بنجاح وإعادة الكميات للمخزن.');
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\DB::rollBack();
            Log::error("Failed to delete order {$id}: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء حذف الطلب.');
        }

        return redirect()->route('orders');
    }

    // ── Private helper ─────────────────────────────────────────────────────

    private function formatOrder(Order $order, bool $withProducts = false): array
    {
        $isAdmin = auth()->user()?->isMainAdmin() ?? false;

        $base = [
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
        ];

        if ($isAdmin) {
            $base['profit'] = floatval($order->profit ?? 0);
        }

        if ($withProducts) {
            $returnedMap = $order->returns->groupBy('product_id')->map(fn($r) => $r->sum('quantity'));

            $base['products'] = $order->products->map(function ($product) use ($returnedMap) {
                $orderedQty  = $product->pivot->quantity;
                $returnedQty = $returnedMap->get($product->id, 0);
                return [
                    'id'                     => $product->id,
                    'name'                   => $product->name,
                    'unit'                   => $product->unit ?? '',
                    'number_of_items_in_unit'=> intval($product->number_of_items_in_unit),
                    'quantity'               => $orderedQty,
                    'price'                  => floatval($product->pivot->price),
                    'total_price'            => floatval($product->pivot->total_price),
                    'returned_qty'           => $returnedQty,
                    'available_qty'          => max(0, $orderedQty - $returnedQty),
                ];
            })->values()->toArray();

            $base['returns'] = $order->returns->map(fn($r) => [
                'product_name'  => $r->product?->name ?? '—',
                'quantity'      => $r->quantity,
                'refund_amount' => floatval($r->refund_amount),
                'reason'        => $r->reason,
                'date'          => $r->created_at?->format('d M Y'),
            ])->values()->toArray();

            // تعديلات الفاتورة (زيادة أو نقص بعد التعديل)
            $adjustments = $order->relationLoaded('adjustments')
                ? $order->adjustments
                : $order->adjustments()->orderBy('adjustment_date')->get();

            if ($adjustments->isNotEmpty()) {
                $base['adjustments'] = $adjustments->map(function ($a) use ($isAdmin) {
                    $adj = [
                        'sales_delta'     => round(floatval($a->sales_delta), 2),
                        'adjustment_date' => $a->adjustment_date
                            ? \Carbon\Carbon::parse($a->adjustment_date)->locale('ar')->translatedFormat('Y-m-d g:i a')
                            : '—',
                    ];
                    if ($isAdmin) {
                        $adj['profit_delta'] = round(floatval($a->profit_delta), 2);
                    }
                    return $adj;
                })->values()->toArray();
            }
        }

        return $base;
    }
}
