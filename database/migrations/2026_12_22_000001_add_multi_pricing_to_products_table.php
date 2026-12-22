<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            if (!Schema::hasColumn('products', 'wholesale_price')) {
                $table->decimal('wholesale_price', 10, 2)->nullable()->after('price');
            }
            if (!Schema::hasColumn('products', 'retail_price')) {
                $table->decimal('retail_price', 10, 2)->nullable()->after('wholesale_price');
            }
            if (!Schema::hasColumn('products', 'super_wholesale_price')) {
                $table->decimal('super_wholesale_price', 10, 2)->nullable()->after('retail_price');
            }
            if (!Schema::hasColumn('products', 'min_price')) {
                $table->decimal('min_price', 10, 2)->nullable()->after('super_wholesale_price');
            }
        });

        DB::table('products')
            ->whereNull('wholesale_price')
            ->update(['wholesale_price' => DB::raw('price')]);
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            foreach (['min_price', 'super_wholesale_price', 'retail_price', 'wholesale_price'] as $col) {
                if (Schema::hasColumn('products', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
