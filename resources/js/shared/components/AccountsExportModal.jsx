import { useState, useEffect } from 'react'
import { X, FileSpreadsheet, FileText, Users, Building2, ArrowDownCircle, ArrowUpCircle } from 'lucide-react'

const OPTIONS_BY_TYPE = {
    customers: {
        title: 'تصدير تقرير العملاء',
        subtitle: 'اختر فئة العملاء ثم صيغة التصدير (PDF أو Excel)',
        categoryLabel: 'فئة العملاء:',
        action: '/customers-accounts/export',
        options: [
            {
                value: 'all',
                label: 'كل العملاء',
                hint: 'جميع العملاء المسجلين',
                icon: Users,
                activeBg: '#EEF4F1',
                activeBorder: '#2E5A44',
                activeText: '#2E5A44',
            },
            {
                value: 'owe',
                label: 'عليهم فلوس',
                hint: 'العملاء أصحاب المديونيات',
                icon: ArrowDownCircle,
                activeBg: '#FDEEEC',
                activeBorder: '#C0392B',
                activeText: '#922B21',
            },
            {
                value: 'credit',
                label: 'ليهم فلوس',
                hint: 'العملاء أصحاب الرصيد الدائن',
                icon: ArrowUpCircle,
                activeBg: '#EBF5EF',
                activeBorder: '#2E5A44',
                activeText: '#1E6B43',
            },
        ],
    },
    suppliers: {
        title: 'تصدير تقرير الموردين',
        subtitle: 'اختر فئة الموردين ثم صيغة التصدير (PDF أو Excel)',
        categoryLabel: 'فئة الموردين:',
        action: '/suppliers-accounts/export',
        options: [
            {
                value: 'all',
                label: 'كل الموردين',
                hint: 'جميع الموردين المسجلين',
                icon: Building2,
                activeBg: '#EEF4F1',
                activeBorder: '#2E5A44',
                activeText: '#2E5A44',
            },
            {
                value: 'owe',
                label: 'عليّ ليهم فلوس',
                hint: 'الموردين أصحاب المستحقات',
                icon: ArrowDownCircle,
                activeBg: '#FDEEEC',
                activeBorder: '#C0392B',
                activeText: '#922B21',
            },
            {
                value: 'credit',
                label: 'ليّ عندهم فلوس',
                hint: 'الموردين أصحاب الرصيد الدائن',
                icon: ArrowUpCircle,
                activeBg: '#EBF5EF',
                activeBorder: '#2E5A44',
                activeText: '#1E6B43',
            },
        ],
    },
}

export default function AccountsExportModal({ isOpen, onClose, entity = 'customers' }) {
    const [balanceType, setBalanceType] = useState('all')
    const config = OPTIONS_BY_TYPE[entity] || OPTIONS_BY_TYPE.customers

    useEffect(() => {
        if (isOpen) {
            setBalanceType('all')
        }
    }, [isOpen])

    if (!isOpen) return null

    const submitExport = (format) => {
        const form = document.createElement('form')
        form.method = 'POST'
        form.action = config.action

        const csrfToken = document.head.querySelector('meta[name="csrf-token"]')?.content
        if (csrfToken) {
            const csrfInput = document.createElement('input')
            csrfInput.type = 'hidden'
            csrfInput.name = '_token'
            csrfInput.value = csrfToken
            form.appendChild(csrfInput)
        }

        const formatInput = document.createElement('input')
        formatInput.type = 'hidden'
        formatInput.name = 'format'
        formatInput.value = format
        form.appendChild(formatInput)

        const balanceInput = document.createElement('input')
        balanceInput.type = 'hidden'
        balanceInput.name = 'balance_type'
        balanceInput.value = balanceType
        form.appendChild(balanceInput)

        document.body.appendChild(form)
        form.submit()
        document.body.removeChild(form)
        onClose?.()
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#FAF9F6]/70 backdrop-blur-md overflow-y-auto animate-fade-in">
            <div className="bg-white rounded-3xl border border-[#EAE8E2] w-full max-w-lg p-6 sm:p-8 shadow-2xl relative" dir="rtl">
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute left-6 top-6 p-2 rounded-xl hover:bg-[#FAF9F6] text-[#9A978F] hover:text-[#1A2D23] transition-colors cursor-pointer"
                >
                    <X className="w-5 h-5" />
                </button>

                <h3 className="text-lg font-bold text-[#1A2D23] mb-1 text-right">{config.title}</h3>
                <p className="text-xs text-[#9A978F] mb-5 text-right">{config.subtitle}</p>

                <div className="mb-6">
                    <p className="text-sm font-semibold text-[#5C5950] text-right mb-2.5">{config.categoryLabel}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {config.options.map((opt) => {
                            const Icon = opt.icon
                            const selected = balanceType === opt.value
                            return (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setBalanceType(opt.value)}
                                    className="p-3 rounded-2xl border text-right transition-all flex flex-col gap-1 cursor-pointer"
                                    style={{
                                        backgroundColor: selected ? opt.activeBg : '#FAF9F6',
                                        borderColor: selected ? opt.activeBorder : '#EAE8E2',
                                        color: selected ? opt.activeText : '#1A2D23',
                                    }}
                                >
                                    <div className="flex items-center gap-2 font-bold text-sm">
                                        <Icon className="w-4 h-4 flex-shrink-0" />
                                        <span>{opt.label}</span>
                                    </div>
                                    <span className="text-[11px] opacity-80 leading-snug">{opt.hint}</span>
                                </button>
                            )
                        })}
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                    <button
                        type="button"
                        onClick={() => submitExport('excel')}
                        className="flex-1 py-3.5 px-4 rounded-xl font-bold text-sm text-[#2E5A44] bg-[#EBF5EF] hover:bg-[#D7EBE1] border border-[#ADCBBB] transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <FileSpreadsheet className="w-4 h-4" />
                        تصدير كـ Excel
                    </button>
                    <button
                        type="button"
                        onClick={() => submitExport('pdf')}
                        className="flex-1 py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-[#2E5A44] hover:bg-[#234735] transition-all shadow-lg shadow-[#2E5A44]/20 flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <FileText className="w-4 h-4" />
                        تصدير كـ PDF
                    </button>
                </div>
            </div>
        </div>
    )
}
