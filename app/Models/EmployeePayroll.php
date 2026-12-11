<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeePayroll extends Model
{
    protected $fillable = [
        'employee_id',
        'year',
        'month',
        'period_type',
        'period_index',
        'period_date',
        'period_label',
        'base_salary',
        'pay_frequency',
        'is_paid',
        'is_holiday',
        'paid_at',
    ];

    protected function casts(): array
    {
        return [
            'year'         => 'integer',
            'month'        => 'integer',
            'period_index' => 'integer',
            'period_date'  => 'date',
            'base_salary'  => 'decimal:2',
            'is_paid'      => 'boolean',
            'is_holiday'   => 'boolean',
            'paid_at'      => 'datetime',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }
}
