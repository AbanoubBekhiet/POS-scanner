<?php

namespace App\Exports;

use App\Http\Controllers\CustomersController;
use Illuminate\Contracts\View\View;
use Maatwebsite\Excel\Concerns\FromView;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;

class CustomersExport implements FromView, ShouldAutoSize
{
    protected string $balanceType;

    public function __construct(string $balanceType = 'all')
    {
        $this->balanceType = $balanceType;
    }

    public function view(): View
    {
        $meta = CustomersController::getReportMeta($this->balanceType);
        $customers = CustomersController::buildReportCustomers($meta['type']);

        $totalOnCustomers = round($customers->filter(fn ($c) => $c->balance > 0)->sum('balance'), 2);
        $totalForCustomers = round($customers->filter(fn ($c) => $c->balance < 0)->sum(fn ($c) => abs($c->balance)), 2);

        return view('exports.customers-excel', [
            'customers'         => $customers,
            'balanceType'       => $meta['type'],
            'reportTitle'       => $meta['title'],
            'totalOnCustomers'  => $totalOnCustomers,
            'totalForCustomers' => $totalForCustomers,
        ]);
    }
}
