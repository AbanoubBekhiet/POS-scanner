<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'flash' => [
                'success'         => fn () => $request->session()->get('success'),
                'error'           => fn () => $request->session()->get('error'),
                'completed_order' => fn () => $request->session()->get('completed_order'),
                'resumed_cart'    => fn () => $request->session()->get('resumed_cart'),
            ],
            'auth' => [
                'user' => fn () => $request->user() ? [
                    'id'    => $request->user()->id,
                    'name'  => $request->user()->name,
                    'email' => $request->user()->email,
                    'phone' => $request->user()->phone,
                    'role'  => $request->user()->role,
                ] : null,
            ],
            'appSettings' => fn () => $this->getAppSettings(),
        ];
    }

    private function getAppSettings(): array
    {
        try {
            $receiptName    = \App\Models\Setting::where('key', 'receipt_name')->value('value') ?? 'أبو الدهب';
            $receiptLogoVal = \App\Models\Setting::where('key', 'receipt_logo')->value('value');

            $receiptLogoBase64 = null;
            $receiptLogoUrl = null;

            if ($receiptLogoVal === 'none') {
                // User explicitly removed logo
                $receiptLogoUrl = null;
                $receiptLogoBase64 = null;
            } elseif ($receiptLogoVal && \Illuminate\Support\Facades\Storage::disk('public')->exists($receiptLogoVal)) {
                $disk = \Illuminate\Support\Facades\Storage::disk('public');
                $version = $disk->lastModified($receiptLogoVal);
                $mime = $disk->mimeType($receiptLogoVal);
                $content = $disk->get($receiptLogoVal);
                $receiptLogoBase64 = 'data:' . $mime . ';base64,' . base64_encode($content);
                $receiptLogoUrl = route('settings.logo') . '?v=' . $version;
            } elseif (file_exists(public_path('images/brand-logo.jpg'))) {
                // Default static logo (Abu El-Dahab Tech)
                $staticPath = public_path('images/brand-logo.jpg');
                $version = filemtime($staticPath);
                $mime = mime_content_type($staticPath) ?: 'image/jpeg';
                $content = file_get_contents($staticPath);
                $receiptLogoBase64 = 'data:' . $mime . ';base64,' . base64_encode($content);
                $receiptLogoUrl = '/images/brand-logo.jpg?v=' . $version;
            }

            $receiptBanner         = \App\Models\Setting::getWhenMissing('receipt_banner', 'معرض الباشا');
            $phone1                = \App\Models\Setting::get('phone1', '');
            $phone2                = \App\Models\Setting::get('phone2', '');
            $defaultCustomerId     = \App\Models\Setting::get('default_customer_id');
            $defaultBarcodePrinter = (string) \App\Models\Setting::get('default_barcode_printer', '');
            $defaultReceiptPrinter = (string) \App\Models\Setting::get('default_receipt_printer', '');
            $receiptPaperSize      = \App\Models\Setting::normalizeReceiptPaperSize(\App\Models\Setting::get('receipt_paper_size', 'A5'));
            $barcodePaperSize      = \App\Models\Setting::normalizeBarcodePaperSize(\App\Models\Setting::get('barcode_paper_size', '80mm'));
            $posDefaultPaymentType = \App\Models\Setting::get('pos_default_payment_type', 'آجل');
            if (!in_array($posDefaultPaymentType, ['كاش', 'آجل'], true)) {
                $posDefaultPaymentType = 'آجل';
            }
            $posDefaultPriceTier = \App\Models\Setting::get('pos_default_price_tier', 'wholesale');
            if (!in_array($posDefaultPriceTier, ['wholesale', 'super_wholesale', 'retail'], true)) {
                $posDefaultPriceTier = 'wholesale';
            }
            $posShowProfit = \App\Models\Setting::get('pos_show_profit', '0') === '1';
            $posAutoPrint  = \App\Models\Setting::get('pos_auto_print', '0') === '1';
            $posShiftsEnabled = \App\Models\Setting::get('pos_shifts_enabled', '1') === '1';
            return [
                'receipt_banner'           => $receiptBanner,
                'receipt_name'             => $receiptName,
                'receipt_logo_url'         => $receiptLogoUrl,
                'receipt_logo_base64'      => $receiptLogoBase64,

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
            ];
        } catch (\Exception $e) {
            return [
                'receipt_banner'           => 'معرض الباشا',
                'receipt_name'             => 'أبو الدهب',
                'receipt_logo_url'         => null,
                'receipt_logo_base64'      => null,

                'phone1'                   => '',
                'phone2'                   => '',
                'default_customer_id'      => null,
                'default_barcode_printer'  => '',
                'default_receipt_printer'  => '',
                'receipt_paper_size'       => 'A5',
                'barcode_paper_size'       => '80mm',
                'pos_default_payment_type' => 'آجل',
                'pos_default_price_tier'   => 'wholesale',
                'pos_show_profit'          => false,
                'pos_auto_print'           => false,
                'pos_shifts_enabled'       => true,
            ];
        }
    }
}
