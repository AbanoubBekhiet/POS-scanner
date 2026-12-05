import { useState, useEffect, useRef } from 'react'
import { router, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import { SearchInput } from '../../shared/components'
import OrderDetailsModal, { buildPrintHTML } from '../orders/components/OrderDetailsModal'
import DiscountModal from '../orders/components/DiscountModal'
import ReturnModal from '../orders/components/ReturnModal'
import { printA5 } from '../../shared/utils/printA5'
import {
    Clock, UserCheck, ChevronDown, ChevronUp, ShoppingCart,
    Wallet, Eye, Printer, ExternalLink, AlertCircle, CheckCircle, X, FileText,
} from 'lucide-react'

function fmtMoney(val) {
    return `${(parseFloat(val) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج.م`
}

export default function ShiftsIndex({
    shifts = { data: [], current_page: 1, next_page: null },
    filters = {},
}) {
    const { flash, appSettings } = usePage().props
    const [alert, setAlert] = useState(null)

    const [search, setSearch] = useState(filters?.search || '')
    const [statusFilter, setStatusFilter] = useState(filters?.status || 'all')

    // Infinite scroll state
    const [loadedShifts, setLoadedShifts] = useState(shifts.data || [])
    const [nextPage, setNextPage] = useState(shifts.next_page)
    const [isLoadingMore, setIsLoadingMore] = useState(false)
    const loadMoreRef = useRef(null)

    // Expandable shift orders state
    const [expandedIds, setExpandedIds] = useState({})
    const [shiftOrdersMap, setShiftOrdersMap] = useState({})
    const [loadingShiftIds, setLoadingShiftIds] = useState({})

    // Order details / discount / return modals
    const [detailsOrder, setDetailsOrder] = useState(null)
    const [discountOrder, setDiscountOrder] = useState(null)
    const [returnOrder, setReturnOrder] = useState(null)
    const [loadingDetails, setLoadingDetails] = useState(false)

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
        if (shifts.current_page === 1) {
            setLoadedShifts(shifts.data || [])
        } else {
            setLoadedShifts(prev => {
                const existingIds = new Set(prev.map(s => s.id))
                const fresh = (shifts.data || []).filter(s => !existingIds.has(s.id))
                return [...prev, ...fresh]
            })
        }
        setNextPage(shifts.next_page)
        setIsLoadingMore(false)
    }, [shifts])

    useEffect(() => {
        const timer = setTimeout(() => {
            if (search !== (filters?.search || '')) {
                router.get('/shifts', {
                    search: search || undefined,
                    status: statusFilter !== 'all' ? statusFilter : undefined,
                }, { preserveState: true, replace: true })
            }
        }, 300)
        return () => clearTimeout(timer)
    }, [search])

    const handleStatusChange = (nextStatus) => {
        setStatusFilter(nextStatus)
        router.get('/shifts', {
            search: search || undefined,
            status: nextStatus !== 'all' ? nextStatus : undefined,
        }, { preserveState: true, replace: true })
    }

    const loadMore = () => {
        if (!nextPage || isLoadingMore) return
        setIsLoadingMore(true)
        const queryParams = { page: nextPage }
        if (search) queryParams.search = search
        if (statusFilter !== 'all') queryParams.status = statusFilter

        router.get('/shifts', queryParams, {
            preserveState: true,
            preserveScroll: true,
            only: ['shifts'],
        })
    }

    useEffect(() => {
        if (!nextPage || isLoadingMore) return
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting) loadMore()
        }, { threshold: 0.1 })
        if (loadMoreRef.current) observer.observe(loadMoreRef.current)
        return () => { if (loadMoreRef.current) observer.unobserve(loadMoreRef.current) }
    }, [nextPage, isLoadingMore, search, statusFilter])

    const toggleExpandShift = async (shiftId) => {
        const nextOpen = !expandedIds[shiftId]
        setExpandedIds(prev => ({ ...prev, [shiftId]: nextOpen }))

        if (nextOpen && !shiftOrdersMap[shiftId] && !loadingShiftIds[shiftId]) {
            setLoadingShiftIds(prev => ({ ...prev, [shiftId]: true }))
            try {
                const res = await fetch(`/shifts/${shiftId}/orders`, {
                    headers: { Accept: 'application/json' },
                })
                const json = await res.json()
                setShiftOrdersMap(prev => ({ ...prev, [shiftId]: json.orders || [] }))
            } catch {
                setAlert({ type: 'error', message: 'تعذر تحميل فواتير هذا الشفت' })
            } finally {
                setLoadingShiftIds(prev => ({ ...prev, [shiftId]: false }))
            }
        }
    }

    const openOrderDetails = async (orderId) => {
        setLoadingDetails(true)
        try {
            const res = await fetch(`/orders/${orderId}`, { headers: { Accept: 'application/json' } })
            const json = await res.json()
            setDetailsOrder(json.order)
        } catch {
            setAlert({ type: 'error', message: 'تعذر تحميل تفاصيل الفاتورة' })
        } finally {
            setLoadingDetails(false)
        }
    }

    const printOrderReceipt = async (orderId) => {
        setLoadingDetails(true)
        try {
            const res = await fetch(`/orders/${orderId}`, { headers: { Accept: 'application/json' } })
            const json = await res.json()
            const html = buildPrintHTML(json.order, appSettings || {})
            await printA5(html)
        } catch {
            setAlert({ type: 'error', message: 'تعذر طباعة الفاتورة' })
        } finally {
            setLoadingDetails(false)
        }
    }

    return (
        <AppLayout title="سجل وتفاصيل الشفتات" subtitle="متابعة مواعيد الفتح والتقفيل ومبالغ الدرج وفواتير كل شفت">
            {detailsOrder && (
                <OrderDetailsModal
                    order={detailsOrder}
                    onClose={() => setDetailsOrder(null)}
                    onDiscount={(o) => setDiscountOrder(o)}
                    onReturn={(o) => setReturnOrder(o)}
                />
            )}
            {discountOrder && <DiscountModal order={discountOrder} onClose={() => setDiscountOrder(null)} />}
            {returnOrder && <ReturnModal order={returnOrder} onClose={() => setReturnOrder(null)} />}

            {loadingDetails && (
                <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/20">
                    <div className="w-8 h-8 border-2 border-[#2E5A44] border-t-transparent rounded-full animate-spin" />
                </div>
            )}

            <div className="space-y-5" dir="rtl">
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

                {/* Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl p-4 border border-[#EAE8E2]">
                    <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                        <SearchInput
                            placeholder="بحث باسم الموظف أو تاريخ الشفت..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="sm:w-72"
                        />

                        <div className="flex items-center gap-1.5 bg-[#FAF9F6] p-1 rounded-xl border border-[#E2E0DA]">
                            {[
                                { value: 'all', label: 'الكل' },
                                { value: 'open', label: 'مفتوح' },
                                { value: 'closed', label: 'مغلق' },
                            ].map(opt => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => handleStatusChange(opt.value)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                        statusFilter === opt.value
                                            ? 'bg-[#2E5A44] text-white'
                                            : 'text-[#5C5950] hover:bg-[#EAE8E2]'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => router.visit('/pos')}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2E5A44] hover:bg-[#244735] text-white text-xs font-bold transition-all active:scale-95 shadow-sm cursor-pointer"
                    >
                        <ShoppingCart className="w-4 h-4" />
                        <span>العودة لشاشة البيع (POS)</span>
                    </button>
                </div>

                {/* Shifts List */}
                {loadedShifts.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-[#EAE8E2] p-12 text-center">
                        <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44]">
                            <Clock className="w-7 h-7" />
                        </div>
                        <h3 className="text-base font-bold text-[#1A2D23]">لا توجد شفتات مسجلة مطابقة للبحث</h3>
                        <p className="text-xs text-[#9A978F] mt-1">عند فتح أول شفت من شاشة الـ POS ستظهر جميع تفاصيله هنا</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {loadedShifts.map((shift) => {
                            const isOpen = shift.status === 'open'
                            const isExpanded = !!expandedIds[shift.id]
                            const isLoadingOrders = !!loadingShiftIds[shift.id]
                            const shiftOrders = shiftOrdersMap[shift.id] || []
                            const diff = shift.cash_difference

                            return (
                                <div
                                    key={shift.id}
                                    className="bg-white rounded-2xl border transition-all overflow-hidden"
                                    style={{ borderColor: isExpanded ? '#ADCBBB' : '#EAE8E2' }}
                                >
                                    {/* Clickable Shift Summary Card Header */}
                                    <button
                                        type="button"
                                        onClick={() => toggleExpandShift(shift.id)}
                                        className="w-full text-right p-5 hover:bg-[#FAF9F6]/70 transition-colors cursor-pointer"
                                    >
                                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                            {/* Right: Employee & Shift times */}
                                            <div className="flex items-start gap-3">
                                                <div
                                                    className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                                                    style={{
                                                        backgroundColor: isOpen ? '#EEF4F1' : '#F4F3EF',
                                                        color: isOpen ? '#2E5A44' : '#5C5950',
                                                    }}
                                                >
                                                    <UserCheck className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="text-sm font-black text-[#1A2D23]">{shift.day_label}</span>
                                                        <span
                                                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                                                isOpen
                                                                    ? 'bg-[#EBF5EF] text-[#2E5A44] border border-[#ADCBBB]'
                                                                    : 'bg-[#F4F3EF] text-[#5C5950]'
                                                            }`}
                                                        >
                                                            {isOpen ? 'شفت مفتوح الآن' : 'شفت مغلق'}
                                                        </span>
                                                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-[#EAE8E2] text-[#2E5A44]">
                                                            الموظف: {shift.employee_name}
                                                        </span>
                                                        {shift.opened_by_name && (
                                                            <span className="text-[11px] text-[#9A978F]">
                                                                (حساب: {shift.opened_by_name})
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#7C7870] mt-2">
                                                        <span>
                                                            <strong className="text-[#5C5950]">وقت الفتح:</strong> {shift.opened_at || '—'}
                                                        </span>
                                                        <span>
                                                            <strong className="text-[#5C5950]">وقت التقفيل:</strong> {shift.closed_at || 'لا يزال مفتوحاً'}
                                                        </span>
                                                        <span>
                                                            <strong className="text-[#5C5950]">المدة:</strong> {shift.duration}
                                                        </span>
                                                    </div>

                                                    {shift.notes && (
                                                        <p className="text-xs text-[#7C7870] mt-1.5">
                                                            <strong className="text-[#5C5950]">ملاحظات:</strong> {shift.notes}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Left: Expand indicator + invoice count */}
                                            <div className="flex items-center gap-3 self-end lg:self-center flex-shrink-0">
                                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2] text-xs font-bold text-[#1A2D23]">
                                                    <FileText className="w-3.5 h-3.5 text-[#2E5A44]" />
                                                    {shift.orders_count ?? 0} فاتورة
                                                </span>
                                                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EEF4F1] text-[#2E5A44] text-xs font-bold">
                                                    <span>{isExpanded ? 'إخفاء الفواتير' : 'عرض الفواتير'}</span>
                                                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Drawer & Financial Breakdown Grid */}
                                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-4 pt-4 border-t border-[#F0EDE8]">
                                            <div className="rounded-xl p-2.5 bg-[#FAF9F6] border border-[#EAE8E2]">
                                                <div className="text-[11px] text-[#9A978F] font-semibold">كان في الدرج (الافتتاح)</div>
                                                <div className="text-sm font-black text-[#1A2D23] mt-0.5">{fmtMoney(shift.opening_cash)}</div>
                                            </div>

                                            <div className="rounded-xl p-2.5 bg-[#FAF9F6] border border-[#EAE8E2]">
                                                <div className="text-[11px] text-[#9A978F] font-semibold">إجمالي الفواتير</div>
                                                <div className="text-sm font-black text-[#2E5A44] mt-0.5">{fmtMoney(shift.total_sales)}</div>
                                            </div>

                                            <div className="rounded-xl p-2.5 bg-[#FAF9F6] border border-[#EAE8E2]">
                                                <div className="text-[11px] text-[#9A978F] font-semibold">المحصل نقدياً (كاش)</div>
                                                <div className="text-sm font-black text-[#1A2D23] mt-0.5">{fmtMoney(shift.collected_cash)}</div>
                                            </div>

                                            <div className="rounded-xl p-2.5 bg-[#FAF9F6] border border-[#EAE8E2]">
                                                <div className="text-[11px] text-[#9A978F] font-semibold">مبيعات الآجل</div>
                                                <div className="text-sm font-black text-[#D97706] mt-0.5">{fmtMoney(shift.credit_sales)}</div>
                                            </div>

                                            <div className="rounded-xl p-2.5 bg-[#EEF4F1] border border-[#ADCBBB]">
                                                <div className="text-[11px] text-[#2E5A44] font-semibold">المتوقع في الدرج</div>
                                                <div className="text-sm font-black text-[#2E5A44] mt-0.5">{fmtMoney(shift.expected_cash)}</div>
                                            </div>

                                            <div
                                                className="rounded-xl p-2.5 border"
                                                style={{
                                                    backgroundColor: shift.closing_cash !== null ? '#FFFFFF' : '#FAF9F6',
                                                    borderColor: diff === null
                                                        ? '#EAE8E2'
                                                        : diff === 0
                                                        ? '#ADCBBB'
                                                        : diff > 0
                                                        ? '#93C5FD'
                                                        : '#E8A09A',
                                                }}
                                            >
                                                <div className="text-[11px] text-[#9A978F] font-semibold">اتقفل بكام في الدرج</div>
                                                <div className="text-sm font-black text-[#1A2D23] mt-0.5">
                                                    {isOpen
                                                        ? 'لم يُقفل بعد'
                                                        : (shift.closing_cash !== null ? fmtMoney(shift.closing_cash) : 'أُقفل بدون جرد')}
                                                </div>
                                                {diff !== null && (
                                                    <div
                                                        className="text-[10px] font-bold mt-0.5"
                                                        style={{
                                                            color: diff === 0 ? '#2E5A44' : diff > 0 ? '#2563EB' : '#C0392B',
                                                        }}
                                                    >
                                                        {diff === 0
                                                            ? 'مطابق للمتوقع'
                                                            : diff > 0
                                                            ? `زيادة +${fmtMoney(diff)}`
                                                            : `عجز ${fmtMoney(diff)}`}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </button>

                                    {/* Expandable Shift Invoices List */}
                                    {isExpanded && (
                                        <div className="border-t border-[#EAE8E2] bg-[#FAF9F6] p-4 sm:p-5">
                                            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                                <h4 className="text-xs font-bold text-[#1A2D23] flex items-center gap-1.5">
                                                    <Wallet className="w-4 h-4 text-[#2E5A44]" />
                                                    <span>فواتير {shift.day_label} ({shift.employee_name})</span>
                                                </h4>
                                                <button
                                                    type="button"
                                                    onClick={() => router.get('/orders', { shift_id: shift.id })}
                                                    className="inline-flex items-center gap-1 text-xs font-bold text-[#2E5A44] hover:underline cursor-pointer"
                                                >
                                                    <span>فتح في شاشة الطلبات</span>
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                </button>
                                            </div>

                                            {isLoadingOrders ? (
                                                <div className="py-8 flex items-center justify-center gap-2 text-xs font-semibold text-[#7C7870]">
                                                    <div className="w-5 h-5 border-2 border-[#2E5A44] border-t-transparent rounded-full animate-spin" />
                                                    <span>جارٍ تحميل فواتير الشفت...</span>
                                                </div>
                                            ) : shiftOrders.length === 0 ? (
                                                <div className="py-6 text-center text-xs font-semibold text-[#9A978F] bg-white rounded-xl border border-[#EAE8E2]">
                                                    لا توجد فواتير مسجلة في هذا الشفت
                                                </div>
                                            ) : (
                                                <div className="bg-white rounded-xl border border-[#EAE8E2] overflow-x-auto">
                                                    <table className="w-full text-right text-xs">
                                                        <thead>
                                                            <tr className="bg-[#FAF9F6] border-b border-[#EAE8E2] text-[#7C7870]">
                                                                <th className="px-4 py-2.5 font-bold">رقم الفاتورة</th>
                                                                <th className="px-4 py-2.5 font-bold">العميل</th>
                                                                <th className="px-4 py-2.5 font-bold">المنتجات</th>
                                                                <th className="px-4 py-2.5 font-bold">الصافي</th>
                                                                <th className="px-4 py-2.5 font-bold">المدفوع</th>
                                                                <th className="px-4 py-2.5 font-bold">الدفع</th>
                                                                <th className="px-4 py-2.5 font-bold">الوقت</th>
                                                                <th className="px-4 py-2.5 font-bold text-center">إجراءات</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-[#F0EDE8]">
                                                            {shiftOrders.map((ord) => (
                                                                <tr key={ord.raw_id} className="hover:bg-[#FAF9F6]">
                                                                    <td className="px-4 py-2.5 font-bold text-[#2E5A44]">#{ord.id}</td>
                                                                    <td className="px-4 py-2.5 font-semibold text-[#1A2D23]">
                                                                        {ord.customer}
                                                                        {ord.return_status && (
                                                                            <span className="mr-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-bold">
                                                                                {ord.return_status === 'full' ? 'مُرجع' : 'مرتجع جزئي'}
                                                                            </span>
                                                                        )}
                                                                    </td>
                                                                    <td className="px-4 py-2.5 text-[#5C5950]">{ord.items} منتجات</td>
                                                                    <td className="px-4 py-2.5 font-bold text-[#1A2D23]">{ord.net_total}</td>
                                                                    <td className="px-4 py-2.5 font-semibold text-[#2E5A44]">{fmtMoney(ord.paid_amount)}</td>
                                                                    <td className="px-4 py-2.5">
                                                                        <span
                                                                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                                                                ord.payment_type === 'آجل'
                                                                                    ? 'bg-[#FDEEEC] text-[#C0392B] border-[#F5C2C0]'
                                                                                    : 'bg-[#EAF6EE] text-[#2E5A44] border-[#B7E1C5]'
                                                                            }`}
                                                                        >
                                                                            {ord.payment_type}
                                                                        </span>
                                                                    </td>
                                                                    <td className="px-4 py-2.5 text-[#9A978F]">{ord.date}</td>
                                                                    <td className="px-4 py-2.5 text-center">
                                                                        <div className="inline-flex items-center gap-1">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => openOrderDetails(ord.raw_id)}
                                                                                title="تفاصيل الفاتورة"
                                                                                className="p-1.5 rounded-lg hover:bg-[#EEF4F1] text-[#2E5A44] cursor-pointer"
                                                                            >
                                                                                <Eye className="w-3.5 h-3.5" />
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => printOrderReceipt(ord.raw_id)}
                                                                                title="طباعة الفاتورة"
                                                                                className="p-1.5 rounded-lg hover:bg-[#F4F3EF] text-[#5C5950] cursor-pointer"
                                                                            >
                                                                                <Printer className="w-3.5 h-3.5" />
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                )}

                <div className="flex items-center justify-between px-2 text-xs text-[#9A978F]">
                    <span>عرض <strong className="text-[#1A2D23]">{loadedShifts.length}</strong> شفت</span>
                </div>

                {nextPage && (
                    <div ref={loadMoreRef} className="flex justify-center items-center py-6">
                        <div className="w-6 h-6 border-2 border-[#2E5A44] border-t-transparent rounded-full animate-spin" />
                    </div>
                )}
            </div>
        </AppLayout>
    )
}
