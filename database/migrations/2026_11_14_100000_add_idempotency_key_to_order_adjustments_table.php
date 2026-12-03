<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_adjustments', function (Blueprint $table) {
            $table->string('idempotency_key', 64)->nullable()->unique()->after('adjustment_date');
        });
    }

    public function down(): void
    {
        Schema::table('order_adjustments', function (Blueprint $table) {
            $table->dropColumn('idempotency_key');
        });
    }
};

