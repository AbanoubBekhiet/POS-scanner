import { useState, useEffect, useRef } from 'react'
import { router, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import { SearchInput } from '../../shared/components'
import OrderRow from './components/OrderRow'
import OrderDetailsModal from './components/OrderDetailsModal'
import { buildPrintHTML } from './components/OrderDetailsModal'
import DiscountModal from './components/DiscountModal'
import ReturnModal from './components/ReturnModal'
import ConfirmDialog from '../../shared/components/ConfirmDialog'
import { printA5 } from '../../shared/utils/printA5'
import { X, Trash2, ShoppingCart } from 'lucide-react'


export default function OrdersIndex({
    orders = { data: [], current_page: 1, next_page: null },
    filters = {},
}) {
    const { flash, appSettings } = usePage().props
    const [alert, setAlert] = useState(null)

    const printOrder = async (order) => {
        setLoadingDetails(true)
        try {
            const res = await fetch(`/orders/${order.raw_id}`, { headers: { Accept: 'application/json' } })
            const json = await res.json()
            const html = buildPrintHTML(json.order, appSettings || {})
            await printA5(html)
        } catch {
            setAlert({ type: 'error', message: 'تعذر طباعة تفاصيل الطلب' })
        } finally {
            setLoadingDetails(false)
        }
    }

    // Modals
    const [detailsOrder, setDetailsOrder] = useState(null)      // full order with products
    const [discountOrder, setDiscountOrder] = useState(null)    // row-level data
    const [returnOrder, setReturnOrder] = useState(null)
    const [deleteTarget, setDeleteTarget] = useState(null)        // full order with products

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

    // Infinite Scroll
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
                router.get('/orders', {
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
        router.get('/orders', queryParams, { preserveState: true, preserveScroll: true, only: ['orders'] })
    }

    useEffect(() => {
        if (!nextPage || isLoadingMore) return
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting) loadMore()
        }, { threshold: 0.1 })
        if (loadMoreRef.current) observer.observe(loadMoreRef.current)
        return () => { if (loadMoreRef.current) observer.unobserve(loadMoreRef.current) }
    }, [nextPage, isLoadingMore, search])

    // Fetch full order details (products + returns)
    const openDetails = async (order) => {
        setLoadingDetails(true)
        try {
            const res = await fetch(`/orders/${order.raw_id}`, { headers: { Accept: 'application/json' } })
            const json = await res.json()
            setDetailsOrder(json.order)
        } catch {
            setAlert({ type: 'error', message: 'تعذر تحميل تفاصيل الطلب' })
        } finally {
            setLoadingDetails(false)
        }
    }

    const openReturn = async (order) => {
        setLoadingDetails(true)
        try {
            const res = await fetch(`/orders/${order.raw_id}`, { headers: { Accept: 'application/json' } })
            const json = await res.json()
            setReturnOrder(json.order)
        } catch {
            setAlert({ type: 'error', message: 'تعذر تحميل بيانات الطلب' })
        } finally {
            setLoadingDetails(false)
        }
    }

    const handleDelete = (orderId) => {
        setDeleteTarget(orderId)
    }

    const confirmDelete = () => {
        if (deleteTarget) {
            router.delete(`/orders/${deleteTarget}`, { preserveScroll: true })
            setDeleteTarget(null)
        }
    }

    const thStyle = { color: '#B8B5AE', borderBottom: '1px solid #EAE8E2', backgroundColor: '#FAF9F6' }

    return (
        <AppLayout title="إدارة الطلبات" subtitle="متابعة وإدارة جميع معاملات المبيعات">
            {/* Modals */}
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

            {/* Loading overlay */}
            {loadingDetails && (
                <div className="fixed inset-0 z-40 flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}>
                    <div className="w-8 h-8 border-2 border-[#2E5A44] border-t-transparent rounded-full animate-spin" />
                </div>
            )}

            {/* Flash Alert */}
            {alert && (
                <div className="p-4 rounded-xl text-sm font-semibold border transition-all relative flex items-center justify-between gap-4 mb-6"
                    style={{ backgroundColor: alert.type === 'success' ? '#EBF5EF' : '#FDEEEC', borderColor: alert.type === 'success' ? '#ADCBBB' : '#E8A09A', color: alert.type === 'success' ? '#2E5A44' : '#922B21' }}
                    dir="rtl">
                    <span className="flex-1 text-right">{alert.message}</span>
                    <button onClick={() => setAlert(null)} className="opacity-70 hover:opacity-100 transition-opacity"><X className="w-4 h-4" /></button>
                </div>
            )}

            {/* Toolbar */}
            <div className="flex justify-between items-center mb-6 gap-3 flex-wrap" dir="rtl">
                <SearchInput placeholder="البحث عن الطلبات..." value={search} onChange={(e) => setSearch(e.target.value)} className="sm:w-72" />
                <button
                    onClick={() => router.visit('/pos')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2E5A44] hover:bg-[#244735] text-white text-xs font-bold transition-all active:scale-95 shadow-sm"
                >
                    <ShoppingCart className="w-4 h-4" />
                    <span>العودة لشاشة البيع (POS)</span>
                </button>
            </div>

            {/* Table */}
            <div className="rounded-2xl overflow-hidden text-right mb-6" style={{ backgroundColor: '#FFFFFF', border: '1px solid #EAE8E2' }} dir="rtl">
                <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-right">
                        <thead>
                            <tr style={thStyle}>
                                {['معرف الطلب', 'العميل', 'العناصر', 'الإجمالي', 'الشفت', 'التاريخ', 'نوع الدفع', ''].map(h => (
                                    <th key={h} className="text-right text-xs font-semibold uppercase tracking-wider px-6 py-3" style={{ color: '#B8B5AE' }}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {loadedOrders.length === 0 ? (
                                <tr><td colSpan="8" className="px-6 py-12 text-center text-sm font-semibold text-[#9A978F]">لا توجد طلبات مطابقة للبحث</td></tr>
                            ) : (
                                loadedOrders.map(order => (
                                    <OrderRow
                                        key={order.raw_id}
                                        order={order}
                                        onDetails={() => openDetails(order)}
                                        onDiscount={() => setDiscountOrder(order)}
                                        onReturn={() => openReturn(order)}
                                        onEdit={() => router.get(`/pos/edit-order/${order.raw_id || order.id}`)}
                                        onPrint={() => printOrder(order)}
                                        onDelete={() => handleDelete(order.raw_id)}
                                    />
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="sm:hidden">
                    {loadedOrders.map(order => (
                        <OrderRow
                            key={order.raw_id}
                            order={order}
                            onDetails={() => openDetails(order)}
                            onDiscount={() => setDiscountOrder(order)}
                            onReturn={() => openReturn(order)}
                            onEdit={() => router.get(`/pos/edit-order/${order.raw_id || order.id}`)}
                            onPrint={() => printOrder(order)}
                            onDelete={() => handleDelete(order.raw_id)}
                        />
                    ))}
                    {loadedOrders.length === 0 && <div className="p-8 text-center text-sm font-semibold text-[#9A978F]">لا توجد طلبات</div>}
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
                title="حذف الطلب"
                message="هل أنت متأكد من حذف هذا الطلب؟ لا يمكن التراجع عن هذا الإجراء."
                confirmLabel="حذف"
                onConfirm={confirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />

        </AppLayout>
    )
}
