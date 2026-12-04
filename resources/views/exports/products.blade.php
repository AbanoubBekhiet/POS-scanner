<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <title>تصدير المنتجات</title>
    <style>
        body {
            font-family: 'sans-serif';
            font-size: 12px;
            color: #333;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
        }
        th, td {
            border: 1px solid #ccc;
            padding: 8px;
            text-align: right;
        }
        th {
            background-color: #f4f4f4;
            font-weight: bold;
        }
        h1 {
            text-align: center;
            font-size: 18px;
            margin-bottom: 20px;
        }
    </style>
</head>
<body>
    <h1>قائمة المنتجات</h1>
    <table>
        <thead>
            <tr>
                <th>المعرف</th>
                <th>الباركود</th>
                <th>الاسم</th>
                <th>السعر</th>
                <th>سعر التكلفة</th>
                <th>التصنيف</th>
                <th>المخزون</th>
                <th>الوحدة</th>
                <th>العدد بالوحدة</th>
            </tr>
        </thead>
        <tbody>
            @foreach($products as $product)
                <tr>
                    <td>{{ $product->id }}</td>
                    <td style="font-family: monospace; direction: ltr;">{{ $product->barcode }}</td>
                    <td>{{ $product->name }}</td>
                    <td>{{ $product->price }}</td>
                    <td>{{ $product->cost_price }}</td>
                    <td>{{ $product->category ? $product->category->name : 'بدون قسم' }}</td>
                    <td>{{ $product->stock }}</td>
                    <td>{{ $product->unit }}</td>
                    <td>{{ $product->number_of_items_in_unit }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
</body>
</html>
