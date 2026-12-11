import { useState, useEffect, useRef } from 'react'
import { router, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import { SearchInput } from '../../shared/components'
import ConfirmDialog from '../../shared/components/ConfirmDialog'
import SupplierOrderRow from './components/SupplierOrderRow'
import SupplierOrderDetailsModal, { buildSupplierPrintHTML } from './components/SupplierOrderDetailsModal'
import { printA5 } from '../../shared/utils/printA5'
import { X, Plus } from 'lucide-react'

export default function SupplierOrdersIndex({
    orders = { data: [], current_page: 1, next_page: null },
    filters = {},
}) {
    const { flash, appSettings } = usePage().props
    const [alert, setAlert] = useState(null)
    const [detailsOrder, setDetailsOrder] = useState(null)
    const [deleteTarget, setDeleteTarget] = useState(null)
    const [loadingDetails, setLoadingDetails] = useState(false)

    useEffect(() => {
        if (flash?.success) {
            setAlert({ type: 'success', message: flash.success })
            const t = setTimeout(() => setAlert(null), 4000)
            return () => clearTimeout(t)
        } else if (flash?.error) {
            setAlert({ type: 'error', message: flash.error })
            const t = setTimeout(() => setAlert(null), 8000)
            return () => clearTimeout(t)
        }
    }, [flash])

    const [search, setSearch] = useState(filters?.search || '')

    // Infinite scroll
    const [loadedOrders, setLoadedOrders] = useState(orders.data || [])
    const [nextPage, setNextPage] = useState(orders.next_page)
    const [isLoadingMore, setIsLoadingMore] = useState(false)
    const loadMoreRef = useRef(null)

    useEffect(() => {
        if (orders.current_page === 1) {
            setLoadedOrders(orders.data || [])
        } else {
            setLoadedOrders(prev => {
                const existingIds = new Set(prev.map(o => o.raw_id))
                const newItems = (orders.data || []).filter(o => !existingIds.has(o.raw_id))
                return [...prev, ...newItems]
            })
        }
        setNextPage(orders.next_page)
        setIsLoadingMore(false)
    }, [orders])

    useEffect(() => {
        const timer = setTimeout(() => {
            if (search !== (filters?.search || '')) {
                router.get('/supplier-orders', {
                    search: search || undefined,
                }, { preserveState: true, replace: true })
            }
        }, 300)
        return () => clearTimeout(timer)
    }, [search])

    const loadMore = () => {
        if (!nextPage || isLoadingMore) return
        setIsLoadingMore(true)
        const queryParams = { page: nextPage }
        if (search) queryParams.search = search
        router.get('/supplier-orders', queryParams, { preserveState: true, preserveScroll: true, only: ['orders'] })
    }

    useEffect(() => {
        if (!nextPage || isLoadingMore) return
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting) loadMore()
        }, { threshold: 0.1 })
        if (loadMoreRef.current) observer.observe(loadMoreRef.current)
        return () => { if (loadMoreRef.current) observer.unobserve(loadMoreRef.current) }
    }, [nextPage, isLoadingMore, search])

    const openDetails = async (order) => {
        setLoadingDetails(true)
        try {
            const res = await fetch(`/supplier-orders/${order.raw_id}`, { headers: { Accept: 'application/json' } })
            const json = await res.json()
            setDetailsOrder(json.order)
        } catch {
            setAlert({ type: 'error', message: 'تعذر تحميل تفاصيل طلب المورد' })
        } finally {
            setLoadingDetails(false)
        }
    }

    const printOrder = async (order) => {
        setLoadingDetails(true)
        try {
            const res = await fetch(`/supplier-orders/${order.raw_id}`, { headers: { Accept: 'application/json' } })
            const json = await res.json()
            const html = buildSupplierPrintHTML(json.order, appSettings || {})
            await printA5(html)
        } catch {
            setAlert({ type: 'error', message: 'تعذر طباعة تفاصيل طلب المورد' })
        } finally {
            setLoadingDetails(false)
        }
    }

    const confirmDelete = () => {
        if (!deleteTarget) return
        router.delete(`/supplier-orders/${deleteTarget}`, {
            preserveScroll: true,
            onFinish: () => setDeleteTarget(null),
        })
    }

    const thStyle = { backgroundColor: '#FAF9F6', borderBottom: '1px solid #EAE8E2' }

    return (
        <AppLayout title="طلبات الموردين" subtitle="استعراض وإدارة جميع فواتير وطلبات الشراء الواردة من الموردين">
            {detailsOrder && (
                <SupplierOrderDetailsModal
                    order={detailsOrder}
                    onClose={() => setDetailsOrder(null)}
                />
            )}

            {loadingDetails && (
                <div className="fixed inset-0 z-40 flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}>
                    <div className="w-8 h-8 border-2 border-[#2E5A44] border-t-transparent rounded-full animate-spin" />
                </div>
            )}

            {alert && (
                <div
                    className="p-4 rounded-xl text-sm font-semibold border transition-all relative flex items-center justify-between gap-4 mb-6"
                    style={{
                        backgroundColor: alert.type === 'success' ? '#EBF5EF' : '#FDEEEC',
                        borderColor: alert.type === 'success' ? '#ADCBBB' : '#E8A09A',
                        color: alert.type === 'success' ? '#2E5A44' : '#922B21',
                    }}
                    dir="rtl"
                >
                    <span className="flex-1 text-right">{alert.message}</span>
                    <button onClick={() => setAlert(null)} className="opacity-70 hover:opacity-100 transition-opacity">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Toolbar */}
            <div className="flex justify-between items-center mb-6 gap-3 flex-wrap" dir="rtl">
                <SearchInput
                    placeholder="البحث في طلبات الموردين..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="sm:w-72"
                />
                <button
                    onClick={() => router.visit('/suppliers/receive')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2E5A44] hover:bg-[#244735] text-white text-xs font-bold transition-all active:scale-95 shadow-sm cursor-pointer"
                >
                    <Plus className="w-4 h-4" />
                    <span>استلام طلبية جديدة</span>
                </button>
            </div>

            {/* Table */}
            <div className="rounded-2xl overflow-hidden text-right mb-6" style={{ backgroundColor: '#FFFFFF', border: '1px solid #EAE8E2' }} dir="rtl">
                <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-right">
                        <thead>
                            <tr style={thStyle}>
                                {['معرف الطلب', 'المورد', 'العناصر', 'الإجمالي', 'التاريخ', 'نوع الدفع', ''].map(h => (
                                    <th key={h} className="text-right text-xs font-semibold uppercase tracking-wider px-6 py-3" style={{ color: '#B8B5AE' }}>
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {loadedOrders.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="px-6 py-12 text-center text-sm font-semibold text-[#9A978F]">
                                        لا توجد طلبات موردين مطابقة للبحث
                                    </td>
                                </tr>
                            ) : (
                                loadedOrders.map(order => (
                                    <SupplierOrderRow
                                        key={order.raw_id}
                                        order={order}
                                        onDetails={() => openDetails(order)}
                                        onEdit={() => router.get(`/suppliers/received-orders/${order.raw_id}/edit`)}
                                        onPrint={() => printOrder(order)}
                                        onDelete={() => setDeleteTarget(order.raw_id)}
                                    />
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="sm:hidden">
                    {loadedOrders.map(order => (
                        <SupplierOrderRow
                            key={order.raw_id}
                            order={order}
                            onDetails={() => openDetails(order)}
                            onEdit={() => router.get(`/suppliers/received-orders/${order.raw_id}/edit`)}
                            onPrint={() => printOrder(order)}
                            onDelete={() => setDeleteTarget(order.raw_id)}
                        />
                    ))}
                    {loadedOrders.length === 0 && (
                        <div className="p-8 text-center text-sm font-semibold text-[#9A978F]">لا توجد طلبات موردين</div>
                    )}
                </div>

                <div className="flex items-center justify-between px-6 py-4" style={{ borderTop: '1px solid #EAE8E2' }}>
                    <p className="text-sm" style={{ color: '#9A978F' }}>
                        عرض <span className="font-semibold" style={{ color: '#1A2D23' }}>{loadedOrders.length}</span> طلب
                    </p>
                </div>
            </div>

            {nextPage && (
                <div ref={loadMoreRef} className="flex justify-center items-center py-8">
                    <div className="w-6 h-6 border-2 border-[#2E5A44] border-t-transparent rounded-full animate-spin" />
                </div>
            )}

            <ConfirmDialog
                open={deleteTarget !== null}
                title="حذف طلب المورد"
                message="هل أنت متأكد من حذف هذا الطلب؟ سيتم خصم كمياته من المخزون وحذف أي معاملة آجل مرتبطة به."
                confirmLabel="حذف"
                onConfirm={confirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </AppLayout>
    )
}
