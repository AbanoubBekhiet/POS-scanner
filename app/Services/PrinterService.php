<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

class PrinterService
{
    /**
     * Fetch connected printers from NativePHP Electron or OS fallback.
     *
     * @return array{printers: array<int, array<string, mixed>>, source: string}
     */
    public function getConnectedPrinters(): array
    {
        $electronResult = $this->fetchFromElectron();
        if ($electronResult !== null) {
            return [
                'printers' => $electronResult,
                'source'   => 'electron',
            ];
        }

        $systemResult = $this->fetchFromSystem();
        if ($systemResult !== null) {
            return [
                'printers' => $systemResult,
                'source'   => 'system',
            ];
        }

        return [
            'printers' => [],
            'source'   => 'unavailable',
        ];
    }

    /**
     * Query NativePHP Electron internal HTTP server for Chromium/OS printers.
     */
    protected function fetchFromElectron(): ?array
    {
        $apiUrl = env('NATIVEPHP_API_URL') ?: config('nativephp-internal.api_url', 'http://127.0.0.1:4000/api/');
        $secret = (string) config('nativephp-internal.secret');

        if (empty($apiUrl)) {
            return null;
        }

        try {
            $response = Http::asJson()
                ->connectTimeout(2)
                ->timeout(5)
                ->withHeaders(['X-NativePHP-Secret' => $secret])
                ->get(rtrim($apiUrl, '/') . '/system/printers');

            if (!$response->successful()) {
                return null;
            }

            $rawPrinters = $response->json('printers', []);
            if (!is_array($rawPrinters)) {
                return [];
            }

            return $this->normalizePrinters($rawPrinters);
        } catch (\Throwable $e) {
            return null;
        }
    }

    /**
     * Fallback OS printer discovery when running outside the NativePHP Electron shell.
     */
    protected function fetchFromSystem(): ?array
    {
        if (!function_exists('exec')) {
            return null;
        }

        if (PHP_OS_FAMILY === 'Windows') {
            return $this->fetchWindowsPrinters();
        }

        if (in_array(PHP_OS_FAMILY, ['Linux', 'Darwin'], true)) {
            return $this->fetchCupsPrinters();
        }

        return null;
    }

    protected function fetchWindowsPrinters(): ?array
    {
        $output = [];
        $exitCode = 0;
        $psCommand = '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; @(Get-CimInstance -ClassName Win32_Printer | Select-Object Name,DriverName,PortName,PrinterStatus,Default) | ConvertTo-Json -Compress';
        @exec('powershell -NoProfile -NonInteractive -Command "' . $psCommand . '" 2>NUL', $output, $exitCode);

        if ($exitCode !== 0 || empty($output)) {
            return null;
        }

        $json = implode("\n", $output);
        $decoded = json_decode($json, true);
        if (!is_array($decoded)) {
            return null;
        }

        $mapped = [];
        foreach ($decoded as $item) {
            if (!is_array($item) || empty($item['Name'])) {
                continue;
            }
            $driver = trim((string) ($item['DriverName'] ?? ''));
            $port   = trim((string) ($item['PortName'] ?? ''));
            $desc   = implode(' • ', array_filter([$driver, $port]));

            $mapped[] = [
                'name'        => $item['Name'],
                'displayName' => $item['Name'],
                'description' => $desc,
                'isDefault'   => (bool) ($item['Default'] ?? false),
                'status'      => $item['PrinterStatus'] ?? null,
            ];
        }

        return $this->normalizePrinters($mapped);
    }

    protected function fetchCupsPrinters(): ?array
    {
        $output = [];
        $exitCode = 0;
        @exec('LC_ALL=C lpstat -p -d 2>/dev/null', $output, $exitCode);

        if ($exitCode !== 0) {
            return null;
        }

        $printers = [];
        $defaultPrinter = '';

        foreach ($output as $line) {
            $line = trim($line);
            if (preg_match('/^printer\s+(\S+)\s+/i', $line, $matches)) {
                $printers[$matches[1]] = [
                    'name'        => $matches[1],
                    'displayName' => str_replace('_', ' ', $matches[1]),
                    'description' => '',
                    'isDefault'   => false,
                ];
            } elseif (preg_match('/system default destination:\s*(\S+)/i', $line, $matches)) {
                $defaultPrinter = $matches[1];
            }
        }

        if ($defaultPrinter !== '' && isset($printers[$defaultPrinter])) {
            $printers[$defaultPrinter]['isDefault'] = true;
        }

        return $this->normalizePrinters(array_values($printers));
    }

    /**
     * Normalize and deduplicate raw printer entries by device name.
     *
     * @param  array<int, array<string, mixed>>  $rawPrinters
     * @return array<int, array<string, mixed>>
     */
    protected function normalizePrinters(array $rawPrinters): array
    {
        $normalized = [];
        $seen = [];

        foreach ($rawPrinters as $printer) {
            if (!is_array($printer)) {
                continue;
            }

            $name = trim((string) ($printer['name'] ?? ''));
            if ($name === '' || isset($seen[$name])) {
                continue;
            }
            $seen[$name] = true;

            $displayName = trim((string) ($printer['displayName'] ?? '')) ?: $name;
            $description = trim((string) ($printer['description'] ?? ''));
            $options     = is_array($printer['options'] ?? null) ? $printer['options'] : [];
            $isDefault   = (bool) ($printer['isDefault'] ?? (($options['printer-is-default'] ?? '') === 'true'));

            $normalized[] = [
                'name'         => $name,
                'display_name' => $displayName,
                'description'  => $description,
                'is_default'   => $isDefault,
                'status'       => $printer['status'] ?? null,
            ];
        }

        return $normalized;
    }
}
