import { useState, useEffect } from 'react'
import { usePage } from '@inertiajs/react'

// Horizontal strip — rendered inside the header bar
export default function PendingCartsPanel({ onResume }) {
    const { pendingCarts: pageData } = usePage().props
    const [allCarts, setAllCarts] = useState(pageData?.data || [])

    useEffect(() => {
        if (!pageData) return
        if (pageData.current_page === 1) {
            setAllCarts(pageData.data || [])
        } else {
            setAllCarts(prev => {
                const existingIds = new Set(prev.map(c => c.id))
                const unique = (pageData.data || []).filter(c => !existingIds.has(c.id))
                return [...prev, ...unique]
            })
        }
    }, [pageData])

    if (allCarts.length === 0) {
        return (
            <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-[#FAF9F6] border border-[#EAE8E2]">
                <span className="text-xs text-[#9A978F] whitespace-nowrap">لا توجد سلات معلقة</span>
            </div>
        )
    }

    return (
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide" style={{ maxWidth: '55vw' }}>
            {allCarts.map((cart) => (
                <button
                    key={cart.id}
                    onClick={() => onResume(cart)}
                    className="flex-shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#EAE8E2] bg-[#FAF9F6] hover:border-[#ADCBBB] hover:bg-[#EEF4F1] transition-all group cursor-pointer"
                    style={{ minWidth: '120px', maxWidth: '160px' }}
                >
                    <div className="flex-1 min-w-0 text-right">
                        <p className="text-[11px] font-bold text-[#1A2D23] truncate leading-tight">
                            {cart.customer?.name || 'عميل غير محدد'}
                        </p>
                        <p className="text-[10px] font-semibold text-[#2E5A44] leading-tight">
                            {parseFloat(cart.total).toFixed(2)} ج
                        </p>
                    </div>
                </button>
            ))}
        </div>
    )
}
