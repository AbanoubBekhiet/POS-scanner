<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Profile extends Model
{
    protected $touches = ['user'];

    protected $fillable = [
        'user_id',
        'phone_number',
        'address',
        'shop_name',
    ];
    public function user(){
        return $this->belongsTo(User::class);
    }
}
