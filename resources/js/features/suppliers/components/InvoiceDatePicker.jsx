import { Calendar, Clock, RotateCcw, AlertCircle } from 'lucide-react'

/** Format Date object to local YYYY-MM-DD (no UTC shift). */
export function formatLocalDate(date = new Date()) {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
}

/** Format Date object to local HH:mm (24h). */
export function formatLocalTime(date = new Date()) {
    const hh = String(date.getHours()).padStart(2, '0')
    const mm = String(date.getMinutes()).padStart(2, '0')
    return `${hh}:${mm}`
}

/** Parse ISO / SQL / YYYY-MM-DDTHH:mm string into { date, time } in local time. */
export function parseToLocalDateTime(value) {
    if (!value) return { date: '', time: '' }
    // If already YYYY-MM-DD or YYYY-MM-DDTHH:mm / YYYY-MM-DD HH:mm without timezone suffix
    const localMatch = String(value).match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?$/)
    if (localMatch) {
        return { date: localMatch[1], time: localMatch[2] || '12:00' }
    }
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return { date: '', time: '' }
    return { date: formatLocalDate(parsed), time: formatLocalTime(parsed) }
}

/** Combine separate date + time strings into backend-ready 'YYYY-MM-DD HH:mm' payload. */
export function combineDateTimePayload(dateStr, timeStr) {
    if (!dateStr) return null
    return `${dateStr} ${timeStr || '12:00'}`
}

function formatArabicPreview(dateStr, timeStr) {
    if (!dateStr) return ''
    const [y, m, d] = dateStr.split('-').map(Number)
    const [hh, mm] = (timeStr || '12:00').split(':').map(Number)
    const dt = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0)
    if (Number.isNaN(dt.getTime())) return dateStr
    return dt.toLocaleString('ar-EG', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
    })
}

function daysAgo(n) {
    const d = new Date()
    d.setDate(d.getDate() - n)
    return formatLocalDate(d)
}

