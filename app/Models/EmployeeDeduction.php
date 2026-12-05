<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeDeduction extends Model
{
    protected $fillable = [
        'employee_id',
        'year',
        'month',
        'amount',
        'note',
        'deducted_at',
    ];

    protected function casts(): array
    {
        return [
            'year'        => 'integer',
            'month'       => 'integer',
            'amount'      => 'decimal:2',
            'deducted_at' => 'date',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }
}
