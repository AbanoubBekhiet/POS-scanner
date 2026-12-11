<?php

namespace App\Exports;

use App\Models\Product;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithMapping;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithCustomCsvSettings;

class ProductsExport implements FromCollection, WithHeadings, WithMapping, ShouldAutoSize, WithCustomCsvSettings
{
    protected $categoryIds;

    public function __construct($categoryIds = null)
    {
        $this->categoryIds = $categoryIds;
    }

    public function collection()
    {
        $query = Product::visible()->with('category');
        
        if (!empty($this->categoryIds)) {
            $query->whereIn('category_id', $this->categoryIds);
        }

        return $query->get();
    }

    public function headings(): array
    {
        return [
            'المعرف',
            'الباركود',
            'الاسم',
            'السعر',
            'سعر التكلفة',
            'التصنيف',
            'المخزون',
            'الوحدة',
            'عدد القطع في الوحدة',
            'الوصف',
        ];
    }

    public function map($product): array
    {
        return [
            $product->id,
            $product->barcode,
            $product->name,
            $product->price,
            $product->cost_price,
            $product->category ? $product->category->name : 'بدون قسم',
            $product->stock,
            $product->unit,
            $product->number_of_items_in_unit,
            $product->description,
        ];
    }

    public function getCsvSettings(): array
    {
        return [
            'use_bom' => true,
            'output_encoding' => 'UTF-8',
        ];
    }
}
