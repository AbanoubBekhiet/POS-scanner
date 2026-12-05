<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('employee_deductions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->unsignedSmallInteger('year');
            $table->unsignedTinyInteger('month');
            $table->decimal('amount', 12, 2);
            $table->string('note')->nullable();
            $table->date('deducted_at')->nullable();
            $table->timestamps();

            $table->index(['employee_id', 'year', 'month']);
        });

        // Migrate any existing deduction data from employee_payrolls before altering table
        if (Schema::hasTable('employee_payrolls') && Schema::hasColumn('employee_payrolls', 'has_deduction')) {
            $existingDeductions = DB::table('employee_payrolls')
                ->where('has_deduction', true)
                ->where('deduction_amount', '>', 0)
                ->get();

            foreach ($existingDeductions as $row) {
                DB::table('employee_deductions')->insert([
                    'employee_id' => $row->employee_id,
                    'year'        => $row->year,
                    'month'       => $row->month,
                    'amount'      => $row->deduction_amount,
                    'note'        => $row->deduction_note,
                    'deducted_at' => now()->toDateString(),
                    'created_at'  => now(),
                    'updated_at'  => now(),
                ]);
            }
        }

        // Rebuild employee_payrolls cleanly to support daily/weekly/monthly period checkboxes per month
        Schema::dropIfExists('employee_payrolls_new');
        Schema::create('employee_payrolls_new', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->unsignedSmallInteger('year');
            $table->unsignedTinyInteger('month');
            $table->string('period_type')->default('monthly'); // daily, weekly, monthly
            $table->unsignedTinyInteger('period_index')->default(1);
            $table->date('period_date')->nullable();
            $table->string('period_label')->nullable();
            $table->decimal('base_salary', 12, 2)->default(0);
            $table->string('pay_frequency')->default('monthly');
            $table->boolean('is_paid')->default(false);
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->unique(['employee_id', 'year', 'month', 'period_type', 'period_index'], 'emp_payroll_period_unique');
            $table->index(['year', 'month']);
        });

        if (Schema::hasTable('employee_payrolls')) {
            $oldRows = DB::table('employee_payrolls')->get();
            foreach ($oldRows as $row) {
                $freq = $row->pay_frequency ?: 'monthly';
                // Only preserve monthly rows 1:1; daily/weekly will be auto-generated per period cleanly
                if ($freq === 'monthly') {
                    DB::table('employee_payrolls_new')->insert([
                        'employee_id'   => $row->employee_id,
                        'year'          => $row->year,
                        'month'         => $row->month,
                        'period_type'   => 'monthly',
                        'period_index'  => 1,
                        'period_date'   => sprintf('%04d-%02d-01', $row->year, $row->month),
                        'period_label'  => 'راتب الشهر',
                        'base_salary'   => $row->base_salary,
                        'pay_frequency' => 'monthly',
                        'is_paid'       => (bool) $row->is_paid,
                        'paid_at'       => $row->paid_at,
                        'created_at'    => $row->created_at,
                        'updated_at'    => $row->updated_at,
                    ]);
                }
            }

            Schema::drop('employee_payrolls');
        }

        Schema::rename('employee_payrolls_new', 'employee_payrolls');
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_deductions');
    }
};
