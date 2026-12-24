<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\ProductAdjustment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class ProductAdjustmentsController extends Controller
{
    private function buildListing(Request $request): array
    {
        $type = (string) $request->input('type', 'all');
        $search = trim((string) $request->input('search', ''));
        $from = $request->input('from');
        $to = $request->input('to');

        $baseQuery = ProductAdjustment::with(['product.category', 'user']);

        if ($search !== '') {
            $normalizedSearch = Product::normalizeBarcode($search) ?? $search;
            $baseQuery->where(function ($q) use ($search, $normalizedSearch) {
                $q->where('notes', 'like', "%{$search}%")
                  ->orWhereHas('product', function ($pq) use ($search, $normalizedSearch) {
                      $pq->where('name', 'like', "%{$search}%")
                         ->orWhere('barcode', 'like', "%{$normalizedSearch}%");
                  });
            });
        }

        if ($from) {
            $baseQuery->whereDate('adjustment_date', '>=', $from);
        }
        if ($to) {
            $baseQuery->whereDate('adjustment_date', '<=', $to);
        }

        $summaryNegative = (float) (clone $baseQuery)->where('type', 'negative')->sum('total_value');
        $summaryNegativeCount = (int) (clone $baseQuery)->where('type', 'negative')->count();
        $summaryPositive = (float) (clone $baseQuery)->where('type', 'positive')->sum('total_value');
        $summaryPositiveCount = (int) (clone $baseQuery)->where('type', 'positive')->count();

        $listQuery = clone $baseQuery;
        if (in_array($type, ['positive', 'negative'], true)) {
            $listQuery->where('type', $type);
        }

        $paginator = $listQuery->orderByDesc('adjustment_date')->orderByDesc('id')->simplePaginate(20);

        $items = collect($paginator->items())->map(fn (ProductAdjustment $adj) => [
            'id'              => $adj->id,
            'product_id'      => $adj->product_id,
            'product_name'    => $adj->product?->name ?? 'منتج محذوف',
            'product_unit'    => $adj->product?->unit ?? '',
            'category_name'   => $adj->product?->category?->name ?? '—',
            'user_name'       => $adj->user?->name ?? '—',
            'type'            => $adj->type,
            'quantity'        => floatval($adj->quantity),
            'unit_cost'       => floatval($adj->unit_cost),
            'total_value'     => floatval($adj->total_value),
            'profit_impact'   => floatval($adj->profit_impact),
            'adjustment_date' => $adj->adjustment_date ? $adj->adjustment_date->format('Y-m-d') : '',
            'notes'           => $adj->notes ?? '',
            'created_at'      => $adj->created_at ? $adj->created_at->locale('ar')->translatedFormat('j F Y g:i a') : '—',
        ]);

        return [
            'adjustments' => [
                'data'         => $items,
                'next_page'    => $paginator->hasMorePages() ? $paginator->currentPage() + 1 : null,
                'current_page' => $paginator->currentPage(),
            ],
            'summary' => [
                'negative_count' => $summaryNegativeCount,
                'negative_total' => round($summaryNegative, 2),
                'positive_count' => $summaryPositiveCount,
                'positive_total' => round($summaryPositive, 2),
                'net_impact'     => round($summaryPositive - $summaryNegative, 2),
            ],
            'filters' => [
                'type'   => $type,
                'search' => $search,
                'from'   => $from,
                'to'     => $to,
            ],
        ];
    }

    public function index(Request $request)
    {
        $payload = $this->buildListing($request);

        if ($request->wantsJson() && !$request->header('X-Inertia')) {
            return response()->json(['success' => true, ...$payload]);
        }

        return Inertia::render('products/Adjustments', $payload);
    }

    public function products(Request $request)
    {
        $search = trim((string) $request->input('search', ''));
        $query = Product::visible()->select(['id', 'name', 'barcode', 'unit', 'stock', 'cost_price', 'price', 'wholesale_price']);

        if ($request->has('ids')) {
            $rawIds = $request->input('ids');
            $ids = is_array($rawIds) ? $rawIds : explode(',', (string) $rawIds);
            $query->whereIn('id', array_filter(array_map('intval', $ids)));
        } elseif ($search !== '') {
            $normalized = Product::normalizeBarcode($search) ?? $search;
            $query->where(function ($q) use ($search, $normalized) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('unit', 'like', "%{$search}%")
                  ->orWhere('barcode', 'like', "%{$normalized}%");
            });
        }

        $paginator = $query->orderByDesc('id')->simplePaginate(20);

        $data = collect($paginator->items())->map(fn (Product $p) => [
            'id'         => $p->id,
            'name'       => $p->name,
            'barcode'    => $p->barcode,
            'unit'       => $p->unit,
            'stock'      => floatval($p->stock),
            'cost_price' => floatval($p->cost_price),
            'price'      => floatval($p->wholesale_price ?? $p->price),
        ]);

        return response()->json([
            'products' => [
                'data'         => $data,
                'next_page'    => $paginator->hasMorePages() ? $paginator->currentPage() + 1 : null,
                'current_page' => $paginator->currentPage(),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'product_id'      => 'required|exists:products,id',
            'type'            => 'required|in:positive,negative',
            'quantity'        => 'required|numeric|gt:0',
            'unit_cost'       => 'nullable|numeric|min:0',
            'adjustment_date' => 'nullable|date_format:Y-m-d',
            'notes'           => 'nullable|string|max:255',
        ], [
            'product_id.required' => 'يرجى اختيار المنتج أولاً',
            'product_id.exists'   => 'المنتج المختار غير موجود',
            'quantity.required'   => 'يرجى إدخال الكمية',
            'quantity.gt'         => 'يجب أن تكون الكمية أكبر من صفر',
        ]);

        $userId = $request->user()?->id;

        $result = DB::transaction(function () use ($data, $userId, $request) {
            $product = Product::where('id', $data['product_id'])->lockForUpdate()->firstOrFail();

            if ($product->is_hidden) {
                return ['error_message' => 'لا يمكن عمل تسوية لمنتج مخفي.'];
            }

            $qty = floatval($data['quantity']);

            if ($data['type'] === 'negative' && floatval($product->stock) < $qty) {
                return [
                    'error_message' => "الكمية المطلوب خصمها ({$qty}) أكبر من المخزون المتاح (" . floatval($product->stock) . ") للمنتج '{$product->name}'",
                ];
            }

            $unitCost = $request->filled('unit_cost')
                ? floatval($data['unit_cost'])
                : (floatval($product->cost_price) > 0 ? floatval($product->cost_price) : floatval($product->wholesale_price ?? $product->price));

            $totalValue = round($qty * $unitCost, 2);
            $profitImpact = $data['type'] === 'negative' ? -$totalValue : $totalValue;

            if ($data['type'] === 'negative') {
                $product->stock = max(0, floatval($product->stock) - $qty);
            } else {
                $product->stock = floatval($product->stock) + $qty;
            }
            $product->save();

            $adjustment = ProductAdjustment::create([
                'product_id'      => $product->id,
                'user_id'         => $userId,
                'type'            => $data['type'],
                'quantity'        => $qty,
                'unit_cost'       => $unitCost,
                'total_value'     => $totalValue,
                'profit_impact'   => $profitImpact,
                'adjustment_date' => $data['adjustment_date'] ?? now()->toDateString(),
                'notes'           => $data['notes'] ?? null,
            ]);

            return ['adjustment' => $adjustment, 'product' => $product];
        });

        if (isset($result['error_message'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error_message'],
            ], 422);
        }

        $label = $data['type'] === 'negative' ? 'التسوية بالسالب' : 'التسوية بالموجب';

        return response()->json([
            'success'    => true,
            'message'    => "تم تسجيل {$label} للمنتج '{$result['product']->name}' وتحديث المخزون والمكسب بنجاح!",
            'adjustment' => $result['adjustment'],
        ], 201);
    }

    public function destroy($id)
    {
        $result = DB::transaction(function () use ($id) {
            $adjustment = ProductAdjustment::findOrFail($id);
            $product = Product::where('id', $adjustment->product_id)->lockForUpdate()->first();

            if ($product) {
                $qty = floatval($adjustment->quantity);
                if ($adjustment->type === 'positive') {
                    if (floatval($product->stock) < $qty) {
                        return [
                            'error_message' => "لا يمكن إلغاء التسوية بالموجب لأن المخزون الحالي (" . floatval($product->stock) . ") أقل من كمية التسوية ({$qty}).",
                        ];
                    }
                    $product->stock = max(0, floatval($product->stock) - $qty);
                } else {
                    $product->stock = floatval($product->stock) + $qty;
                }
                $product->save();
            }

            $adjustment->delete();
            return ['ok' => true];
        });

        if (isset($result['error_message'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error_message'],
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'تم إلغاء التسوية وإرجاع الكمية والمكسب كما كان بنجاح!',
        ]);
    }
}
