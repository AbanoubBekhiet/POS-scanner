<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\EmployeeDeduction;
use App\Models\EmployeePayroll;
use App\Services\EmployeePayrollService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;

class EmployeesController extends Controller
{
    /**
     * Resolve month query param into [year, month, daysInMonth, selectedMonth, selectedMonthLabel].
     */
    private function resolveMonth(Request $request): array
    {
        $monthParam = (string) $request->input('month', now()->format('Y-m'));
        if (preg_match('/^(\d{4})-(\d{2})$/', $monthParam, $matches)) {
            $year  = max(2000, min(2100, (int) $matches[1]));
            $month = max(1, min(12, (int) $matches[2]));
        } else {
            $year  = now()->year;
            $month = now()->month;
        }

        $date = Carbon::create($year, $month, 1);

        return [
            $year,
            $month,
            $date->daysInMonth,
            sprintf('%04d-%02d', $year, $month),
            $date->locale('ar')->translatedFormat('F Y'),
        ];
    }

    public function index(Request $request, EmployeePayrollService $payrollService)
    {
        [$year, $month, $daysInMonth, $selectedMonth, $selectedMonthLabel] = $this->resolveMonth($request);
        $search = trim((string) $request->input('search', ''));

        $payrollService->ensureMonthRecords($year, $month);

        $payrollsByEmployee = EmployeePayroll::where('year', $year)
            ->where('month', $month)
            ->orderBy('period_index')
            ->get()
            ->groupBy('employee_id');

        $deductionsByEmployee = EmployeeDeduction::where('year', $year)
            ->where('month', $month)
            ->orderBy('id')
            ->get()
            ->groupBy('employee_id');

        $query = Employee::orderByDesc('is_active')->orderBy('name');
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', '%' . $search . '%')
                  ->orWhere('phone', 'like', '%' . $search . '%');
            });
        }

        $employees = $query->get()
            ->map(function (Employee $emp) use ($payrollsByEmployee, $deductionsByEmployee, $payrollService, $daysInMonth) {
                $empPayrolls   = $payrollsByEmployee->get($emp->id, collect());
                $empDeductions = $deductionsByEmployee->get($emp->id, collect());
                $monthStats    = $payrollService->computeEmployeeMonthStats($empPayrolls, $empDeductions);

                return [
                    'id'             => $emp->id,
                    'name'           => $emp->name,
                    'phone'          => $emp->phone,
                    'salary'         => (float) $emp->salary,
                    'pay_frequency'  => $emp->pay_frequency,
                    'monthly_salary' => $emp->monthlySalary($daysInMonth),
                    'is_active'      => (bool) $emp->is_active,
                    'notes'          => $emp->notes ?? '',
                    'month_stats'    => $monthStats,
                ];
            })->values();

        $summary = $payrollService->getMonthSummary($year, $month, false);

        return Inertia::render('employees/Index', [
            'employees'          => $employees,
            'selectedMonth'      => $selectedMonth,
            'selectedMonthLabel' => $selectedMonthLabel,
            'daysInMonth'        => $daysInMonth,
            'summary'            => $summary,
            'filters'            => [
                'search' => $search,
            ],
        ]);
    }

    public function show(Request $request, Employee $employee, EmployeePayrollService $payrollService)
    {
        [$year, $month, $daysInMonth, $selectedMonth, $selectedMonthLabel] = $this->resolveMonth($request);

        $payrollService->ensureMonthRecords($year, $month);

        $empPayrolls = EmployeePayroll::where('employee_id', $employee->id)
            ->where('year', $year)
            ->where('month', $month)
            ->orderBy('period_index')
            ->get();

        $empDeductions = EmployeeDeduction::where('employee_id', $employee->id)
            ->where('year', $year)
            ->where('month', $month)
            ->orderBy('id')
            ->get();

        $monthStats = $payrollService->computeEmployeeMonthStats($empPayrolls, $empDeductions);

        return Inertia::render('employees/Show', [
            'employee' => [
                'id'             => $employee->id,
                'name'           => $employee->name,
                'phone'          => $employee->phone,
                'salary'         => (float) $employee->salary,
                'pay_frequency'  => $employee->pay_frequency,
                'monthly_salary' => $employee->monthlySalary($daysInMonth),
                'is_active'      => (bool) $employee->is_active,
                'notes'          => $employee->notes ?? '',
                'month_stats'    => $monthStats,
                'payrolls'       => $empPayrolls->map(fn (EmployeePayroll $p) => [
                    'id'            => $p->id,
                    'period_type'   => $p->period_type,
                    'period_index'  => $p->period_index,
                    'period_date'   => $p->period_date?->format('Y-m-d'),
                    'period_label'  => $p->period_label,
                    'base_salary'   => (float) $p->base_salary,
                    'is_paid'       => (bool) $p->is_paid,
                    'is_holiday'    => (bool) $p->is_holiday,
                    'paid_at'       => $p->paid_at?->format('Y-m-d'),
                ])->values(),
                'deductions'     => $empDeductions->map(fn (EmployeeDeduction $d) => [
                    'id'          => $d->id,
                    'amount'      => (float) $d->amount,
                    'note'        => $d->note ?? '',
                    'deducted_at' => $d->deducted_at?->format('Y-m-d') ?? $d->created_at?->format('Y-m-d'),
                ])->values(),
            ],
            'selectedMonth'      => $selectedMonth,
            'selectedMonthLabel' => $selectedMonthLabel,
            'daysInMonth'        => $daysInMonth,
        ]);
    }

    public function store(Request $request, EmployeePayrollService $payrollService)
    {
        $validated = $request->validate([
            'name'          => 'required|string|max:120',
            'phone'         => 'required|string|max:30',
            'salary'        => 'required|numeric|min:0',
            'pay_frequency' => 'required|in:daily,weekly,monthly',
            'notes'         => 'nullable|string|max:500',
        ], [
            'name.required'          => 'يرجى إدخال اسم الموظف',
            'phone.required'         => 'يرجى إدخال رقم هاتف الموظف',
            'salary.required'        => 'يرجى إدخال راتب الموظف',
            'pay_frequency.required' => 'يرجى تحديد طريقة القبض',
        ]);

        Employee::create([
            'name'          => trim($validated['name']),
            'phone'         => trim($validated['phone']),
            'salary'        => $validated['salary'],
            'pay_frequency' => $validated['pay_frequency'],
            'is_active'     => true,
            'notes'         => $validated['notes'] ?? null,
        ]);

        $payrollService->ensureMonthRecords(now()->year, now()->month);

        return redirect()->back()->with('success', 'تم إضافة الموظف وإدراجه في كشف الشهر الحالي بنجاح');
    }

    public function update(Request $request, Employee $employee, EmployeePayrollService $payrollService)
    {
        $validated = $request->validate([
            'name'          => 'required|string|max:120',
            'phone'         => 'required|string|max:30',
            'salary'        => 'required|numeric|min:0',
            'pay_frequency' => 'required|in:daily,weekly,monthly',
            'is_active'     => 'nullable|boolean',
            'notes'         => 'nullable|string|max:500',
        ], [
            'name.required'   => 'يرجى إدخال اسم الموظف',
            'phone.required'  => 'يرجى إدخال رقم هاتف الموظف',
            'salary.required' => 'يرجى إدخال راتب الموظف',
        ]);

        $isActive = $request->has('is_active') ? $request->boolean('is_active') : $employee->is_active;

        $employee->update([
            'name'          => trim($validated['name']),
            'phone'         => trim($validated['phone']),
            'salary'        => $validated['salary'],
            'pay_frequency' => $validated['pay_frequency'],
            'is_active'     => $isActive,
            'notes'         => $validated['notes'] ?? null,
        ]);

        $payrollService->syncEmployeeCurrentMonth($employee);

        return redirect()->back()->with('success', 'تم تحديث بيانات الموظف بنجاح');
    }

    public function destroy(Employee $employee)
    {
        $employee->delete();

        return redirect()->route('employees')->with('success', 'تم حذف الموظف بنجاح');
    }

    public function updatePayroll(Request $request, EmployeePayroll $payroll)
    {
        $request->validate([
            'is_paid'    => 'nullable|boolean',
            'is_holiday' => 'nullable|boolean',
        ]);

        if (!$request->has('is_paid') && !$request->has('is_holiday')) {
            return redirect()->back();
        }

        $message = 'تم التحديث بنجاح';

        if ($request->has('is_holiday')) {
            $isHoliday = $request->boolean('is_holiday');
            $payroll->is_holiday = $isHoliday;
            if ($isHoliday) {
                $payroll->is_paid = false;
                $payroll->paid_at = null;
                $message = 'تم تسجيل اليوم كأجازة (بدون قبض)';
            } else {
                $message = 'تم إلغاء علامة الأجازة';
            }
        }

        if ($request->has('is_paid')) {
            $isPaid = $request->boolean('is_paid');
            $payroll->is_paid = $isPaid;
            if ($isPaid) {
                $payroll->is_holiday = false;
                $payroll->paid_at = $payroll->paid_at ?? now();
                $message = 'تم تسجيل صرف الراتب';
            } else {
                $payroll->paid_at = null;
                if (!$request->has('is_holiday')) {
                    $message = 'تم إلغاء علامة الصرف';
                }
            }
        }

        $payroll->save();

        if ($request->expectsJson()) {
            return response()->json(['success' => true]);
        }

        return redirect()->back()->with('success', $message);
    }

    public function storeDeduction(Request $request, Employee $employee)
    {
        $validated = $request->validate([
            'year'        => 'required|integer|min:2000|max:2100',
            'month'       => 'required|integer|min:1|max:12',
            'amount'      => 'required|numeric|gt:0',
            'note'        => 'nullable|string|max:255',
            'deducted_at' => 'nullable|date',
        ], [
            'amount.required' => 'يرجى إدخال قيمة الخصم',
            'amount.gt'       => 'قيمة الخصم يجب أن تكون أكبر من صفر',
        ]);

        EmployeeDeduction::create([
            'employee_id' => $employee->id,
            'year'        => (int) $validated['year'],
            'month'       => (int) $validated['month'],
            'amount'      => $validated['amount'],
            'note'        => isset($validated['note']) && trim($validated['note']) !== '' ? trim($validated['note']) : null,
            'deducted_at' => !empty($validated['deducted_at']) ? $validated['deducted_at'] : now()->toDateString(),
        ]);

        return redirect()->back()->with('success', 'تم إضافة الخصم بنجاح');
    }

    public function destroyDeduction(EmployeeDeduction $deduction)
    {
        $deduction->delete();

        return redirect()->back()->with('success', 'تم حذف الخصم بنجاح');
    }
}
