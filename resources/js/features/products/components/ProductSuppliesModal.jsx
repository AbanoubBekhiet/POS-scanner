import { useEffect, useRef } from 'react'
import { X, Truck, Package, CalendarDays } from 'lucide-react'
import { router } from '@inertiajs/react'

export default function ProductSuppliesModal({
    meta,
    supplies = [],
    nextPage = null,
    loading = false,
    loadingMore = false,
    onLoadMore,
    productName,
    onClose,
}) {
    const product = meta?.product
    const summary = meta?.summary
    const scrollContainerRef = useRef(null)
    const loadMoreRef = useRef(null)

    useEffect(() => {
        if (!nextPage || loading || loadingMore) return
        const rootEl = scrollContainerRef.current
        const targetEl = loadMoreRef.current
        if (!rootEl || !targetEl) return

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    onLoadMore?.()
                }
            },
            {
                root: rootEl,
                rootMargin: '80px',
                threshold: 0.1,
            }
        )

        observer.observe(targetEl)
        return () => observer.disconnect()
    }, [nextPage, loading, loadingMore, supplies.length])

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#FAF9F6]/75 backdrop-blur-md"
            onClick={(e) => e.target === e.currentTarget && onClose()}
            dir="rtl"
        >
            <div className="bg-white rounded-3xl border border-[#EAE8E2] w-full max-w-3xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden animate-fade-in">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE8E2] bg-[#FAF9F6] flex-shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] flex items-center justify-center text-[#1D4ED8]">
                            <Truck className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-[#1A2D23]">سجل توريدات المنتج</h3>
                            <p className="text-xs font-semibold text-[#5C5950] mt-0.5">{product?.name || productName}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg hover:bg-[#EAE8E2] text-[#9A978F] transition-colors cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Scrollable Body */}
                <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-6 space-y-5">
                    {loading ? (
                        <div className="py-12 flex flex-col items-center justify-center gap-3">
                            <div className="w-7 h-7 border-2 border-[#2E5A44] border-t-transparent rounded-full animate-spin" />
                            <span className="text-xs font-semibold text-[#7C7870]">جارٍ تحميل سجل التوريدات...</span>
                        </div>
                    ) : (
                        <>
                            {/* Summary Cards */}
                            {summary && (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    <div className="rounded-2xl p-3.5 bg-[#FAF9F6] border border-[#EAE8E2]">
                                        <span className="text-[11px] font-semibold text-[#9A978F] block">آخر مورد</span>
                                        <span className="text-sm font-black text-[#1D4ED8] mt-0.5 block truncate">
                                            {summary.last_supplier_name || '—'}
                                        </span>
                                    </div>
                                    <div className="rounded-2xl p-3.5 bg-[#FAF9F6] border border-[#EAE8E2]">
                                        <span className="text-[11px] font-semibold text-[#9A978F] block">عدد التوريدات</span>
                                        <span className="text-sm font-black text-[#1A2D23] mt-0.5 block">
                                            {summary.count} عملية
                                        </span>
                                    </div>
                                    <div className="rounded-2xl p-3.5 bg-[#EEF4F1] border border-[#ADCBBB]">
                                        <span className="text-[11px] font-semibold text-[#2E5A44] block">إجمالي الكميات الموردة</span>
                                        <span className="text-sm font-black text-[#2E5A44] mt-0.5 block">
                                            {Number(summary.total_quantity || 0).toLocaleString('en-US')} {product?.unit || ''}
                                        </span>
                                    </div>
                                    <div className="rounded-2xl p-3.5 bg-[#FAF9F6] border border-[#EAE8E2]">
                                        <span className="text-[11px] font-semibold text-[#9A978F] block">إجمالي قيمة التوريد</span>
                                        <span className="text-sm font-black text-[#1A2D23] mt-0.5 block">
                                            {Number(summary.total_amount || 0).toFixed(2)} ج.م
                                        </span>
                                    </div>
                                </div>
                            )}

                            {supplies.length === 0 ? (
                                <div className="rounded-2xl border border-[#EAE8E2] bg-[#FAF9F6] py-12 px-6 text-center">
                                    <Package className="w-10 h-10 mx-auto text-[#B8B5AE] mb-2" />
                                    <p className="text-sm font-bold text-[#5C5950]">لا توجد توريدات مسجلة لهذا المنتج بعد</p>
                                    <p className="text-xs text-[#9A978F] mt-1">عند استلام طلبية جديدة من الموردين لهذا المنتج ستظهر تفاصيلها هنا تلقائياً.</p>
                                </div>
                            ) : (
                                <>
                                    <div className="rounded-2xl border border-[#EAE8E2] overflow-hidden">
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-right text-xs">
                                                <thead>
                                                    <tr className="bg-[#FAF9F6] border-b border-[#EAE8E2] text-[#7C7870]">
                                                        <th className="px-4 py-3 font-bold">رقم الطلب</th>
                                                        <th className="px-4 py-3 font-bold">المورد</th>
                                                        <th className="px-4 py-3 font-bold">الكمية</th>
                                                        <th className="px-4 py-3 font-bold">سعر التوريد</th>
                                                        <th className="px-4 py-3 font-bold">الإجمالي</th>
                                                        <th className="px-4 py-3 font-bold">الدفع</th>
                                                        <th className="px-4 py-3 font-bold">التاريخ والوقت</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-[#F0EDE8]">
                                                    {supplies.map((row, idx) => (
                                                        <tr key={row.id} className="hover:bg-[#FAF9F6]">
                                                            <td className="px-4 py-3 font-bold text-[#2E5A44]">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        onClose()
                                                                        router.get('/supplier-orders', { search: String(row.received_order_id) })
                                                                    }}
                                                                    className="hover:underline cursor-pointer"
                                                                    title="عرض في طلبات الموردين"
                                                                >
                                                                    #{row.received_order_id}
                                                                </button>
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <div className="font-bold text-[#1A2D23] flex items-center gap-1.5">
                                                                    <span>{row.supplier_name}</span>
                                                                    {idx === 0 && (
                                                                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                                                                            الأحدث
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {row.supplier_phone && (
                                                                    <div className="text-[10px] text-[#9A978F]">{row.supplier_phone}</div>
                                                                )}
                                                                {row.notes && (
                                                                    <div className="text-[10px] text-[#7C7870] mt-0.5">ملاحظة: {row.notes}</div>
                                                                )}
                                                            </td>
                                                            <td className="px-4 py-3 font-bold text-[#1A2D23]">
                                                                {Number(row.quantity).toLocaleString('en-US')} {product?.unit || ''}
                                                            </td>
                                                            <td className="px-4 py-3 font-bold text-[#92400E]">
                                                                {Number(row.unit_price).toFixed(2)} ج.م
                                                            </td>
                                                            <td className="px-4 py-3 font-black text-[#2E5A44]">
                                                                {Number(row.total_price).toFixed(2)} ج.م
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <span
                                                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                                                        row.payment_type === 'credit'
                                                                            ? 'bg-[#FDEEEC] text-[#C0392B] border-[#F5C2C0]'
                                                                            : 'bg-[#EAF6EE] text-[#2E5A44] border-[#B7E1C5]'
                                                                    }`}
                                                                >
                                                                    {row.payment_label}
                                                                </span>
                                                            </td>
                                                            <td className="px-4 py-3 text-[#7C7870] whitespace-nowrap">
                                                                <span className="inline-flex items-center gap-1">
                                                                    <CalendarDays className="w-3 h-3" />
                                                                    {row.date}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between text-xs text-[#9A978F] px-1">
                                        <span>
                                            عرض <strong className="text-[#1A2D23]">{supplies.length}</strong> من أصل{' '}
                                            <strong className="text-[#1A2D23]">{summary?.count ?? supplies.length}</strong> توريدة
                                        </span>
                                    </div>

                                    {nextPage && (
                                        <div ref={loadMoreRef} className="flex justify-center items-center py-4">
                                            <div className="w-6 h-6 border-2 border-[#2E5A44] border-t-transparent rounded-full animate-spin" />
                                        </div>
                                    )}
                                </>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}
