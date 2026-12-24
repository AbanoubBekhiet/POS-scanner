<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <title>{{ $reportTitle ?? 'تقرير الموردين' }}</title>
    <style>
        body {
            font-family: 'sans-serif';
            font-size: 12px;
            color: #222;
            direction: rtl;
        }
        .header {
            text-align: center;
            margin-bottom: 16px;
            border-bottom: 2px solid #2E5A44;
            padding-bottom: 8px;
        }
        .header h1 {
            margin: 0;
            color: #2E5A44;
            font-size: 19px;
        }
        .header p {
            margin: 4px 0 0;
            color: #666;
            font-size: 11px;
        }
        .summary-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .summary-table td {
            border: 1px solid #EAE8E2;
            background-color: #FAF9F6;
            padding: 8px 10px;
            text-align: center;
        }
        .summary-label {
            font-size: 10px;
            color: #666;
        }
        .summary-value {
            font-size: 14px;
            font-weight: bold;
            margin-top: 3px;
        }
        table.data {
            width: 100%;
            border-collapse: collapse;
        }
        table.data th {
            background-color: #f3f4f6;
            color: #2E5A44;
            border: 1px solid #ccc;
            padding: 8px 6px;
            text-align: right;
            font-weight: bold;
        }
        table.data td {
            border: 1px solid #ccc;
            padding: 7px 6px;
            text-align: right;
        }
        .center { text-align: center; }
    </style>
</head>
<body>
    <div class="header">
        <h1>{{ $reportTitle ?? 'تقرير الموردين' }}</h1>
        <p>تاريخ الطباعة: {{ date('Y-m-d H:i') }}</p>
    </div>

    <table class="summary-table">
        <tr>
            <td>
                <div class="summary-label">عدد الموردين</div>
                <div class="summary-value" style="color: #1A2D23;">{{ $suppliers->count() }}</div>
            </td>
            @if(($balanceType ?? 'all') !== 'credit')
            <td>
                <div class="summary-label">إجمالي المبالغ عليّ للموردين</div>
                <div class="summary-value" style="color: #C0392B;">{{ number_format($totalOwed ?? 0, 2) }} ج.م</div>
            </td>
            @endif
            @if(($balanceType ?? 'all') !== 'owe')
            <td>
                <div class="summary-label">إجمالي المبالغ ليّ عند الموردين</div>
                <div class="summary-value" style="color: #2E5A44;">{{ number_format($totalCredit ?? 0, 2) }} ج.م</div>
            </td>
            @endif
        </tr>
    </table>

    <table class="data">
        <thead>
            <tr>
                <th class="center" style="width: 8%;">الكود</th>
                <th style="width: 24%;">اسم المورد</th>
                <th style="width: 18%;">الشخص المسؤول</th>
                <th class="center" style="width: 14%;">الهاتف</th>
                <th style="width: 16%;">العنوان</th>
                <th class="center" style="width: 20%;">الرصيد</th>
            </tr>
        </thead>
        <tbody>
            @forelse($suppliers as $supplier)
            <tr>
                <td class="center">{{ $supplier->id }}</td>
                <td>{{ $supplier->name }}</td>
                <td>{{ $supplier->contact_name ?: '—' }}</td>
                <td class="center">{{ $supplier->phone ?: '—' }}</td>
                <td>{{ $supplier->address ?: '—' }}</td>
                <td class="center">
                    @if($supplier->balance > 0)
                        <span style="color: #C0392B; font-weight: bold;">{{ number_format($supplier->balance, 2) }} ج.م (مستحق عليّ)</span>
                    @elseif($supplier->balance < 0)
                        <span style="color: #2E5A44; font-weight: bold;">{{ number_format(abs($supplier->balance), 2) }} ج.م (رصيد ليّ)</span>
                    @else
                        0.00 ج.م
                    @endif
                </td>
            </tr>
            @empty
            <tr>
                <td colspan="6" class="center" style="color: #666; padding: 18px;">لا توجد بيانات للموردين مطابقة للاختيارات المحددة.</td>
            </tr>
            @endforelse
        </tbody>
    </table>
</body>
</html>
