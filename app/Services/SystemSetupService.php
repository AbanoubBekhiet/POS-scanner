<?php

namespace App\Services;

class SystemSetupService
{
    /**
     * Get available logical drives on a Windows system.
     */
    public function getAvailableDrives(): array
    {
        $drives = [];
        if (strtoupper(substr(PHP_OS, 0, 3)) === 'WIN') {
            exec('wmic logicaldisk get name', $output);
            foreach ($output as $line) {
                $line = trim($line);
                if (preg_match('/^[A-Z]:$/i', $line)) {
                    $drives[] = $line;
                }
            }
        } else {
            // Fallback for local dev on Linux/Mac
            $drives[] = '/tmp';
        }
        return array_values(array_filter($drives));
    }
}
