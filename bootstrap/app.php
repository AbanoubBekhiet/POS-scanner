<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use App\Http\Middleware\HandleInertiaRequests;

if (!empty($_ENV['NATIVEPHP_RUNNING'])) {
    // When running inside NativePHP/Electron, force DB to install directory
    $base = dirname(__DIR__);
    $installDir = $base;
    if (preg_match('/(.*?)[\/\\\\]resources/', $base, $matches)) {
        $installDir = $matches[1];
    }
    $_ENV['NATIVEPHP_DATABASE_PATH'] = $installDir . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'nativephp.sqlite';
    $_SERVER['NATIVEPHP_DATABASE_PATH'] = $_ENV['NATIVEPHP_DATABASE_PATH'];
    putenv("NATIVEPHP_DATABASE_PATH={$_ENV['NATIVEPHP_DATABASE_PATH']}");

    // Clear stale config/route cache that Electron's `optimize` created.
    // These cache files bake in the WRONG database path (AppData),
    // causing 404s and empty-database issues.
    $cachePath = $_ENV['NATIVEPHP_STORAGE_PATH'] ?? null;
    if (!$cachePath && !empty($_ENV['NATIVEPHP_USER_DATA_PATH'])) {
        $cachePath = $_ENV['NATIVEPHP_USER_DATA_PATH'];
    }
    if ($cachePath) {
        $bootstrapCache = $cachePath . DIRECTORY_SEPARATOR . 'bootstrap' . DIRECTORY_SEPARATOR . 'cache';
        foreach (['config.php', 'routes-v7.php'] as $cacheFile) {
            $file = $bootstrapCache . DIRECTORY_SEPARATOR . $cacheFile;
            if (file_exists($file)) {
                @unlink($file);
            }
        }
    }
} elseif (empty($_ENV['NATIVEPHP_DATABASE_PATH'])) {
    // Local development fallback
    $_ENV['NATIVEPHP_DATABASE_PATH'] = dirname(__DIR__) . '/database/nativephp.sqlite';
}

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'main_admin' => \App\Http\Middleware\EnsureMainAdmin::class,
        ]);
        $middleware->web(append: [
            HandleInertiaRequests::class,
            \App\Http\Middleware\CheckFirstTimeRegistration::class,
            \App\Http\Middleware\EnsureActiveAccount::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*'),
        );
    })->create();
