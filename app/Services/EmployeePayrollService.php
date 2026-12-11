<?php

namespace App\Services;

use App\Models\Employee;
use App\Models\EmployeeDeduction;
use App\Models\EmployeePayroll;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class EmployeePayrollService
{
    /**
     * Build the expected payroll period definitions for a given month and pay frequency.
     *
     * @return array<int, array{index: int, date: string, label: string}>
     */
    public function buildPeriodSpecs(int $year, int $month, string $frequency): array
    {
        $monthStart  = Carbon::create($year, $month, 1);
        $daysInMonth = $monthStart->daysInMonth;

        if ($frequency === 'daily') {
            $specs = [];
            for ($day = 1; $day <= $daysInMonth; $day++) {
                $date    = Carbon::create($year, $month, $day);
                $dayName = $date->locale('ar')->translatedFormat('l');
                $specs[] = [
                    'index' => $day,
                    'date'  => $date->toDateString(),
                    'label' => "{$dayName} {$day}",
                ];
            }
            return $specs;
        }

        if ($frequency === 'weekly') {
            return [
                ['index' => 1, 'date' => Carbon::create($year, $month, 1)->toDateString(),  'label' => 'الأسبوع 1 (1 - 7)'],
                ['index' => 2, 'date' => Carbon::create($year, $month, 8)->toDateString(),  'label' => 'الأسبوع 2 (8 - 14)'],
                ['index' => 3, 'date' => Carbon::create($year, $month, 15)->toDateString(), 'label' => 'الأسبوع 3 (15 - 21)'],
                ['index' => 4, 'date' => Carbon::create($year, $month, 22)->toDateString(), 'label' => "الأسبوع 4 (22 - {$daysInMonth})"],
            ];
        }

        return [
            [
                'index' => 1,
                'date'  => $monthStart->toDateString(),
                'label' => 'أول الشهر (' . $monthStart->locale('ar')->translatedFormat('F Y') . ')',
            ],
        ];
    }

    /**
     * Automatically ensure all period checkbox rows exist for active employees in the given month.
     */
    public function ensureMonthRecords(int $year, int $month): void
    {
        $targetMonthEnd         = Carbon::create($year, $month, 1)->endOfMonth();
        $isCurrentOrFutureMonth = ($year > now()->year) || ($year === now()->year && $month >= now()->month);

        $activeEmployees = Employee::where('is_active', true)->get();
        if ($activeEmployees->isEmpty()) {
            return;
        }

        $existingKeys = EmployeePayroll::where('year', $year)
            ->where('month', $month)
            ->get(['employee_id', 'period_type', 'period_index'])
            ->mapWithKeys(fn ($r) => ["{$r->employee_id}|{$r->period_type}|{$r->period_index}" => true]);

        $now = now();
        $rowsToInsert = [];

        foreach ($activeEmployees as $employee) {
            if (!$isCurrentOrFutureMonth && $employee->created_at && $employee->created_at->gt($targetMonthEnd)) {
                continue;
            }

            $frequency = $employee->pay_frequency ?: 'monthly';
            $specs     = $this->buildPeriodSpecs($year, $month, $frequency);

            foreach ($specs as $spec) {
                $key = "{$employee->id}|{$frequency}|{$spec['index']}";
                if ($existingKeys->has($key)) {
                    continue;
                }

                $rowsToInsert[] = [
                    'employee_id'   => $employee->id,
                    'year'          => $year,
                    'month'         => $month,
                    'period_type'   => $frequency,
                    'period_index'  => $spec['index'],
                    'period_date'   => $spec['date'],
                    'period_label'  => $spec['label'],
                    'base_salary'   => $employee->salary,
                    'pay_frequency' => $frequency,
                    'is_paid'       => false,
                    'is_holiday'    => false,
                    'paid_at'       => null,
                    'created_at'    => $now,
                    'updated_at'    => $now,
                ];
            }
        }

        if (!empty($rowsToInsert)) {
            foreach (array_chunk($rowsToInsert, 200) as $chunk) {
                EmployeePayroll::insert($chunk);
            }
        }
    }

    /**
     * When an employee's pay frequency or salary changes, update unpaid records for the current month.
     */
    public function syncEmployeeCurrentMonth(Employee $employee): void
    {
        $year      = now()->year;
        $month     = now()->month;
        $frequency = $employee->pay_frequency ?: 'monthly';

        EmployeePayroll::where('employee_id', $employee->id)
            ->where('year', $year)
            ->where('month', $month)
            ->where('period_type', '!=', $frequency)
            ->where('is_paid', false)
            ->delete();

        if ($employee->is_active) {
            $this->ensureMonthRecords($year, $month);

            EmployeePayroll::where('employee_id', $employee->id)
                ->where('year', $year)
                ->where('month', $month)
                ->where('period_type', $frequency)
                ->where('is_paid', false)
                ->where('is_holiday', false)
                ->update([
                    'base_salary'   => $employee->salary,
                    'pay_frequency' => $frequency,
                ]);
        }
    }

    /**
     * Compute monthly totals for one employee given their period rows and deduction rows.
     *
     * @return array<string, float|int>
     */
    public function computeEmployeeMonthStats(Collection $payrolls, Collection $deductions): array
    {
        $payablePayrolls = $payrolls->filter(fn ($p) => !(bool) $p->is_holiday);
        $holidayCount    = $payrolls->filter(fn ($p) => (bool) $p->is_holiday)->count();

        $gross      = (float) $payablePayrolls->sum(fn ($p) => (float) $p->base_salary);
        $paidGross  = (float) $payablePayrolls->where('is_paid', true)->sum(fn ($p) => (float) $p->base_salary);
        $dedTotal   = (float) $deductions->sum(fn ($d) => max(0.0, (float) $d->amount));
        $netTotal   = max(0.0, $gross - $dedTotal);
        $paidNet    = min($paidGross, $netTotal);
        $unpaidNet  = max(0.0, $netTotal - $paidNet);
        $totalCount = $payablePayrolls->count();
        $paidCount  = $payablePayrolls->where('is_paid', true)->count();

        return [
            'gross'            => $gross,
            'deductions_total' => $dedTotal,
            'net_total'        => $netTotal,
            'paid_net'         => $paidNet,
            'unpaid_net'       => $unpaidNet,
            'periods_total'    => $totalCount,
            'periods_paid'     => $paidCount,
            'holidays_count'   => $holidayCount,
            'is_fully_paid'    => $totalCount > 0 && $paidCount === $totalCount,
        ];
    }

    /**
     * Summarize monthly payroll totals across all employees for a given month.
     *
     * @return array<string, float|int>
     */
    public function getMonthSummary(int $year, int $month, bool $autoEnsure = true): array
    {
        if ($autoEnsure) {
            $this->ensureMonthRecords($year, $month);
        }

        $payrollsByEmployee = EmployeePayroll::where('year', $year)
            ->where('month', $month)
            ->whereHas('employee')
            ->get()
            ->groupBy('employee_id');

        $deductionsByEmployee = EmployeeDeduction::where('year', $year)
            ->where('month', $month)
            ->get()
            ->groupBy('employee_id');

        $grossTotal       = 0.0;
        $deductionsTotal  = 0.0;
        $netTotal         = 0.0;
        $paidTotal        = 0.0;
        $unpaidTotal      = 0.0;
        $paidEmployees    = 0;
        $deductionEntries = 0;

        foreach ($payrollsByEmployee as $empId => $empPayrolls) {
            $empDeductions = $deductionsByEmployee->get($empId, collect());
            $stats = $this->computeEmployeeMonthStats($empPayrolls, $empDeductions);

            $grossTotal      += $stats['gross'];
            $deductionsTotal += $stats['deductions_total'];
            $netTotal        += $stats['net_total'];
            $paidTotal       += $stats['paid_net'];
            $unpaidTotal     += $stats['unpaid_net'];

            if ($stats['is_fully_paid']) {
                $paidEmployees++;
            }
            $deductionEntries += $empDeductions->count();
        }

        return [
            'gross_monthly_salaries' => $grossTotal,
            'total_deductions'       => $deductionsTotal,
            'total_monthly_salaries' => $netTotal,
            'paid_salaries'          => $paidTotal,
            'unpaid_salaries'        => $unpaidTotal,
            'total_employees'        => $payrollsByEmployee->count(),
            'paid_count'             => $paidEmployees,
            'deductions_count'       => $deductionEntries,
        ];
    }
}
