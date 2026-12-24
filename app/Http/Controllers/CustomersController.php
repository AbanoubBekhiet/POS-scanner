<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\User;
use App\Models\Profile;
use App\Models\Product;
use App\Models\Category;
use Inertia\Inertia;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use App\Imports\SimpleArrayImport;
use Maatwebsite\Excel\Facades\Excel;
use App\Exports\CustomersExport;

class CustomersController extends Controller
{
    public static function getReportMeta(string $balanceType = 'all'): array
    {
        return match ($balanceType) {
            'owe' => [
                'type' => 'owe',
                'title' => 'تقرير العملاء اللي عليهم فلوس',
                'filename' => 'customers-owe-report',
            ],
            'credit' => [
                'type' => 'credit',
                'title' => 'تقرير العملاء اللي ليهم فلوس',
                'filename' => 'customers-credit-report',
            ],
            default => [
                'type' => 'all',
                'title' => 'تقرير كل العملاء',
                'filename' => 'customers-report',
            ],
        };
    }

    public static function buildReportCustomers(string $balanceType = 'all')
    {
        $balances = \App\Models\CustomerTransaction::selectRaw('user_id, SUM(amount) as total_balance')
            ->groupBy('user_id')
            ->pluck('total_balance', 'user_id');

        $customers = User::where('role', 'customer')
            ->with('profile')
            ->orderBy('name')
            ->get()
            ->map(function ($user) use ($balances) {
                $user->balance = round(floatval($balances[$user->id] ?? 0), 2);
                return $user;
            });

        if ($balanceType === 'owe') {
            return $customers->filter(fn ($u) => $u->balance > 0)->sortByDesc('balance')->values();
        }

        if ($balanceType === 'credit') {
            return $customers->filter(fn ($u) => $u->balance < 0)->sortBy('balance')->values();
        }

        return $customers->values();
    }

