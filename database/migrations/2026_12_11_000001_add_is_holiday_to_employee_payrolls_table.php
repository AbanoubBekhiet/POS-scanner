<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('employee_payrolls') && !Schema::hasColumn('employee_payrolls', 'is_holiday')) {
            Schema::table('employee_payrolls', function (Blueprint $table) {
                $table->boolean('is_holiday')->default(false)->after('is_paid');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('employee_payrolls') && Schema::hasColumn('employee_payrolls', 'is_holiday')) {
            Schema::table('employee_payrolls', function (Blueprint $table) {
                $table->dropColumn('is_holiday');
            });
        }
    }
};
