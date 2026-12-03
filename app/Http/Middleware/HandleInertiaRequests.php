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
            } elseif (file_exists(public_path('images/receipt-logo.png'))) {
                // Default static logo
                $staticPath = public_path('images/receipt-logo.png');
                $version = filemtime($staticPath);
                $mime = mime_content_type($staticPath) ?: 'image/png';
                $content = file_get_contents($staticPath);
                $receiptLogoBase64 = 'data:' . $mime . ';base64,' . base64_encode($content);
                $receiptLogoUrl = '/images/receipt-logo.png?v=' . $version;
            }

            $phone1         = \App\Models\Setting::where('key', 'phone1')->value('value') ?? '';
            $phone2         = \App\Models\Setting::where('key', 'phone2')->value('value') ?? '';
            return [
                'receipt_name'        => $receiptName,
                'receipt_logo_url'    => $receiptLogoUrl,
                'receipt_logo_base64' => $receiptLogoBase64,

                'phone1'              => $phone1,
                'phone2'              => $phone2,
            ];
        } catch (\Exception $e) {
            return [
                'receipt_name'        => 'أبو الدهب',
                'receipt_logo_url'    => null,
                'receipt_logo_base64' => null,

                'phone1'              => '',
                'phone2'              => '',
            ];
        }
    }
}
