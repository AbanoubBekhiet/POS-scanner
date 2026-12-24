<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use App\Models\User;
use App\Services\PrinterService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class SettingsController extends Controller
{
    public function index(PrinterService $printerService)
    {
        $receiptBanner  = Setting::getWhenMissing('receipt_banner', 'معرض الباشا');
        $receiptName    = Setting::get('receipt_name', 'أبو الدهب');
        $receiptLogoVal = Setting::get('receipt_logo');
        $disk           = \Illuminate\Support\Facades\Storage::disk('public');

        $receiptLogoUrl = null;
        $receiptLogoBase64 = null;
        $isStaticLogo = false;

        if ($receiptLogoVal === 'none') {
            // User explicitly removed the logo
            $receiptLogoUrl = null;
            $receiptLogoBase64 = null;
        } elseif ($receiptLogoVal && $disk->exists($receiptLogoVal)) {
            // User uploaded a custom logo
            $version = $disk->lastModified($receiptLogoVal);
            $receiptLogoUrl = route('settings.logo') . '?v=' . $version;
            $mime = $disk->mimeType($receiptLogoVal);
            $content = $disk->get($receiptLogoVal);
            $receiptLogoBase64 = 'data:' . $mime . ';base64,' . base64_encode($content);
        } elseif (file_exists(public_path('images/brand-logo.jpg'))) {
            // Default permanent static logo (Abu El-Dahab Tech)
            $staticPath = public_path('images/brand-logo.jpg');
            $version = filemtime($staticPath);
            $mime = mime_content_type($staticPath) ?: 'image/jpeg';
            $content = file_get_contents($staticPath);
            $receiptLogoBase64 = 'data:' . $mime . ';base64,' . base64_encode($content);
            $receiptLogoUrl = '/images/brand-logo.jpg?v=' . $version;
            $isStaticLogo = true;
        }

        $phone1            = Setting::get('phone1', '');
        $phone2            = Setting::get('phone2', '');
        $customers         = User::where('role', 'customer')
            ->orderBy('name')
            ->get(['id', 'name']);

        $savedDefaultId    = Setting::get('default_customer_id');
        $defaultCustomerId = ($savedDefaultId !== null && $savedDefaultId !== '' && $customers->contains('id', (int) $savedDefaultId))
            ? (int) $savedDefaultId
            : ($customers->firstWhere('name', 'بيع يومي')?->id ?? $customers->first()?->id);

        $printerData            = $printerService->getConnectedPrinters();
        $defaultBarcodePrinter  = Setting::get('default_barcode_printer', '');
        $defaultReceiptPrinter  = Setting::get('default_receipt_printer', '');

        $receiptPaperSize = Setting::normalizeReceiptPaperSize(Setting::get('receipt_paper_size', 'A5'));
        $barcodePaperSize = Setting::normalizeBarcodePaperSize(Setting::get('barcode_paper_size', '80mm'));

        $posDefaultPaymentType = Setting::get('pos_default_payment_type', 'آجل');
        if (!in_array($posDefaultPaymentType, ['كاش', 'آجل'], true)) {
            $posDefaultPaymentType = 'آجل';
        }
        $posDefaultPriceTier = Setting::get('pos_default_price_tier', 'wholesale');
        if (!in_array($posDefaultPriceTier, ['wholesale', 'super_wholesale', 'retail'], true)) {
            $posDefaultPriceTier = 'wholesale';
        }
        $posShowProfit = Setting::get('pos_show_profit', '0') === '1';
        $posAutoPrint  = Setting::get('pos_auto_print', '0') === '1';
        $posShiftsEnabled = Setting::get('pos_shifts_enabled', '1') === '1';

        return Inertia::render('settings/Index', [
            'customers'      => $customers,
            'printers'       => $printerData['printers'],
            'printersSource' => $printerData['source'],
            'settings'       => [
                'receipt_banner'           => $receiptBanner,
                'receipt_name'             => $receiptName,
                'receipt_logo_url'         => $receiptLogoUrl,
                'receipt_logo_base64'      => $receiptLogoBase64,
                'is_static_logo'           => $isStaticLogo,

                'phone1'                   => $phone1,
                'phone2'                   => $phone2,
                'default_customer_id'      => $defaultCustomerId ? (int) $defaultCustomerId : null,
                'default_barcode_printer'  => $defaultBarcodePrinter,
                'default_receipt_printer'  => $defaultReceiptPrinter,
                'receipt_paper_size'       => $receiptPaperSize,
                'barcode_paper_size'       => $barcodePaperSize,
                'pos_default_payment_type' => $posDefaultPaymentType,
                'pos_default_price_tier'   => $posDefaultPriceTier,
                'pos_show_profit'          => $posShowProfit,
                'pos_auto_print'           => $posAutoPrint,
                'pos_shifts_enabled'       => $posShiftsEnabled,
            ],
        ]);
    }

    public function printers(PrinterService $printerService)
    {
        return response()->json($printerService->getConnectedPrinters());
    }

    public function update(Request $request)
    {
        $request->validate([
            'receipt_banner'          => 'nullable|string|max:255',
            'receipt_name'            => 'required|string|max:255',
            'receipt_logo'            => 'nullable|file|mimes:png,jpg,jpeg,gif,svg,webp|max:10240',

            'phone1'                  => 'nullable|string|max:30',
            'phone2'                  => 'nullable|string|max:30',
            'default_customer_id'     => [
                'required',
                'integer',
                Rule::exists('users', 'id')->where(fn($q) => $q->where('role', 'customer')),
            ],
            'default_barcode_printer' => 'nullable|string|max:255',
            'default_receipt_printer' => 'nullable|string|max:255',
            'receipt_paper_size'       => 'nullable|string|in:A4,A5,80mm',
            'barcode_paper_size'       => 'nullable|string|in:80mm,50x30mm,40x30mm,A5,A4',
            'pos_default_payment_type' => 'nullable|in:كاش,آجل',
            'pos_default_price_tier'   => 'nullable|in:wholesale,retail,super_wholesale',
            'pos_show_profit'          => 'nullable|boolean',
            'pos_auto_print'           => 'nullable|boolean',
            'pos_shifts_enabled'       => 'nullable|boolean',
        ], [
            'receipt_logo.max'             => 'حجم الشعار يجب ألا يتجاوز 10 ميجابايت',
            'receipt_logo.mimes'           => 'صيغة الشعار يجب أن تكون صورة (PNG, JPG, JPEG, WEBP, GIF, SVG)',
            'default_customer_id.required' => 'يرجى اختيار العميل الافتراضي',
            'default_customer_id.exists'   => 'العميل الافتراضي المختار غير صالح',
            'receipt_paper_size.in'        => 'مقاس ورق الفواتير يجب أن يكون A4 أو A5 أو 80mm',
            'barcode_paper_size.in'        => 'مقاس ورق الباركود المختار غير صالح',
        ]);

        Setting::set('receipt_banner', trim((string) $request->input('receipt_banner', '')));
        Setting::set('receipt_name', $request->receipt_name);

        Setting::set('phone1', $request->phone1 ?? '');
        Setting::set('phone2', $request->phone2 ?? '');
        Setting::set('default_customer_id', (string) $request->input('default_customer_id'));
        Setting::set('default_barcode_printer', trim((string) $request->input('default_barcode_printer', '')));
        Setting::set('default_receipt_printer', trim((string) $request->input('default_receipt_printer', '')));
        Setting::set('receipt_paper_size', Setting::normalizeReceiptPaperSize($request->input('receipt_paper_size')));
        Setting::set('barcode_paper_size', Setting::normalizeBarcodePaperSize($request->input('barcode_paper_size')));

        if ($request->has('pos_default_payment_type') && $request->input('pos_default_payment_type')) {
            Setting::set('pos_default_payment_type', (string) $request->input('pos_default_payment_type'));
        }
        if ($request->has('pos_default_price_tier') && $request->input('pos_default_price_tier')) {
            Setting::set('pos_default_price_tier', (string) $request->input('pos_default_price_tier'));
        }
        if ($request->has('pos_show_profit')) {
            Setting::set('pos_show_profit', $request->boolean('pos_show_profit') ? '1' : '0');
        }
        if ($request->has('pos_auto_print')) {
            Setting::set('pos_auto_print', $request->boolean('pos_auto_print') ? '1' : '0');
        }
        if ($request->has('pos_shifts_enabled')) {
            Setting::set('pos_shifts_enabled', $request->boolean('pos_shifts_enabled') ? '1' : '0');
        }

        // If no active cart items exist, clear pinned session customer so the new default applies immediately in POS
        if (auth()->id() && !\App\Models\Cart::where('user_id', auth()->id())->exists()) {
            session()->forget('pos_active_customer_id');
        }

        if ($request->hasFile('receipt_logo')) {
            // Delete old logo file
            $oldLogo = Setting::get('receipt_logo');
            if ($oldLogo && $oldLogo !== 'none' && Storage::disk('public')->exists($oldLogo)) {
                Storage::disk('public')->delete($oldLogo);
            }
            $path = $request->file('receipt_logo')->store('settings', 'public');
            Setting::set('receipt_logo', $path);
        } elseif ($request->input('reset_default_logo') == '1') {
            // Reset to default static logo
            $oldLogo = Setting::get('receipt_logo');
            if ($oldLogo && $oldLogo !== 'none' && Storage::disk('public')->exists($oldLogo)) {
                Storage::disk('public')->delete($oldLogo);
            }
            Setting::set('receipt_logo', '');
        } elseif ($request->input('remove_logo') == '1') {
            // Explicitly remove logo
            $oldLogo = Setting::get('receipt_logo');
            if ($oldLogo && $oldLogo !== 'none' && Storage::disk('public')->exists($oldLogo)) {
                Storage::disk('public')->delete($oldLogo);
            }
            Setting::set('receipt_logo', 'none');
        }

        return redirect()->route('settings')->with('success', 'تم حفظ الإعدادات بنجاح');
    }

    public function resetProductsQuantities()
    {
        try {
            \App\Models\Product::query()->update(['stock' => 0]);
            return redirect()->back()->with('success', 'تم تصفير كميات جميع المنتجات بنجاح');
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error("Failed to reset products quantities: " . $e->getMessage());
            return redirect()->back()->with('error', 'حدث خطأ أثناء تصفير الكميات');
        }
    }
}
