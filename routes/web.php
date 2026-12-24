<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CategoriesController;
use App\Http\Controllers\UnitsController;
use App\Http\Controllers\ProductsController;
use App\Http\Controllers\ProductAdjustmentsController;
use App\Http\Controllers\CustomersController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\OrdersController;
use App\Http\Controllers\posController;
use App\Http\Controllers\SuppliersController;
use App\Http\Controllers\SupplierOrdersController;
use App\Http\Controllers\StatisticsController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\EmployeesController;
use App\Http\Controllers\SubAdminsController;
use App\Http\Controllers\PosShiftController;



Route::prefix('auth')->group(function () {
    Route::get('/login', [AuthController::class, 'loginPage'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->name('login.post');
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
    Route::get('/register', [AuthController::class, 'registerPage'])->name('auth.register');
    Route::post('/register', [AuthController::class, 'register'])->name('auth.register.post');
    Route::get('/reset-password', [AuthController::class, 'resetPasswordPage'])->name('reset-password');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])->name('reset-password.post');
    Route::get('/verify-reset-code', [AuthController::class, 'verifyResetCodePage'])->name('verify-reset-code');
    Route::post('/verify-reset-code', [AuthController::class, 'verifyResetCode'])->name('verify-reset-code.post');
});

Route::middleware(['auth'])->group(function () {
    Route::get('/', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/profile', [AuthController::class, 'profilePage'])->name('profile');
    Route::put('/profile', [AuthController::class, 'updateProfile'])->name('profile.update');

    Route::get('/pos', [posController::class, 'pos'])->name('pos');
    Route::get('/pos/products', [posController::class, 'products'])->name('pos.products');
    Route::get('/pos/barcode', [posController::class, 'findByBarcode'])->name('pos.barcode');
    Route::get('/pos/customer-last-prices', [posController::class, 'customerLastPrices'])->name('pos.customer-last-prices');
    Route::post('/pos/update-cart-item', [posController::class, 'updateCartItem'])->name('pos.update-cart-item');
    Route::delete('/pos/delete-cart-item/{cartId}', [posController::class, 'deleteCartItem'])->name('pos.delete-cart-item');
    Route::post('/pos/clear-cart/{cartId}', [posController::class, 'clearCart'])->name('pos.clear-cart');
    Route::post('/pos/sync-cart', [posController::class, 'syncCart'])->name('pos.sync-cart');
    Route::get('/pos/edit-order/{id}', [posController::class, 'editOrder'])->name('pos.edit-order');
    Route::post('/pos/auto-save-and-edit/{id}', [posController::class, 'autoSaveAndEditOrder'])->name('pos.auto-save-and-edit');
    Route::post('/pos/update-order/{id}', [posController::class, 'updateOrder'])->name('pos.update-order');
    Route::post('/pos/cancel-edit', [posController::class, 'cancelEdit'])->name('pos.cancel-edit');

    Route::post('/pos/pending-carts', [posController::class, 'saveCart'])->name('pos.save-cart');
    Route::delete('/pos/pending-carts/{id}', [posController::class, 'deletePendingCart'])->name('pos.delete-pending-cart');
    Route::post('/pos/pending-carts/swap', [posController::class, 'swapCarts'])->name('pos.pending-carts.swap');
    Route::post('/pos/complete-order', [posController::class, 'completeOrder'])->name('pos.complete-order');
    Route::post('/pos/shifts/open', [PosShiftController::class, 'open'])->name('pos.shifts.open');
    Route::post('/pos/shifts/{shift}/close', [PosShiftController::class, 'close'])->name('pos.shifts.close');
    Route::get('/shifts', [PosShiftController::class, 'index'])->name('shifts');
    Route::get('/shifts/{shift}/orders', [PosShiftController::class, 'orders'])->name('shifts.orders');
    Route::post('/print-receipt', [posController::class, 'printReceipt'])->name('print-receipt');

    Route::get('/products', [ProductsController::class, 'index'])->name('products');
    Route::get('/product-adjustments', [ProductAdjustmentsController::class, 'index'])->name('product-adjustments');
    Route::get('/product-adjustments/products', [ProductAdjustmentsController::class, 'products'])->name('product-adjustments.products');
    Route::post('/product-adjustments', [ProductAdjustmentsController::class, 'store'])->name('product-adjustments.store');
    Route::delete('/product-adjustments/{id}', [ProductAdjustmentsController::class, 'destroy'])->name('product-adjustments.destroy');
    Route::get('/hidden-products', [ProductsController::class, 'hiddenIndex'])->name('products.hidden');
    Route::patch('/products/{product}/toggle-hidden', [ProductsController::class, 'toggleHidden'])->name('products.toggle-hidden');
    Route::get('/products/generate-barcode', [ProductsController::class, 'generateBarcode'])->name('products.generate-barcode');
    Route::post('/products', [ProductsController::class, 'store'])->name('products.store');
    Route::post('/products/import', [ProductsController::class, 'import'])->name('products.import');
    Route::post('/products/export', [ProductsController::class, 'export'])->name('products.export');
    Route::get('/products/{product}/supplies', [ProductsController::class, 'supplies'])->name('products.supplies');
    Route::put('/products/{product}', [ProductsController::class, 'update'])->name('products.update');
    Route::delete('/products/{product}', [ProductsController::class, 'destroy'])->name('products.destroy');
    Route::get('/products/filter', [ProductsController::class, 'filter'])->name('products.filter');

    Route::get('/orders', [OrdersController::class, 'index'])->name('orders');
    Route::post('/orders', [OrdersController::class, 'store'])->name('orders.store');
    Route::delete('/orders/delete-all', [OrdersController::class, 'deleteAll'])->name('orders.delete-all');
    Route::get('/orders/{order}', [OrdersController::class, 'show'])->name('orders.show');
    Route::put('/orders/{order}', [OrdersController::class, 'update'])->name('orders.update');
    Route::delete('/orders/{order}', [OrdersController::class, 'destroy'])->name('orders.destroy');
    Route::post('/orders/{order}/discount', [OrdersController::class, 'applyDiscount'])->name('orders.discount');
    Route::post('/orders/{order}/return', [OrdersController::class, 'returnItems'])->name('orders.return');

    Route::get('/customers', [CustomersController::class, 'index'])->name('customers');
    Route::post('/customers', [CustomersController::class, 'store'])->name('customers.store');
    Route::post('/customers/import', [CustomersController::class, 'import'])->name('customers.import');
    Route::get('/customers/{customer}/orders', [CustomersController::class, 'customerOrders'])->name('customers.orders');
    Route::get('/customers/{customer}/stats-range', [CustomersController::class, 'customerStatsRange'])->name('customers.stats-range');
    Route::put('/customers/{customer}', [CustomersController::class, 'update'])->name('customers.update');
    Route::delete('/customers/{customer}', [CustomersController::class, 'destroy'])->name('customers.destroy');

    Route::get('/customers-accounts', [CustomersController::class, 'accountsIndex'])->name('customers.accounts');
    Route::post('/customers-accounts/export', [CustomersController::class, 'exportAccounts'])->name('customers.accounts.export');
    Route::get('/customers/{customer}/account', [CustomersController::class, 'accountDetails'])->name('customers.account');
    Route::post('/customers/{customer}/transaction', [CustomersController::class, 'addTransaction'])->name('customers.transaction');

    Route::get('/categories', [CategoriesController::class, 'index'])->name('categories');
    Route::post('/categories', [CategoriesController::class, 'store'])->name('categories.store');
    Route::post('/categories/{id}', [CategoriesController::class, 'update'])->name('categories.update');
    Route::delete('/categories/{id}', [CategoriesController::class, 'destroy'])->name('categories.destroy');

    // Units
    Route::get('/units', [UnitsController::class, 'index'])->name('units');
    Route::post('/units', [UnitsController::class, 'store'])->name('units.store');
    Route::post('/units/{id}', [UnitsController::class, 'update'])->name('units.update');
    Route::delete('/units/{id}', [UnitsController::class, 'destroy'])->name('units.destroy');

    Route::get('/suppliers', [SuppliersController::class, 'index'])->name('suppliers');
    Route::post('/suppliers', [SuppliersController::class, 'store'])->name('suppliers.store');
    Route::put('/suppliers/{supplier}', [SuppliersController::class, 'update'])->name('suppliers.update');
    Route::delete('/suppliers/{supplier}', [SuppliersController::class, 'destroy'])->name('suppliers.destroy');
    Route::get('/suppliers/{supplier}/orders', [SuppliersController::class, 'supplierOrdersPage'])->name('suppliers.orders');
    Route::get('/suppliers/{supplier}/stats-range', [SuppliersController::class, 'supplierStatsRange'])->name('suppliers.stats-range');
    Route::get('/suppliers/receive', [SuppliersController::class, 'receivePage'])->name('suppliers.receive.empty');
    Route::get('/suppliers/{supplier}/receive', [SuppliersController::class, 'receivePage'])->name('suppliers.receive');
    Route::get('/suppliers/{supplier}/received-orders', [SuppliersController::class, 'receivedOrders'])->name('suppliers.received-orders');
    Route::post('/suppliers/{supplier}/received-orders', [SuppliersController::class, 'storeReceivedOrder'])->name('suppliers.received-orders.store');
    
    Route::post('/suppliers/received-orders/cancel-edit', [SuppliersController::class, 'cancelEditReceivedOrder'])->name('suppliers.received-orders.cancel-edit');
    Route::get('/suppliers/received-orders/{id}/edit', [SuppliersController::class, 'editReceivedOrder'])->name('suppliers.received-orders.edit');
    Route::put('/suppliers/received-orders/{id}', [SuppliersController::class, 'updateReceivedOrder'])->name('suppliers.received-orders.update');

    Route::get('/suppliers-accounts', [SuppliersController::class, 'accountsIndex'])->name('suppliers.accounts');
    Route::post('/suppliers-accounts/export', [SuppliersController::class, 'exportAccounts'])->name('suppliers.accounts.export');
    Route::get('/suppliers/{supplier}/account', [SuppliersController::class, 'accountDetails'])->name('suppliers.account');
    Route::post('/suppliers/{supplier}/transaction', [SuppliersController::class, 'addTransaction'])->name('suppliers.transaction');

    Route::get('/supplier-orders', [SupplierOrdersController::class, 'index'])->name('supplier-orders');
    Route::get('/supplier-orders/{receivedOrder}', [SupplierOrdersController::class, 'show'])->name('supplier-orders.show');
    Route::delete('/supplier-orders/{receivedOrder}', [SupplierOrdersController::class, 'destroy'])->name('supplier-orders.destroy');


    Route::get('/settings', [SettingsController::class, 'index'])->name('settings');
    Route::get('/shortcuts', fn () => Inertia::render('shortcuts/Index'))->name('shortcuts');
    Route::get('/settings/printers', [SettingsController::class, 'printers'])->name('settings.printers');
    Route::post('/settings', [SettingsController::class, 'update'])->name('settings.update');
    Route::post('/settings/reset-products-quantities', [SettingsController::class, 'resetProductsQuantities'])->name('settings.reset-products-quantities');

    Route::middleware(['main_admin'])->group(function () {
        Route::get('/statistics', [StatisticsController::class, 'index'])->name('statistics');
        Route::post('/statistics/verify-admin', [StatisticsController::class, 'verifyAdmin'])->name('statistics.verify-admin');
        Route::get('/statistics/range', [StatisticsController::class, 'range'])->name('statistics.range');

        Route::get('/employees', [EmployeesController::class, 'index'])->name('employees');
        Route::get('/employees/{employee}', [EmployeesController::class, 'show'])->name('employees.show');
        Route::post('/employees', [EmployeesController::class, 'store'])->name('employees.store');
        Route::put('/employees/{employee}', [EmployeesController::class, 'update'])->name('employees.update');
        Route::delete('/employees/{employee}', [EmployeesController::class, 'destroy'])->name('employees.destroy');
        Route::patch('/employees/payrolls/{payroll}', [EmployeesController::class, 'updatePayroll'])->name('employees.payrolls.update');
        Route::post('/employees/{employee}/deductions', [EmployeesController::class, 'storeDeduction'])->name('employees.deductions.store');
        Route::delete('/employees/deductions/{deduction}', [EmployeesController::class, 'destroyDeduction'])->name('employees.deductions.destroy');

        Route::get('/sub-admins', [SubAdminsController::class, 'index'])->name('sub-admins');
        Route::post('/sub-admins', [SubAdminsController::class, 'store'])->name('sub-admins.store');
        Route::put('/sub-admins/{subAdmin}', [SubAdminsController::class, 'update'])->name('sub-admins.update');
        Route::patch('/sub-admins/{subAdmin}/toggle-status', [SubAdminsController::class, 'toggleStatus'])->name('sub-admins.toggle-status');
        Route::delete('/sub-admins/{subAdmin}', [SubAdminsController::class, 'destroy'])->name('sub-admins.destroy');
    });
});

Route::get('/app-storage/{id}/{filename}', function ($id, $filename) {
    $path = $id . '/' . $filename;
    $disk = \Illuminate\Support\Facades\Storage::disk('public');
    
    if (!$disk->exists($path)) {
        abort(404);
    }

    $file = $disk->get($path);
    $mime = $disk->mimeType($path);

    return response($file, 200)
        ->header('Content-Type', $mime)
        ->header('Cache-Control', 'no-cache, private, must-revalidate');
})->name('app-storage.show');

Route::get('/settings-logo', function () {
    $logoPath = \App\Models\Setting::where('key', 'receipt_logo')->value('value');
    if ($logoPath === 'none') abort(404);

    if ($logoPath) {
        $disk = \Illuminate\Support\Facades\Storage::disk('public');
        if ($disk->exists($logoPath)) {
            $file = $disk->get($logoPath);
            $mime = $disk->mimeType($logoPath);

            return response($file, 200)
                ->header('Content-Type', $mime)
                ->header('Cache-Control', 'no-cache, private, must-revalidate');
        }
    }

    if (file_exists(public_path('images/brand-logo.jpg'))) {
        $file = file_get_contents(public_path('images/brand-logo.jpg'));
        $mime = mime_content_type(public_path('images/brand-logo.jpg')) ?: 'image/jpeg';
        return response($file, 200)
            ->header('Content-Type', $mime)
            ->header('Cache-Control', 'no-cache, private, must-revalidate');
    }

    abort(404);
})->name('settings.logo');

