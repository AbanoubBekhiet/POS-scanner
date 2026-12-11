import { useState, useEffect } from 'react'
import { router, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import { SearchInput } from '../../shared/components'
import ConfirmDialog from '../../shared/components/ConfirmDialog'
import EmployeeFormModal from './components/EmployeeFormModal'
import { FREQUENCY_LABELS, fmtCurrency } from './utils'
import {
    UserCheck, Plus, Phone, CalendarDays,
    CheckCircle, AlertCircle, Edit2, Trash2, X, ArrowLeft,
} from 'lucide-react'

export default function EmployeesIndex({
    employees = [],
    selectedMonth,
    selectedMonthLabel,
    daysInMonth = 30,
    summary = {},
    filters = {},
}) {
    const { flash } = usePage().props
    const [alert, setAlert] = useState(null)
    const [search, setSearch] = useState(filters?.search || '')
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingEmployee, setEditingEmployee] = useState(null)
    const [deleteTarget, setDeleteTarget] = useState(null)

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

    useEffect(() => {
        const timer = setTimeout(() => {
            if (search !== (filters?.search || '')) {
                router.get('/employees', {
                    month: selectedMonth,
                    search: search || undefined,
                }, { preserveState: true, replace: true })
            }
        }, 300)
        return () => clearTimeout(timer)
    }, [search])

    const handleMonthChange = (e) => {
        const nextMonth = e.target.value
        if (!nextMonth) return
        router.get('/employees', {
            month: nextMonth,
            search: search || undefined,
        }, { preserveScroll: true })
    }

    const openAdd = () => {
        setEditingEmployee(null)
        setIsModalOpen(true)
    }

    const openEdit = (e, emp) => {
        e.stopPropagation()
        setEditingEmployee(emp)
        setIsModalOpen(true)
    }

    const openDelete = (e, emp) => {
        e.stopPropagation()
        setDeleteTarget(emp)
    }

    const goToProfile = (emp) => {
        router.get(`/employees/${emp.id}`, { month: selectedMonth })
    }

    return (
        <AppLayout title="الموظفين" subtitle="اختر موظفاً لعرض ملفه وتفاصيل الصرف والخصومات">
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
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white rounded-2xl p-4 border border-[#EAE8E2]">
                    <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                        <SearchInput
                            placeholder="ابحث عن موظف بالاسم أو الهاتف..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full sm:w-72"
                        />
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
                        <p className="text-[11px] text-[#7C7870] mt-1">أيام/أسابيع/شهور بانتظار الصرف</p>
                    </div>
                    <div className="bg-white rounded-2xl p-4 border border-[#EAE8E2]">
                        <p className="text-xs font-semibold text-[#9A978F]">إجمالي الخصومات</p>
                        <p className="text-xl font-black text-[#C0392B] mt-1">{fmtCurrency(summary.total_deductions)}</p>
                        <p className="text-[11px] text-[#7C7870] mt-1">
                            {summary.deductions_count ?? 0} خصم مسجل في الشهر
                        </p>
                    </div>
                </div>

                {/* Minimal Employee Cards Grid */}
                {employees.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-[#EAE8E2] p-12 text-center">
                        <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44]">
                            <UserCheck className="w-7 h-7" />
                        </div>
                        <h3 className="text-base font-bold text-[#1A2D23]">
                            {search ? 'لا يوجد موظفون مطابقون للبحث' : 'لا يوجد موظفون مضافون بعد'}
                        </h3>
                        <p className="text-xs text-[#9A978F] mt-1">
                            {search
                                ? 'جرّب البحث باسم آخر أو رقم هاتف مختلف'
                                : 'أضف أول موظف ليظهر في القائمة وتتمكن من إدارة ملفه وكشف صرفه'}
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {employees.map((emp) => {
                            const freqInfo = FREQUENCY_LABELS[emp.pay_frequency] || FREQUENCY_LABELS.monthly
                            const mStats = emp.month_stats || {}

                            return (
                                <div
                                    key={emp.id}
                                    onClick={() => goToProfile(emp)}
                                    className={`bg-white rounded-2xl border border-[#EAE8E2] hover:border-[#ADCBBB] hover:shadow-md transition-all p-5 cursor-pointer flex flex-col justify-between gap-4 ${
                                        !emp.is_active ? 'opacity-65' : ''
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-11 h-11 rounded-xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44] font-black text-base flex-shrink-0">
                                                {emp.name.charAt(0)}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <h3 className="text-base font-bold text-[#1A2D23] truncate">{emp.name}</h3>
                                                    {!emp.is_active && (
                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F4F3EF] text-[#7C7870]">
                                                            غير نشط
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-xs text-[#7C7870] flex items-center gap-2 mt-1">
                                                    <span className="inline-flex items-center gap-1" dir="ltr">
                                                        <Phone className="w-3 h-3" />
                                                        {emp.phone}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1 flex-shrink-0">
                                            <button
                                                type="button"
                                                onClick={(e) => openEdit(e, emp)}
                                                title="تعديل الموظف"
                                                className="p-1.5 rounded-lg border border-[#EAE8E2] text-[#2E5A44] hover:bg-[#EEF4F1] cursor-pointer"
                                            >
                                                <Edit2 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => openDelete(e, emp)}
                                                title="حذف الموظف"
                                                className="p-1.5 rounded-lg border border-[#EAE8E2] text-[#C0392B] hover:bg-[#FDEEEC] cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#F0EDE8] text-xs">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EEF4F1] text-[#2E5A44]">
                                                قبض {freqInfo.title} ({fmtCurrency(emp.salary)})
                                            </span>
                                            <span className="text-[11px] font-bold text-[#5C5950]">
                                                الصافي: <strong className="text-[#1A2D23]">{fmtCurrency(mStats.net_total)}</strong>
                                            </span>
                                        </div>
                                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2E5A44] flex-shrink-0">
                                            <span>الملف</span>
                                            <ArrowLeft className="w-3.5 h-3.5" />
                                        </span>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>

            <EmployeeFormModal
                open={isModalOpen}
                editingEmployee={editingEmployee}
                daysInMonth={daysInMonth}
                onClose={() => setIsModalOpen(false)}
            />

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
