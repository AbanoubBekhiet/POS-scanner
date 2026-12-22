<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ReceivedOrder extends Model
{
    protected $touches = ['supplier'];

    protected $fillable = [
        'supplier_id',
        'total_price',
        'notes',
        'payment_type',
        'created_at',
        'updated_at',
    ];

    public function supplier()
    {
        return $this->belongsTo(Supplier::class);
    }

    public function items()
    {
        return $this->hasMany(ReceivedOrderItem::class);
    }
}
