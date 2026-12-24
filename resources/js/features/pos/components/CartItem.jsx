import { useState, useEffect, useRef, memo } from 'react'
import { ChevronDown, ChevronUp, Trash2, AlertTriangle } from 'lucide-react'

function getActiveTierBadge(item) {
    const cur = parseFloat(item.price || 0)
    const ws = parseFloat(item.wholesale_price ?? item.price ?? 0)
    const sw = item.super_wholesale_price != null ? parseFloat(item.super_wholesale_price) : null
    const rt = item.retail_price != null ? parseFloat(item.retail_price) : null
    if (sw !== null && Math.abs(cur - sw) < 0.005) return { label: 'ج.ج', cls: 'bg-[#F3E8FF] text-[#6B21A8]' }
    if (rt !== null && Math.abs(cur - rt) < 0.005) return { label: 'تجزئة', cls: 'bg-[#EFF6FF] text-[#1D4ED8]' }
    if (Math.abs(cur - ws) < 0.005) return { label: 'جملة', cls: 'bg-[#EEF4F1] text-[#2E5A44]' }
    return { label: 'مخصص', cls: 'bg-[#F4F3EF] text-[#5C5950]' }
}

const CartItem = memo(function CartItem({
    index,
    item,
    isActive = false,
    hasPrev = false,
    hasNext = false,
    onActivateRow,
    onDeactivateRow,
    onIncrement,
    onDecrement,
    onQuantityChange,
    onRemove,
    onPriceChange,
    lastCustomerPriceInfo = null,
    registerPriceOpener,
    registerQtyInput,
    registerRowElement,
    onFocusNextRowPrice,
    onFocusPrevRowPrice,
    onFocusNextRowQty,
    onFocusPrevRowQty,
    onReturnToProducts,
    onQtyEnter,
}) {
    const [isEditingPrice, setIsEditingPrice] = useState(false)
    const [tempPrice, setTempPrice] = useState(item.price)
    const [tempQty, setTempQty] = useState(item.quantity)

    const priceInputRef = useRef(null)
    const pendingPriceFocusRef = useRef(false)
    const qtyInputRef = useRef(null)
    const qtyFocusedRef = useRef(false)
    const skipPriceBlurRef = useRef(false)
    const skipQtyBlurRef = useRef(false)

    const minPrice = item.min_price !== null && item.min_price !== undefined && item.min_price !== ''
        ? parseFloat(item.min_price)
        : null
    const isBelowMin = minPrice !== null && parseFloat(item.price || 0) + 0.0001 < minPrice
    const lastCustomerPrice = lastCustomerPriceInfo?.price != null
        ? parseFloat(lastCustomerPriceInfo.price)
        : null
    const badge = getActiveTierBadge(item)

    const wholesalePrice = parseFloat(item.wholesale_price ?? item.price ?? 0)
    const superWholesalePrice = item.super_wholesale_price != null ? parseFloat(item.super_wholesale_price) : null
    const retailPrice = item.retail_price != null ? parseFloat(item.retail_price) : null

    const quickPrices = [
        { key: 'wholesale', label: 'جملة', value: wholesalePrice },
        ...(superWholesalePrice !== null ? [{ key: 'super_wholesale', label: 'ج.ج', value: superWholesalePrice }] : []),
        ...(retailPrice !== null ? [{ key: 'retail', label: 'تجزئة', value: retailPrice }] : []),
        ...(lastCustomerPrice !== null ? [{
            key: 'last_customer',
            label: 'آخر بيع',
            value: lastCustomerPrice,
            meta: lastCustomerPriceInfo,
        }] : []),
    ]

    useEffect(() => {
        if (!qtyFocusedRef.current) {
            setTempQty(item.quantity)
        }
    }, [item.quantity])

    useEffect(() => {
        if (!isEditingPrice) {
            setTempPrice(item.price)
        }
    }, [item.price, isEditingPrice])

    const openPriceEditor = () => {
        onActivateRow?.(item.id)
        setTempPrice(item.price)
        setIsEditingPrice(true)
        pendingPriceFocusRef.current = true
        const tryFocus = () => {
            if (priceInputRef.current) {
                priceInputRef.current.focus()
                priceInputRef.current.select()
                pendingPriceFocusRef.current = false
            }
        }
        setTimeout(tryFocus, 0)
        setTimeout(tryFocus, 40)
    }

    // Focus the price input as soon as it is mounted (the opener can be called
    // from outside a React event, e.g. from the products list left-arrow shortcut).
    useEffect(() => {
        if (isEditingPrice && pendingPriceFocusRef.current && priceInputRef.current) {
            priceInputRef.current.focus()
            priceInputRef.current.select()
            pendingPriceFocusRef.current = false
        }
    }, [isEditingPrice])

    useEffect(() => {
        if (!isActive && isEditingPrice) {
            setIsEditingPrice(false)
        }
    }, [isActive, isEditingPrice])

    useEffect(() => {
        registerPriceOpener?.(item.id, openPriceEditor)
        return () => registerPriceOpener?.(item.id, null)
    }, [item.id, item.price])

    useEffect(() => {
        registerQtyInput?.(item.id, () => {
            qtyInputRef.current?.focus()
            qtyInputRef.current?.select()
        })
        return () => registerQtyInput?.(item.id, null)
    }, [item.id])

    const commitPrice = (overrideVal = undefined) => {
        const raw = overrideVal !== undefined ? overrideVal : tempPrice
        const val = parseFloat(raw)
        if (!isNaN(val) && val >= 0) {
            if (minPrice !== null && val + 0.0001 < minPrice) {
                onPriceChange(item.id, val)
            } else {
                onPriceChange(item.id, val)
            }
            setTempPrice(val)
        } else {
            setTempPrice(item.price)
        }
        setIsEditingPrice(false)
    }

    const cancelPrice = () => {
        setTempPrice(item.price)
        setIsEditingPrice(false)
    }

    const stepPrice = (delta) => {
        const current = parseFloat(tempPrice)
        const base = isNaN(current) ? parseFloat(item.price || 0) : current
        let next = Math.max(0, Math.round((base + delta) * 100) / 100)
        if (minPrice !== null && next < minPrice) {
            next = minPrice
        }
        setTempPrice(next)
        onPriceChange(item.id, next)
    }

    const applyQuickPrice = (val) => {
        skipPriceBlurRef.current = true
        onPriceChange(item.id, val)
        setTempPrice(val)
        setIsEditingPrice(false)
        setTimeout(() => { skipPriceBlurRef.current = false }, 50)
    }

    const handlePriceKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault()
            e.stopPropagation()
            if (!hasNext) return
            skipPriceBlurRef.current = true
            commitPrice()
            onFocusNextRowPrice?.(index)
            setTimeout(() => { skipPriceBlurRef.current = false }, 50)
            return
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault()
            e.stopPropagation()
            if (!hasPrev) return
            skipPriceBlurRef.current = true
            commitPrice()
            onFocusPrevRowPrice?.(index)
            setTimeout(() => { skipPriceBlurRef.current = false }, 50)
            return
        }
        if (e.key === 'ArrowLeft') {
            e.preventDefault()
            e.stopPropagation()
            skipPriceBlurRef.current = true
            commitPrice()
            onActivateRow?.(item.id)
            setTimeout(() => {
                qtyInputRef.current?.focus()
                qtyInputRef.current?.select()
                skipPriceBlurRef.current = false
            }, 0)
            return
        }
        if (e.key === 'ArrowRight') {
            e.preventDefault()
            e.stopPropagation()
            skipPriceBlurRef.current = true
            commitPrice()
            onDeactivateRow?.()
            onReturnToProducts?.()
            setTimeout(() => { skipPriceBlurRef.current = false }, 50)
            return
        }
        if (e.key === 'Enter') {
            e.preventDefault()
            e.stopPropagation()
            skipPriceBlurRef.current = true
            commitPrice()
            onDeactivateRow?.()
            onQtyEnter?.()
            setTimeout(() => { skipPriceBlurRef.current = false }, 50)
            return
        }
        if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            skipPriceBlurRef.current = true
            cancelPrice()
            onDeactivateRow?.()
            onReturnToProducts?.()
            setTimeout(() => { skipPriceBlurRef.current = false }, 50)
        }
    }

    const handleQtyChange = (e) => {
        let valStr = e.target.value
        const arabicNumbers = [/٠/g, /١/g, /٢/g, /٣/g, /٤/g, /٥/g, /٦/g, /٧/g, /٨/g, /٩/g]
        for (let i = 0; i < 10; i++) {
            valStr = valStr.replace(arabicNumbers[i], i)
        }
        valStr = valStr.replace(',', '.').replace(/[^0-9.-]/g, '')
        setTempQty(valStr)

        const val = parseFloat(valStr)
        if (!isNaN(val) && val > 0) {
            onQuantityChange(item.id, val)
        }
    }

    const commitQty = () => {
        qtyFocusedRef.current = false
        const val = parseFloat(tempQty)
        if (isNaN(val) || val <= 0) {
            onRemove(item.id)
        } else {
            onQuantityChange(item.id, val)
            setTempQty(val)
        }
    }

    const handleQtyKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault()
            e.stopPropagation()
            if (!hasNext) return
            skipQtyBlurRef.current = true
            commitQty()
            onFocusNextRowQty?.(index)
            setTimeout(() => { skipQtyBlurRef.current = false }, 50)
            return
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault()
            e.stopPropagation()
            if (!hasPrev) return
            skipQtyBlurRef.current = true
            commitQty()
            onFocusPrevRowQty?.(index)
            setTimeout(() => { skipQtyBlurRef.current = false }, 50)
            return
        }
        if (e.key === 'ArrowRight') {
            e.preventDefault()
            e.stopPropagation()
            skipQtyBlurRef.current = true
            commitQty()
            openPriceEditor()
            setTimeout(() => { skipQtyBlurRef.current = false }, 50)
            return
        }
        if (e.key === 'Enter') {
            e.preventDefault()
            e.stopPropagation()
            skipQtyBlurRef.current = true
            commitQty()
            onDeactivateRow?.()
            onQtyEnter?.()
            setTimeout(() => { skipQtyBlurRef.current = false }, 50)
            return
        }
        if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            skipQtyBlurRef.current = true
            commitQty()
            onDeactivateRow?.()
            onReturnToProducts?.()
            setTimeout(() => { skipQtyBlurRef.current = false }, 50)
        }
    }

    const handleRowKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault()
            if (hasNext) onFocusNextRowPrice?.(index)
        } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            if (hasPrev) onFocusPrevRowPrice?.(index)
        }
    }

    return (
        <tr
            ref={(el) => registerRowElement?.(item.id, el)}
            tabIndex={-1}
            onFocus={() => onActivateRow?.(item.id)}
            onKeyDown={handleRowKeyDown}
            className={`transition-colors group ${
                isBelowMin
                    ? 'bg-[#FFF5F5]'
                    : isActive || isEditingPrice
                    ? 'bg-[#EEF4F1]/70 outline outline-1 outline-[#2E5A44]'
                    : 'hover:bg-[#FAF9F6]'
            }`}
        >
            {/* Numbering */}
            <td className="px-1 py-0.5 text-center text-xs font-bold text-[#9A978F]">
                {index + 1}
            </td>

            {/* Name & Unit */}
            <td className="px-2 py-0.5 max-w-[200px]">
                <div className="flex items-center gap-1 flex-wrap">
                    <p className="text-sm font-bold text-[#1A2D23] truncate leading-tight" title={item.name}>{item.name}</p>
                    {item.unit && (
                        <span className="text-[9px] font-bold bg-[#D5E6DC] text-[#2E5A44] px-1 py-0 rounded-full leading-tight flex-shrink-0">
                            {item.unit}
                        </span>
                    )}
                </div>
                {isBelowMin && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#C0392B]">
                        <AlertTriangle className="w-3 h-3" />
                        أقل من {minPrice.toFixed(2)}
                    </span>
                )}
            </td>

            {/* Price (editable + tier buttons + last customer price) */}
            <td className="px-2 py-0.5 text-center min-w-[125px]">
                {isEditingPrice ? (
                    <div className="flex flex-col items-center gap-1">
                        <div className="flex items-center justify-center gap-1">
                            <input
                                ref={priceInputRef}
                                type="number"
                                value={tempPrice}
                                onChange={(e) => setTempPrice(e.target.value)}
                                onBlur={() => {
                                    if (!skipPriceBlurRef.current) commitPrice()
                                }}
                                onKeyDown={handlePriceKeyDown}
                                className="w-20 text-center text-xs font-bold text-[#1A2D23] bg-white border border-[#2E5A44] rounded-lg px-1.5 py-0.5 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                min="0"
                                step="0.01"
                            />
                            <span className="text-xs text-[#9A978F] whitespace-nowrap">ج</span>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-1">
                            {quickPrices.map((opt) => {
                                const isSelected = Math.abs(parseFloat(tempPrice || 0) - opt.value) < 0.005
                                const isLastCustomer = opt.key === 'last_customer'
                                return (
                                    <button
                                        key={opt.key}
                                        type="button"
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={() => applyQuickPrice(opt.value)}
                                        title={
                                            isLastCustomer && opt.meta
                                                ? `${opt.meta.order_code || ''} (${opt.meta.sold_at || ''}) — ${opt.value.toFixed(2)} ج`
                                                : `${opt.label}: ${opt.value.toFixed(2)} ج`
                                        }
                                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors cursor-pointer ${
                                            isSelected
                                                ? 'bg-[#2E5A44] text-white border-[#2E5A44]'
                                                : isLastCustomer
                                                ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                                : 'bg-[#FAF9F6] text-[#5C5950] border-[#E2E0DA] hover:bg-[#EEF4F1]'
                                        }`}
                                    >
                                        {opt.label}: {opt.value.toFixed(2)}
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col items-center gap-0">
                        <button
                            type="button"
                            onClick={openPriceEditor}
                            title="اضغط لتعديل السعر أو اختيار فئة السعر"
                            className="inline-flex items-center gap-1 px-2 py-0 rounded-lg hover:bg-[#EEF4F1] border border-transparent hover:border-[#ADCBBB] transition-colors cursor-pointer leading-tight"
                        >
                            <span className={`text-xs font-bold ${isBelowMin ? 'text-[#C0392B]' : 'text-[#1A2D23]'}`}>
                                {parseFloat(item.price || 0).toFixed(2)} ج
                            </span>
                            <span className={`text-[9px] font-bold px-1 py-0 rounded leading-tight ${badge.cls}`}>
                                {badge.label}
                            </span>
                        </button>

                        {lastCustomerPrice !== null && (
                            <button
                                type="button"
                                onClick={() => onPriceChange(item.id, lastCustomerPrice)}
                                title={`تطبيق آخر سعر بيع للعميل (${lastCustomerPriceInfo?.order_code || ''} • ${lastCustomerPriceInfo?.sold_at || ''})`}
                                className={`text-[9px] font-bold px-1.5 py-0 rounded border transition-colors cursor-pointer leading-tight ${
                                    Math.abs(parseFloat(item.price || 0) - lastCustomerPrice) < 0.005
                                        ? 'bg-[#2E5A44] text-white border-[#2E5A44]'
                                        : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                }`}
                            >
                                آخر بيع: {lastCustomerPrice.toFixed(2)}
                            </button>
                        )}
                    </div>
                )}
            </td>

            {/* Quantity */}
            <td className="px-2 py-0.5">
                <div className="flex items-center justify-center gap-1">
                    <button
                        type="button"
                        onClick={() => onDecrement(item.id)}
                        className="w-5 h-5 rounded bg-[#EAE8E2] hover:bg-[#D6D4CE] flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <ChevronDown className="w-3 h-3 text-[#5C5950]" />
                    </button>
                    <input
                        ref={qtyInputRef}
                        type="text"
                        inputMode="decimal"
                        value={tempQty}
                        onChange={handleQtyChange}
                        onFocus={() => {
                            qtyFocusedRef.current = true
                        }}
                        onBlur={() => {
                            if (!skipQtyBlurRef.current) commitQty()
                        }}
                        onKeyDown={handleQtyKeyDown}
                        className="w-10 text-center text-xs font-bold text-[#1A2D23] bg-transparent border-b border-transparent hover:border-[#E2E0DA] focus:border-[#2E5A44] focus:outline-none"
                    />
                    <button
                        type="button"
                        onClick={() => onIncrement(item.id)}
                        className="w-5 h-5 rounded bg-[#D5E6DC] hover:bg-[#B9D8C6] flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <ChevronUp className="w-3 h-3 text-[#2E5A44]" />
                    </button>
                </div>
            </td>

            {/* Total */}
            <td className="px-2 py-0.5 text-left">
                <span className="text-sm font-bold text-[#1A2D23] whitespace-nowrap tabular-nums block leading-tight">
                    {(item.price * item.quantity).toFixed(2)} ج
                </span>
            </td>

            {/* Delete */}
            <td className="px-1 py-0.5 text-left">
                <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    className="p-0.5 rounded-lg text-[#C0392B] hover:bg-[#FDEEEC] active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                    title="حذف الصنف"
                >
                    <Trash2 className="w-3.5 h-3.5 text-[#C0392B]" />
                </button>
            </td>
        </tr>
    )
})

export default CartItem
