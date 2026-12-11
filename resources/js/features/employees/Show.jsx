import { useState, useEffect } from 'react'
import { router, useForm, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import ConfirmDialog from '../../shared/components/ConfirmDialog'
import EmployeeFormModal from './components/EmployeeFormModal'
import { FREQUENCY_LABELS, fmtCurrency } from './utils'
import {
    Phone, CalendarDays, CheckCircle, AlertCircle, Edit2, Trash2,
    X, MinusCircle, ChevronDown, ChevronUp, Plus, ArrowRight,
} from 'lucide-react'

export default function EmployeeShow({ employee, selectedMonth, selectedMonthLabel, daysInMonth = 30 }) {
    const { flash } = usePage().props
    const [alert, setAlert] = useState(null)
    const [isEditOpen, setIsEditOpen] = useState(false)
    const [deleteTarget, setDeleteTarget] = useState(false)
    const [showDeductionModal, setShowDeductionModal] = useState(false)
    const [collapsedDaily, setCollapsedDaily] = useState(false)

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

    const deductionForm = useForm({
        year: Number((selectedMonth || '').split('-')[0]) || new Date().getFullYear(),
        month: Number((selectedMonth || '').split('-')[1]) || (new Date().getMonth() + 1),
        amount: '',
        note: '',
        deducted_at: new Date().toISOString().slice(0, 10),
    })

    const openAddDeduction = () => {
        const [yStr, mStr] = (selectedMonth || '').split('-')
        deductionForm.clearErrors()
        deductionForm.setData({
            year: Number(yStr) || new Date().getFullYear(),
            month: Number(mStr) || (new Date().getMonth() + 1),
            amount: '',
            note: '',
            deducted_at: new Date().toISOString().slice(0, 10),
        })
        setShowDeductionModal(true)
    }

    const handleSubmitDeduction = (e) => {
        e.preventDefault()
        deductionForm.post(`/employees/${employee.id}/deductions`, {
            preserveScroll: true,
            onSuccess: () => {
                setShowDeductionModal(false)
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
        router.get(`/employees/${employee.id}`, { month: nextMonth }, { preserveScroll: true })
    }

    const togglePaid = (payroll) => {
        router.patch(`/employees/payrolls/${payroll.id}`, {
            is_paid: !payroll.is_paid,
        }, { preserveScroll: true })
    }

    const toggleHoliday = (payroll) => {
        router.patch(`/employees/payrolls/${payroll.id}`, {
            is_holiday: !payroll.is_holiday,
        }, { preserveScroll: true })
    }

    const freqInfo = FREQUENCY_LABELS[employee.pay_frequency] || FREQUENCY_LABELS.monthly
    const mStats = employee.month_stats || {}
    const payrolls = employee.payrolls || []
    const deductions = employee.deductions || []

    return (
        <AppLayout title={`ملف الموظف: ${employee.name}`} subtitle="تفاصيل الصرف والأيام والأجازات والخصومات الشهرية">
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

                {/* Back & Month Filter Toolbar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl p-4 border border-[#EAE8E2]">
                    <button
                        type="button"
                        onClick={() => router.get('/employees', { month: selectedMonth })}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#EAE8E2] text-xs font-bold text-[#1A2D23] hover:bg-[#FAF9F6] transition-colors cursor-pointer w-fit"
                    >
                        <ArrowRight className="w-4 h-4 text-[#2E5A44]" />
                        <span>العودة لقائمة الموظفين</span>
                    </button>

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
                </div>

                {/* Profile Header & Month Stats */}
                <div className={`bg-white rounded-2xl border border-[#EAE8E2] p-5 space-y-5 ${!employee.is_active ? 'opacity-75' : ''}`}>
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#F0EDE8]">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-2xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44] font-black text-lg flex-shrink-0">
                                {employee.name.charAt(0)}
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="text-lg font-bold text-[#1A2D23]">{employee.name}</h2>
                                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#EEF4F1] text-[#2E5A44]">
                                        قبض {freqInfo.title} ({fmtCurrency(employee.salary)})
                                    </span>
                                    {!employee.is_active && (
                                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#F4F3EF] text-[#7C7870]">غير نشط</span>
                                    )}
                                </div>
                                <div className="text-xs text-[#7C7870] flex items-center gap-3 mt-1">
                                    <span className="inline-flex items-center gap-1" dir="ltr">
                                        <Phone className="w-3.5 h-3.5" />
                                        {employee.phone}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-4 px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2] text-xs">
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
                                    {(mStats.holidays_count ?? 0) > 0 && (
                                        <span className="text-[10px] font-bold text-[#B45309] block">
                                            أجازة: {mStats.holidays_count}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setIsEditOpen(true)}
                                    title="تعديل الموظف"
                                    className="p-2 rounded-lg border border-[#EAE8E2] text-[#2E5A44] hover:bg-[#EEF4F1] cursor-pointer"
                                >
                                    <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDeleteTarget(true)}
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
                        <div className="flex items-center justify-between gap-2 mb-3">
                            <span className="text-xs font-bold text-[#5C5950]">
                                كشف الصرف ({selectedMonthLabel}) — {mStats.periods_paid ?? 0} من {mStats.periods_total ?? 0} مدفوع
                                {(mStats.holidays_count ?? 0) > 0 && (
                                    <span className="mr-2 text-[#B45309]">• {mStats.holidays_count} يوم أجازة</span>
                                )}
                            </span>
                            {employee.pay_frequency === 'daily' && payrolls.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setCollapsedDaily((prev) => !prev)}
                                    className="text-xs font-bold text-[#2E5A44] flex items-center gap-1 hover:underline cursor-pointer"
                                >
                                    {collapsedDaily ? (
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
                        ) : employee.pay_frequency === 'daily' ? (
                            !collapsedDaily && (
                                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
                                    {payrolls.map((p) => {
                                        const cardStyle = p.is_paid
                                            ? 'bg-[#EEF4F1] border-[#2E5A44] text-[#2E5A44]'
                                            : p.is_holiday
                                            ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                                            : 'bg-[#FAF9F6] border-[#E2E0DA] text-[#5C5950]'

                                        return (
                                            <div
                                                key={p.id}
                                                className={`flex flex-col justify-between p-2.5 rounded-xl border text-center transition-all select-none ${cardStyle}`}
                                            >
                                                <span className="text-[11px] font-bold truncate w-full">{p.period_label}</span>

                                                <div className="flex items-center justify-center gap-2.5 mt-2">
                                                    <label className="flex flex-col items-center gap-0.5 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={!!p.is_paid}
                                                            onChange={() => togglePaid(p)}
                                                            className="w-4 h-4 accent-[#2E5A44] cursor-pointer"
                                                        />
                                                        <span className="text-[9px] font-bold text-[#2E5A44]">قبض</span>
                                                    </label>

                                                    <label className="flex flex-col items-center gap-0.5 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={!!p.is_holiday}
                                                            onChange={() => toggleHoliday(p)}
                                                            className="w-4 h-4 accent-[#D97706] cursor-pointer"
                                                        />
                                                        <span className="text-[9px] font-bold text-[#B45309]">أجازة</span>
                                                    </label>
                                                </div>

                                                <span className="text-[9px] mt-1.5 font-semibold">
                                                    {p.is_paid ? 'تم الصرف' : (p.is_holiday ? 'أجازة (مقبضش)' : 'لم يقبض')}
                                                </span>
                                            </div>
                                        )
                                    })}
                                </div>
                            )
                        ) : employee.pay_frequency === 'weekly' ? (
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
                    <div className="pt-4 border-t border-[#F0EDE8]">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <span className="text-xs font-bold text-[#5C5950] flex items-center gap-1.5">
                                <MinusCircle className="w-3.5 h-3.5 text-[#C0392B]" />
                                الخصومات المسجلة في {selectedMonthLabel} ({deductions.length})
                            </span>
                            <button
                                type="button"
                                onClick={openAddDeduction}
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
            </div>

            <EmployeeFormModal
                open={isEditOpen}
                editingEmployee={employee}
                daysInMonth={daysInMonth}
                onClose={() => setIsEditOpen(false)}
            />

            {/* Add Deduction Modal */}
            {showDeductionModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
                    onClick={(e) => e.target === e.currentTarget && setShowDeductionModal(false)}
                    dir="rtl"
                >
                    <div className="bg-white rounded-3xl border border-[#EAE8E2] w-full max-w-sm p-6 shadow-2xl relative">
                        <button
                            type="button"
                            onClick={() => setShowDeductionModal(false)}
                            className="absolute left-5 top-5 p-2 rounded-xl hover:bg-[#FAF9F6] text-[#9A978F] cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        <div className="flex items-center gap-2.5 mb-5">
                            <div className="w-10 h-10 rounded-xl bg-[#FDEEEC] flex items-center justify-center text-[#C0392B]">
                                <MinusCircle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-[#1A2D23]">إضافة خصم</h3>
                                <p className="text-xs text-[#9A978F]">{employee.name} • {selectedMonthLabel}</p>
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
                                    onClick={() => setShowDeductionModal(false)}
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
                open={deleteTarget}
                title="حذف الموظف"
                message={`هل أنت متأكد من حذف الموظف "${employee.name}"؟ سيتم حذف جميع سجلات رواتبه الشهرية وخصوماته.`}
                confirmText="حذف"
                cancelText="إلغاء"
                variant="danger"
                onConfirm={() => {
                    router.delete(`/employees/${employee.id}`)
                    setDeleteTarget(false)
                }}
                onCancel={() => setDeleteTarget(false)}
            />
        </AppLayout>
    )
}
