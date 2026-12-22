import { memo, useCallback } from 'react'

const POSProductCard = memo(function POSProductCard({ product, displayPrice, registerRef, onAdd, onKeyDown, onFocus }) {
    const shownPrice = displayPrice !== undefined && displayPrice !== null
        ? parseFloat(displayPrice)
        : parseFloat(product.price || 0)

    const setButtonRef = useCallback((el) => {
        registerRef?.(product.id, el)
    }, [product.id, registerRef])

    return (
        <button
            ref={setButtonRef}
            type="button"
            onClick={() => onAdd(product)}
            onKeyDown={(e) => onKeyDown?.(e, product)}
            onFocus={() => onFocus?.(product)}
            className="w-full text-right bg-white rounded-lg border border-[#EAE8E2] px-2.5 py-0.5 transition-all duration-150 flex flex-row items-center justify-between gap-2 hover:border-[#ADCBBB] hover:shadow-sm active:scale-[0.97] cursor-pointer hover:bg-[#F7FAF8] focus:outline-none focus:ring-2 focus:ring-[#2E5A44] focus:border-[#2E5A44] focus:bg-[#EEF4F1]"
            dir="rtl"
        >
            {/* Product info */}
            <div className="flex flex-col gap-0 flex-1 min-w-0">
                <p className="text-sm font-bold text-[#1A2D23] leading-tight truncate text-right">{product.name}</p>

                <div className="flex items-center gap-1.5 flex-wrap">
                    {product.unit && (
                        <span className="text-[10px] font-bold bg-[#D5E6DC] text-[#2E5A44] px-1.5 py-0 rounded-full leading-tight whitespace-nowrap">
                            {product.unit}
                        </span>
                    )}
                    {product.stock <= 0 ? (
                        <span className="text-[10px] font-bold bg-[#FDEEEC] text-[#C0392B] px-1.5 py-0 rounded-full leading-tight whitespace-nowrap">
                            {product.stock < 0 ? product.stock : 'نفذ'}
                        </span>
                    ) : product.stock <= 5 ? (
                        <span className="text-[10px] font-bold bg-[#FEF3CD] text-[#B7860B] px-1.5 py-0 rounded-full leading-tight whitespace-nowrap">
                            بقي {product.stock}
                        </span>
                    ) : (
                        <span className="text-[10px] text-[#9A978F] bg-[#F4F3EF] px-1.5 py-0 rounded-full leading-tight whitespace-nowrap">
                            {product.stock}
                        </span>
                    )}
                    {product.supplier_name && (
                        <span
                            className="text-[10px] font-semibold px-1.5 py-0 rounded-full leading-tight whitespace-nowrap"
                            style={{ backgroundColor: '#EFF6FF', color: '#1D4ED8' }}
                        >
                            🚚 {product.supplier_name}
                        </span>
                    )}
                </div>
            </div>

            {/* Price */}
            <div className="flex-shrink-0 mr-2">
                <span className="text-sm font-bold text-[#2E5A44] leading-tight">{shownPrice.toFixed(2)} ج</span>
            </div>
        </button>
    )
})

export default POSProductCard
