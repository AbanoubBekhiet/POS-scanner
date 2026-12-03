<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

class PatchElectronBuilder extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'nativephp:patch-electron-builder';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Patch NativePHP electron-builder.mjs to allow changing installation directory';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $filePath = base_path('vendor/nativephp/desktop/resources/electron/electron-builder.mjs');

        if (!File::exists($filePath)) {
            $this->warn('electron-builder.mjs not found. Skipping patch.');
            return;
        }

        $content = File::get($filePath);

        // Check if already patched
        if (str_contains($content, 'allowToChangeInstallationDirectory: true')) {
            $this->info('electron-builder.mjs is already patched.');
            return;
        }

        // We want to add oneClick: false and allowToChangeInstallationDirectory: true to the nsis block.
        // We can replace the line "deleteAppDataOnUninstall: deleteAppDataOnUninstall," 
        // with that line + our new lines.
        
        $search = "deleteAppDataOnUninstall: deleteAppDataOnUninstall,";
        $replace = "deleteAppDataOnUninstall: deleteAppDataOnUninstall,\n        oneClick: false,\n        allowToChangeInstallationDirectory: true,";

        if (str_contains($content, $search)) {
            $newContent = str_replace($search, $replace, $content);
            File::put($filePath, $newContent);
            $this->info('electron-builder.mjs has been successfully patched!');
        } else {
            $this->error('Could not find the target string to patch in electron-builder.mjs.');
        }
    }
}
