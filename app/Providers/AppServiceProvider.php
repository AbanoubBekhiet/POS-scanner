<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Resolve the install directory from base_path().
     * In NativePHP/Electron, base_path() looks like:
     *   D:\abu-eldahab\resources\app\...
     * We extract "D:\abu-eldahab" as the install directory.
     */
    private function resolveInstallDir(): ?string
    {
        $base = base_path();
        if (preg_match('/(.*?)[\/\\\\]resources/', $base, $matches)) {
            return $matches[1];
        }
        return null;
    }

    /**
     * Get the base path for DB & storage (install dir or fallback to base_path).
     */
    private function getDataBasePath(): string
    {
        return $this->resolveInstallDir() ?: base_path();
    }

    /**
     * Register runs BEFORE NativePHP's bootingPackage()/rewriteDatabase().
     * We MUST set the database path here so NativePHP uses the correct one.
     */
    public function register(): void
    {
        if (env('NATIVEPHP_RUNNING')) {
            $basePath = $this->getDataBasePath();
            $dbDir = $basePath . DIRECTORY_SEPARATOR . 'database';
            $dbPath = $dbDir . DIRECTORY_SEPARATOR . 'nativephp.sqlite';

            // Ensure directory exists
            if (!file_exists($dbDir)) {
                mkdir($dbDir, 0755, true);
            }

            // Ensure DB file exists
            if (!file_exists($dbPath) || filesize($dbPath) === 0) {
                file_put_contents($dbPath, '');
            }

            // Override the env variable BEFORE NativePHP reads it
            $_ENV['NATIVEPHP_DATABASE_PATH'] = $dbPath;
            $_SERVER['NATIVEPHP_DATABASE_PATH'] = $dbPath;
            putenv("NATIVEPHP_DATABASE_PATH={$dbPath}");

            // Also set the config early (NativePHP reads from config)
            Config::set('nativephp-internal.database_path', $dbPath);
        }
    }

    public function boot(): void
    {
        if (env('NATIVEPHP_RUNNING')) {
            $basePath = $this->getDataBasePath();
            $dbPath = $basePath . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'nativephp.sqlite';
            
            Log::info('NativePHP boot sequence started.');
            Log::info("Install Dir: " . ($this->resolveInstallDir() ?: 'NULL'));
            Log::info("DB Path: " . $dbPath);

            // ── Storage Path (uploads, logos) ──
            $storagePath = $basePath . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'app' . DIRECTORY_SEPARATOR . 'public';
            if (!File::exists($storagePath)) {
                File::makeDirectory($storagePath, 0755, true);
            }
            
            Config::set('filesystems.disks.public.root', $storagePath);

            // ── Ensure database config is correct ──
            Config::set('nativephp-internal.database_path', $dbPath);
            Config::set('database.connections.nativephp.database', $dbPath);
            Config::set('database.connections.sqlite.database', $dbPath);
            
            DB::purge('nativephp');
            DB::purge('sqlite');
            
            // ── Auto-migrate on every launch ──
            try {
                DB::reconnect('nativephp');
                $tables = DB::connection('nativephp')->select("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
                $isFirstInstall = empty($tables);
                Log::info("Running DB migrations. First install? " . ($isFirstInstall ? 'Yes' : 'No'));
                
                \Illuminate\Support\Facades\Artisan::call('migrate', [
                    '--force' => true,
                    '--database' => 'nativephp',
                ]);
                
                if ($isFirstInstall) {
                    Log::info("Running DB seeders.");
                    \Illuminate\Support\Facades\Artisan::call('db:seed', [
                        '--class' => 'Database\\Seeders\\UnitSeeder',
                        '--force' => true,
                    ]);
                    \Illuminate\Support\Facades\Artisan::call('db:seed', [
                        '--class' => 'Database\\Seeders\\CategorySeeder',
                        '--force' => true,
                    ]);
                }
            } catch (\Exception $e) {
                Log::error('NativePHP Auto-Migration failed: ' . $e->getMessage());
            }
        }
    }
}
