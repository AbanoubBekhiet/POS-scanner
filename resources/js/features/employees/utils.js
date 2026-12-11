export const FREQUENCY_LABELS = {
    daily:   { title: 'باليوم',   unit: 'يوم' },
    weekly:  { title: 'بالأسبوع', unit: 'أسبوع' },
    monthly: { title: 'بالشهر',   unit: 'شهر' },
}

export function calcMonthly(salary, freq, daysInMonth = 30) {
    const val = parseFloat(salary) || 0
    if (freq === 'daily') return val * daysInMonth
    if (freq === 'weekly') return val * 4
    return val
}

export function fmtCurrency(val) {
    return `${(parseFloat(val) || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })} ج.م`
}