    public function exportAccounts(Request $request)
    {
        $request->validate([
            'format' => 'required|in:pdf,excel',
            'balance_type' => 'nullable|in:all,owe,credit',
        ]);

        $format = (string) $request->input('format', 'pdf');
        $meta = self::getReportMeta((string) $request->input('balance_type', 'all'));

        if ($format === 'excel') {
            return Excel::download(new CustomersExport($meta['type']), $meta['filename'] . '.xlsx');
        }

        $customers = self::buildReportCustomers($meta['type']);
        $totalOnCustomers = round($customers->filter(fn ($c) => $c->balance > 0)->sum('balance'), 2);
        $totalForCustomers = round($customers->filter(fn ($c) => $c->balance < 0)->sum(fn ($c) => abs($c->balance)), 2);

        $pdf = \Mccarlosen\LaravelMpdf\Facades\LaravelMpdf::loadView('exports.customers', [
            'customers'         => $customers,
            'balanceType'       => $meta['type'],
            'reportTitle'       => $meta['title'],
            'totalOnCustomers'  => $totalOnCustomers,
            'totalForCustomers' => $totalForCustomers,
        ], [], [
            'format' => 'A4',
            'default_font' => 'sans-serif',
            'mode' => 'utf-8',
        ]);

        return $pdf->download($meta['filename'] . '.pdf');
    }
    public function index(Request $request)
    {
        $search = $request->input('search');
        
        $query = User::where('role', 'customer')->with(['profile', 'orders']);
        
        if ($search) {
            $query->where(function($q) use ($search) {
                $q->where('name', 'like', '%' . $search . '%')
                  ->orWhere('email', 'like', '%' . $search . '%')
                  ->orWhereHas('profile', function($pq) use ($search) {
                      $pq->where('phone_number', 'like', '%' . $search . '%')
                        ->orWhere('shop_name', 'like', '%' . $search . '%')
                        ->orWhere('address', 'like', '%' . $search . '%');
                  });
            });
        }
        
        $paginator = $query->latest()->simplePaginate(15);
        
        $customers = collect($paginator->items())->map(function($user) {
            return [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email ?? '—',
                'phone' => $user->profile?->phone_number ?? '—',
                'address' => $user->profile?->address ?? '—',
                'shop_name' => $user->profile?->shop_name ?? '—',
                'category_of_place' => $user->profile?->category_of_place ?? '—',
                'orders_count' => $user->orders->count(),
                'total_spent' => number_format($user->orders->sum('total_price'), 2) . ' ج',
                'status' => 'active', // default status
                'joined' => $user->created_at ? $user->created_at->translatedFormat('F Y') : '—',
            ];
        });

        return Inertia::render('customers/Index', [
            'customers' => [
                'data' => $customers,
                'next_page' => $paginator->hasMorePages() ? $paginator->currentPage() + 1 : null,
                'current_page' => $paginator->currentPage(),
            ],
            'filters' => ['search' => $search]
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|unique:users,email|max:255',
            'phone_number' => 'nullable|string|max:255',
            'address' => 'nullable|string|max:255',
            'shop_name' => 'nullable|string|max:255',
            'category_of_place' => 'nullable|string|max:255',
        ]);

        DB::beginTransaction();
        try {
            $user = User::create([
                'name'  => $request->name,
                'email' => $request->email,
                'role'  => 'customer',
            ]);

            Profile::create([
                'user_id' => $user->id,
                'phone_number' => $request->phone_number ?? '',
                'address' => $request->address ?? '',
                'shop_name' => $request->shop_name ?? '',
                'category_of_place' => $request->category_of_place ?? '',
            ]);

            DB::commit();
            session()->flash('success', 'تم إضافة العميل بنجاح!');
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error("Failed to add customer: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء إضافة العميل: ' . $e->getMessage());
        }

        return redirect()->route('customers');
    }

    public function update(Request $request, $id)
    {
        $user = User::findOrFail($id);
        
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|unique:users,email,' . $user->id . '|max:255',
            'phone_number' => 'nullable|string|max:255',
            'address' => 'nullable|string|max:255',
            'shop_name' => 'nullable|string|max:255',
            'category_of_place' => 'nullable|string|max:255',
        ]);

