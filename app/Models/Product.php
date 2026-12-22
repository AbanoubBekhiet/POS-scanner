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
        'barcode',
        'price',
        'wholesale_price',
        'retail_price',
        'super_wholesale_price',
        'min_price',
        'cost_price',
        'description',
        'stock',
        'unit',
        'number_of_items_in_unit',
        'category_id',
        'is_hidden',
    ];

    protected $casts = [
        'price'                 => 'float',
        'wholesale_price'       => 'decimal:2',
        'retail_price'          => 'decimal:2',
        'super_wholesale_price' => 'decimal:2',
        'min_price'             => 'decimal:2',
        'cost_price'            => 'float',
        'stock'                 => 'float',
        'is_hidden'             => 'boolean',
    ];

    public function scopeVisible($query)
    {
        return $query->where('is_hidden', false);
    }

    public function scopeHidden($query)
    {
        return $query->where('is_hidden', true);
    }

    protected static function booted(): void
    {
        static::creating(function (Product $product) {
            $normalized = static::normalizeBarcode($product->barcode);
            $product->barcode = $normalized ?? static::generateUniqueBarcode();
        });

        static::updating(function (Product $product) {
            $normalized = static::normalizeBarcode($product->barcode);
            if ($normalized === null) {
                $existing = $product->getOriginal('barcode');
                $product->barcode = static::normalizeBarcode($existing)
                    ?? static::generateUniqueBarcode($product->id);
            } else {
                $product->barcode = $normalized;
            }
        });

        static::saving(function (Product $product) {
            if ($product->isDirty('wholesale_price') && $product->wholesale_price !== null) {
                $product->price = $product->wholesale_price;
            } elseif ($product->isDirty('price') && $product->price !== null) {
                $product->wholesale_price = $product->price;
            } elseif ($product->wholesale_price === null && $product->price !== null) {
                $product->wholesale_price = $product->price;
            }
        });
    }

    /**
     * Return all product pricing fields normalized as floats or null (no app_price tier).
     *
     * @return array<string, float|null>
     */
    public function toPricingArray(): array
    {
        $wholesale = $this->wholesale_price !== null ? floatval($this->wholesale_price) : floatval($this->price);

        return [
            'price'                 => $wholesale,
            'wholesale_price'       => $wholesale,
            'retail_price'          => $this->retail_price !== null ? floatval($this->retail_price) : null,
            'super_wholesale_price' => $this->super_wholesale_price !== null ? floatval($this->super_wholesale_price) : null,
            'min_price'             => $this->min_price !== null ? floatval($this->min_price) : null,
        ];
    }

    /**
     * Normalize a raw barcode string (trims control chars/whitespace and converts Arabic-Indic digits).
     */
    public static function normalizeBarcode(?string $barcode): ?string
    {
        if ($barcode === null) {
            return null;
        }

        $arabicDigits  = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
        $persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
        $asciiDigits   = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

        $clean = str_replace($arabicDigits, $asciiDigits, $barcode);
        $clean = str_replace($persianDigits, $asciiDigits, $clean);
        $clean = preg_replace('/[\x00-\x1F\x7F]/u', '', $clean);
        $clean = trim($clean ?? '');

        return $clean === '' ? null : $clean;
    }

    /**
     * Build a valid 13-digit internal EAN-13 barcode (GS1 prefix 20) from a positive sequence number.
     */
    public static function buildInternalEan13(int $sequence): string
    {
        $seq = max(1, $sequence);
        $base = '20' . str_pad((string) $seq, 10, '0', STR_PAD_LEFT);
        $sum = 0;
        for ($i = 0; $i < 12; $i++) {
            $digit = (int) $base[$i];
            $sum += ($i % 2 === 0) ? $digit : ($digit * 3);
        }
        $checkDigit = (10 - ($sum % 10)) % 10;

        return $base . $checkDigit;
    }

    /**
     * Generate a guaranteed-unique EAN-13 barcode not currently used by any product.
     */
    public static function generateUniqueBarcode(?int $preferredSequence = null, ?string $connection = null): string
    {
        $query = $connection ? static::on($connection) : static::query();
        $candidateNum = ($preferredSequence && $preferredSequence > 0)
            ? $preferredSequence
            : (((int) (clone $query)->max('id')) + 1);

        while (true) {
            $candidate = static::buildInternalEan13($candidateNum);
            if (!(clone $query)->where('barcode', $candidate)->exists()) {
                return $candidate;
            }
            $candidateNum++;
        }
    }

    public function category(){
        return $this->belongsTo(Category::class);
    }
    
    public function order(){
        return $this->hasMany(Order::class);
    }
}
