<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PosShift extends Model
{
    protected $fillable = [
        'employee_id',
        'employee_name',
        'opened_by_user_id',
        'opened_at',
        'closed_at',
        'status',
        'opening_cash',
        'closing_cash',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'opened_at'    => 'datetime',
            'closed_at'    => 'datetime',
            'opening_cash' => 'decimal:2',
            'closing_cash' => 'decimal:2',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function openedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by_user_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'shift_id');
    }

    public static function active(): ?self
    {
        return static::where('status', 'open')->latest('id')->first();
    }

    public function dayLabel(): string
    {
        return 'شفت يوم ' . ($this->opened_at ? $this->opened_at->format('Y-m-d') : '—');
    }

    public function fullLabel(): string
    {
        $time = $this->opened_at ? $this->opened_at->locale('ar')->translatedFormat('g:i a') : '';
        $statusText = $this->status === 'open' ? 'مفتوح' : 'مغلق';

        return "{$this->dayLabel()} ({$time}) — {$this->employee_name} [{$statusText}]";
    }

    /**
     * Format shift info consistently for frontend components.
     *
     * @return array<string, mixed>
     */
    public function toSummaryArray(bool $withStats = false, ?array $precomputedStats = null): array
    {
        $endTime = $this->closed_at ?? now();
        $durationMinutes = $this->opened_at ? (int) max(0, $this->opened_at->diffInMinutes($endTime)) : 0;
        $hours = intdiv($durationMinutes, 60);
        $mins  = $durationMinutes % 60;
        $durationLabel = $hours > 0 ? "{$hours} س {$mins} د" : "{$mins} د";

        $data = [
            'id'             => $this->id,
            'employee_id'    => $this->employee_id,
            'employee_name'  => $this->employee_name,
            'opened_by_name' => $this->relationLoaded('openedBy') ? $this->openedBy?->name : null,
            'status'         => $this->status,
            'opened_at'      => $this->opened_at?->locale('ar')->translatedFormat('Y-m-d g:i a'),
            'opened_date'    => $this->opened_at?->format('Y-m-d'),
            'opened_time'    => $this->opened_at?->locale('ar')->translatedFormat('g:i a'),
            'closed_at'      => $this->closed_at?->locale('ar')->translatedFormat('Y-m-d g:i a'),
            'closed_date'    => $this->closed_at?->format('Y-m-d'),
            'closed_time'    => $this->closed_at?->locale('ar')->translatedFormat('g:i a'),
            'duration'       => $durationLabel,
            'opening_cash'   => (float) ($this->opening_cash ?? 0),
            'closing_cash'   => $this->closing_cash !== null ? (float) $this->closing_cash : null,
            'notes'          => $this->notes ?? '',
            'day_label'      => $this->dayLabel(),
            'full_label'     => $this->fullLabel(),
        ];

        if ($precomputedStats !== null) {
            $stats = $precomputedStats;
        } elseif ($withStats) {
            $row = $this->orders()
                ->selectRaw(
                    "COUNT(*) as orders_count,
                     SUM(COALESCE(total_price, 0) - COALESCE(discount, 0)) as total_sales,
                     SUM(CASE WHEN payment_type = 'كاش' THEN COALESCE(total_price, 0) - COALESCE(discount, 0) ELSE 0 END) as cash_sales,
                     SUM(CASE WHEN payment_type = 'آجل' THEN COALESCE(total_price, 0) - COALESCE(discount, 0) ELSE 0 END) as credit_sales,
                     SUM(COALESCE(paid_amount, 0)) as collected_cash"
                )
                ->first();

            $stats = [
                'orders_count'   => (int) ($row->orders_count ?? 0),
                'total_sales'    => (float) ($row->total_sales ?? 0),
                'cash_sales'     => (float) ($row->cash_sales ?? 0),
                'credit_sales'   => (float) ($row->credit_sales ?? 0),
                'collected_cash' => (float) ($row->collected_cash ?? 0),
            ];
        } else {
            return $data;
        }

        $expectedCash = (float) ($this->opening_cash ?? 0) + (float) ($stats['collected_cash'] ?? 0);
        $closingCash  = $this->closing_cash !== null ? (float) $this->closing_cash : null;

        $data['orders_count']    = (int) ($stats['orders_count'] ?? 0);
        $data['total_sales']     = (float) ($stats['total_sales'] ?? 0);
        $data['cash_sales']      = (float) ($stats['cash_sales'] ?? 0);
        $data['credit_sales']    = (float) ($stats['credit_sales'] ?? 0);
        $data['collected_cash']  = (float) ($stats['collected_cash'] ?? 0);
        $data['expected_cash']   = $expectedCash;
        $data['cash_difference'] = $closingCash !== null ? round($closingCash - $expectedCash, 2) : null;

        return $data;
    }
}
