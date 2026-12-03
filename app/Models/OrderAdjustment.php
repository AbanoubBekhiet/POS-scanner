<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderAdjustment extends Model
{
    protected $fillable = [
        'order_id',
        'sales_delta',
        'profit_delta',
        'adjustment_date',
        'idempotency_key',
    ];

    protected $casts = [
        'adjustment_date' => 'datetime',
    ];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}

