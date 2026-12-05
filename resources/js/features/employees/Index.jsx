import { useState, useEffect } from 'react'
import { router, useForm, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import ConfirmDialog from '../../shared/components/ConfirmDialog'
import {
    UserCheck, Plus, Phone, Wallet, CalendarDays,
    CheckCircle, AlertCircle, Edit2, Trash2, X, MinusCircle, ChevronDown, ChevronUp,
} from 'lucide-react'

function getFrequencyLabels(daysInMonth = 30) {
    return {
        daily:   { title: 'باليوم',   unit: 'يوم',   formula: `تشيك بوكس لكل يوم (× ${daysInMonth} يوم)` },
        weekly:  { title: 'بالأسبوع', unit: 'أسبوع', formula: 'تشيك بوكس كل 7 أيام (× 4 أسابيع)' },
        monthly: { title: 'بالشهر',   unit: 'شهر',   formula: 'تشيك بوكس واحد كل أول شهر' },
    }
}

function calcMonthly(salary, freq, daysInMonth = 30) {
    const val = parseFloat(salary) || 0
    if (freq === 'daily') return val * daysInMonth
    if (freq === 'weekly') return val * 4
    return val
}

function fmtCurrency(val) {
    return `${(parseFloat(val) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج.م`
}

export default function EmployeesIndex({ employees = [], selectedMonth, selectedMonthLabel, daysInMonth = 30, summary = {} }) {
    const { flash } = usePage().props
    const [alert, setAlert] = useState(null)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingEmployee, setEditingEmployee] = useState(null)
    const [deleteTarget, setDeleteTarget] = useState(null)
    const [deductionTarget, setDeductionTarget] = useState(null)
    const [collapsedDaily, setCollapsedDaily] = useState({})

    const FREQUENCY_LABELS = getFrequencyLabels(daysInMonth)

    useEffect(() => {
        if (flash?.success) {
            setAlert({ type: 'success', message: flash.success })
            const t = setTimeout(() => setAlert(null), 4000)
            return () => clearTimeout(t)
        } else if (flash?.error) {
            setAlert({ type: 'error', message: flash.error })
            const t = setTimeout(() => setAlert(null), 6000)
            return () => clearTimeout(t)
        }
    }, [flash])

    const { data, setData, post, put, processing, reset, clearErrors, errors } = useForm({
        name: '',
        phone: '',
        salary: '',
        pay_frequency: 'monthly',
        is_active: true,
        notes: '',
    })

    const deductionForm = useForm({
        year: Number((selectedMonth || '').split('-')[0]) || new Date().getFullYear(),
        month: Number((selectedMonth || '').split('-')[1]) || (new Date().getMonth() + 1),
        amount: '',
        note: '',
        deducted_at: new Date().toISOString().slice(0, 10),
    })

    const openAdd = () => {
        setEditingEmployee(null)
        reset()
        setData({ name: '', phone: '', salary: '', pay_frequency: 'monthly', is_active: true, notes: '' })
        clearErrors()
        setIsModalOpen(true)
    }

    const openEdit = (emp) => {
        setEditingEmployee(emp)
        clearErrors()
        setData({
            name: emp.name || '',
            phone: emp.phone || '',
            salary: String(emp.salary ?? ''),
            pay_frequency: emp.pay_frequency || 'monthly',
            is_active: emp.is_active !== false,
            notes: emp.notes || '',
        })
        setIsModalOpen(true)
    }

    const openAddDeduction = (emp) => {
        const [yStr, mStr] = (selectedMonth || '').split('-')
        setDeductionTarget(emp)
        deductionForm.clearErrors()
        deductionForm.setData({
            year: Number(yStr) || new Date().getFullYear(),
            month: Number(mStr) || (new Date().getMonth() + 1),
            amount: '',
            note: '',
            deducted_at: new Date().toISOString().slice(0, 10),
        })
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        if (editingEmployee) {
            put(`/employees/${editingEmployee.id}`, {
                preserveScroll: true,
                onSuccess: () => setIsModalOpen(false),
            })
        } else {
            post('/employees', {
                preserveScroll: true,
                onSuccess: () => {
                    setIsModalOpen(false)
                    reset()
                },
            })
        }
    }

    const handleSubmitDeduction = (e) => {
        e.preventDefault()
        if (!deductionTarget) return
        deductionForm.post(`/employees/${deductionTarget.id}/deductions`, {
            preserveScroll: true,
            onSuccess: () => {
                setDeductionTarget(null)
                deductionForm.reset()
            },
        })
    }

    const handleDeleteDeduction = (deductionId) => {
        router.delete(`/employees/deductions/${deductionId}`, {
            preserveScroll: true,
        })
    }

    const handleMonthChange = (e) => {
        const nextMonth = e.target.value
        if (!nextMonth) return
        router.get('/employees', { month: nextMonth }, { preserveScroll: true })
    }

    const togglePaid = (payroll) => {
        router.patch(`/employees/payrolls/${payroll.id}`, {
            is_paid: !payroll.is_paid,
        }, { preserveScroll: true })
    }

    return (
        <AppLayout title="الموظفين" subtitle="إدارة الموظفين وصرف الرواتب (يومي / أسبوعي / شهري) والخصومات">
            <div className="space-y-6" dir="rtl">
                {alert && (
                    <div
                        className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-semibold animate-fade-in"
                        style={
                            alert.type === 'success'
                                ? { backgroundColor: '#EBF5EF', border: '1px solid #ADCBBB', color: '#2E5A44' }
                                : { backgroundColor: '#FDEEEC', border: '1px solid #E8A09A', color: '#922B21' }
                        }
                    >
                        <div className="flex items-center gap-2">
                            {alert.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                            <span>{alert.message}</span>
                        </div>
                        <button onClick={() => setAlert(null)} className="opacity-60 hover:opacity-100">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {/* Top Toolbar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl p-4 border border-[#EAE8E2]">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 bg-[#FAF9F6] border border-[#E2E0DA] rounded-xl px-3 py-2">
                            <CalendarDays className="w-4 h-4 text-[#2E5A44]" />
                            <span className="text-xs font-bold text-[#5C5950]">كشف شهر:</span>
                            <input
                                type="month"
                                value={selectedMonth}
                                onChange={handleMonthChange}
                                className="text-sm font-bold text-[#1A2D23] bg-transparent focus:outline-none cursor-pointer"
                                dir="ltr"
                            />
                        </div>
                        <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#EEF4F1] text-[#2E5A44]">
                            {selectedMonthLabel} ({daysInMonth} يوم)
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={openAdd}
                        className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-sm cursor-pointer"
                        style={{ backgroundColor: '#2E5A44' }}
                    >
                        <Plus className="w-4 h-4" />
                        <span>إضافة موظف جديد</span>
                    </button>
                </div>

                {/* Monthly Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl p-4 border border-[#EAE8E2]">
                        <p className="text-xs font-semibold text-[#9A978F]">إجمالي مرتبات الشهر</p>
                        <p className="text-xl font-black text-[#1A2D23] mt-1">{fmtCurrency(summary.total_monthly_salaries)}</p>
                        <p className="text-[11px] text-[#7C7870] mt-1">لـ {summary.total_employees ?? 0} موظف (بعد الخصومات)</p>
                    </div>
                    <div className="bg-white rounded-2xl p-4 border border-[#EAE8E2]">
                        <p className="text-xs font-semibold text-[#9A978F]">تم صرفه فعلياً</p>
                        <p className="text-xl font-black text-[#2E5A44] mt-1">{fmtCurrency(summary.paid_salaries)}</p>
                        <p className="text-[11px] text-[#7C7870] mt-1">
                            {summary.paid_count ?? 0} موظف مكتمل الصرف
                        </p>
                    </div>
                    <div className="bg-white rounded-2xl p-4 border border-[#EAE8E2]">
                        <p className="text-xs font-semibold text-[#9A978F]">متبقي لم يُصرف</p>
                        <p className="text-xl font-black text-[#D97706] mt-1">{fmtCurrency(summary.unpaid_salaries)}</p>
                        <p className="text-[11px] text-[#7C7870] mt-1">
                            أيام/أسابيع/شهور بانتظار الصرف
                        </p>
                    </div>
                    <div className="bg-white rounded-2xl p-4 border border-[#EAE8E2]">
                        <p className="text-xs font-semibold text-[#9A978F]">إجمالي الخصومات</p>
                        <p className="text-xl font-black text-[#C0392B] mt-1">{fmtCurrency(summary.total_deductions)}</p>
                        <p className="text-[11px] text-[#7C7870] mt-1">
                            {summary.deductions_count ?? 0} خصم مسجل في الشهر
                        </p>
                    </div>
                </div>

                {/* Employees Cards */}
                {employees.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-[#EAE8E2] p-12 text-center">
                        <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44]">
                            <UserCheck className="w-7 h-7" />
                        </div>
                        <h3 className="text-base font-bold text-[#1A2D23]">لا يوجد موظفون مضافون بعد</h3>
                        <p className="text-xs text-[#9A978F] mt-1">أضف أول موظف ليظهر تلقائياً جدول صرف الرواتب الشهري أو الأسبوعي أو اليومي</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {employees.map((emp) => {
                            const freqInfo = FREQUENCY_LABELS[emp.pay_frequency] || FREQUENCY_LABELS.monthly
                            const mStats = emp.month_stats || {}
                            const payrolls = emp.payrolls || []
                            const deductions = emp.deductions || []
                            const isDailyCollapsed = !!collapsedDaily[emp.id]

                            return (
                                <div
                                    key={emp.id}
                                    className={`bg-white rounded-2xl border border-[#EAE8E2] p-5 space-y-4 ${!emp.is_active ? 'opacity-65' : ''}`}
                                >
                                    {/* Employee Header */}
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#F0EDE8]">
                                        <div className="flex items-center gap-3">
                                            <div className="w-11 h-11 rounded-xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44] font-black text-base flex-shrink-0">
                                                {emp.name.charAt(0)}
                                            </div>
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <h3 className="text-base font-bold text-[#1A2D23]">{emp.name}</h3>
                                                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EEF4F1] text-[#2E5A44]">
                                                        قبض {freqInfo.title} ({fmtCurrency(emp.salary)})
                                                    </span>
                                                    {!emp.is_active && (
                                                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F4F3EF] text-[#7C7870]">غير نشط</span>
                                                    )}
                                                </div>
                                                <div className="text-xs text-[#7C7870] flex items-center gap-3 mt-1">
                                                    <span className="inline-flex items-center gap-1" dir="ltr">
                                                        <Phone className="w-3 h-3" />
                                                        {emp.phone}
                                                    </span>
                                                    <span>•</span>
                                                    <span>{freqInfo.formula}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3">
                                            <div className="flex items-center gap-4 px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2] text-xs">
                                                <div>
                                                    <span className="text-[#9A978F] block">إجمالي الشهر</span>
                                                    <span className="font-bold text-[#1A2D23]">{fmtCurrency(mStats.gross)}</span>
                                                </div>
                                                <div className="w-px h-7 bg-[#E2E0DA]" />
                                                <div>
                                                    <span className="text-[#9A978F] block">الخصومات</span>
                                                    <span className="font-bold text-[#C0392B]">{fmtCurrency(mStats.deductions_total)}</span>
                                                </div>
                                                <div className="w-px h-7 bg-[#E2E0DA]" />
                                                <div>
                                                    <span className="text-[#9A978F] block">الصافي</span>
                                                    <span className="font-black text-[#2E5A44]">{fmtCurrency(mStats.net_total)}</span>
                                                </div>
                                                <div className="w-px h-7 bg-[#E2E0DA]" />
                                                <div>
                                                    <span className="text-[#9A978F] block">تم صرفه</span>
                                                    <span className="font-bold text-[#2E5A44]">
                                                        {mStats.periods_paid ?? 0} / {mStats.periods_total ?? 0}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openEdit(emp)}
                                                    title="تعديل الموظف"
                                                    className="p-2 rounded-lg border border-[#EAE8E2] text-[#2E5A44] hover:bg-[#EEF4F1] cursor-pointer"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteTarget(emp)}
                                                    title="حذف الموظف"
                                                    className="p-2 rounded-lg border border-[#EAE8E2] text-[#C0392B] hover:bg-[#FDEEEC] cursor-pointer"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Payroll Checkboxes Section */}
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-2.5">
                                            <span className="text-xs font-bold text-[#5C5950]">
                                                كشف الصرف ({selectedMonthLabel}) — {mStats.periods_paid ?? 0} من {mStats.periods_total ?? 0} مدفوع
                                            </span>
                                            {emp.pay_frequency === 'daily' && payrolls.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setCollapsedDaily(prev => ({ ...prev, [emp.id]: !prev[emp.id] }))}
                                                    className="text-xs font-bold text-[#2E5A44] flex items-center gap-1 hover:underline cursor-pointer"
                                                >
                                                    {isDailyCollapsed ? (
                                                        <>
                                                            <span>عرض الأيام ({payrolls.length})</span>
                                                            <ChevronDown className="w-3.5 h-3.5" />
                                                        </>
                                                    ) : (
                                                        <>
                                                            <span>إخفاء الأيام</span>
                                                            <ChevronUp className="w-3.5 h-3.5" />
                                                        </>
                                                    )}
                                                </button>
                                            )}
                                        </div>

                                        {payrolls.length === 0 ? (
                                            <p className="text-xs text-[#9A978F]">لا توجد سجلات صرف لهذا الشهر (الموظف غير نشط أو لم يبدأ بعد).</p>
                                        ) : emp.pay_frequency === 'daily' ? (
                                            !isDailyCollapsed && (
                                                <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-11 gap-1.5">
                                                    {payrolls.map((p) => (
                                                        <label
                                                            key={p.id}
                                                            className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center cursor-pointer transition-all select-none ${
                                                                p.is_paid
                                                                    ? 'bg-[#EEF4F1] border-[#2E5A44] text-[#2E5A44]'
                                                                    : 'bg-[#FAF9F6] border-[#E2E0DA] text-[#5C5950] hover:bg-[#F4F3EF]'
                                                            }`}
                                                        >
                                                            <span className="text-[10px] font-bold truncate w-full">{p.period_label}</span>
                                                            <input
                                                                type="checkbox"
                                                                checked={p.is_paid}
                                                                onChange={() => togglePaid(p)}
                                                                className="mt-1.5 w-4 h-4 accent-[#2E5A44] cursor-pointer"
                                                            />
                                                            <span className="text-[9px] mt-0.5 font-semibold">
                                                                {p.is_paid ? 'قبض' : 'لم يقبض'}
                                                            </span>
                                                        </label>
                                                    ))}
                                                </div>
                                            )
                                        ) : emp.pay_frequency === 'weekly' ? (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                                {payrolls.map((p) => (
                                                    <label
                                                        key={p.id}
                                                        className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-all select-none ${
                                                            p.is_paid
                                                                ? 'bg-[#EEF4F1] border-[#2E5A44]'
                                                                : 'bg-[#FAF9F6] border-[#E2E0DA] hover:bg-[#F4F3EF]'
                                                        }`}
                                                    >
                                                        <div>
                                                            <div className="text-xs font-bold text-[#1A2D23]">{p.period_label}</div>
                                                            <div className="text-[11px] font-semibold text-[#7C7870] mt-0.5">
                                                                {fmtCurrency(p.base_salary)} • {p.is_paid ? `قبض (${p.paid_at || 'تم'})` : 'لم يقبض'}
                                                            </div>
                                                        </div>
                                                        <input
                                                            type="checkbox"
                                                            checked={p.is_paid}
                                                            onChange={() => togglePaid(p)}
                                                            className="w-5 h-5 accent-[#2E5A44] cursor-pointer flex-shrink-0"
                                                        />
                                                    </label>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                {payrolls.map((p) => (
                                                    <label
                                                        key={p.id}
                                                        className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-all select-none ${
                                                            p.is_paid
                                                                ? 'bg-[#EEF4F1] border-[#2E5A44]'
                                                                : 'bg-[#FAF9F6] border-[#E2E0DA] hover:bg-[#F4F3EF]'
                                                        }`}
                                                    >
                                                        <div>
                                                            <div className="text-sm font-bold text-[#1A2D23]">{p.period_label}</div>
                                                            <div className="text-xs font-semibold text-[#7C7870] mt-0.5">
                                                                {fmtCurrency(p.base_salary)} • {p.is_paid ? `تم الصرف (${p.paid_at || 'تم'})` : 'لم يقبض بعد'}
                                                            </div>
                                                        </div>
                                                        <input
                                                            type="checkbox"
                                                            checked={p.is_paid}
                                                            onChange={() => togglePaid(p)}
                                                            className="w-5 h-5 accent-[#2E5A44] cursor-pointer flex-shrink-0"
                                                        />
                                                    </label>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Multiple Deductions Section */}
                                    <div className="pt-3 border-t border-[#F0EDE8]">
                                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                                            <span className="text-xs font-bold text-[#5C5950] flex items-center gap-1.5">
                                                <MinusCircle className="w-3.5 h-3.5 text-[#C0392B]" />
                                                الخصومات المسجلة في {selectedMonthLabel} ({deductions.length})
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => openAddDeduction(emp)}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border border-[#E8A09A] bg-[#FDEEEC] text-[#C0392B] hover:bg-[#FADBD8] transition-colors cursor-pointer"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                                <span>إضافة خصم</span>
                                            </button>
                                        </div>

                                        {deductions.length === 0 ? (
                                            <p className="text-xs text-[#9A978F]">لا توجد خصومات على هذا الموظف في {selectedMonthLabel}</p>
                                        ) : (
                                            <div className="flex flex-wrap gap-2">
                                                {deductions.map((ded) => (
                                                    <div
                                                        key={ded.id}
                                                        className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#FDEEEC] border border-[#E8A09A] text-xs"
                                                    >
                                                        <span className="font-black text-[#C0392B]">{fmtCurrency(ded.amount)}</span>
                                                        {ded.note && <span className="font-semibold text-[#5C5950]">— {ded.note}</span>}
                                                        <span className="text-[10px] text-[#9A978F]" dir="ltr">{ded.deducted_at}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteDeduction(ded.id)}
                                                            title="حذف الخصم"
                                                            className="p-0.5 rounded hover:bg-[#FADBD8] text-[#C0392B] cursor-pointer"
                                                        >
                                                            <X className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* Add/Edit Employee Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs" dir="rtl">
                    <div className="bg-white rounded-3xl border border-[#EAE8E2] w-full max-w-md p-6 shadow-2xl relative">
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(false)}
                            className="absolute left-5 top-5 p-2 rounded-xl hover:bg-[#FAF9F6] text-[#9A978F]"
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
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-5 py-2.5 rounded-xl text-sm font-bold border border-[#E2E0DA] text-[#5C5950] hover:bg-[#FAF9F6] cursor-pointer"
                                >
                                    إلغاء
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Add Deduction Modal */}
            {deductionTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs" dir="rtl">
                    <div className="bg-white rounded-3xl border border-[#EAE8E2] w-full max-w-sm p-6 shadow-2xl relative">
                        <button
                            type="button"
                            onClick={() => setDeductionTarget(null)}
                            className="absolute left-5 top-5 p-2 rounded-xl hover:bg-[#FAF9F6] text-[#9A978F]"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        <div className="flex items-center gap-2.5 mb-5">
                            <div className="w-10 h-10 rounded-xl bg-[#FDEEEC] flex items-center justify-center text-[#C0392B]">
                                <MinusCircle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-[#1A2D23]">إضافة خصم</h3>
                                <p className="text-xs text-[#9A978F]">{deductionTarget.name} • {selectedMonthLabel}</p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmitDeduction} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-[#5C5950] mb-1">قيمة الخصم (ج.م)</label>
                                <input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    required
                                    autoFocus
                                    value={deductionForm.data.amount}
                                    onChange={(e) => deductionForm.setData('amount', e.target.value)}
                                    placeholder="مثال: 150"
                                    className="w-full px-3.5 py-2.5 rounded-xl text-sm font-bold border border-[#E8A09A] bg-[#FDEEEC]/40 focus:outline-none focus:border-[#C0392B]"
                                />
                                {deductionForm.errors.amount && (
                                    <p className="text-xs text-[#C0392B] font-bold mt-1">{deductionForm.errors.amount}</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#5C5950] mb-1">سبب الخصم (اختياري)</label>
                                <input
                                    type="text"
                                    value={deductionForm.data.note}
                                    onChange={(e) => deductionForm.setData('note', e.target.value)}
                                    placeholder="مثال: تأخير / سلفة / تلف منتج"
                                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[#E2E0DA] bg-[#F4F3EF] focus:outline-none focus:border-[#2E5A44]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#5C5950] mb-1">التاريخ</label>
                                <input
                                    type="date"
                                    value={deductionForm.data.deducted_at}
                                    onChange={(e) => deductionForm.setData('deducted_at', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[#E2E0DA] bg-[#F4F3EF] focus:outline-none focus:border-[#2E5A44]"
                                />
                            </div>

                            <div className="flex gap-3 pt-1">
                                <button
                                    type="submit"
                                    disabled={deductionForm.processing}
                                    className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white bg-[#C0392B] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                                >
                                    {deductionForm.processing ? 'جارٍ الإضافة...' : 'إضافة الخصم'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDeductionTarget(null)}
                                    className="px-5 py-2.5 rounded-xl text-sm font-bold border border-[#E2E0DA] text-[#5C5950] hover:bg-[#FAF9F6] cursor-pointer"
                                >
                                    إلغاء
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={!!deleteTarget}
                title="حذف الموظف"
                message={`هل أنت متأكد من حذف الموظف "${deleteTarget?.name}"؟ سيتم حذف جميع سجلات رواتبه الشهرية وخصوماته.`}
                confirmText="حذف"
                cancelText="إلغاء"
                variant="danger"
                onConfirm={() => {
                    if (deleteTarget) {
                        router.delete(`/employees/${deleteTarget.id}`, { preserveScroll: true })
                        setDeleteTarget(null)
                    }
                }}
                onCancel={() => setDeleteTarget(null)}
            />
        </AppLayout>
    )
}