        DB::beginTransaction();
        try {
            $user->update([
                'name' => $request->name,
                'email' => $request->email,
            ]);

            $profile = Profile::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'phone_number' => $request->phone_number ?? '',
                    'address' => $request->address ?? '',
                    'shop_name' => $request->shop_name ?? '',
                    'category_of_place' => $request->category_of_place ?? '',
                ]
            );

            DB::commit();
            session()->flash('success', 'تم تحديث بيانات العميل بنجاح!');
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error("Failed to update customer {$id}: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء تحديث بيانات العميل: ' . $e->getMessage());
        }

        return redirect()->route('customers');
    }

    public function destroy($id)
    {
        $user = User::findOrFail($id);
        try {
            // Check if user has orders
            if ($user->orders()->exists()) {
                session()->flash('error', 'لا يمكن حذف هذا العميل لوجود طلبات مسجلة باسمه!');
                return redirect()->route('customers');
            }
            
            $user->delete();
            session()->flash('success', 'تم حذف العميل بنجاح!');
        } catch (\Exception $e) {
            Log::error("Failed to delete customer {$id}: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء حذف العميل: ' . $e->getMessage());
        }

        return redirect()->route('customers');
    }

    public function customerOrders(Request $request, $id)
    {
        $user = User::with('profile')->findOrFail($id);

        $paginator = \App\Models\Order::with(['products', 'returns'])
            ->where('user_id', $id)
            ->orderByDesc('id')
            ->simplePaginate(15);

        $orders = collect($paginator->items())->map(function ($order) {
            $returnedMap = $order->returns->groupBy('product_id')->map(fn($r) => $r->sum('quantity'));
            return [
                'id'            => (string) $order->id,
                'raw_id'        => $order->id,
                'items'         => $order->products->count(),
                'total'         => number_format(floatval($order->total_price), 2) . ' ج.م',
                'discount'      => floatval($order->discount ?? 0),
                'net_total'     => number_format(max(0, floatval($order->total_price) - floatval($order->discount ?? 0)), 2) . ' ج.م',
                'return_status' => $order->return_status,
                'payment_type'  => $order->payment_type ?? 'كاش',
                'profit'        => floatval($order->profit ?? 0),
                'date'          => $order->created_at ? $order->created_at->locale('ar')->translatedFormat('Y-m-d g:i a') : '—',
                'products'      => $order->products->map(function ($product) use ($returnedMap) {
                    $orderedQty  = $product->pivot->quantity;
                    $returnedQty = $returnedMap->get($product->id, 0);
                    return [
                        'id'           => $product->id,
                        'name'         => $product->name,
                        'unit'         => $product->unit ?? '',
                        'quantity'     => $orderedQty,
                        'price'        => floatval($product->pivot->price),
                        'total_price'  => floatval($product->pivot->total_price),
                        'returned_qty' => $returnedQty,
                        'available_qty'=> max(0, $orderedQty - $returnedQty),
                    ];
                })->values()->toArray(),
                'returns'       => $order->returns->map(fn($r) => [
                    'product_name'  => $r->product?->name ?? '—',
                    'quantity'      => $r->quantity,
                    'refund_amount' => floatval($r->refund_amount),
                    'reason'        => $r->reason,
                    'date'          => $r->created_at?->format('d M Y'),
                ])->values()->toArray(),
            ];
        });

        $stats = $this->buildCustomerStats($id);

        return Inertia::render('customers/CustomerOrders', [
            'customer' => [
                'id'       => $user->id,
                'name'     => $user->name,
                'phone'    => $user->profile?->phone_number ?? '—',
                'address'  => $user->profile?->address ?? '—',
                'shop_name'=> $user->profile?->shop_name ?? '—',
            ],
            'orders' => [
                'data'         => $orders,
                'next_page'    => $paginator->hasMorePages() ? $paginator->currentPage() + 1 : null,
                'current_page' => $paginator->currentPage(),
            ],
            'stats' => $stats,
        ]);
    }

    /** AJAX: Return stats for a custom date range for a specific customer. */
    public function customerStatsRange(Request $request, $id)
    {
        User::findOrFail($id);
        $request->validate([
            'from' => 'required|date',
            'to'   => 'required|date|after_or_equal:from',
        ]);
        return response()->json($this->buildCustomerStats($id, $request->from, $request->to));
    }

    /** Build today / month / total / (optional) range stats for one customer. */
    private function buildCustomerStats(int $id, $from = null, $to = null): array
    {
        $fmt = fn($v) => number_format((float)$v, 2) . ' ج.م';

        $salesQ = fn($s, $e) => (float) \App\Models\Order::where('user_id', $id)
            ->whereBetween('created_at', [\Carbon\Carbon::parse($s)->startOfDay(), \Carbon\Carbon::parse($e)->endOfDay()])
            ->selectRaw('SUM(total_price - COALESCE(discount,0)) as s')->value('s');

        $discountQ = fn($s, $e) => (float) \App\Models\Order::where('user_id', $id)
            ->whereBetween('created_at', [\Carbon\Carbon::parse($s)->startOfDay(), \Carbon\Carbon::parse($e)->endOfDay()])
            ->selectRaw('SUM(COALESCE(discount,0)) as d')->value('d');

        $ordersQ = fn($s, $e) => \App\Models\Order::where('user_id', $id)
            ->whereBetween('created_at', [\Carbon\Carbon::parse($s)->startOfDay(), \Carbon\Carbon::parse($e)->endOfDay()])
            ->count();

        $profitQ = function ($s, $e) use ($id) {
            $gross = (float) DB::table('products_orders')
                ->join('orders', 'orders.id', '=', 'products_orders.order_id')
                ->join('products', 'products.id', '=', 'products_orders.product_id')
                ->where('orders.user_id', $id)
                ->whereBetween('orders.created_at', [\Carbon\Carbon::parse($s)->startOfDay(), \Carbon\Carbon::parse($e)->endOfDay()])
                ->selectRaw('SUM((products_orders.price - products.cost_price) * products_orders.quantity) as p')->value('p');
            $returned = (float) DB::table('order_returns')
                ->join('orders', 'orders.id', '=', 'order_returns.order_id')
                ->join('products_orders', fn($j) => $j
                    ->on('products_orders.order_id', '=', 'order_returns.order_id')
                    ->on('products_orders.product_id', '=', 'order_returns.product_id'))
                ->join('products', 'products.id', '=', 'order_returns.product_id')
                ->where('orders.user_id', $id)
                ->whereBetween('orders.created_at', [\Carbon\Carbon::parse($s)->startOfDay(), \Carbon\Carbon::parse($e)->endOfDay()])
                ->selectRaw('SUM((products_orders.price - products.cost_price) * order_returns.quantity) as rp')->value('rp');
            return $gross - $returned;
        };

        $result = [
            'total' => [
                'orders_count'   => \App\Models\Order::where('user_id', $id)->count(),
                'total_sales'    => $fmt(\App\Models\Order::where('user_id', $id)->selectRaw('SUM(total_price - COALESCE(discount,0)) as s')->value('s') ?? 0),
                'total_discount' => $fmt(\App\Models\Order::where('user_id', $id)->selectRaw('SUM(COALESCE(discount,0)) as d')->value('d') ?? 0),
                'total_profit'   => $fmt($profitQ('2000-01-01', now()->endOfDay()->toDateTimeString())),
            ],
            'today' => [
                'sales'    => $fmt($salesQ(today(), today())),
                'profit'   => $fmt($profitQ(today(), today())),
                'orders'   => $ordersQ(today(), today()),
                'discount' => $fmt($discountQ(today(), today())),
            ],
            'month' => [
                'sales'    => $fmt($salesQ(now()->startOfMonth(), now()->endOfMonth())),
                'profit'   => $fmt($profitQ(now()->startOfMonth(), now()->endOfMonth())),
                'orders'   => $ordersQ(now()->startOfMonth(), now()->endOfMonth()),
                'discount' => $fmt($discountQ(now()->startOfMonth(), now()->endOfMonth())),
            ],
        ];

        if ($from && $to) {
            $result['range'] = [
                'sales'    => $fmt($salesQ($from, $to)),
                'profit'   => $fmt($profitQ($from, $to)),
                'orders'   => $ordersQ($from, $to),
                'discount' => $fmt($discountQ($from, $to)),
                'from'     => $from,
                'to'       => $to,
            ];
        }

        return $result;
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
            // Remove time limit — large files can take longer than 30s
            set_time_limit(0);

            $import = new SimpleArrayImport();
            Excel::import($import, $file);
            $rows = $import->getData();
            if (empty($rows)) {
                session()->flash('error', 'ملف الاستيراد فارغ أو غير صالح!');
                return redirect()->back();
            }

            // Read header row
            $header = array_shift($rows);

            // Clean headers (remove BOM or spaces)
            $header = array_map(function($h) {
                return trim(preg_replace('/[\x00-\x1F\x7F-\x9F\xEF\xBB\xBF]/', '', $h));
            }, $header);

            $map = [];
            foreach ($header as $index => $col) {
                $colLower = strtolower($col);
                if ($colLower === 'name' || $col === 'الاسم') {
                    $map['name'] = $index;
                } elseif ($colLower === 'shop_name' || $col === 'المحل' || $col === 'اسم المحل') {
                    $map['shop_name'] = $index;
                } elseif ($colLower === 'email' || $col === 'البريد الالكتروني' || $col === 'البريد') {
                    $map['email'] = $index;
                } elseif ($colLower === 'phone' || $colLower === 'phone_number' || $col === 'الهاتف' || $col === 'رقم الهاتف') {
                    $map['phone_number'] = $index;
                } elseif ($colLower === 'address' || $col === 'العنوان') {
                    $map['address'] = $index;
                } elseif ($colLower === 'category' || $colLower === 'category_of_place' || $col === 'تصنيف المحل' || $col === 'الفئة') {
                    $map['category_of_place'] = $index;
                }
            }

            // Validate headers: name is required
            if (!isset($map['name'])) {
                session()->flash('error', 'تنسيق الملف غير صحيح! يجب أن يحتوي الملف على عمود رئيسي باسم "الاسم".');
                return redirect()->back();
            }

            $imported = 0;
            $skipped  = 0;

            DB::beginTransaction();
            foreach ($rows as $row) {
                if (empty($row) || !isset($row[$map['name']])) {
                    $skipped++;
                    continue;
                }

                $name     = trim($row[$map['name']]);
                $shopName = isset($map['shop_name']) && isset($row[$map['shop_name']]) ? trim($row[$map['shop_name']]) : null;

                if (!$name) {
                    $skipped++;
                    continue;
                }

                $email           = isset($map['email'])           ? (trim($row[$map['email']] ?? '') ?: null)           : null;
                $phone           = isset($map['phone_number'])    ? (trim($row[$map['phone_number']] ?? '') ?: null)    : null;
                $address         = isset($map['address'])         ? (trim($row[$map['address']] ?? '') ?: null)         : null;
                $categoryOfPlace = isset($map['category_of_place']) ? (trim($row[$map['category_of_place']] ?? '') ?: null) : null;

                // Skip duplicate emails
                if ($email && User::where('email', $email)->exists()) {
                    $email = null;
                }

                // No password needed — customers never log in
                $userId = DB::table('users')->insertGetId([
                    'name'       => $name,
                    'email'      => $email,
                    'role'       => 'customer',
                    'password'   => null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                Profile::create([
                    'user_id'           => $userId,
                    'phone_number'      => $phone,
                    'address'           => $address,
                    'shop_name'         => $shopName,
                    'category_of_place' => $categoryOfPlace,
                ]);

                $imported++;
            }
            DB::commit();
            session()->flash('success', "تم استيراد {$imported} عميل بنجاح! تم تخطي {$skipped} عملاء بسبب بيانات غير مكتملة.");
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error("Failed to import customers: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء استيراد العملاء: ' . $e->getMessage());
        }

        return redirect()->route('customers');
    }

    public function accountsIndex(Request $request)
    {
        $search = $request->input('search');

        $balances = \App\Models\CustomerTransaction::selectRaw('user_id, SUM(amount) as balance')
            ->groupBy('user_id')
            ->get();

        $totalDebtsOnCustomers = 0; // الفلوس اللي على العملاء
        $totalDebtsForCustomers = 0; // الفلوس اللي للعملاء
        $customersWithDebt = 0;

        foreach ($balances as $b) {
            $bal = floatval($b->balance);
            if ($bal > 0) {
                $totalDebtsOnCustomers += $bal;
                $customersWithDebt++;
            } elseif ($bal < 0) {
                $totalDebtsForCustomers += abs($bal);
            }
        }

        $globalStats = [
            'total_customers'           => User::where('role', 'customer')->count(),
            'total_debts_on_customers'  => round($totalDebtsOnCustomers, 2),
            'total_debts_for_customers' => round($totalDebtsForCustomers, 2),
            'customers_with_debt'       => $customersWithDebt,
        ];

        // Paginated customer list (ordered by updated_at descending)
        $query = User::where('role', 'customer')
            ->select('users.*')
            ->with(['profile', 'transactions']);

        if ($search) {
            $query->where(function($q) use ($search) {
                $q->where('name', 'like', '%' . $search . '%')
                  ->orWhereHas('profile', function($pq) use ($search) {
                      $pq->where('phone_number', 'like', '%' . $search . '%')
                        ->orWhere('shop_name', 'like', '%' . $search . '%');
                  });
            });
        }

        $paginator = $query->orderByDesc('users.updated_at')->orderByDesc('users.id')->simplePaginate(20);

        $customers = collect($paginator->items())->map(function($user) {
            $balance = $user->transactions->sum('amount'); // positive = owes money

            return [
                'id'        => $user->id,
                'name'      => $user->name,
                'phone'     => $user->profile?->phone_number ?? '—',
                'shop_name' => $user->profile?->shop_name ?? '—',
                'address'   => $user->profile?->address ?? '—',
                'balance'   => round($balance, 2),
            ];
        });

        return Inertia::render('customers/Accounts', [
            'customers' => [
                'data'         => $customers,
                'next_page'    => $paginator->hasMorePages() ? $paginator->currentPage() + 1 : null,
                'current_page' => $paginator->currentPage(),
            ],
            'globalStats' => $globalStats,
            'filters'     => ['search' => $search],
        ]);
    }

    /**
     * Full page showing transaction history for a specific customer.
     */
    public function accountDetails(Request $request, $id)
    {
        $user = User::with('profile')->findOrFail($id);

        $paginator = \App\Models\CustomerTransaction::where('user_id', $id)
            ->latest()
            ->simplePaginate(20);

        $transactions = collect($paginator->items())->map(function ($t) {
            return [
                'id'          => $t->id,
                'amount'      => round(floatval($t->amount), 2),
                'description' => $t->description ?? '',
                'order_id'    => $t->order_id,
                'date'        => $t->created_at ? $t->created_at->locale('ar')->translatedFormat('Y-m-d g:i a') : '—',
            ];
        });

        // Compute global totals from DB
        $aggregates = \App\Models\CustomerTransaction::where('user_id', $id)
            ->selectRaw('
                SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) as total_debts,
                SUM(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END) as total_payments
            ')->first();

        $totalDebts    = floatval($aggregates->total_debts ?? 0);
        $totalPayments = floatval($aggregates->total_payments ?? 0);
        $balance       = $totalDebts - $totalPayments;

        return Inertia::render('customers/AccountDetails', [
            'customer' => [
                'id'        => $user->id,
                'name'      => $user->name,
                'phone'     => $user->profile?->phone_number ?? '—',
                'shop_name' => $user->profile?->shop_name ?? '—',
                'address'   => $user->profile?->address ?? '—',
            ],
            'transactions' => [
                'data'         => $transactions,
                'next_page'    => $paginator->hasMorePages() ? $paginator->currentPage() + 1 : null,
                'current_page' => $paginator->currentPage(),
            ],
            'balance'       => round($balance, 2),
            'total_debts'   => round($totalDebts, 2),
            'total_payments'=> round($totalPayments, 2),
        ]);
    }

    public function addTransaction(Request $request, $id)
    {
        $request->validate([
            'amount'      => 'required|numeric|not_in:0',
            'description' => 'nullable|string|max:500',
        ]);

        User::findOrFail($id);

        try {
            $isPayment = floatval($request->amount) < 0;

            \App\Models\CustomerTransaction::create([
                'user_id'     => $id,
                'order_id'    => null,
                'amount'      => $request->amount,
                'description' => $request->description ?? ($isPayment ? 'تسجيل دفع يدوي' : 'إضافة مبلغ يدوي'),
            ]);

            $absAmount = abs($request->amount);
            $label = $isPayment ? 'دفع' : 'إضافة مبلغ';

            session()->flash('success', "تم تسجيل {$label} بقيمة " . number_format($absAmount, 2) . " ج.م بنجاح");
        } catch (\Exception $e) {
            Log::error("Failed to add transaction for customer {$id}: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء تسجيل المعاملة');
        }

        return redirect()->route('customers.account', $id);
    }
}
