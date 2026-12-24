<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Product;
use App\Models\Category;
use App\Models\Setting;
use Inertia\Inertia;
use App\Imports\SimpleArrayImport;
use Maatwebsite\Excel\Facades\Excel;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ProductsController extends Controller
{
    /**
     * Build paginated product listing data shared between visible and hidden product pages.
     */
    private function buildProductsListing(Request $request, bool $onlyHidden = false): array
    {
        $search      = $request->input('search');
        $categoryId  = $request->input('category_id');
        $stockFilter = (string) $request->input('stock_filter', 'all');
        if (!in_array($stockFilter, ['all', 'low_stock', 'out_of_stock', 'in_stock'], true)) {
            $stockFilter = 'all';
        }

        $query = ($onlyHidden ? Product::hidden() : Product::visible())
            ->with(['category', 'media']);

        if ($search) {
            $normalizedSearch = Product::normalizeBarcode($search) ?? $search;
            $query->where(function ($q) use ($search, $normalizedSearch) {
                $q->where('name', 'like', '%' . $search . '%')
                  ->orWhere('description', 'like', '%' . $search . '%')
                  ->orWhere('barcode', 'like', '%' . $normalizedSearch . '%');
            });
        }

        if ($categoryId && $categoryId !== 'all') {
            $query->where('category_id', $categoryId);
        }

        if (!$onlyHidden && $stockFilter === 'low_stock') {
            $query->where('stock', '>', 0)
                  ->where('stock', '<=', 5)
                  ->orderBy('stock', 'asc')
                  ->orderByDesc('id');
        } elseif (!$onlyHidden && $stockFilter === 'out_of_stock') {
            $query->where('stock', '<=', 0)
                  ->orderByDesc('id');
        } elseif (!$onlyHidden && $stockFilter === 'in_stock') {
            $query->where('stock', '>', 0)
                  ->orderByDesc('stock')
                  ->orderByDesc('id');
        } else {
            $query->latest();
        }

        $paginator  = $query->simplePaginate(25);
        $productIds = collect($paginator->items())->pluck('id')->all();

        // جلب آخر مورد لكل منتج (بحسب أحدث تاريخ ورقم طلب)
        try {
            $supplierMap = empty($productIds)
                ? collect()
                : DB::table('received_order_items as roi')
                    ->join('received_orders as ro', 'ro.id', '=', 'roi.received_order_id')
                    ->join('suppliers as s', 's.id', '=', 'ro.supplier_id')
                    ->whereIn('roi.product_id', $productIds)
                    ->select('roi.product_id', 's.name as supplier_name')
                    ->orderByDesc('ro.created_at')
                    ->orderByDesc('ro.id')
                    ->get()
                    ->unique('product_id')
                    ->pluck('supplier_name', 'product_id');
        } catch (\Exception $e) {
            $supplierMap = collect();
        }

        $products = collect($paginator->items())->map(function ($product) use ($supplierMap) {
            $media    = $product->getFirstMedia('products');
            $imageUrl = $media ? route('app-storage.show', ['id' => $media->id, 'filename' => $media->file_name]) : null;

            return [
                'id'                      => $product->id,
                'name'                    => $product->name,
                'barcode'                 => $product->barcode,
                ...$product->toPricingArray(),
                'cost_price'              => floatval($product->cost_price),
                'description'             => $product->description,
                'stock'                   => floatval($product->stock),
                'unit'                    => $product->unit,
                'number_of_items_in_unit' => intval($product->number_of_items_in_unit),
                'category_id'             => $product->category_id,
                'category_name'           => $product->category ? $product->category->name : 'بدون قسم',
                'image_url'               => $imageUrl,
                'supplier_name'           => $supplierMap->get($product->id) ?? null,
                'is_hidden'               => (bool) $product->is_hidden,
            ];
        });

        return [
            'products' => [
                'data'         => $products,
                'next_page'    => $paginator->hasMorePages() ? $paginator->currentPage() + 1 : null,
                'current_page' => $paginator->currentPage(),
            ],
            'total_count' => $onlyHidden ? Product::hidden()->count() : Product::visible()->count(),
            'categories'  => Category::all(['id', 'name']),
            'unitsList'   => \App\Models\Unit::pluck('name')->toArray(),
            'filters'     => [
                'search'       => $search,
                'category_id'  => $categoryId,
                'stock_filter' => $stockFilter,
            ],
        ];
    }

    public function index(Request $request)
    {
        return Inertia::render('products/Index', $this->buildProductsListing($request, false));
    }

    public function hiddenIndex(Request $request)
    {
        return Inertia::render('products/Hidden', $this->buildProductsListing($request, true));
    }

    public function toggleHidden(Product $product)
    {
        $product->is_hidden = !$product->is_hidden;
        $product->save();

        $msg = $product->is_hidden
            ? "تم إخفاء المنتج \"{$product->name}\" ونقله إلى صفحة المنتجات المخفية."
            : "تم إظهار المنتج \"{$product->name}\" وإعادته إلى قائمة المنتجات والـ POS والموردين.";

        return redirect()->back()->with('success', $msg);
    }

    public function generateBarcode()
    {
        return response()->json([
            'barcode' => Product::generateUniqueBarcode(),
        ]);
    }

    public function supplies(Product $product)
    {
        $baseQuery = DB::table('received_order_items as roi')
            ->join('received_orders as ro', 'ro.id', '=', 'roi.received_order_id')
            ->join('suppliers as s', 's.id', '=', 'ro.supplier_id')
            ->where('roi.product_id', $product->id);

        $agg = (clone $baseQuery)
            ->selectRaw('COUNT(*) as cnt, COALESCE(SUM(roi.quantity), 0) as total_qty, COALESCE(SUM(roi.total_price), 0) as total_amt')
            ->first();

        $latestRow = (clone $baseQuery)
            ->orderByDesc('ro.created_at')
            ->orderByDesc('ro.id')
            ->orderByDesc('roi.id')
            ->select(['s.name as supplier_name', 'roi.price as unit_price'])
            ->first();

        $paginator = (clone $baseQuery)
            ->orderByDesc('ro.created_at')
            ->orderByDesc('ro.id')
            ->orderByDesc('roi.id')
            ->select([
                'roi.id',
                'roi.received_order_id',
                'roi.quantity',
                'roi.price',
                'roi.total_price',
                'ro.supplier_id',
                'ro.payment_type',
                'ro.notes',
                'ro.created_at',
                's.name as supplier_name',
                's.phone as supplier_phone',
            ])
            ->simplePaginate(15);

        $supplies = collect($paginator->items())->map(fn ($r) => [
            'id'                => $r->id,
            'received_order_id' => $r->received_order_id,
            'supplier_id'       => $r->supplier_id,
            'supplier_name'     => $r->supplier_name,
            'supplier_phone'    => $r->supplier_phone ?? '',
            'quantity'          => floatval($r->quantity),
            'unit_price'        => floatval($r->price),
            'total_price'       => floatval($r->total_price),
            'payment_type'      => $r->payment_type ?? 'cash',
            'payment_label'     => ($r->payment_type ?? 'cash') === 'credit' ? 'آجل' : 'كاش',
            'notes'             => $r->notes ?? '',
            'date'              => $r->created_at
                ? \Carbon\Carbon::parse($r->created_at)->locale('ar')->translatedFormat('Y-m-d g:i a')
                : '—',
        ])->values();

        return response()->json([
            'product' => [
                'id'         => $product->id,
                'name'       => $product->name,
                'unit'       => $product->unit ?? '',
                'stock'      => floatval($product->stock),
                'cost_price' => floatval($product->cost_price),
                'price'      => floatval($product->price),
            ],
            'summary' => [
                'count'              => (int) ($agg->cnt ?? 0),
                'total_quantity'     => round(floatval($agg->total_qty ?? 0), 2),
                'total_amount'       => round(floatval($agg->total_amt ?? 0), 2),
                'last_supplier_name' => $latestRow->supplier_name ?? null,
                'last_unit_price'    => $latestRow ? floatval($latestRow->unit_price) : null,
            ],
            'supplies' => [
                'data'         => $supplies,
                'current_page' => $paginator->currentPage(),
                'next_page'    => $paginator->hasMorePages() ? $paginator->currentPage() + 1 : null,
            ],
        ]);
    }

    private function validateSellingPricesAboveCost(float $costPrice, array $prices): void
    {
        if ($costPrice <= 0) {
            return;
        }

        $labels = [
            'wholesale_price'       => 'سعر الجملة (الافتراضي)',
            'retail_price'          => 'سعر التجزئة',
            'super_wholesale_price' => 'جملة الجملة',
            'min_price'             => 'الحد الأدنى',
        ];

        $errors = [];
        foreach ($labels as $field => $label) {
            if (!array_key_exists($field, $prices) || $prices[$field] === null || $prices[$field] === '') {
                continue;
            }
            $val = floatval($prices[$field]);
            if ($val < $costPrice - 0.0001) {
                $loss = number_format($costPrice - $val, 2, '.', '');
                $costFmt = number_format($costPrice, 2, '.', '');
                $valFmt = number_format($val, 2, '.', '');
                $msg = "{$label} ({$valFmt} ج.م) أقل من سعر التكلفة ({$costFmt} ج.م) بخسارة {$loss} ج.م!";
                $errors[$field] = $msg;
                if ($field === 'wholesale_price') {
                    $errors['price'] = $msg;
                }
            }
        }

        if (!empty($errors)) {
            throw \Illuminate\Validation\ValidationException::withMessages($errors);
        }
    }

    public function store(Request $request){
        $normalizedBarcode = Product::normalizeBarcode($request->input('barcode'));
        $request->merge(['barcode' => $normalizedBarcode]);

        $nullableFields = ['retail_price', 'super_wholesale_price', 'min_price', 'wholesale_price', 'price'];
        foreach ($nullableFields as $field) {
            if ($request->input($field) === '') {
                $request->merge([$field => null]);
            }
        }

        $request->validate([
            'name'                    => 'required|string|max:255',
            'barcode'                 => ['nullable', 'string', 'max:100', Rule::unique('products', 'barcode')],
            'price'                   => 'required_without:wholesale_price|nullable|numeric|min:0',
            'wholesale_price'         => 'required_without:price|nullable|numeric|min:0',
            'retail_price'            => 'nullable|numeric|min:0',
            'super_wholesale_price'   => 'nullable|numeric|min:0',
            'min_price'               => 'nullable|numeric|min:0',
            'cost_price'              => 'nullable|numeric|min:0',
            'stock'                   => 'required|numeric',
            'unit'                    => 'required|exists:units,name',
            'number_of_items_in_unit' => 'required|integer|min:1',
            'category_id'             => 'required|exists:categories,id',
            'description'             => 'nullable|string',
            'image'                   => 'nullable',
        ], [
            'barcode.unique' => 'هذا الباركود مستخدم بالفعل لمنتج آخر!',
        ]);

        $wholesalePrice = floatval($request->input('wholesale_price') ?? $request->input('price') ?? 0);
        $costPrice = floatval($request->input('cost_price') ?? 0);

        if ($costPrice == 0) {
            session()->flash('error', 'سعر التكلفة يجب أن يكون أكبر من 0!');
            return redirect()->back();
        }

        $this->validateSellingPricesAboveCost($costPrice, [
            'wholesale_price'       => $wholesalePrice,
            'retail_price'          => $request->input('retail_price'),
            'super_wholesale_price' => $request->input('super_wholesale_price'),
            'min_price'             => $request->input('min_price'),
        ]);

        $product = Product::create([
            'name'                    => $request->name,
            'barcode'                 => $normalizedBarcode,
            'price'                   => $wholesalePrice,
            'wholesale_price'         => $wholesalePrice,
            'retail_price'            => $request->input('retail_price'),
            'super_wholesale_price'   => $request->input('super_wholesale_price'),
            'min_price'               => $request->input('min_price'),
            'cost_price'              => $costPrice,
            'stock'                   => $request->stock,
            'unit'                    => $request->unit,
            'number_of_items_in_unit' => $request->number_of_items_in_unit,
            'category_id'             => $request->category_id,
            'description'             => $request->description,
        ]);

        if ($request->hasFile('image')) {
            $product->addMediaFromRequest('image')->toMediaCollection('products');
        }

        session()->flash('success', 'تم إضافة المنتج بنجاح!');
        return redirect()->route('products');
    }

    public function update(Request $request, $id){
        $normalizedBarcode = Product::normalizeBarcode($request->input('barcode'));
        $request->merge(['barcode' => $normalizedBarcode]);

        $nullableFields = ['retail_price', 'super_wholesale_price', 'min_price', 'wholesale_price', 'price'];
        foreach ($nullableFields as $field) {
            if ($request->input($field) === '') {
                $request->merge([$field => null]);
            }
        }

        $request->validate([
            'name'                    => 'required|string|max:255',
            'barcode'                 => ['nullable', 'string', 'max:100', Rule::unique('products', 'barcode')->ignore($id)],
            'price'                   => 'required_without:wholesale_price|nullable|numeric|min:0',
            'wholesale_price'         => 'required_without:price|nullable|numeric|min:0',
            'retail_price'            => 'nullable|numeric|min:0',
            'super_wholesale_price'   => 'nullable|numeric|min:0',
            'min_price'               => 'nullable|numeric|min:0',
            'cost_price'              => 'nullable|numeric|min:0',
            'stock'                   => 'required|numeric',
            'unit'                    => 'required|exists:units,name',
            'number_of_items_in_unit' => 'required|integer|min:1',
            'category_id'             => 'required|exists:categories,id',
            'description'             => 'nullable|string',
            'image'                   => 'nullable',
        ], [
            'barcode.unique' => 'هذا الباركود مستخدم بالفعل لمنتج آخر!',
        ]);

        $wholesalePrice = floatval($request->input('wholesale_price') ?? $request->input('price') ?? 0);
        $costPrice = floatval($request->input('cost_price') ?? 0);

        $this->validateSellingPricesAboveCost($costPrice, [
            'wholesale_price'       => $wholesalePrice,
            'retail_price'          => $request->input('retail_price'),
            'super_wholesale_price' => $request->input('super_wholesale_price'),
            'min_price'             => $request->input('min_price'),
        ]);

        $product = Product::findOrFail($id);
        $product->update([
            'name'                    => $request->name,
            'barcode'                 => $normalizedBarcode ?: ($product->barcode ?: Product::generateUniqueBarcode($product->id)),
            'price'                   => $wholesalePrice,
            'wholesale_price'         => $wholesalePrice,
            'retail_price'            => $request->input('retail_price'),
            'super_wholesale_price'   => $request->input('super_wholesale_price'),
            'min_price'               => $request->input('min_price'),
            'cost_price'              => $costPrice,
            'stock'                   => $request->stock,
            'unit'                    => $request->unit,
            'number_of_items_in_unit' => $request->number_of_items_in_unit,
            'category_id'             => $request->category_id,
            'description'             => $request->description,
        ]);
        
        if ($request->hasFile('image')) {
            $product->clearMediaCollection('products');
            $product->addMediaFromRequest('image')->toMediaCollection('products');
        }
        
        session()->flash('success', 'تم تحديث المنتج بنجاح!');
        $params = array_filter([
            'search'      => $request->input('_search'),
            'category_id' => $request->input('_category_id'),
        ]);
        return redirect()->route('products', $params);
    }

    public function destroy($id){
        $product = Product::findOrFail($id);

        // Block deletion if the product exists in any sales order
        $inOrders = \Illuminate\Support\Facades\DB::table('products_orders')
            ->where('product_id', $id)->exists();
        if ($inOrders) {
            session()->flash('error', 'لا يمكن حذف هذا المنتج لأنه مرتبط بطلبات مبيعات مسجلة!');
            return redirect()->route('products');
        }

        // Block deletion if the product exists in any supplier received order
        $inReceivedOrders = \Illuminate\Support\Facades\DB::table('received_order_items')
            ->where('product_id', $id)->exists();
        if ($inReceivedOrders) {
            session()->flash('error', 'لا يمكن حذف هذا المنتج لأنه مرتبط بطلبات استلام من موردين!');
            return redirect()->route('products');
        }

        try {
            $product->clearMediaCollection('products');
            $product->delete();
            session()->flash('success', 'تم حذف المنتج بنجاح!');
        } catch (\Exception $e) {
            \Log::error("Failed to delete product {$id}: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء حذف المنتج: ' . $e->getMessage());
        }
        return redirect()->route('products');
    }

    public function import(Request $request)
    {
        $request->validate([
            'file' => 'required|file|max:5120',
        ]);

        $file = $request->file('file');
        $ext  = strtolower($file->getClientOriginalExtension());

        if (!in_array($ext, ['csv', 'xlsx', 'xls', 'txt'])) {
            session()->flash('error', 'امتداد الملف غير مدعوم. يرجى رفع ملف CSV أو Excel (xlsx/xls).');
            return redirect()->back();
        }

        try {
            set_time_limit(0);
            $import = new SimpleArrayImport();
            Excel::import($import, $file);
            $rows = $import->getData();
            if (empty($rows)) {
                session()->flash('error', 'الملف فارغ أو غير صالح!');
                return redirect()->back();
            }

            $header = array_shift($rows);
            $header = array_map(function($h) {
                return trim(preg_replace('/[\x00-\x1F\x7F-\x9F\xEF\xBB\xBF]/', '', $h ?? ''));
            }, $header);

            $map = [];
            foreach ($header as $index => $col) {
                $colLower = strtolower($col);
                if ($colLower === 'name' || $col === 'الاسم' || $col === 'اسم المنتج') {
                    $map['name'] = $index;
                } elseif ($colLower === 'price' || $col === 'السعر' || $col === 'سعر البيع') {
                    $map['price'] = $index;
                } elseif ($colLower === 'cost_price' || $col === 'سعر التكلفة' || $col === 'تكلفة' || $col === 'سعر الشراء') {
                    $map['cost_price'] = $index;
                } elseif ($colLower === 'category' || $col === 'التصنيف' || $col === 'القسم') {
                    $map['category'] = $index;
                } elseif ($colLower === 'stock' || $col === 'المخزون' || $col === 'الكمية') {
                    $map['stock'] = $index;
                } elseif ($colLower === 'unit' || $col === 'الوحدة') {
                    $map['unit'] = $index;
                } elseif ($colLower === 'number_of_items_in_unit' || $colLower === 'items_in_unit' || $col === 'القطع داخل الوحدة' || $col === 'عدد القطع') {
                    $map['number_of_items_in_unit'] = $index;
                } elseif ($colLower === 'description' || $col === 'الوصف' || $col === 'تفاصيل') {
                    $map['description'] = $index;
                } elseif ($colLower === 'barcode' || $col === 'الباركود' || $col === 'كود المنتج' || $col === 'باركود') {
                    $map['barcode'] = $index;
                }
            }

            if (!isset($map['name']) || !isset($map['price']) || !isset($map['category'])) {
                session()->flash('error', 'تنسيق الملف غير صحيح! يجب أن يحتوي الملف على الأعمدة المطلوبة: "name", "price", "category" (أو بالعربية: "الاسم"، "السعر"، "التصنيف").');
                return redirect()->back();
            }

            $imported = 0;
            $skipped  = 0;
            $seenBarcodes = array_flip(
                Product::whereNotNull('barcode')->pluck('barcode')->all()
            );

            \Illuminate\Support\Facades\DB::beginTransaction();
            foreach ($rows as $row) {
                if (empty($row) || !isset($row[$map['name']]) || !isset($row[$map['price']]) || !isset($row[$map['category']])) {
                    $skipped++;
                    continue;
                }

                $name         = trim($row[$map['name']] ?? '');
                $priceInput   = trim($row[$map['price']] ?? '');
                $price        = floatval($priceInput);
                $categoryName = trim($row[$map['category']] ?? '');

                if (!$name || !$priceInput || !$categoryName) {
                    $skipped++;
                    continue;
                }

                $rawBarcode = isset($map['barcode']) && isset($row[$map['barcode']]) ? (string) $row[$map['barcode']] : null;
                $barcode = Product::normalizeBarcode($rawBarcode);
                if ($barcode !== null && isset($seenBarcodes[$barcode])) {
                    $skipped++;
                    continue;
                }

                $costPrice      = isset($map['cost_price']) && isset($row[$map['cost_price']]) ? floatval(trim($row[$map['cost_price']] ?? '0')) : 0;
                $stock          = isset($map['stock']) && isset($row[$map['stock']]) ? floatval(trim($row[$map['stock']] ?? '0')) : 0;
                $unit           = isset($map['unit']) && isset($row[$map['unit']]) ? trim($row[$map['unit']] ?? '') : 'علبة';
                $validUnits = \App\Models\Unit::pluck('name')->toArray();
                if (!in_array($unit, $validUnits)) { $unit = 'علبة'; }
                $numberOfItems  = isset($map['number_of_items_in_unit']) && isset($row[$map['number_of_items_in_unit']]) ? floatval(trim($row[$map['number_of_items_in_unit']] ?? '1')) : 1;
                $description    = isset($map['description']) && isset($row[$map['description']]) ? trim($row[$map['description']] ?? '') : null;

                $category = Category::firstOrCreate(['name' => $categoryName]);

                $createdProduct = Product::create([
                    'name'                   => $name,
                    'barcode'                => $barcode,
                    'price'                  => $price,
                    'cost_price'             => $costPrice,
                    'stock'                  => $stock,
                    'unit'                   => $unit,
                    'number_of_items_in_unit'=> $numberOfItems,
                    'category_id'            => $category->id,
                    'description'            => $description,
                ]);

                if ($createdProduct->barcode) {
                    $seenBarcodes[$createdProduct->barcode] = true;
                }

                $imported++;
            }
            \Illuminate\Support\Facades\DB::commit();
            session()->flash('success', "تم استيراد {$imported} منتج بنجاح! تم تخطي {$skipped} منتجات بسبب بيانات غير مكتملة.");
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\DB::rollBack();
            \Log::error("Failed to import products: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء استيراد المنتجات: ' . $e->getMessage());
        }

        return redirect()->route('products');
    }

    public function export(Request $request)
    {
        $request->validate([
            'format'     => 'required|in:excel,pdf',
            'categories' => 'nullable|array',
            'categories.*' => 'exists:categories,id',
        ]);

        $format = $request->input('format');
        $categoryIds = $request->input('categories');

        // Excel/CSV Export
        if ($format === 'excel') {
            return Excel::download(new \App\Exports\ProductsExport($categoryIds), 'products.csv', \Maatwebsite\Excel\Excel::CSV);
        }

        // PDF Export
        $query = Product::visible()->with('category');
        if (!empty($categoryIds)) {
            $query->whereIn('category_id', $categoryIds);
        }
        $products = $query->get();
        $paperSize = 'A5';

        $pdf = \Mccarlosen\LaravelMpdf\Facades\LaravelMpdf::loadView('exports.products', ['products' => $products], [], [
            'format' => $paperSize,
            'default_font' => 'sans-serif',
            'mode' => 'utf-8',
        ]);

        return $pdf->download('products.pdf');
    }
}

