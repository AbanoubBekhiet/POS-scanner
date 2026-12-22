import { memo } from 'react'
import { Archive } from 'lucide-react'

// Horizontal strip — rendered inside the POS header bar
const PendingCartsPanel = memo(function PendingCartsPanel({ carts = [], onResume, disabled = false }) {
    if (!carts || carts.length === 0) {
        return (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2]">
                <Archive className="w-3.5 h-3.5 text-[#9A978F] flex-shrink-0" />
                <span className="text-xs font-semibold text-[#9A978F] whitespace-nowrap">لا توجد سلات معلقة</span>
            </div>
        )
    }

    return (
        <div
            className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-0.5"
            style={{ maxWidth: '55vw' }}
            dir="rtl"
        >
            <div className="flex items-center gap-1 text-[11px] font-bold text-[#7C7870] flex-shrink-0 pl-1">
                <Archive className="w-3.5 h-3.5 text-[#2E5A44]" />
                <span>المعلقة ({carts.length})</span>
            </div>
            {carts.map((cart) => {
                const isOptimistic = String(cart.id).startsWith('tmp-')
                return (
                    <button
                        key={cart.id}
                        type="button"
                        disabled={disabled || isOptimistic}
                        onClick={() => onResume?.(cart)}
                        className="flex-shrink-0 flex items-center gap-2 px-3 py-1 rounded-xl border border-[#EAE8E2] bg-white hover:border-[#2E5A44] hover:bg-[#EEF4F1] transition-all cursor-pointer disabled:opacity-50 shadow-xs"
                        style={{ minWidth: '125px', maxWidth: '190px' }}
                        title={`استدعاء سلة ${cart.customer?.name || 'عميل غير محدد'} (${parseFloat(cart.total || 0).toFixed(2)} ج)`}
                    >
                        <div className="flex-1 min-w-0 text-right">
                            <p className="text-[11px] font-bold text-[#1A2D23] truncate leading-tight">
                                {cart.customer?.name || 'عميل غير محدد'}
                            </p>
                            <p className="text-[10px] font-black text-[#2E5A44] leading-tight">
                                {parseFloat(cart.total || 0).toFixed(2)} ج
                            </p>
                        </div>
                    </button>
                )
            })}
        </div>
    )
})

export default PendingCartsPanel
