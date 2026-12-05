<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Employee extends Model
{
    protected $fillable = [
        'name',
        'phone',
        'salary',
        'pay_frequency',
        'is_active',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'salary'    => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function payrolls(): HasMany
    {
        return $this->hasMany(EmployeePayroll::class);
    }

    public function deductions(): HasMany
    {
        return $this->hasMany(EmployeeDeduction::class);
    }

    /**
     * Convert a salary amount to its monthly equivalent based on pay frequency and month length.
     */
    public static function monthlySalaryFor(float $amount, string $frequency, ?int $daysInMonth = null): float
    {
        return match ($frequency) {
            'daily'  => $amount * ($daysInMonth ?? 30),
            'weekly' => $amount * 4,
            default  => $amount,
        };
    }

    public function monthlySalary(?int $daysInMonth = null): float
    {
        return static::monthlySalaryFor((float) $this->salary, $this->pay_frequency ?? 'monthly', $daysInMonth);
    }
}