export default function InvoiceDatePicker({
    orderDate,
    orderTime,
    onChange,
    isEdit = false,
    originalDate = '',
    originalTime = '',
    compact = false,
}) {
    const isCustom = Boolean(orderDate)

    const isFuture = (() => {
        if (!orderDate) return false
        const [y, m, d] = orderDate.split('-').map(Number)
        const [hh, mm] = (orderTime || '12:00').split(':').map(Number)
        const selected = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0)
        return selected.getTime() > Date.now() + 60000
    })()

    const applyPresetDaysAgo = (n) => {
        const now = new Date()
        onChange({
            date: daysAgo(n),
            time: orderTime || formatLocalTime(now),
        })
    }

    const switchToAuto = () => {
        onChange({ date: '', time: '' })
    }

    const switchToCustom = () => {
        if (orderDate) return
        const now = new Date()
        onChange({
            date: formatLocalDate(now),
            time: formatLocalTime(now),
        })
    }

    const handleDateInputChange = (val) => {
        if (!val) {
            onChange({ date: '', time: '' })
            return
        }
        onChange({
            date: val,
            time: orderTime || formatLocalTime(new Date()),
        })
    }

    const handleTimeInputChange = (val) => {
        onChange({
            date: orderDate || formatLocalDate(new Date()),
            time: val,
        })
    }

    const hasChangedFromOriginal =
        isEdit && originalDate && (orderDate !== originalDate || orderTime !== originalTime)

    return (
        <div className="space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-xs font-bold text-[#5C5950] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#2E5A44]" />
                    تاريخ ووقت الفاتورة
                </label>

                {!isEdit && (
                    <div className="inline-flex rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] p-0.5 text-[11px] font-bold">
                        <button
                            type="button"
                            onClick={switchToAuto}
                            className={`px-2.5 py-1 rounded-md transition-colors ${
                                !isCustom
                                    ? 'bg-[#2E5A44] text-white shadow-sm'
                                    : 'text-[#5C5950] hover:text-[#1A2D23]'
                            }`}
                        >
                            الوقت الحالي (تلقائي)
                        </button>
                        <button
                            type="button"
                            onClick={switchToCustom}
                            className={`px-2.5 py-1 rounded-md transition-colors ${
                                isCustom
                                    ? 'bg-[#2E5A44] text-white shadow-sm'
                                    : 'text-[#5C5950] hover:text-[#1A2D23]'
                            }`}
                        >
                            تاريخ مخصص / قديم
                        </button>
                    </div>
                )}
            </div>

            {!isEdit && !isCustom ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2] text-xs text-[#5C5950]">
                    <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#2E5A44] flex-shrink-0" />
                        <span>سيتم التسجيل تلقائياً بتاريخ ووقت الحفظ الحالي</span>
                    </span>
                    <button
                        type="button"
                        onClick={() => applyPresetDaysAgo(1)}
                        className="text-[11px] font-bold text-[#2E5A44] hover:underline flex-shrink-0"
                    >
                        فاتورة من أمس؟
                    </button>
                </div>
            ) : (
                <div className={`rounded-xl border border-[#D6D4CE] bg-[#FAF9F6] ${compact ? 'p-3' : 'p-3.5'} space-y-2.5`}>
                    {/* Quick Presets */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold text-[#7C7870] ml-1">اختيار سريع:</span>
                        <button
                            type="button"
                            onClick={() => onChange({ date: formatLocalDate(new Date()), time: formatLocalTime(new Date()) })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                orderDate === formatLocalDate(new Date())
                                    ? 'bg-[#EEF4F1] border-[#2E5A44] text-[#2E5A44]'
                                    : 'bg-white border-[#EAE8E2] text-[#5C5950] hover:bg-[#EEF4F1]'
                            }`}
                        >
                            {isEdit ? 'الآن (اليوم)' : 'اليوم'}
                        </button>
                        <button
                            type="button"
                            onClick={() => applyPresetDaysAgo(1)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                orderDate === daysAgo(1)
                                    ? 'bg-[#EEF4F1] border-[#2E5A44] text-[#2E5A44]'
                                    : 'bg-white border-[#EAE8E2] text-[#5C5950] hover:bg-[#EEF4F1]'
                            }`}
                        >
                            أمس
                        </button>
                        <button
                            type="button"
                            onClick={() => applyPresetDaysAgo(2)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                orderDate === daysAgo(2)
                                    ? 'bg-[#EEF4F1] border-[#2E5A44] text-[#2E5A44]'
                                    : 'bg-white border-[#EAE8E2] text-[#5C5950] hover:bg-[#EEF4F1]'
                            }`}
                        >
                            أول أمس
                        </button>

                        {hasChangedFromOriginal && (
                            <button
                                type="button"
                                onClick={() => onChange({ date: originalDate, time: originalTime })}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-[#EAE8E2] bg-white text-[#2563EB] hover:bg-blue-50 transition-colors flex items-center gap-1 mr-auto"
                            >
                                <RotateCcw className="w-3 h-3" />
                                استرجاع الأصلي
                            </button>
                        )}
                    </div>

                    {/* Separate Date & Time Inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label className="block text-[11px] font-bold text-[#7C7870] mb-1">التاريخ</label>
                            <input
                                type="date"
                                value={orderDate}
                                onChange={(e) => handleDateInputChange(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border border-[#D6D4CE] bg-white text-sm font-semibold text-[#1A2D23] focus:outline-none focus:border-[#2E5A44]"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-[#7C7870] mb-1">الوقت (اختياري)</label>
                            <input
                                type="time"
                                value={orderTime}
                                onChange={(e) => handleTimeInputChange(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border border-[#D6D4CE] bg-white text-sm font-semibold text-[#1A2D23] focus:outline-none focus:border-[#2E5A44]"
                            />
                        </div>
                    </div>

                    {/* Preview / Status */}
                    {orderDate ? (
                        <div className="text-[11px] font-bold text-[#2E5A44] bg-[#EAF6EE] border border-[#ADCBBB] px-3 py-1.5 rounded-lg flex items-center justify-between gap-2 flex-wrap">
                            <span>التاريخ المحدد: {formatArabicPreview(orderDate, orderTime)}</span>
                            {!isEdit && (
                                <button
                                    type="button"
                                    onClick={switchToAuto}
                                    className="text-[#5C5950] hover:text-[#C0392B] underline font-semibold"
                                >
                                    رجوع للتلقائي
                                </button>
                            )}
                        </div>
                    ) : isEdit ? (
                        <div className="text-[11px] font-semibold text-[#7C7870] bg-white border border-[#EAE8E2] px-3 py-1.5 rounded-lg">
                            سيتم الاحتفاظ بتاريخ الفاتورة الأصلي عند الحفظ.
                        </div>
                    ) : null}

                    {isFuture && (
                        <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>تنبيه: التاريخ والوقت المختار في المستقبل.</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
