<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Crypt;

#[Fillable(['name', 'email', 'phone', 'password', 'visible_password', 'role', 'is_active'])]
#[Hidden(['password', 'remember_token', 'visible_password'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
        ];
    }

    public function isMainAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isSubAdmin(): bool
    {
        return $this->role === 'sub_admin';
    }

    public function setPlainPassword(string $plain): void
    {
        $this->password = $plain;
        $this->visible_password = Crypt::encryptString($plain);
    }

    public function getPlainPassword(): string
    {
        if (empty($this->visible_password)) {
            return '';
        }

        try {
            return Crypt::decryptString($this->visible_password);
        } catch (\Throwable) {
            return '';
        }
    }

    public function carts()
    {
     return $this->hasMany(Cart::class);
    }
    public function profile()
    {
     return $this->hasOne(Profile::class);
    }
    public function orders(){
        return $this->hasMany(Order::class);
    }

    public function transactions()
    {
        return $this->hasMany(CustomerTransaction::class);
    }
 



}
