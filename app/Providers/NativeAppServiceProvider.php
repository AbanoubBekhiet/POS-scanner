<?php

namespace App\Providers;

use Native\Desktop\Facades\Window;
use Native\Desktop\Contracts\ProvidesPhpIni;
use Native\Desktop\Facades\AutoUpdater;
use Native\Desktop\Facades\Notification;
use Native\Desktop\Events\AutoUpdater\UpdateAvailable;
use Native\Desktop\Events\AutoUpdater\UpdateDownloaded;
use Illuminate\Support\Facades\Event;

class NativeAppServiceProvider implements ProvidesPhpIni
{
    public function boot(): void
    {
        $this->registerUpdateListeners();

        if (config('nativephp.updater.enabled') && app()->environment('production')) {
            AutoUpdater::checkForUpdates();
        }
        
        Window::open()
            ->width(800)
            ->height(600);
    }

    protected function registerUpdateListeners(): void
    {
        Event::listen(UpdateAvailable::class, function (UpdateAvailable $event) {
            Notification::new()
                ->title('Update Found!')
                ->message("Version {$event->version} is downloading in the background...")
                ->show();

            AutoUpdater::downloadUpdate();
        });

        Event::listen(UpdateDownloaded::class, function (UpdateDownloaded $event) {
            Notification::new()
                ->title('Update Ready')
                ->message('Restarting application to apply updates...')
                ->show();

            AutoUpdater::quitAndInstall();
        });
    }

    public function phpIni(): array
    {
        return [];
    }
}