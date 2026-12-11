import { useEffect } from 'react'
import { useForm } from '@inertiajs/react'
import { UserCheck, Wallet, X } from 'lucide-react'
import { FREQUENCY_LABELS, calcMonthly, fmtCurrency } from '../utils'

export default function EmployeeFormModal({ open, editingEmployee, daysInMonth = 30, onClose }) {
    const { data, setData, post, put, processing, reset, clearErrors, errors } = useForm({
        name: '',
        phone: '',
        salary: '',
        pay_frequency: 'monthly',
        is_active: true,
        notes: '',
    })

    useEffect(() => {
        if (!open) return
        clearErrors()
        if (editingEmployee) {
            setData({
                name: editingEmployee.name || '',
                phone: editingEmployee.phone || '',
                salary: String(editingEmployee.salary ?? ''),
                pay_frequency: editingEmployee.pay_frequency || 'monthly',
                is_active: editingEmployee.is_active !== false,
                notes: editingEmployee.notes || '',
            })
        } else {
            reset()
            setData({
                name: '',
                phone: '',
                salary: '',
                pay_frequency: 'monthly',
                is_active: true,
                notes: '',
            })
        }
    }, [open, editingEmployee?.id])

    if (!open) return null

    const handleSubmit = (e) => {
        e.preventDefault()
        if (editingEmployee) {
            put(`/employees/${editingEmployee.id}`, {
                preserveScroll: true,
                onSuccess: () => onClose?.(),
            })
        } else {
            post('/employees', {
                preserveScroll: true,
                onSuccess: () => {
                    reset()
                    onClose?.()
                },
            })
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
            onClick={(e) => e.target === e.currentTarget && onClose?.()}
            dir="rtl"
        >
            <div className="bg-white rounded-3xl border border-[#EAE8E2] w-full max-w-md p-6 shadow-2xl relative">
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute left-5 top-5 p-2 rounded-xl hover:bg-[#FAF9F6] text-[#9A978F] cursor-pointer"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-2.5 mb-5">
                    <div className="w-10 h-10 rounded-xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44]">
                        <UserCheck className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-[#1A2D23]">
                            {editingEmployee ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}
                        </h3>
                        <p className="text-xs text-[#9A978F]">حدد الاسم ورقم الهاتف والراتب ودورة القبض</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-[#5C5950] mb-1">اسم الموظف</label>
                        <input
                            type="text"
                            required
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder="مثال: أحمد محمد"
                            className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[#E2E0DA] bg-[#F4F3EF] focus:outline-none focus:border-[#2E5A44]"
                        />
                        {errors.name && <p className="text-xs text-[#C0392B] font-bold mt-1">{errors.name}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#5C5950] mb-1">رقم الهاتف</label>
                        <input
                            type="text"
                            required
                            value={data.phone}
                            onChange={(e) => setData('phone', e.target.value)}
                            placeholder="01012345678"
                            dir="ltr"
                            className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[#E2E0DA] bg-[#F4F3EF] text-right focus:outline-none focus:border-[#2E5A44]"
                        />
                        {errors.phone && <p className="text-xs text-[#C0392B] font-bold mt-1">{errors.phone}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#5C5950] mb-1.5">نظام القبض</label>
                        <div className="grid grid-cols-3 gap-2">
                            {(['daily', 'weekly', 'monthly']).map((freq) => {
                                const active = data.pay_frequency === freq
                                return (
                                    <button
                                        key={freq}
                                        type="button"
                                        onClick={() => setData('pay_frequency', freq)}
                                        className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                                            active
                                                ? 'bg-[#2E5A44] text-white border-[#2E5A44]'
                                                : 'bg-white text-[#5C5950] border-[#E2E0DA] hover:bg-[#FAF9F6]'
                                        }`}
                                    >
                                        {FREQUENCY_LABELS[freq].title}
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-[#5C5950] mb-1">
                            الراتب ({FREQUENCY_LABELS[data.pay_frequency]?.title})
                        </label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            value={data.salary}
                            onChange={(e) => setData('salary', e.target.value)}
                            placeholder="0.00"
                            className="w-full px-3.5 py-2.5 rounded-xl text-sm font-bold border border-[#E2E0DA] bg-[#F4F3EF] focus:outline-none focus:border-[#2E5A44]"
                        />
                        <p className="text-[11px] text-[#2E5A44] font-semibold mt-1 flex items-center gap-1">
                            <Wallet className="w-3.5 h-3.5" />
                            <span>
                                المكافئ الشهري: {fmtCurrency(calcMonthly(data.salary, data.pay_frequency, daysInMonth))}
                            </span>
                        </p>
                        {errors.salary && <p className="text-xs text-[#C0392B] font-bold mt-1">{errors.salary}</p>}
                    </div>

                    {editingEmployee && (
                        <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={!!data.is_active}
                                onChange={(e) => setData('is_active', e.target.checked)}
                                className="w-4 h-4 accent-[#2E5A44]"
                            />
                            <span className="text-xs font-bold text-[#1A2D23]">موظف نشط (ينزل له كشف تلقائي كل شهر)</span>
                        </label>
                    )}

                    <div className="flex gap-3 pt-2">
                        <button
                            type="submit"
                            disabled={processing}
                            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white bg-[#2E5A44] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                        >
                            {processing ? 'جارٍ الحفظ...' : (editingEmployee ? 'حفظ التعديلات' : 'إضافة الموظف')}
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-5 py-2.5 rounded-xl text-sm font-bold border border-[#E2E0DA] text-[#5C5950] hover:bg-[#FAF9F6] cursor-pointer"
                        >
                            إلغاء
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
