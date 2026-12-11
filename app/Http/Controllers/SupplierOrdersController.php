<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\ReceivedOrder;
use App\Models\SupplierTransaction;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class SupplierOrdersController extends Controller
{
    public function index(Request $request)
    {
        $search = trim((string) $request->input('search', ''));

        $query = ReceivedOrder::with([
            'supplier:id,name,phone,address,contact_name',
            'items.product:id,name,unit',
        ]);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('id', 'like', '%' . $search . '%')
                  ->orWhere('notes', 'like', '%' . $search . '%')
                  ->orWhereHas('supplier', function ($sq) use ($search) {
                      $sq->where('name', 'like', '%' . $search . '%')
                         ->orWhere('phone', 'like', '%' . $search . '%')
                         ->orWhere('contact_name', 'like', '%' . $search . '%');
                  })
                  ->orWhereHas('items.product', function ($pq) use ($search) {
                      $pq->where('name', 'like', '%' . $search . '%');
                  });
            });
        }

        $paginator = $query->orderByDesc('created_at')
            ->orderByDesc('id')
            ->simplePaginate(20);

        $orders = collect($paginator->items())->map(fn (ReceivedOrder $order) => $this->formatOrder($order));

        return Inertia::render('supplier-orders/Index', [
            'orders' => [
                'data'         => $orders,
                'next_page'    => $paginator->hasMorePages() ? $paginator->currentPage() + 1 : null,
                'current_page' => $paginator->currentPage(),
            ],
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    public function show(ReceivedOrder $receivedOrder)
    {
        $receivedOrder->load([
            'supplier:id,name,phone,address,contact_name',
            'items.product:id,name,unit',
        ]);

        return response()->json([
            'order' => $this->formatOrder($receivedOrder, true),
        ]);
    }

    public function destroy(ReceivedOrder $receivedOrder)
    {
        DB::transaction(function () use ($receivedOrder) {
            $receivedOrder->load('items');

            foreach ($receivedOrder->items as $item) {
                if ($item->product_id) {
                    Product::where('id', $item->product_id)
                        ->decrement('stock', floatval($item->quantity));
                }
            }

            SupplierTransaction::where('received_order_id', $receivedOrder->id)->delete();
            $receivedOrder->items()->delete();
            $receivedOrder->delete();
        });

        return redirect()->route('supplier-orders')->with('success', 'تم حذف طلب المورد وتحديث المخزون والحساب بنجاح');
    }

    private function formatOrder(ReceivedOrder $order, bool $withItems = false): array
    {
        $paymentType = $order->payment_type ?? 'cash';

        $base = [
            'id'               => (string) $order->id,
            'raw_id'           => $order->id,
            'supplier_id'      => $order->supplier_id,
            'supplier'         => $order->supplier?->name ?? 'مورد غير معروف',
            'supplier_phone'   => $order->supplier?->phone ?? '',
            'supplier_address' => $order->supplier?->address ?? '',
            'items'            => $order->items->count(),
            'total_price'      => floatval($order->total_price),
            'total'            => number_format(floatval($order->total_price), 2) . ' ج.م',
            'payment_type'     => $paymentType,
            'payment_label'    => $paymentType === 'credit' ? 'آجل' : 'كاش',
            'notes'            => $order->notes ?? '',
            'date'             => $order->created_at
                ? Carbon::parse($order->created_at)->locale('ar')->translatedFormat('Y-m-d g:i a')
                : '—',
        ];

        if ($withItems) {
            $base['products'] = $order->items->map(fn ($item) => [
                'id'          => $item->id,
                'product_id'  => $item->product_id,
                'name'        => $item->product?->name ?? 'منتج محذوف',
                'unit'        => $item->product?->unit ?? '',
                'quantity'    => floatval($item->quantity),
                'price'       => floatval($item->price),
                'total_price' => floatval($item->total_price),
            ])->values()->toArray();
        }

        return $base;
    }
}
