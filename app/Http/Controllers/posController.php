<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\PendingCart;
use App\Models\PendingCartItem;
use App\Models\Product;
use App\Models\User;
use App\Models\Category;
use App\Models\Employee;
use App\Models\Order;
use App\Models\PosShift;
use App\Models\Setting;
use App\Models\CustomerTransaction;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class posController extends Controller
{
    public function pos(Request $request)
    {
        $customers = User::where('role', 'customer')
            ->withSum('transactions as balance', 'amount')
            ->get()
            ->map(fn($c) => [
                'id'      => $c->id,
                'name'    => $c->name,
                'balance' => floatval($c->balance ?? 0)
            ]);
        $categories = Category::all();

        $products = $this->queryPosProducts($request);

        // Support pending_page for infinite scroll partial reloads (exclude hidden products)
        $pendingCarts = PendingCart::with([
            'customer:id,name',
            'items' => fn($q) => $q->whereHas('product', fn($pq) => $pq->where('is_hidden', false))->with('product'),
        ])
            ->latest()
            ->paginate(15, ['*'], 'page', $request->input('pending_page', 1));

            // Load active cart from database (exclude hidden products)
            $activeCartItems = \App\Models\Cart::with('product')
                ->where('user_id', auth()->id())
                ->whereHas('product', fn($pq) => $pq->where('is_hidden', false))
                ->get();
            $formattedActiveCart = $activeCartItems
                ->filter(fn($item) => $item->product !== null)
                ->map(function ($item) {
                    $pricing = $item->product->toPricingArray();
                    return [
                        'id'                      => $item->product_id,
                        'name'                    => $item->product->name,
                        'barcode'                 => $item->product->barcode,
                        ...$pricing,
                        'price'                   => floatval($item->price),
                        'cost_price'              => floatval($item->product->cost_price),
                        'quantity'                => floatval($item->quantity),
                        'unit'                    => $item->product->unit,
                        'number_of_items_in_unit' => intval($item->product->number_of_items_in_unit ?? 1),
                        'stock'                   => floatval($item->product->stock),
                        'image'                   => $item->product->image,
                    ];
                })->values();

        $activeCustomer = session('pos_active_customer_id') 
            ? User::find(session('pos_active_customer_id')) 
            : null;

        $savedDefaultId    = Setting::get('default_customer_id');
        $defaultCustomerId = ($savedDefaultId !== null && $savedDefaultId !== '' && $customers->contains('id', (int) $savedDefaultId))
            ? (int) $savedDefaultId
            : ($customers->firstWhere('name', 'بيع يومي')['id'] ?? $customers->first()['id'] ?? null);

        $editOrder = null;
        if (session()->has('pos_edit_order_id')) {
            $editOrderObj = Order::with(['user.profile', 'products', 'returns'])->find(session('pos_edit_order_id'));
            if ($editOrderObj) {
                // Formatting similar to OrdersController (simplified for POS)
                $editOrder = [
                    'id'               => $editOrderObj->id,
                    'customer'         => $editOrderObj->user?->name ?? 'غير معروف',
                    'total'            => floatval($editOrderObj->total_price),
                    'discount'         => floatval($editOrderObj->discount ?? 0),
                    'payment_type'     => $editOrderObj->payment_type ?? 'كاش',
                    'paid_amount'      => floatval($editOrderObj->paid_amount ?? 0),
                    'previous_balance' => floatval($editOrderObj->previous_balance ?? 0),
                    'credit_used'      => floatval($editOrderObj->credit_used ?? 0),
                    'notes'            => $editOrderObj->notes ?? '',
                ];
            } else {
                session()->forget('pos_edit_order_id');
            }
        }

        $completedOrder = session('completed_order');
        if (!$completedOrder && $request->filled('completed_order_id')) {
            $completedOrderObj = Order::with(['products', 'user.profile', 'adjustments'])->find($request->input('completed_order_id'));
            if ($completedOrderObj) {
                $latestAdj = $completedOrderObj->adjustments()->latest('id')->first();
                $salesDelta = $latestAdj ? floatval($latestAdj->sales_delta) : null;
                $isEdit = !empty($latestAdj) && $latestAdj->created_at->diffInSeconds(now()) < 120;

                $completedOrder = [
                    'order_number'      => (string) $completedOrderObj->id,
                    'customer_name'     => $completedOrderObj->user?->name ?? 'غير معروف',
                    'customer_address'  => $completedOrderObj->user?->profile?->address ?? '',
                    'customer_phone'    => $completedOrderObj->user?->profile?->phone_number ?? '',
                    'date'              => $completedOrderObj->created_at->locale('ar')->translatedFormat('Y-m-d g:i a'),
                    'items'             => $completedOrderObj->products->map(fn($p) => [
                        'name'                   => $p->name,
                        'unit'                   => $p->unit ?? 'عدد',
                        'number_of_items_in_unit'=> intval($p->number_of_items_in_unit ?? 1),
                        'quantity'               => $p->pivot->quantity,
                        'price'                  => $p->pivot->price,
                        'total_price'            => $p->pivot->total_price,
                    ])->toArray(),
                    'total_price'       => floatval($completedOrderObj->total_price),
                    'discount'          => floatval($completedOrderObj->discount ?? 0),
                    'net_total'         => floatval($completedOrderObj->total_price) - floatval($completedOrderObj->discount ?? 0),
                    'payment_type'      => $completedOrderObj->payment_type,
                    'paid_amount'       => floatval($completedOrderObj->paid_amount ?? 0),
                    'previous_balance'  => floatval($completedOrderObj->previous_balance ?? 0),
                    'credit_used'       => floatval($completedOrderObj->credit_used ?? 0),
                    'notes'             => $completedOrderObj->notes ?? '',
                    'sales_delta'       => $salesDelta,
                    'is_edit'           => $isEdit,
                ];
            }
        }

        $activeShift = PosShift::active();
        $shiftEmployees = Employee::where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'phone']);

        return Inertia::render('pos/Index', [
            'customers'         => $customers,
            'products'          => $products,
            'categories'        => $categories,
            'pendingCarts'      => $pendingCarts,
            'activeCart'        => $formattedActiveCart,
            'activeCustomer'    => $activeCustomer,
            'defaultCustomerId' => $defaultCustomerId,
            'activeShift'       => $activeShift ? $activeShift->toSummaryArray(true) : null,
            'shiftEmployees'    => $shiftEmployees,
            'edit_order'        => $editOrder,
            'completed_order'   => $completedOrder,
            'recentOrders'      => Order::with(['user:id,name', 'shift:id,employee_name,opened_at,status'])
                ->latest()
                ->limit(50)
                ->get()
                ->map(fn($o) => [
                    'id'           => $o->id,
                    'customer'     => $o->user?->name ?? 'غير معروف',
                    'total'        => floatval($o->total_price),
                    'payment_type' => $o->payment_type,
                    'created_at'   => $o->created_at?->format('Y-m-d H:i'),
                    'has_returns'  => !empty($o->return_status),
                    'shift_id'     => $o->shift_id,
                    'shift_label'  => $o->shift?->dayLabel(),
                ]),
        ]);
    }

    /**
     * Return cursor-paginated POS products as JSON for lightweight search & infinite scroll
     * without triggering full Inertia history.pushState visits.
     */
    public function products(Request $request)
    {
        return response()->json($this->queryPosProducts($request));
    }

    private function queryPosProducts(Request $request)
    {
        $productQuery = Product::visible()->with(['category', 'media']);

        if ($request->filled('query')) {
            $q = trim((string) $request->input('query'));
            $normalizedQ = Product::normalizeBarcode($q) ?? $q;
            $productQuery->where(function ($sub) use ($q, $normalizedQ) {
                $sub->where('name', 'like', '%' . $q . '%')
                    ->orWhere('barcode', 'like', '%' . $normalizedQ . '%');
            });
        }

        if ($request->filled('category_id')) {
            $productQuery->where('category_id', $request->input('category_id'));
        }

        $products = $productQuery->cursorPaginate(20)->withQueryString();
        $pageProductIds = $products->getCollection()->pluck('id')->all();
        $posSupplierMap = !empty($pageProductIds) ? $this->getLatestSupplierMap($pageProductIds) : collect();

        $products->getCollection()->transform(function ($product) use ($posSupplierMap) {
            return $this->formatPosProduct($product, $posSupplierMap->get($product->id) ?? null);
        });

        return $products;
    }

    /**
     * Find a single product by exact barcode (with AIM-prefix and UPC/EAN leading-zero fallbacks)
     * for instant POS barcode scanner add-to-cart.
     */
    public function findByBarcode(Request $request)
    {
        $code = Product::normalizeBarcode($request->input('code'));
        $fallbackCode = Product::normalizeBarcode($request->input('fallback_code'));

        if ($code === null && $fallbackCode === null) {
            return response()->json([
                'found'   => false,
                'message' => 'يرجى مسح أو إدخال الباركود',
            ], 422);
        }

        $candidates = [];
        foreach ([$code, $fallbackCode] as $raw) {
            if ($raw === null) {
                continue;
            }
            $candidates[] = $raw;

            // Strip AIM symbology identifier prefix if scanner outputs one (e.g. ]E0, ]C1, ]Q1)
            $strippedAim = preg_replace('/^\][A-Za-z][0-9]/', '', $raw);
            if ($strippedAim && $strippedAim !== $raw) {
                $candidates[] = $strippedAim;
            }

            // Handle UPC-A (12 digits) <-> EAN-13 (leading zero) scanner conversions
            $base = $strippedAim ?: $raw;
            if (preg_match('/^\d{12}$/', $base)) {
                $candidates[] = '0' . $base;
            } elseif (preg_match('/^0\d{12}$/', $base)) {
                $candidates[] = substr($base, 1);
            }
        }

        $candidates = array_values(array_unique(array_filter($candidates)));

        $product = null;
        foreach ($candidates as $candidate) {
            $product = Product::visible()->with(['category', 'media'])->where('barcode', $candidate)->first();
            if ($product) {
                break;
            }
        }

        if (!$product) {
            return response()->json([
                'found'   => false,
                'message' => 'لا يوجد منتج بهذا الباركود',
            ], 404);
        }

        $supplierName = $this->getLatestSupplierMap($product->id)->get($product->id);

        return response()->json([
            'found'   => true,
            'product' => $this->formatPosProduct($product, $supplierName),
        ]);
    }

    private function formatPosProduct(Product $product, ?string $supplierName = null): array
    {
        $media = $product->getFirstMedia('products');
        $imageUrl = $media ? route('app-storage.show', ['id' => $media->id, 'filename' => $media->file_name]) : null;

        return [
            'id'                      => $product->id,
            'name'                    => $product->name,
            'barcode'                 => $product->barcode,
            ...$product->toPricingArray(),
            'cost_price'              => floatval($product->cost_price),
            'stock'                   => floatval($product->stock),
            'unit'                    => $product->unit,
            'number_of_items_in_unit' => intval($product->number_of_items_in_unit),
            'category_name'           => optional($product->category)->name ?? 'بدون قسم',
            'image_url'               => $imageUrl,
            'supplier_name'           => $supplierName,
        ];
    }

    /**
     * Return the latest non-cancelled, non-fully-returned sold price per product for a customer.
     */
    public function customerLastPrices(Request $request)
    {
        $validated = $request->validate([
            'customer_id'      => 'required|integer|exists:users,id',
            'product_ids'      => 'nullable|array',
            'product_ids.*'    => 'integer',
            'exclude_order_id' => 'nullable|integer',
        ]);

        $customerId     = (int) $validated['customer_id'];
        $productIds     = !empty($validated['product_ids'])
            ? array_values(array_unique(array_map('intval', $validated['product_ids'])))
            : [];
        $excludeOrderId = isset($validated['exclude_order_id']) ? (int) $validated['exclude_order_id'] : null;

        $query = DB::table('products_orders as po')
            ->join('orders as o', 'o.id', '=', 'po.order_id')
            ->where('o.user_id', $customerId)
            ->where(function ($q) {
                $q->whereNull('o.return_status')
                  ->orWhere('o.return_status', '!=', 'full');
            })
            ->where(function ($q) {
                $q->whereNull('o.status')
                  ->orWhere('o.status', '!=', 'cancelled');
            });

        if ($excludeOrderId) {
            $query->where('o.id', '!=', $excludeOrderId);
        }

        if (!empty($productIds)) {
            $query->whereIn('po.product_id', $productIds);
        }

        $rows = $query
            ->select([
                'po.product_id',
                'po.price',
                'po.quantity',
                'o.id as order_id',
                'o.created_at as sold_at',
            ])
            ->orderByDesc('o.created_at')
            ->orderByDesc('po.id')
            ->get();

        $prices = [];
        foreach ($rows as $row) {
            $pid = (string) $row->product_id;
            if (isset($prices[$pid])) {
                continue;
            }
            $prices[$pid] = [
                'price'      => floatval($row->price),
                'quantity'   => floatval($row->quantity),
                'order_id'   => (int) $row->order_id,
                'order_code' => '#ORD-' . str_pad((string) $row->order_id, 4, '0', STR_PAD_LEFT),
                'sold_at'    => $row->sold_at ? \Carbon\Carbon::parse($row->sold_at)->format('Y-m-d') : null,
            ];
        }

        return response()->json([
            'success' => true,
            'prices'  => $prices,
        ]);
    }

    /**
     * Validate that no order line price is lower than the product's configured min_price.
     */
    private function validateMinPrices(array $items): ?string
    {
        $productIds = collect($items)->pluck('id')->filter()->unique()->all();
        if (empty($productIds)) {
            return null;
        }

        $products = Product::whereIn('id', $productIds)->get()->keyBy('id');

        foreach ($items as $item) {
            $product = $products->get($item['id']);
            if ($product && $product->min_price !== null) {
                $minPrice  = floatval($product->min_price);
                $itemPrice = floatval($item['price']);
                if ($itemPrice + 0.0001 < $minPrice) {
                    return sprintf(
                        'لا يمكن بيع المنتج "%s" بسعر %.2f ج لأنه أقل من الحد الأدنى المسموح (%.2f ج).',
                        $product->name,
                        $itemPrice,
                        $minPrice
                    );
                }
            }
        }

        return null;
    }

    private function getLatestSupplierMap(int|array|null $productId = null)
    {
        try {
            if (env('NATIVEPHP_RUNNING')) {
                $posDbConn = DB::connection('nativephp');
            } else {
                $nativePath = base_path('database/nativephp.sqlite');
                if (file_exists($nativePath)) {
                    config(['database.connections.nativephp_fallback' => [
                        'driver'   => 'sqlite',
                        'database' => $nativePath,
                        'prefix'   => '',
                    ]]);
                    $posDbConn = DB::connection('nativephp_fallback');
                } else {
                    $posDbConn = DB::connection();
                }
            }

            $query = $posDbConn->table('received_order_items as roi')
                ->join('received_orders as ro', 'ro.id', '=', 'roi.received_order_id')
                ->join('suppliers as s', 's.id', '=', 'ro.supplier_id')
                ->select('roi.product_id', 's.name as supplier_name')
                ->orderByDesc('ro.created_at');

            if (is_array($productId)) {
                $query->whereIn('roi.product_id', $productId);
            } elseif ($productId !== null) {
                $query->where('roi.product_id', $productId);
            }

            return $query->get()
                ->unique('product_id')
                ->pluck('supplier_name', 'product_id');
        } catch (\Exception $e) {
            return collect();
        }
    }

    /**
     * Sync the active cart from frontend state to database.
     */
    public function syncCart(Request $request)
    {
        $request->validate([
            'items'            => 'nullable|array',
            'items.*.id'       => 'required|exists:products,id',
            'items.*.quantity' => 'required|numeric',
            'items.*.price'    => 'required|numeric|min:0',
            'customer_id'      => 'nullable',
        ]);

        DB::beginTransaction();
        try {
            $userId = auth()->id();
            if (!$userId) {
                return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
            }

            \App\Models\Cart::where('user_id', $userId)->delete();

            if (!empty($request->items)) {
                $insertData = [];
                $now = now();
                foreach ($request->items as $item) {
                    $insertData[] = [
                        'user_id'     => $userId,
                        'product_id'  => $item['id'],
                        'quantity'    => $item['quantity'],
                        'price'       => $item['price'],
                        'total_price' => $item['price'] * $item['quantity'],
                        'created_at'  => $now,
                        'updated_at'  => $now,
                    ];
                }
                \App\Models\Cart::insert($insertData);
            }

            if ($request->customer_id && User::where('id', $request->customer_id)->exists()) {
                session(['pos_active_customer_id' => $request->customer_id]);
            } else {
                session()->forget('pos_active_customer_id');
            }

            DB::commit();
            return response()->json(['success' => true]);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Failed to sync active cart: ' . $e->getMessage());
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    /**
     * Save the current working cart as a pending (held) cart.
     */
    public function saveCart(Request $request)
    {
        Log::info('saveCart Input:', $request->all());
        $request->validate([
            'customer_id' => 'required|exists:users,id',
            'items'       => 'required|array|min:1',
            'items.*.id'  => 'required|exists:products,id',
            'items.*.quantity' => 'required|numeric',
            'items.*.price' => 'required|numeric|min:0',
            'total'       => 'required|numeric|min:0',
            'items_count' => 'required|numeric|min:0',
        ]);

        $pendingTotal = 0;
        $pendingItemsCount = 0;
        foreach ($request->items as $item) {
            $pendingTotal += floatval($item['price']) * floatval($item['quantity']);
            $pendingItemsCount += floatval($item['quantity']);
        }

        DB::beginTransaction();
        try {
            $pendingCart = PendingCart::create([
                'customer_id' => $request->customer_id,
                'total'       => round($pendingTotal, 2),
                'items_count' => max(1, (int) round($pendingItemsCount)),
            ]);

            foreach ($request->items as $item) {
                $qty   = floatval($item['quantity']);
                $price = floatval($item['price']);
                PendingCartItem::create([
                    'pending_cart_id' => $pendingCart->id,
                    'product_id'      => $item['id'],
                    'quantity'        => $qty,
                    'price'           => $price,
                    'total_price'     => round($price * $qty, 2),
                ]);
            }

            // Clear current active working cart from DB
            \App\Models\Cart::where('user_id', auth()->id())->delete();
            session()->forget('pos_active_customer_id');
            session()->forget('pos_edit_order_id');

            DB::commit();
            session()->flash('success', 'تم حفظ السلة المعلقة بنجاح');
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Failed to save pending cart: ' . $e->getMessage());
            session()->flash('error', 'فشل حفظ السلة المعلقة');
        }

        return redirect()->route('pos');
    }

    /**
     * Swaps the current working cart with a pending cart.
     * The current working cart is saved as pending, and the target pending cart is resumed.
     */
    public function swapCarts(Request $request)
    {
        Log::info('swapCarts Input:', $request->all());
        $request->validate([
            'resume_pending_cart_id' => 'required|exists:pending_carts,id',
            // Active cart details (if active cart is not empty)
            'customer_id'            => 'nullable|exists:users,id',
            'items'                  => 'nullable|array',
            'items.*.id'             => 'required_with:items|exists:products,id',
            'items.*.quantity'       => 'required_with:items|numeric',
            'items.*.price'          => 'required_with:items|numeric|min:0',
            'total'                  => 'nullable|numeric|min:0',
            'items_count'            => 'nullable|numeric|min:0',
        ]);

        if (!empty($request->items) && !$request->customer_id) {
            session()->flash('error', 'يجب تحديد عميل لحفظ السلة الحالية');
            return redirect()->route('pos');
        }

        DB::beginTransaction();
        try {
            // 1. If active cart has items, save it as a new pending cart
            if (!empty($request->items)) {
                $activeTotal = 0;
                $activeItemsCount = 0;
                foreach ($request->items as $item) {
                    $activeTotal += floatval($item['price']) * floatval($item['quantity']);
                    $activeItemsCount += floatval($item['quantity']);
                }

                $pendingCart = PendingCart::create([
                    'customer_id' => $request->customer_id,
                    'total'       => round($activeTotal, 2),
                    'items_count' => max(1, (int) round($activeItemsCount)),
                ]);

                foreach ($request->items as $item) {
                    $qty   = floatval($item['quantity']);
                    $price = floatval($item['price']);
                    PendingCartItem::create([
                        'pending_cart_id' => $pendingCart->id,
                        'product_id'      => $item['id'],
                        'quantity'        => $qty,
                        'price'           => $price,
                        'total_price'     => round($price * $qty, 2),
                    ]);
                }
            }

            // 2. Retrieve the pending cart to resume
            $resumedCart = PendingCart::with([
                'customer:id,name',
                'items' => fn($q) => $q->whereHas('product', fn($pq) => $pq->where('is_hidden', false))->with('product'),
            ])->findOrFail($request->resume_pending_cart_id);

            // 3. Format the data to pass back to the frontend (preserving multi-pricing fields)
            $formattedItems = [];
            foreach ($resumedCart->items as $item) {
                if (!$item->product) continue;
                $pricing = $item->product->toPricingArray();
                $formattedItems[] = [
                    'id'                      => $item->product->id,
                    'name'                    => $item->product->name,
                    'barcode'                 => $item->product->barcode,
                    ...$pricing,
                    'price'                   => floatval($item->price),
                    'cost_price'              => floatval($item->product->cost_price),
                    'quantity'                => floatval($item->quantity),
                    'unit'                    => $item->product->unit,
                    'number_of_items_in_unit' => intval($item->product->number_of_items_in_unit ?? 1),
                    'image'                   => $item->product->image,
                    'stock'                   => floatval($item->product->stock),
                ];
            }

            $resumedData = [
                'customer' => $resumedCart->customer ? [
                    'id'   => $resumedCart->customer->id,
                    'name' => $resumedCart->customer->name,
                ] : null,
                'items'    => $formattedItems,
            ];

            // 4. Delete the resumed cart from the database
            $resumedCart->delete();

            // 5. Update active working cart in DB with resumed items and customer
            $userId = auth()->id();
            \App\Models\Cart::where('user_id', $userId)->delete();
            if ($userId && !empty($formattedItems)) {
                $now = now();
                $cartRows = [];
                foreach ($formattedItems as $fi) {
                    $qty   = floatval($fi['quantity']);
                    $price = floatval($fi['price']);
                    $cartRows[] = [
                        'user_id'     => $userId,
                        'product_id'  => $fi['id'],
                        'quantity'    => $qty,
                        'price'       => $price,
                        'total_price' => round($price * $qty, 2),
                        'created_at'  => $now,
                        'updated_at'  => $now,
                    ];
                }
                \App\Models\Cart::insert($cartRows);
            }
            if ($resumedCart->customer_id) {
                session(['pos_active_customer_id' => $resumedCart->customer_id]);
            } else {
                session()->forget('pos_active_customer_id');
            }

            DB::commit();

            session()->flash('resumed_cart', $resumedData);
            session()->flash('success', 'تم استدعاء السلة المعلقة بنجاح');
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Failed to swap carts: ' . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء تبديل السلات');
        }

        return redirect()->route('pos');
    }

    /**
     * Delete a pending cart by ID.
     */
    public function deletePendingCart($id)
    {
        $pendingCart = PendingCart::findOrFail($id);
        $pendingCart->delete();

        session()->flash('success', 'تم حذف السلة المعلقة بنجاح');
        return redirect()->route('pos');
    }

    /**
     * Completes making products in the cart as an order, deducts stock, and flashes details for receipt printing.
     */
    public function completeOrder(Request $request)
    {
        $request->validate([
            'customer_id' => 'required|exists:users,id',
            'items'       => 'required|array|min:1',
            'items.*.id'  => 'required|exists:products,id',
            'items.*.quantity' => 'required|numeric',
            'items.*.price' => 'required|numeric|min:0',
            'total_price' => 'required|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
            'discount_type' => 'nullable|in:amount,percent',
            'discount_value' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string|max:1000',
            'payment_type' => 'required|in:كاش,آجل',
            'paid_amount' => 'nullable|numeric|min:0',
            'created_at' => 'nullable|date',
            'idempotency_key' => 'nullable|string|max:64',
        ]);

        if ($minPriceError = $this->validateMinPrices($request->items)) {
            if ($request->expectsJson()) {
                return response()->json(['message' => $minPriceError, 'errors' => ['items' => [$minPriceError]]], 422);
            }
            return redirect()->route('pos')->with('error', $minPriceError);
        }

        // مسح السلة والـ session بعد اجتياز التحقق لمنع تكرار الإرسال عند redirect
        \App\Models\Cart::where('user_id', auth()->id())->delete();
        session()->forget('pos_edit_order_id');
        session()->forget('pos_active_customer_id');

        $paidAmount = floatval($request->paid_amount ?? 0);
        $createdAt = $request->created_at ? \Carbon\Carbon::parse($request->created_at) : now();

        $shiftsEnabled = Setting::get('pos_shifts_enabled', '1') === '1';
        $activeShift   = $shiftsEnabled ? PosShift::active() : null;
        if ($shiftsEnabled && !$activeShift) {
            if ($request->expectsJson()) {
                return response()->json(['message' => 'يجب فتح شفت باسم الموظف أولاً قبل إتمام أي فاتورة.'], 422);
            }
            session()->flash('error', 'يجب فتح شفت باسم الموظف أولاً قبل إتمام أي فاتورة.');
            return redirect()->route('pos');
        }

        // ══════════════════════════════════════════════════════════════════════
        // LAYER 1: Idempotency Key — أقوى ضمان ضد التكرار
        // ══════════════════════════════════════════════════════════════════════
        $idempotencyKey = $request->idempotency_key ?: null;

        if ($idempotencyKey) {
            // لو الكي موجود مسبقاً → رجّع نفس الفاتورة القديمة بدون إنشاء جديدة
            $existingOrder = Order::where('idempotency_key', $idempotencyKey)->first();
            if ($existingOrder) {
                Log::info("Duplicate blocked by idempotency_key: {$idempotencyKey}, order_id: {$existingOrder->id}");
                session()->flash('error', 'تم تسجيل هذا الطلب مسبقاً.');
                return redirect()->route('pos');
            }
        }

        // ══════════════════════════════════════════════════════════════════════
        // LAYER 2: Product fingerprint guard — يمنع التكرار حتى بدون idempotency_key
        // يقارن بصمة المنتجات (أرقام المنتجات + الكميات) مع آخر 60 ثانية
        // ══════════════════════════════════════════════════════════════════════
        $itemFingerprint = collect($request->items)
            ->sortBy('id')
            ->map(fn($i) => $i['id'] . ':' . $i['quantity'] . ':' . $i['price'])
            ->implode('|');
        $fingerprintHash = md5($request->customer_id . '|' . $itemFingerprint);

        $recentOrders = Order::where('user_id', $request->customer_id)
            ->where('created_at', '>=', now()->subSeconds(60))
            ->with('products')
            ->get();

        foreach ($recentOrders as $recent) {
            $recentFingerprint = $recent->products->sortBy('id')
                ->map(fn($p) => $p->id . ':' . $p->pivot->quantity . ':' . $p->pivot->price)
                ->implode('|');
            $recentHash = md5($recent->user_id . '|' . $recentFingerprint);

            if ($recentHash === $fingerprintHash) {
                Log::warning("Duplicate blocked by fingerprint guard: customer={$request->customer_id}, matching_order={$recent->id}");
                session()->flash('error', 'تم تسجيل هذا الطلب مسبقاً.');
                return redirect()->route('pos');
            }
        }
        // ══════════════════════════════════════════════════════════════════════

        DB::beginTransaction();
        try {
            // Stock check removed: allow selling even when stock is zero or goes negative

            // Calculate previous balance
            $previousBalance = floatval(CustomerTransaction::where('user_id', $request->customer_id)->sum('amount'));
            $totalPrice = floatval($request->total_price);

            $discountAmount = 0.0;
            if ($request->filled('discount_value')) {
                $dVal = max(0, floatval($request->discount_value));
                $discountAmount = $request->input('discount_type') === 'percent'
                    ? round($totalPrice * min(100, $dVal) / 100, 2)
                    : round(min($totalPrice, $dVal), 2);
            } elseif ($request->filled('discount')) {
                $discountAmount = round(min($totalPrice, max(0, floatval($request->discount))), 2);
            }
            $netOrderTotal = max(0, round($totalPrice - $discountAmount, 2));
            $notesText = trim((string) $request->input('notes', ''));
            $notesValue = $notesText !== '' ? $notesText : null;

            $creditUsed = 0;
            if ($previousBalance < 0) {
                $credit = abs($previousBalance);
                $creditUsed = min($netOrderTotal, $credit);
            }

            $netToPay = $netOrderTotal - $creditUsed;

            // Create Order
            $firstProduct = $request->items[0];

            $order = Order::create([
                'user_id'          => $request->customer_id,
                'shift_id'         => $shiftsEnabled ? $activeShift?->id : null,
                'product_id'       => $firstProduct['id'],
                'total_price'      => $request->total_price,
                'discount'         => $discountAmount,
                'status'           => 'completed',
                'payment_type'     => $request->payment_type,
                'paid_amount'      => $request->payment_type === 'آجل' ? $paidAmount : $netToPay,
                'previous_balance' => $previousBalance,
                'credit_used'      => $creditUsed,
                'notes'            => $notesValue,
                'idempotency_key'  => $idempotencyKey,
                'created_at'       => $createdAt,
                'updated_at'       => $createdAt,
            ]);

            // Save order items & deduct stock
            $receiptItems = [];
            $totalProfit = 0;
            foreach ($request->items as $item) {
                $product = Product::findOrFail($item['id']);

                // Insert into products_orders pivot
                DB::table('products_orders')->insert([
                    'order_id'    => $order->id,
                    'product_id'  => $item['id'],
                    'quantity'    => $item['quantity'],
                    'price'       => $item['price'],
                    'total_price' => $item['price'] * $item['quantity'],
                    'created_at'  => $createdAt,
                    'updated_at'  => $createdAt,
                ]);

                // Deduct stock
                $product->decrement('stock', $item['quantity']);

                $totalProfit += ($item['price'] - floatval($product->cost_price)) * $item['quantity'];

                $receiptItems[] = [
                    'name'                   => $product->name,
                    'unit'                   => $product->unit ?? '',
                    'number_of_items_in_unit'=> intval($product->number_of_items_in_unit),
                    'quantity'               => $item['quantity'],
                    'price'                  => $item['price'],
                    'total_price'            => $item['price'] * $item['quantity'],
                ];
            }

            // Update order profit
            $order->update(['profit' => $totalProfit - floatval($order->discount ?? 0)]);

            $orderLabel = (string) $order->id;

            // Record transaction(s)
            if ($request->payment_type === 'كاش') {
                if ($creditUsed > 0) {
                    CustomerTransaction::create([
                        'user_id'     => $request->customer_id,
                        'order_id'    => $order->id,
                        'amount'      => $creditUsed, // Positive debit because we are using/reducing their credit (which was negative)
                        'description' => 'استهلاك رصيد دائن سابق - طلب ' . $orderLabel,
                        'created_at'  => $createdAt,
                        'updated_at'  => $createdAt,
                    ]);
                }
            } else {
                // Record the full net invoice (after discount) as debt (positive = customer owes)
                CustomerTransaction::create([
                    'user_id'     => $request->customer_id,
                    'order_id'    => $order->id,
                    'amount'      => $netOrderTotal,
                    'description' => 'فاتورة آجل - طلب ' . $orderLabel,
                    'created_at'  => $createdAt,
                    'updated_at'  => $createdAt,
                ]);

                if ($paidAmount > 0) {
                    CustomerTransaction::create([
                        'user_id'     => $request->customer_id,
                        'order_id'    => $order->id,
                        'amount'      => -$paidAmount,
                        'description' => 'دفعة جزئية عند الشراء - طلب ' . $orderLabel,
                        'created_at'  => $createdAt,
                        'updated_at'  => $createdAt,
                    ]);
                }
            }

            $customer = User::with('profile')->findOrFail($request->customer_id);

            // Save receipt details for frontend print modal
            $completedOrderDetails = [
                'order_number'      => $orderLabel,
                'customer_name'     => $customer->name,
                'customer_address'  => $customer->profile?->address ?? '',
                'customer_phone'    => $customer->profile?->phone_number ?? '',
                'date'              => $createdAt->locale('ar')->translatedFormat('Y-m-d g:i a'),
                'items'             => $receiptItems,
                'total_price'       => $totalPrice,
                'discount'          => floatval($order->discount ?? 0),
                'net_total'         => $totalPrice - floatval($order->discount ?? 0),
                'payment_type'      => $request->payment_type,
                'paid_amount'       => $request->payment_type === 'آجل' ? $paidAmount : $netToPay,
                'previous_balance'  => $previousBalance,
                'credit_used'       => $creditUsed,
                'notes'             => $notesValue ?? '',
            ];

            DB::commit();

            session()->flash('completed_order', $completedOrderDetails);
            session()->flash('success', 'تم تسجيل الطلب وخصم الكميات بنجاح');
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Failed to complete order: ' . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء إتمام الطلب');
        }

        $redirectParams = isset($order) && $order ? ['completed_order_id' => $order->id] : [];
        return redirect()->route('pos', $redirectParams);
    }
    public function printReceipt(Request $request)
    {
        $request->validate([
            'html'       => 'required|string',
            'type'       => 'nullable|in:receipt,barcode',
            'paper_size' => 'nullable|string|max:30',
            'copies'     => 'nullable|integer|min:1|max:200',
        ]);

        $printType = $request->input('type', 'receipt');
        $settingKey = $printType === 'barcode' ? 'default_barcode_printer' : 'default_receipt_printer';
        $selectedPrinter = trim((string) Setting::get($settingKey, ''));
        $html = $request->html;
        $printSettings = $this->resolveElectronPrintSettings(
            $printType,
            $request->input('paper_size'),
            (int) $request->input('copies', 1),
            $html
        );

        // Convert all local images (storage and settings-logo) to base64
        // CRITICAL: Any unresolved http://127.0.0.1 image URL will deadlock the single-threaded
        // PHP built-in server during printWindow.loadURL, causing a 50-second timeout!
        $html = preg_replace_callback('/<img[^>]+src=["\']([^"\']+)["\'][^>]*>/i', function ($matches) {
            $src = $matches[1];
            if (str_starts_with($src, 'data:')) {
                return $matches[0];
            }

            // Check if it is the settings-logo route
            if (str_contains($src, 'settings-logo') || str_contains($src, 'settings_logo')) {
                try {
                    $logoPath = \App\Models\Setting::where('key', 'receipt_logo')->value('value');
                    if ($logoPath) {
                        $disk = \Illuminate\Support\Facades\Storage::disk('public');
                        if ($disk->exists($logoPath)) {
                            $mime = $disk->mimeType($logoPath) ?: 'image/png';
                            $content = $disk->get($logoPath);
                            $base64 = base64_encode($content);
                            return str_replace($src, "data:{$mime};base64,{$base64}", $matches[0]);
                        }
                    }
                } catch (\Throwable $t) {
                    Log::warning('Failed to inline settings-logo in print: ' . $t->getMessage());
                }
            }

            // Check if it is a public storage image
            if (str_contains($src, '/storage/')) {
                $relativePath = substr($src, strpos($src, '/storage/') + strlen('/storage/'));
                $localPath = $this->resolvePublicStoragePath($relativePath);
                if ($localPath && file_exists($localPath)) {
                    $mime = mime_content_type($localPath) ?: 'image/jpeg';
                    $base64 = base64_encode(file_get_contents($localPath));
                    return str_replace($src, "data:{$mime};base64,{$base64}", $matches[0]);
                }
            }

            // If it is any local URL pointing to 127.0.0.1 or localhost that couldn't be resolved,
            // remove the src attribute so Chromium doesn't hang attempting an HTTP connection to the blocked PHP server
            if (str_contains($src, '127.0.0.1') || str_contains($src, 'localhost')) {
                return '<div style="display:none"></div>';
            }

            return $matches[0];
        }, $html);

        try {
            $apiUrl = env('NATIVEPHP_API_URL') ?: config('nativephp-internal.api_url', 'http://127.0.0.1:4000/api/');
            $secret = (string) config('nativephp-internal.secret');

            // Send print request to NativePHP Electron API with a 50s timeout
            $response = \Illuminate\Support\Facades\Http::asJson()
                ->connectTimeout(3)
                ->timeout(50)
                ->withHeaders(['X-NativePHP-Secret' => $secret])
                ->post(rtrim($apiUrl, '/') . '/system/print', [
                    'html' => rawurlencode($html),
                    'printer' => $selectedPrinter,
                    'settings' => $printSettings,
                ]);

            if ($response->successful()) {
                return response()->json([
                    'success' => true,
                    'message' => 'تمت الطباعة بنجاح',
                ]);
            }

            // Check if error is specifically because printer is missing or no printer is connected
            $data = $response->json();
            $code = $data['code'] ?? '';
            $error = $data['error'] ?? '';

            if ($code === 'PRINTER_NOT_FOUND' && $selectedPrinter !== '') {
                $typeLabel = $printType === 'barcode' ? 'طابعة الباركود' : 'طابعة الفواتير';
                return response()->json([
                    'success' => false,
                    'no_printer' => true,
                    'message' => "{$typeLabel} المحددة ({$selectedPrinter}) غير متصلة بالجهاز حالياً",
                ]);
            }

            if ($response->status() === 503 || $code === 'NO_PRINTERS' || str_contains(strtolower($error), 'no printer')) {
                return response()->json([
                    'success' => false,
                    'no_printer' => true,
                    'message' => 'لا يوجد طابعة متصلة بالجهاز',
                ]);
            }

            Log::warning('Print response: ' . json_encode($data));
            return response()->json([
                'success' => false,
                'message' => $error ?: 'فشلت عملية الطباعة، يرجى التحقق من حالة الطابعة',
            ]);
        } catch (\Exception $e) {
            $msg = $e->getMessage();
            Log::info('Print request outcome: ' . $msg);

            // If cURL timed out (error 28), the request was already dispatched to Electron and is actively spooling/printing
            if (str_contains($msg, 'cURL error 28') || str_contains($msg, 'timed out')) {
                return response()->json([
                    'success' => true,
                    'message' => 'تمت الطباعة بنجاح',
                ]);
            }

            // If connection refused (Electron not running)
            if (str_contains($msg, 'cURL error 7') || str_contains($msg, 'Failed to connect')) {
                return response()->json([
                    'success' => false,
                    'message' => 'تعذر الاتصال بمحرك الطباعة، يرجى إعادة تشغيل البرنامج',
                ], 500);
            }

            return response()->json([
                'success' => false,
                'message' => 'فشلت عملية الطباعة: ' . $msg,
            ], 500);
        }
    }
    /**
     * Prepare an order for editing in the POS.
     * Before loading the target order:
     * - If the active cart was an edit of another order, save its modifications back to that order.
     * - If the active cart was a new sale, auto-save it as a completed order.
     * - No data loss occurs in either case!
     */
    public function editOrder(Request $request, $id)
    {
        $targetOrder = Order::with('products', 'returns')->findOrFail($id);

        if ($targetOrder->return_status !== null && $targetOrder->returns->count() > 0) {
            session()->flash('error', 'لا يمكن تعديل طلب يحتوي على مرتجعات سابقة حفاظاً على صحة الحسابات والمخزون.');
            return redirect()->back();
        }

        // If user is already editing this exact order, simply go to POS
        if (session('pos_edit_order_id') == $targetOrder->id) {
            return redirect()->route('pos');
        }

        DB::beginTransaction();
        try {
            // Check if cart items were passed directly in request (from frontend active cart)
            $incomingItems = $request->input('cart_items');
            $incomingCustomerId = $request->input('customer_id');

            if (is_array($incomingItems) && count($incomingItems) > 0) {
                $activeCartItems = collect($incomingItems)->map(function ($item) {
                    $prod = Product::find($item['id']);
                    return (object)[
                        'product_id' => $item['id'],
                        'quantity'   => floatval($item['quantity']),
                        'price'      => floatval($item['price']),
                        'product'    => $prod,
                    ];
                })->filter(fn($item) => $item->product !== null);

                if ($incomingCustomerId) {
                    session(['pos_active_customer_id' => $incomingCustomerId]);
                }
            } else {
                $activeCartItems = \App\Models\Cart::with('product')->where('user_id', auth()->id())->get()
                    ->filter(fn($item) => $item->product !== null);
            }

            if ($activeCartItems->isNotEmpty()) {
                $currentEditingOrderId = session('pos_edit_order_id');

                if ($currentEditingOrderId && ($currentOrder = Order::with('products')->find($currentEditingOrderId))) {
                    // ── Case 1: Current cart was an edit of another order -> update it! ──
                    $this->performOrderUpdateFromCart($currentOrder, $activeCartItems);
                    session()->flash('success', "تم حفظ تعديلات الطلب #{$currentOrder->id} وتحميل الطلب #{$targetOrder->id} للتعديل");
                } else {
                    // ── Case 2: Current cart was a new order -> save it as completed! ──
                    $newOrder = $this->performOrderCreateFromCart($activeCartItems);
                    if ($newOrder) {
                        session()->flash('success', "تم حفظ السلة كطلب جديد #{$newOrder->id} وتحميل الطلب #{$targetOrder->id} للتعديل");
                    }
                }
            }

            // Clear active cart and load target order
            \App\Models\Cart::where('user_id', auth()->id())->delete();

            $insertData = [];
            $now = now();
            foreach ($targetOrder->products as $op) {
                $insertData[] = [
                    'user_id'     => auth()->id(),
                    'product_id'  => $op->id,
                    'quantity'    => $op->pivot->quantity,
                    'price'       => $op->pivot->price,
                    'total_price' => $op->pivot->total_price,
                    'created_at'  => $now,
                    'updated_at'  => $now,
                ];
            }
            \App\Models\Cart::insert($insertData);

            session(['pos_edit_order_id'      => $targetOrder->id]);
            session(['pos_active_customer_id' => $targetOrder->user_id]);

            DB::commit();
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('editOrder failed: ' . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء تحميل الطلب: ' . $e->getMessage());
        }

        return redirect()->route('pos');
    }

    /**
     * Auto-save current cart and load target order for editing.
     */
    public function autoSaveAndEditOrder(Request $request, $id)
    {
        return $this->editOrder($request, $id);
    }

    /**
     * Update an existing order with the modified items from the active cart.
     */
    protected function performOrderUpdateFromCart(Order $oldOrder, $cartItems): void
    {
        $oldSales  = floatval($oldOrder->total_price) - floatval($oldOrder->discount ?? 0);
        $oldProfit = floatval($oldOrder->profit ?? 0);

        // 1. Restore previous stock for old items
        foreach ($oldOrder->products as $op) {
            $op->increment('stock', $op->pivot->quantity);
        }

        // 2. Delete old transactions tied to this order
        CustomerTransaction::where('order_id', $oldOrder->id)->delete();

        // 3. Delete old pivot records
        DB::table('products_orders')->where('order_id', $oldOrder->id)->delete();

        // 4. Calculate new totals
        $customerId = session('pos_active_customer_id') ?: $oldOrder->user_id;
        $previousBalance = floatval(CustomerTransaction::where('user_id', $customerId)->sum('amount'));
        $totalPrice = floatval($cartItems->sum(fn($i) => $i->price * $i->quantity));
        $creditUsed = 0;

        if ($previousBalance < 0) {
            $creditUsed = min($totalPrice, abs($previousBalance));
        }

        $netToPay = $totalPrice - $creditUsed;
        $paymentType = $oldOrder->payment_type ?: 'كاش';
        $paidAmount = $paymentType === 'آجل' ? floatval($oldOrder->paid_amount) : $netToPay;

        $oldOrder->update([
            'user_id'          => $customerId,
            'total_price'      => $totalPrice,
            'payment_type'     => $paymentType,
            'paid_amount'      => $paidAmount,
            'previous_balance' => $previousBalance,
            'credit_used'      => $creditUsed,
            'updated_at'       => now(),
        ]);

        $totalProfit = 0;
        foreach ($cartItems as $cartItem) {
            DB::table('products_orders')->insert([
                'order_id'    => $oldOrder->id,
                'product_id'  => $cartItem->product_id,
                'quantity'    => $cartItem->quantity,
                'price'       => $cartItem->price,
                'total_price' => $cartItem->price * $cartItem->quantity,
                'created_at'  => $oldOrder->created_at,
                'updated_at'  => now(),
            ]);

            $cartItem->product->decrement('stock', $cartItem->quantity);
            $totalProfit += ($cartItem->price - floatval($cartItem->product->cost_price)) * $cartItem->quantity;
        }

        $newProfit = $totalProfit - floatval($oldOrder->discount ?? 0);
        $oldOrder->update(['profit' => $newProfit]);

        // 5. Record adjustment delta
        $newSales = $totalPrice - floatval($oldOrder->discount ?? 0);
        $salesDelta = $newSales - $oldSales;
        $profitDelta = $newProfit - $oldProfit;

        if (abs($salesDelta) > 0.001 || abs($profitDelta) > 0.001) {
            \App\Models\OrderAdjustment::create([
                'order_id'        => $oldOrder->id,
                'sales_delta'     => round($salesDelta, 2),
                'profit_delta'    => round($profitDelta, 2),
                'adjustment_date' => now(),
            ]);
        }

        // 6. Recreate transactions
        $orderLabel = (string) $oldOrder->id;
        if ($paymentType === 'كاش') {
            if ($creditUsed > 0) {
                CustomerTransaction::create([
                    'user_id'     => $customerId,
                    'order_id'    => $oldOrder->id,
                    'amount'      => $creditUsed,
                    'description' => 'استهلاك رصيد دائن سابق - تعديل طلب ' . $orderLabel,
                    'created_at'  => now(),
                    'updated_at'  => now(),
                ]);
            }
        } else {
            CustomerTransaction::create([
                'user_id'     => $customerId,
                'order_id'    => $oldOrder->id,
                'amount'      => $totalPrice,
                'description' => 'فاتورة آجل - تعديل طلب ' . $orderLabel,
                'created_at'  => now(),
                'updated_at'  => now(),
            ]);

            if ($paidAmount > 0) {
                CustomerTransaction::create([
                    'user_id'     => $customerId,
                    'order_id'    => $oldOrder->id,
                    'amount'      => -$paidAmount,
                    'description' => 'دفعة جزئية عند الشراء - تعديل طلب ' . $orderLabel,
                    'created_at'  => now(),
                    'updated_at'  => now(),
                ]);
            }
        }
    }

    /**
     * Auto-save the active cart as a completed cash order.
     */
    protected function performOrderCreateFromCart($cartItems): ?Order
    {
        $customerId = session('pos_active_customer_id');
        if (!$customerId) {
            $configuredDefaultId = Setting::get('default_customer_id');
            if ($configuredDefaultId && User::where('id', $configuredDefaultId)->where('role', 'customer')->exists()) {
                $customerId = (int) $configuredDefaultId;
            } else {
                $defaultCustomer = User::where('name', 'بيع يومي')->first();
                $customerId = $defaultCustomer?->id ?: 1;
            }
        }

        // ══════════════════════════════════════════════════════════════════════
        // Fingerprint guard — منع تكرار نفس السلة كأوردر جديد في آخر 60 ثانية
        // ══════════════════════════════════════════════════════════════════════
        $itemFingerprint = $cartItems->sortBy('product_id')
            ->map(fn($i) => $i->product_id . ':' . $i->quantity . ':' . $i->price)
            ->implode('|');
        $fingerprintHash = md5($customerId . '|' . $itemFingerprint);

        $recentOrders = Order::where('user_id', $customerId)
            ->where('created_at', '>=', now()->subSeconds(60))
            ->with('products')
            ->get();

        foreach ($recentOrders as $recent) {
            $recentFingerprint = $recent->products->sortBy('id')
                ->map(fn($p) => $p->id . ':' . $p->pivot->quantity . ':' . $p->pivot->price)
                ->implode('|');
            $recentHash = md5($recent->user_id . '|' . $recentFingerprint);

            if ($recentHash === $fingerprintHash) {
                Log::warning("performOrderCreateFromCart duplicate blocked by fingerprint: customer={$customerId}, matching_order={$recent->id}");
                return null;
            }
        }
        // ══════════════════════════════════════════════════════════════════════

        $totalPrice = floatval($cartItems->sum(fn($i) => $i->price * $i->quantity));
        $previousBalance = floatval(CustomerTransaction::where('user_id', $customerId)->sum('amount'));
        $creditUsed = 0;
        if ($previousBalance < 0) {
            $creditUsed = min($totalPrice, abs($previousBalance));
        }
        $netToPay = $totalPrice - $creditUsed;

        $firstItem = $cartItems->first();
        $activeShiftId = PosShift::active()?->id;
        $savedOrder = Order::create([
            'user_id'          => $customerId,
            'shift_id'         => $activeShiftId,
            'product_id'       => $firstItem->product_id,
            'total_price'      => $totalPrice,
            'status'           => 'completed',
            'payment_type'     => 'كاش',
            'paid_amount'      => $netToPay,
            'previous_balance' => $previousBalance,
            'credit_used'      => $creditUsed,
            'created_at'       => now(),
            'updated_at'       => now(),
        ]);

        $totalProfit = 0;
        foreach ($cartItems as $cartItem) {
            DB::table('products_orders')->insert([
                'order_id'    => $savedOrder->id,
                'product_id'  => $cartItem->product_id,
                'quantity'    => $cartItem->quantity,
                'price'       => $cartItem->price,
                'total_price' => $cartItem->price * $cartItem->quantity,
                'created_at'  => now(),
                'updated_at'  => now(),
            ]);

            $cartItem->product->decrement('stock', $cartItem->quantity);
            $totalProfit += ($cartItem->price - floatval($cartItem->product->cost_price)) * $cartItem->quantity;
        }

        $savedOrder->update(['profit' => $totalProfit]);

        if ($creditUsed > 0) {
            CustomerTransaction::create([
                'user_id'     => $customerId,
                'order_id'    => $savedOrder->id,
                'amount'      => $creditUsed,
                'description' => 'استهلاك رصيد دائن سابق - طلب ' . $savedOrder->id,
                'created_at'  => now(),
                'updated_at'  => now(),
            ]);
        }

        return $savedOrder;
    }

    public function updateOrder(Request $request, $id)
    {
        // ══════════════════════════════════════════════════════════════════════
        // مسح الـ session فوراً قبل أي حاجة — حتى لو حصل error بعد كده
        // ده بيمنع إعادة إرسال الطلب كـ "new order" بعد الـ redirect
        // ══════════════════════════════════════════════════════════════════════
        \App\Models\Cart::where('user_id', auth()->id())->delete();
        session()->forget('pos_edit_order_id');
        session()->forget('pos_active_customer_id');

        $request->validate([
            'customer_id' => 'required|exists:users,id',
            'items'       => 'required|array|min:1',
            'items.*.id'  => 'required|exists:products,id',
            'items.*.quantity' => 'required|numeric',
            'items.*.price' => 'required|numeric|min:0',
            'total_price' => 'required|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
            'discount_type' => 'nullable|in:amount,percent',
            'discount_value' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string|max:1000',
            'payment_type' => 'required|in:كاش,آجل',
            'paid_amount' => 'nullable|numeric|min:0',
            'created_at' => 'nullable|date',
            'edit_idempotency_key' => 'nullable|string|max:64',
        ]);

        if ($minPriceError = $this->validateMinPrices($request->items)) {
            if ($request->expectsJson()) {
                return response()->json(['message' => $minPriceError, 'errors' => ['items' => [$minPriceError]]], 422);
            }
            return redirect()->route('pos')->with('error', $minPriceError);
        }

        // ══════════════════════════════════════════════════════════════════════
        // LAYER 1: Edit Idempotency Key — يمنع تكرار نفس التعديل
        // ══════════════════════════════════════════════════════════════════════
        $editKey = $request->edit_idempotency_key ?: null;
        if ($editKey) {
            $alreadyEdited = \App\Models\OrderAdjustment::where('idempotency_key', $editKey)->exists();
            if ($alreadyEdited) {
                Log::info("Duplicate updateOrder blocked by edit_idempotency_key: {$editKey}, order_id: {$id}");
                session()->flash('success', 'تم حفظ التعديل مسبقاً.');
                return redirect()->route('pos');
            }
        }

        // ══════════════════════════════════════════════════════════════════════
        // LAYER 2: 30s time-window guard على التعديلات
        // ══════════════════════════════════════════════════════════════════════
        $recentEdit = \App\Models\OrderAdjustment::where('order_id', $id)
            ->where('created_at', '>=', now()->subSeconds(30))
            ->exists();
        if ($recentEdit) {
            Log::warning("Duplicate updateOrder blocked by 30s window: order_id={$id}");
            session()->flash('success', 'تم حفظ التعديل مسبقاً.');
            return redirect()->route('pos');
        }

        $oldOrder = Order::with('products')->findOrFail($id);

        $paidAmount = floatval($request->paid_amount ?? 0);
        $createdAt = $request->created_at ? \Carbon\Carbon::parse($request->created_at) : $oldOrder->created_at;
        $editedAt  = now(); // The actual date/time this edit is being saved

        DB::beginTransaction();
        try {
            // Stock check removed: allow selling even when stock is zero or goes negative

            // ── Snapshot old totals before we touch anything ─────────────────
            $oldSales  = floatval($oldOrder->total_price) - floatval($oldOrder->discount ?? 0);
            $oldProfit = floatval($oldOrder->profit ?? 0);

            // Restore all old stock
            foreach ($oldOrder->products as $op) {
                $op->increment('stock', $op->pivot->quantity);
            }

            // Delete old transactions tied to this order
            CustomerTransaction::where('order_id', $oldOrder->id)->delete();

            // Delete old pivot records
            DB::table('products_orders')->where('order_id', $oldOrder->id)->delete();

            // Calculate new previous balance (excluding the deleted transactions of THIS order)
            // Since we deleted the transactions for this order, the current sum of transactions is the "previous balance" 
            // for the moment of this update!
            $previousBalance = floatval(CustomerTransaction::where('user_id', $request->customer_id)->sum('amount'));
            $totalPrice = floatval($request->total_price);

            $discountAmount = floatval($oldOrder->discount ?? 0);
            if ($request->filled('discount_value')) {
                $dVal = max(0, floatval($request->discount_value));
                $discountAmount = $request->input('discount_type') === 'percent'
                    ? round($totalPrice * min(100, $dVal) / 100, 2)
                    : round(min($totalPrice, $dVal), 2);
            } elseif ($request->has('discount')) {
                $discountAmount = round(min($totalPrice, max(0, floatval($request->discount ?? 0))), 2);
            }
            $netOrderTotal = max(0, round($totalPrice - $discountAmount, 2));
            $notesValue = $request->has('notes')
                ? (trim((string) $request->input('notes', '')) !== '' ? trim((string) $request->input('notes', '')) : null)
                : $oldOrder->notes;

            $creditUsed = 0;
            if ($previousBalance < 0) {
                $credit = abs($previousBalance);
                $creditUsed = min($netOrderTotal, $credit);
            }

            $netToPay = $netOrderTotal - $creditUsed;

            $oldOrder->update([
                'user_id'          => $request->customer_id,
                'total_price'      => $request->total_price,
                'discount'         => $discountAmount,
                'payment_type'     => $request->payment_type,
                'paid_amount'      => $request->payment_type === 'آجل' ? $paidAmount : $netToPay,
                'previous_balance' => $previousBalance,
                'credit_used'      => $creditUsed,
                'notes'            => $notesValue,
                'updated_at'       => now(),
            ]);

            $receiptItems = [];
            $totalProfit = 0;
            
            foreach ($request->items as $item) {
                $product = Product::findOrFail($item['id']);

                DB::table('products_orders')->insert([
                    'order_id'    => $oldOrder->id,
                    'product_id'  => $item['id'],
                    'quantity'    => $item['quantity'],
                    'price'       => $item['price'],
                    'total_price' => $item['price'] * $item['quantity'],
                    'created_at'  => $createdAt,
                    'updated_at'  => $createdAt,
                ]);

                // Deduct stock for new quantities
                $product->decrement('stock', $item['quantity']);

                $totalProfit += ($item['price'] - floatval($product->cost_price)) * $item['quantity'];

                $receiptItems[] = [
                    'name'                   => $product->name,
                    'unit'                   => $product->unit ?? '',
                    'number_of_items_in_unit'=> intval($product->number_of_items_in_unit),
                    'quantity'               => $item['quantity'],
                    'price'                  => $item['price'],
                    'total_price'            => $item['price'] * $item['quantity'],
                ];
            }

            $newProfit = $totalProfit - floatval($oldOrder->discount ?? 0);
            $oldOrder->update(['profit' => $newProfit]);

            // ── Record the adjustment delta attributed to TODAY (edit date) ──
            // sales_delta = newSales - oldSales (positive = added, negative = removed)
            $newSales   = floatval($request->total_price) - floatval($oldOrder->discount ?? 0);
            $salesDelta  = $newSales  - $oldSales;
            $profitDelta = $newProfit - $oldProfit;

            if (abs($salesDelta) > 0.001 || abs($profitDelta) > 0.001) {
                \App\Models\OrderAdjustment::create([
                    'order_id'        => $oldOrder->id,
                    'sales_delta'     => round($salesDelta,  2),
                    'profit_delta'    => round($profitDelta, 2),
                    'adjustment_date' => $editedAt,
                    'idempotency_key' => $editKey,
                ]);
            }

            $orderLabel = (string) $oldOrder->id;

            // Recreate transactions
            if ($request->payment_type === 'كاش') {
                if ($creditUsed > 0) {
                    CustomerTransaction::create([
                        'user_id'     => $request->customer_id,
                        'order_id'    => $oldOrder->id,
                        'amount'      => $creditUsed,
                        'description' => 'استهلاك رصيد دائن سابق - تعديل طلب ' . $orderLabel,
                        'created_at'  => $createdAt,
                        'updated_at'  => $createdAt,
                    ]);
                }
            } else {
                CustomerTransaction::create([
                    'user_id'     => $request->customer_id,
                    'order_id'    => $oldOrder->id,
                    'amount'      => $netOrderTotal,
                    'description' => 'فاتورة آجل - تعديل طلب ' . $orderLabel,
                    'created_at'  => $createdAt,
                    'updated_at'  => $createdAt,
                ]);

                if ($paidAmount > 0) {
                    CustomerTransaction::create([
                        'user_id'     => $request->customer_id,
                        'order_id'    => $oldOrder->id,
                        'amount'      => -$paidAmount,
                        'description' => 'دفعة جزئية عند الشراء - تعديل طلب ' . $orderLabel,
                        'created_at'  => $createdAt,
                        'updated_at'  => $createdAt,
                    ]);
                }
            }

            $customer = User::with('profile')->findOrFail($request->customer_id);

            $completedOrderDetails = [
                'order_number'      => $orderLabel,
                'customer_name'     => $customer->name,
                'customer_address'  => $customer->profile?->address ?? '',
                'customer_phone'    => $customer->profile?->phone_number ?? '',
                'date'              => $oldOrder->created_at->locale('ar')->translatedFormat('Y-m-d g:i a'),
                'items'             => $receiptItems,
                'total_price'       => $totalPrice,
                'discount'          => floatval($oldOrder->discount ?? 0),
                'net_total'         => $totalPrice - floatval($oldOrder->discount ?? 0),
                'payment_type'      => $request->payment_type,
                'paid_amount'       => $request->payment_type === 'آجل' ? $paidAmount : $netToPay,
                'previous_balance'  => $previousBalance,
                'credit_used'       => $creditUsed,
                'notes'             => $notesValue ?? '',
                // sales_delta: positive = customer owes more, negative = customer should receive a refund
                'sales_delta'       => isset($salesDelta) ? round($salesDelta, 2) : null,
                'is_edit'           => true,
            ];

            // Clear current cart and session
            \App\Models\Cart::where('user_id', auth()->id())->delete();
            session()->forget('pos_active_customer_id');
            session()->forget('pos_edit_order_id');

            DB::commit();

            session()->flash('completed_order', $completedOrderDetails);
            session()->flash('success', 'تم تعديل الطلب وتحديث المخزون بنجاح');
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Failed to update order: ' . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء تعديل الطلب');
        }

        return redirect()->route('pos', ['completed_order_id' => $id]);
    }
    public function cancelEdit()
    {
        // Clear active cart
        \App\Models\Cart::where('user_id', auth()->id())->delete();
        
        session()->forget('pos_edit_order_id');
        session()->forget('pos_active_customer_id');
        
        session()->flash('success', 'تم إلغاء التعديل والعودة للوضع الطبيعي');
        return redirect()->route('pos');
    }

    /**
     * Build Electron webContents.print settings based on document type and Setting paper size.
     *
     * @return array<string, mixed>
     */
    private function resolveElectronPrintSettings(string $printType, ?string $overrideSize = null, int $copies = 1, string $html = ''): array
    {
        $base = [
            'silent'          => true,
            'printBackground' => true,
        ];

        $extractCssHeightMm = function (int $fallbackMm) use ($html): int {
            if ($html !== '' && preg_match('/@page\s*\{[^}]*size:\s*80mm\s+(\d+(?:\.\d+)?)mm/i', $html, $matches)) {
                return max(42, min(1500, (int) ceil((float) $matches[1])));
            }
            return $fallbackMm;
        };

        if ($printType === 'barcode') {
            $paperSize = Setting::normalizeBarcodePaperSize($overrideSize ?: Setting::get('barcode_paper_size', '80mm'));

            if ($paperSize === 'A4' || $paperSize === 'A5') {
                return [...$base, 'pageSize' => $paperSize];
            }

            if ($paperSize === '50x30mm') {
                return [
                    ...$base,
                    'landscape' => false,
                    'pageSize'  => ['width' => 50000, 'height' => 30000],
                ];
            }

            if ($paperSize === '40x30mm') {
                return [
                    ...$base,
                    'landscape' => false,
                    'pageSize'  => ['width' => 40000, 'height' => 30000],
                ];
            }

            $qty = max(1, min(60, $copies));
            $heightMm = $extractCssHeightMm(max(42, $qty * 36 + 6));

            return [
                ...$base,
                'landscape' => false,
                'pageSize'  => ['width' => 80000, 'height' => $heightMm * 1000],
            ];
        }

        $receiptPaperSize = Setting::normalizeReceiptPaperSize($overrideSize ?: Setting::get('receipt_paper_size', 'A5'));

        if ($receiptPaperSize === '80mm') {
            $heightMm = $extractCssHeightMm(200);
            return [
                ...$base,
                'landscape' => false,
                'pageSize'  => ['width' => 80000, 'height' => $heightMm * 1000],
            ];
        }

        return [
            ...$base,
            'pageSize' => $receiptPaperSize,
        ];
    }

    private function resolvePublicStoragePath(string $relativePath): ?string
    {
        $cleanRelative = ltrim(explode('?', $relativePath)[0], '/');

        $possibleRoots = array_filter([
            config('filesystems.disks.public.root'),
            storage_path('app/public'),
            env('NATIVEPHP_STORAGE_PATH') ? env('NATIVEPHP_STORAGE_PATH') . '/app/public' : null,
            env('NATIVEPHP_USER_DATA_PATH') ? env('NATIVEPHP_USER_DATA_PATH') . '/storage/app/public' : null,
            (getenv('HOME') ?: ($_SERVER['HOME'] ?? '')) . '/.config/abu-eldahab/storage/app/public',
            public_path('storage'),
        ]);

        foreach ($possibleRoots as $root) {
            $full = rtrim($root, '/') . '/' . $cleanRelative;
            if (file_exists($full)) {
                return $full;
            }
        }

        return null;
    }
}
