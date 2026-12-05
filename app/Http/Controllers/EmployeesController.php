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
    public function index(Request $request, EmployeePayrollService $payrollService)
    {
        $monthParam = (string) $request->input('month', now()->format('Y-m'));
        if (preg_match('/^(\d{4})-(\d{2})$/', $monthParam, $matches)) {
            $year  = max(2000, min(2100, (int) $matches[1]));
            $month = max(1, min(12, (int) $matches[2]));
        } else {
            $year  = now()->year;
            $month = now()->month;
        }

        $daysInMonth = Carbon::create($year, $month, 1)->daysInMonth;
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

        $employees = Employee::orderByDesc('is_active')
            ->orderBy('name')
            ->get()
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
                    'payrolls'       => $empPayrolls->map(fn (EmployeePayroll $p) => [
                        'id'            => $p->id,
                        'period_type'   => $p->period_type,
                        'period_index'  => $p->period_index,
                        'period_date'   => $p->period_date?->format('Y-m-d'),
                        'period_label'  => $p->period_label,
                        'base_salary'   => (float) $p->base_salary,
                        'is_paid'       => (bool) $p->is_paid,
                        'paid_at'       => $p->paid_at?->format('Y-m-d'),
                    ])->values(),
                    'deductions'     => $empDeductions->map(fn (EmployeeDeduction $d) => [
                        'id'          => $d->id,
                        'amount'      => (float) $d->amount,
                        'note'        => $d->note ?? '',
                        'deducted_at' => $d->deducted_at?->format('Y-m-d') ?? $d->created_at?->format('Y-m-d'),
                    ])->values(),
                ];
            });

        $summary = $payrollService->getMonthSummary($year, $month, false);

        return Inertia::render('employees/Index', [
            'employees'          => $employees,
            'selectedMonth'      => sprintf('%04d-%02d', $year, $month),
            'selectedMonthLabel' => Carbon::create($year, $month, 1)->locale('ar')->translatedFormat('F Y'),
            'daysInMonth'        => $daysInMonth,
            'summary'            => $summary,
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

        return redirect()->back()->with('success', 'تم حذف الموظف بنجاح');
    }

    public function updatePayroll(Request $request, EmployeePayroll $payroll)
    {
        $request->validate([
            'is_paid' => 'required|boolean',
        ]);

        $isPaid = $request->boolean('is_paid');
        $payroll->is_paid = $isPaid;
        $payroll->paid_at = $isPaid ? ($payroll->paid_at ?? now()) : null;
        $payroll->save();

        if ($request->expectsJson()) {
            return response()->json(['success' => true]);
        }

        return redirect()->back()->with('success', $isPaid ? 'تم تسجيل صرف الراتب' : 'تم إلغاء علامة الصرف');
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
