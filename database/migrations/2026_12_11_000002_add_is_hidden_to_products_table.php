<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('products') && !Schema::hasColumn('products', 'is_hidden')) {
            Schema::table('products', function (Blueprint $table) {
                $table->boolean('is_hidden')->default(false)->after('category_id');
                $table->index('is_hidden');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('products') && Schema::hasColumn('products', 'is_hidden')) {
            Schema::table('products', function (Blueprint $table) {
                $table->dropIndex(['is_hidden']);
                $table->dropColumn('is_hidden');
            });
        }
    }
};
