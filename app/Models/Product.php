<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Spatie\MediaLibrary\HasMedia;
use Spatie\MediaLibrary\InteractsWithMedia;

class Product extends Model implements HasMedia
{
    use InteractsWithMedia;

    protected $fillable = [
        'name',
        'price',
        'cost_price',
        'description',
        'stock',
        'unit',
        'number_of_items_in_unit',
        'category_id',
    ];

    protected $casts = [
        'price'      => 'float',
        'cost_price' => 'float',
        'stock'      => 'float',
    ];

    public function category(){
        return $this->belongsTo(Category::class);
    }
    
    public function order(){
        return $this->hasMany(Order::class);
    }
}
