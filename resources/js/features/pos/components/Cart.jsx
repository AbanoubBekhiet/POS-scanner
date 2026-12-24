import { useState, useRef, useEffect, useLayoutEffect, useMemo, memo } from 'react'
import { router } from '@inertiajs/react'
import CartItem from './CartItem'
import ConfirmDialog from '../../../shared/components/ConfirmDialog'
import { PRICE_TIERS } from '../utils/pricing'
import {
    Trash2, User, Search, X, ChevronDown, AlertCircle, CheckCircle,
    CreditCard, Banknote, Printer, RefreshCw, Eye, EyeOff, Archive, AlertTriangle, CalendarClock, Tag, StickyNote,
} from 'lucide-react'

function getNowLocalDateTime() {
    const d = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const Cart = memo(function Cart({
    items,
    onIncrement,
    onDecrement,
    onQuantityChange,
    onRemove,
    onPriceChange,
    onClear,
    onCompleteOrder,
    onSavePendingCart,
    onPrintDraft,
    isPrinting,
    customers,
    selectedCustomer,
    setSelectedCustomer,
    isSaving = false,
    edit_order = null,
    orderDate = '',
    onOrderDateChange = null,
    defaultPaymentType = 'آجل',
    allowShowProfit = false,
    priceTier = 'wholesale',
    onPriceTierChange = null,
    customerLastPrices = {},
    completeTriggerRef = null,
    cartActionsRef = null,
    cartPriceOpenersRef = null,
    cartQtyFocusersRef = null,
    cartRowRefs = null,
    onReturnToProducts = null,
    onQtyEnter = null,
}) {
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const [discountType, setDiscountType]           = useState('amount') // 'amount' | 'percent'
    const [discountValue, setDiscountValue]         = useState(() => (edit_order?.discount > 0 ? String(edit_order.discount) : ''))
    const [orderNotes, setOrderNotes]               = useState(() => edit_order?.notes || '')

    const parsedDiscountValue = Math.max(0, parseFloat(discountValue || '0') || 0)
    const discountAmount = discountType === 'percent'
        ? Math.round(subtotal * Math.min(100, parsedDiscountValue)) / 100
        : Math.round(Math.min(subtotal, parsedDiscountValue) * 100) / 100
    const total = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100)
    const totalProfit = items.reduce(
        (sum, item) => sum + (parseFloat(item.price || 0) - parseFloat(item.cost_price || 0)) * parseFloat(item.quantity || 0),
        0
    ) - discountAmount

    const hasBelowMinPrice = items.some((item) => {
        if (item.min_price === null || item.min_price === undefined || item.min_price === '') return false
        return parseFloat(item.price || 0) + 0.0001 < parseFloat(item.min_price)
    })

    const [customerSearch, setCustomerSearch]       = useState('')
    const [showDropdown, setShowDropdown]           = useState(false)
    const [saveError, setSaveError]                 = useState(false)
    const [errorMessage, setErrorMessage]           = useState('')
    const [paymentType, setPaymentType]             = useState(() => edit_order?.payment_type || defaultPaymentType || 'آجل')
    const [paidAmount, setPaidAmount]               = useState('')
    const [cashReceived, setCashReceived]           = useState('')
    const [cashWarning, setCashWarning]             = useState(null)
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
    const [showClearConfirm, setShowClearConfirm]   = useState(false)
    const [showProfit, setShowProfit]               = useState(false)
    const [activeRowId, setActiveRowId]             = useState(null)

    const dropdownRef = useRef(null)
    const cashInputRef = useRef(null)
    const cartScrollRef = useRef(null)
    const tbodyRef = useRef(null)
    const savedScrollTopRef = useRef(0)

    useLayoutEffect(() => {
        if (items.length === 0) {
            savedScrollTopRef.current = 0
            return
        }
        const el = cartScrollRef.current
        if (el && savedScrollTopRef.current > 0 && el.scrollTop === 0) {
            el.scrollTop = savedScrollTopRef.current
        }
    })

    useEffect(() => {
        if (edit_order?.payment_type) {
            setPaymentType(edit_order.payment_type)
            setDiscountType('amount')
            setDiscountValue(edit_order.discount > 0 ? String(edit_order.discount) : '')
            setOrderNotes(edit_order.notes || '')
            return
        }
        if (items.length === 0) {
            setPaymentType(defaultPaymentType || 'آجل')
            setPaidAmount('')
            setCashReceived('')
            setCashWarning(null)
            setDiscountType('amount')
            setDiscountValue('')
            setOrderNotes('')
            setActiveRowId(null)
        }
    }, [items.length, defaultPaymentType, edit_order?.id, edit_order?.payment_type, edit_order?.discount, edit_order?.notes])

    useEffect(() => {
        if (!allowShowProfit && showProfit) {
            setShowProfit(false)
        }
    }, [allowShowProfit, showProfit])

    const filteredCustomers = useMemo(() => {
        const needle = customerSearch.trim().toLowerCase()
        if (!needle) return customers
        return customers.filter((c) => c.name.toLowerCase().includes(needle))
    }, [customers, customerSearch])

    useEffect(() => {
        const handleOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setShowDropdown(false)
            }
        }
        document.addEventListener('mousedown', handleOutside)
        return () => document.removeEventListener('mousedown', handleOutside)
    }, [])

    const selectCustomer = (customer) => {
        setSelectedCustomer(customer)
        setCustomerSearch('')
        setShowDropdown(false)
        setSaveError(false)
        setErrorMessage('')
    }

    const clearCustomer = (e) => {
        e.stopPropagation()
        setSelectedCustomer(null)
        setCustomerSearch('')
    }

    const requireCustomer = (msg) => {
        if (!selectedCustomer) {
            setErrorMessage(msg)
            setSaveError(true)
            setShowDropdown(true)
            setTimeout(() => setSaveError(false), 3000)
            return false
        }
        return true
    }

    const handleCompleteOrder = () => {
        if (isSaving || items.length === 0) return
        if (hasBelowMinPrice) {
            setErrorMessage('يوجد منتج بسعر أقل من الحد الأدنى المسموح به')
            setSaveError(true)
            setTimeout(() => setSaveError(false), 3500)
            return
        }
        if (!requireCustomer('يجب اختيار عميل أولاً لإتمام الطلب')) return
        if (paymentType === 'كاش' && cashReceived !== '') {
            const cashVal = parseFloat(cashReceived)
            if (!isNaN(cashVal) && cashVal + 0.0001 < total) {
                setCashWarning({
                    total,
                    paid: cashVal,
                    shortage: Math.round((total - cashVal) * 100) / 100,
                })
                return
            }
        }
        const paid = paymentType === 'كاش' ? total : parseFloat(paidAmount || '0')
        onCompleteOrder?.(selectedCustomer, paymentType, paid, orderDate || null, {
            subtotal: parseFloat(subtotal.toFixed(2)),
            discount: discountAmount,
            discount_type: discountType,
            discount_value: parsedDiscountValue,
            notes: orderNotes.trim(),
        })
    }

    const handleSavePendingCart = () => {
        if (isSaving || edit_order || items.length === 0) return
        if (!requireCustomer('يجب اختيار عميل أولاً لحفظ السلة المعلقة')) return
        onSavePendingCart?.(selectedCustomer, items, total)
    }

    if (completeTriggerRef) {
        completeTriggerRef.current = handleCompleteOrder
    }
    if (cartActionsRef) {
        cartActionsRef.current = {
            completeOrder: handleCompleteOrder,
            saveCart: handleSavePendingCart,
        }
    }

    const registerPriceOpener = (productId, fn) => {
        if (!cartPriceOpenersRef?.current) return
        if (fn) {
            cartPriceOpenersRef.current[productId] = fn
        } else {
            delete cartPriceOpenersRef.current[productId]
        }
    }

    const registerQtyInput = (productId, fn) => {
        if (!cartQtyFocusersRef?.current) return
        if (fn) {
            cartQtyFocusersRef.current[productId] = fn
        } else {
            delete cartQtyFocusersRef.current[productId]
        }
    }

    const registerRowElement = (productId, el) => {
        if (!cartRowRefs?.current) return
        if (el) {
            cartRowRefs.current[productId] = el
        } else {
            delete cartRowRefs.current[productId]
        }
    }

    const focusRowPrice = (idx) => {
        if (idx < 0 || idx >= items.length) return
        const target = items[idx]
        if (target && cartPriceOpenersRef?.current?.[target.id]) {
            setActiveRowId(target.id)
            cartPriceOpenersRef.current[target.id]()
            requestAnimationFrame(() => {
                cartRowRefs?.current?.[target.id]?.scrollIntoView({ block: 'nearest' })
            })
        }
    }

    const focusRowQty = (idx) => {
        if (idx < 0 || idx >= items.length) return
        const target = items[idx]
        if (target && cartQtyFocusersRef?.current?.[target.id]) {
            setActiveRowId(target.id)
            cartQtyFocusersRef.current[target.id]()
            requestAnimationFrame(() => {
                cartRowRefs?.current?.[target.id]?.scrollIntoView({ block: 'nearest' })
            })
        }
    }

    return (
        <div className="bg-white rounded-2xl border border-[#EAE8E2] flex flex-col h-full text-right" dir="rtl">

            {/* ── Header ── */}
            <div className="flex items-center gap-2 px-3 py-1 border-b border-[#EAE8E2] flex-wrap">
                <div className="flex items-center gap-1.5 flex-shrink-0">
                    <h2 className="text-sm font-bold text-[#1A2D23] whitespace-nowrap">
                        {edit_order ? `تعديل الطلب #${edit_order.id}` : 'الطلب الحالي'}
                    </h2>
                    {items.length > 0 && (
                        <div className="flex items-center gap-1">
                            <span className="px-1.5 py-0 rounded-full bg-[#D5E6DC] text-[#2E5A44] text-[10px] font-bold">
                                {items.length} صنف
                            </span>
                            <span className="px-1.5 py-0 rounded-full bg-[#EAE8E2] text-[#5C5950] text-[10px] font-bold">
                                {items.reduce((s, i) => s + i.quantity, 0)} قطعة
                            </span>
                        </div>
                    )}
                </div>

                <div className="flex-1 flex items-center gap-1.5 flex-wrap min-w-0">
                    {items.length > 0 && (
                        <>
                            <button
                                type="button"
                                onClick={() => setPaymentType('كاش')}
                                className={`flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                                    paymentType === 'كاش'
                                        ? 'bg-[#2E5A44] text-white border-[#2E5A44] shadow-sm'
                                        : 'bg-white text-[#5C5950] border-[#E2E0DA] hover:bg-[#FAF9F6]'
                                }`}
                            >
                                <Banknote className="w-3 h-3" />
                                كاش
                            </button>
                            <button
                                type="button"
                                onClick={() => setPaymentType('آجل')}
                                className={`flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                                    paymentType === 'آجل'
                                        ? 'bg-[#C0392B] text-white border-[#C0392B] shadow-sm'
                                        : 'bg-white text-[#5C5950] border-[#E2E0DA] hover:bg-[#FAF9F6]'
                                }`}
                            >
                                <CreditCard className="w-3 h-3" />
                                آجل
                            </button>

                            {paymentType === 'آجل' && (
                                <div className="flex items-center gap-1 flex-shrink-0">
                                    <input
                                        type="number"
                                        step="0.01" min="0" max={total}
                                        value={paidAmount}
                                        onChange={(e) => setPaidAmount(e.target.value)}
                                        placeholder="مدفوع"
                                        className="w-20 px-1.5 py-0.5 border border-[#F5C2C0] rounded text-[11px] focus:outline-none focus:border-[#C0392B] text-right bg-[#FFF8F7]"
                                    />
                                    <span className="text-[10px] text-[#9A978F] font-bold whitespace-nowrap">ج.م</span>
                                </div>
                            )}

                            {/* Invoice Date/Time Override (same UX & placement as Web) */}
                            {orderDate ? (
                                <div className="flex items-center gap-1 flex-shrink-0">
                                    <input
                                        type="datetime-local"
                                        value={orderDate}
                                        onChange={(e) => onOrderDateChange?.(e.target.value)}
                                        className="w-[140px] sm:w-[152px] px-1.5 py-0.5 rounded-lg border border-[#ADCBBB] bg-white text-[10px] font-semibold text-[#1A2D23] focus:outline-none focus:border-[#2E5A44]"
                                        dir="ltr"
                                        title="تاريخ ووقت الفاتورة"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => onOrderDateChange?.('')}
                                        className="p-0.5 rounded-lg bg-[#EAE8E2] hover:bg-[#D6D4CE] text-[#5C5950] transition-colors cursor-pointer"
                                        title="العودة للوقت الحالي التلقائي"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => onOrderDateChange?.(getNowLocalDateTime())}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FAF9F6] border border-[#E2E0DA] hover:border-[#2E5A44] text-[10px] font-bold text-[#5C5950] hover:text-[#2E5A44] transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
                                    title="تحديد تاريخ ووقت مخصص للفاتورة"
                                >
                                    <CalendarClock className="w-3 h-3 text-[#2E5A44]" />
                                    <span>الوقت</span>
                                </button>
                            )}
                        </>
                    )}

                    {/* Price Tier Switcher (جملة / جملة الجملة / تجزئة — no icon) */}
                    {onPriceTierChange && (
                        <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#FAF9F6] border border-[#EAE8E2] flex-shrink-0">
                            {PRICE_TIERS.map((tier) => {
                                const active = priceTier === tier.key
                                return (
                                    <button
                                        key={tier.key}
                                        type="button"
                                        onClick={() => onPriceTierChange(tier.key)}
                                        className={`py-0.5 px-2 rounded-md text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                                            active
                                                ? 'bg-[#2E5A44] text-white shadow-xs'
                                                : 'text-[#5C5950] hover:bg-white'
                                        }`}
                                    >
                                        {tier.label}
                                    </button>
                                )
                            })}
                        </div>
                    )}
                </div>

                {/* Action icons (top-left in RTL): Profit badge + Profit Eye + Clear Cart Trash */}
                <div className="flex items-center gap-1 flex-shrink-0 mr-auto">
                    {allowShowProfit && items.length > 0 && showProfit && (
                        <div className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-[#EEF4F1] text-[#2E5A44] border border-[#ADCBBB] whitespace-nowrap">
                            <span>الربح:</span>
                            <span className="font-bold font-mono">{totalProfit.toFixed(2)} ج</span>
                        </div>
                    )}
                    {allowShowProfit && items.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setShowProfit((v) => !v)}
                            className="p-1.5 rounded-lg hover:bg-[#EEF4F1] text-[#2E5A44] transition-colors cursor-pointer"
                            title={showProfit ? 'إخفاء صافي أرباح الطلب' : 'إظهار صافي أرباح الطلب'}
                        >
                            {showProfit ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                    )}
                    {items.length > 0 && (
                        <button
                            type="button"
                            onClick={() => {
                                if (edit_order) {
                                    setShowDeleteConfirm(true)
                                    return
                                }
                                setShowClearConfirm(true)
                            }}
                            className="p-1.5 rounded-lg hover:bg-[#FDEEEC] text-[#9A978F] hover:text-[#C0392B] transition-colors cursor-pointer"
                            title={edit_order ? 'حذف الطلب' : 'تفريغ السلة'}
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* ── Customer Searchable Dropdown ── */}
            <div className="px-3 py-0 border-b border-[#FAF9F6] bg-[#FAF9F6]/50">
                <div className="relative" ref={dropdownRef}>
                    <button
                        type="button"
                        onClick={() => setShowDropdown((v) => !v)}
                        className={`w-full flex items-center gap-2 px-3 py-0.5 rounded-xl text-sm transition-all duration-200 focus:outline-none cursor-pointer ${
                            saveError
                                ? 'border-2 border-[#C0392B] bg-[#FDEEEC] animate-[pulse_0.5s_ease-in-out_3]'
                                : selectedCustomer
                                    ? 'border border-[#ADCBBB] bg-white'
                                    : 'border border-[#E2E0DA] bg-white'
                        }`}
                    >
                        <User className="w-4 h-4 text-[#9A978F] flex-shrink-0" />
                        <span className={`flex-1 text-right font-semibold flex items-center justify-between ${selectedCustomer ? 'text-[#1A2D23]' : 'text-[#9A978F]'}`}>
                            {selectedCustomer ? (
                                <>
                                    <span>{selectedCustomer.name}</span>
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${
                                        selectedCustomer.balance > 0
                                            ? 'bg-[#FDEEEC] text-[#C0392B]'
                                            : selectedCustomer.balance < 0
                                                ? 'bg-[#EAF6EE] text-[#2E5A44]'
                                                : 'bg-[#FAF9F6] text-[#7C7870]'
                                    }`}>
                                        رصيد: {selectedCustomer.balance > 0 ? `${selectedCustomer.balance.toFixed(2)} ج.م (عليه)` : selectedCustomer.balance < 0 ? `${Math.abs(selectedCustomer.balance).toFixed(2)} - ج.م (له)` : '0.00 ج.م'}
                                    </span>
                                </>
                            ) : (
                                <span>اختر العميل...</span>
                            )}
                        </span>
                        {selectedCustomer ? (
                            <span
                                role="button"
                                tabIndex={0}
                                onClick={clearCustomer}
                                className="p-0.5 rounded hover:bg-[#EAE8E2]"
                            >
                                <X className="w-3.5 h-3.5 text-[#9A978F]" />
                            </span>
                        ) : (
                            <ChevronDown className={`w-4 h-4 text-[#9A978F] transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`} />
                        )}
                    </button>

                    {saveError && (
                        <div className="flex items-center gap-1.5 mt-1.5 px-1">
                            <AlertCircle className="w-3.5 h-3.5 text-[#C0392B] flex-shrink-0" />
                            <span className="text-xs text-[#C0392B] font-semibold">{errorMessage}</span>
                        </div>
                    )}

                    {showDropdown && (
                        <div className="absolute top-full right-0 left-0 mt-1 bg-white border border-[#EAE8E2] rounded-xl shadow-lg z-50 overflow-hidden font-sans">
                            <div className="p-2 border-b border-[#F0EDE8]">
                                <div className="relative">
                                    <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#9A978F]" />
                                    <input
                                        type="text"
                                        value={customerSearch}
                                        onChange={(e) => setCustomerSearch(e.target.value)}
                                        placeholder="ابحث عن عميل..."
                                        autoFocus
                                        className="w-full pr-8 pl-3 py-1.5 text-sm rounded-lg border border-[#E2E0DA] focus:outline-none focus:border-[#ADCBBB] text-right"
                                    />
                                </div>
                            </div>

                            <div className="max-h-48 overflow-y-auto">
                                {filteredCustomers.length === 0 ? (
                                    <div className="py-6 text-center text-xs text-[#9A978F]">لا يوجد عملاء مطابقون</div>
                                ) : (
                                    filteredCustomers.map((c) => (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => selectCustomer(c)}
                                            className="w-full text-right px-3 py-2.5 text-sm hover:bg-[#FAF9F6] transition-colors flex items-center justify-between gap-2 border-b border-[#F9F7F4] last:border-0 cursor-pointer"
                                        >
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-[#D5E6DC] flex items-center justify-center flex-shrink-0">
                                                    <User className="w-3 h-3 text-[#2E5A44]" />
                                                </div>
                                                <span className="text-[#1A2D23] font-medium">{c.name}</span>
                                            </div>
                                            <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${
                                                c.balance > 0
                                                    ? 'bg-[#FDEEEC] text-[#C0392B]'
                                                    : c.balance < 0
                                                        ? 'bg-[#EAF6EE] text-[#2E5A44]'
                                                        : 'bg-[#FAF9F6] text-[#7C7870]'
                                            }`}>
                                                {c.balance > 0 ? `${c.balance.toFixed(2)} ج.م (عليه)` : c.balance < 0 ? `${Math.abs(c.balance).toFixed(2)} - ج.م (له)` : '0.00 ج.م'}
                                            </span>
                                        </button>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ── Cart Items ── */}
            <div
                ref={cartScrollRef}
                scroll-region=""
                onScroll={(e) => {
                    savedScrollTopRef.current = e.currentTarget.scrollTop
                }}
                className="flex-1 overflow-y-scroll overflow-x-auto px-3 pt-1.5 pb-14 cart-items-scroll"
                dir="ltr"
                style={{ direction: 'ltr' }}
            >
                <div dir="rtl" style={{ direction: 'rtl' }} className="min-h-full flex flex-col">
                    {items.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
                            <p className="text-sm font-bold text-[#5C5950]">السلة فارغة حالياً</p>
                            <p className="text-xs text-[#9A978F] mt-1">اضغط على أي منتج لإضافته (أو استخدم F2 للبحث)</p>

                            {edit_order && (
                                <div className="mt-8 p-4 bg-[#FDEEEC] border border-[#F5C2C0] rounded-xl max-w-xs">
                                    <p className="text-xs font-bold text-[#C0392B] mb-2">هل ترغب في إلغاء هذا الطلب بالكامل؟</p>
                                    <p className="text-[10px] text-[#922B21] mb-3">لقد قمت بإزالة جميع المنتجات من الطلب. إذا كنت ترغب في حذفه نهائياً، اضغط على الزر أدناه.</p>
                                    <div className="flex flex-col gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowDeleteConfirm(true)}
                                            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#C0392B] text-white text-xs font-bold hover:bg-[#A93226]"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            حذف الطلب نهائياً
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => router.post('/pos/cancel-edit', {}, { onSuccess: () => onClear() })}
                                            className="w-full py-2 rounded-lg bg-white border border-[#D6D4CE] text-[#5C5950] text-xs font-bold hover:bg-[#EAE8E2]"
                                        >
                                            إلغاء التعديل
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <table className="w-full text-sm text-right">
                            <thead className="text-xs text-[#5C5950] bg-[#FAF9F6] border-b border-[#EAE8E2]">
                                <tr>
                                    <th className="px-1 py-1 font-semibold text-center w-6">#</th>
                                    <th className="px-2 py-1 font-semibold text-right">اسم الصنف</th>
                                    <th className="px-2 py-1 font-semibold text-center">السعر</th>
                                    <th className="px-2 py-1 font-semibold text-center">الكمية</th>
                                    <th className="px-2 py-1 font-semibold text-left">إجمالي منتج</th>
                                    <th className="px-1 py-1"></th>
                                </tr>
                            </thead>
                            <tbody
                                ref={tbodyRef}
                                className="divide-y divide-[#F0EEE8]"
                                onBlur={(e) => {
                                    if (!e.currentTarget.contains(e.relatedTarget)) {
                                        setTimeout(() => {
                                            if (tbodyRef.current && !tbodyRef.current.contains(document.activeElement)) {
                                                setActiveRowId(null)
                                            }
                                        }, 15)
                                    }
                                }}
                            >
                                {items.map((item, index) => (
                                    <CartItem
                                        key={item.id}
                                        index={index}
                                        item={item}
                                        isActive={activeRowId === item.id}
                                        hasPrev={index > 0}
                                        hasNext={index < items.length - 1}
                                        onActivateRow={setActiveRowId}
                                        onDeactivateRow={() => setActiveRowId((prev) => (prev === item.id ? null : prev))}
                                        onIncrement={onIncrement}
                                        onDecrement={onDecrement}
                                        onQuantityChange={onQuantityChange}
                                        onRemove={onRemove}
                                        onPriceChange={onPriceChange}
                                        lastCustomerPriceInfo={
                                            selectedCustomer ? (customerLastPrices[String(item.id)] || null) : null
                                        }
                                        registerPriceOpener={registerPriceOpener}
                                        registerQtyInput={registerQtyInput}
                                        registerRowElement={registerRowElement}
                                        onFocusNextRowPrice={(i) => focusRowPrice(i + 1)}
                                        onFocusPrevRowPrice={(i) => focusRowPrice(i - 1)}
                                        onFocusNextRowQty={(i) => focusRowQty(i + 1)}
                                        onFocusPrevRowQty={(i) => focusRowQty(i - 1)}
                                        onReturnToProducts={() => {
                                            setActiveRowId(null)
                                            onReturnToProducts?.()
                                        }}
                                        onQtyEnter={() => {
                                            setActiveRowId(null)
                                            onQtyEnter?.()
                                        }}
                                    />
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* ── Footer ── */}
            {items.length > 0 && (
                <div className="border-t border-[#EAE8E2] px-4 py-1.5 space-y-1">

                    {hasBelowMinPrice && (
                        <div className="rounded-xl px-3 py-1.5 bg-[#FDEEEC] border border-[#F5C2C0] text-[#C0392B] text-xs font-bold flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>لا يمكن إتمام الطلب لوجود منتج بسعر أقل من الحد الأدنى المسموح</span>
                        </div>
                    )}

                    {/* Delta box (edit mode) */}
                    {edit_order && (() => {
                        const originalTotal = parseFloat(edit_order.total || 0)
                        const delta = total - originalTotal
                        if (Math.abs(delta) < 0.01) return null
                        const isMore = delta > 0
                        return (
                            <div
                                className="rounded-xl px-3 py-2 flex items-center justify-between flex-row-reverse text-xs font-bold"
                                style={{
                                    backgroundColor: isMore ? '#FEF0EF' : '#EAF6EE',
                                    border: `1.5px solid ${isMore ? '#E74C3C' : '#2E5A44'}`,
                                    color: isMore ? '#C0392B' : '#1A5C3A',
                                }}
                            >
                                <span>{isMore ? '💳 العميل يدفع إضافي' : '↩️ يُرجع للعميل'}</span>
                                <span className="text-sm">{Math.abs(delta).toFixed(2)} ج</span>
                            </div>
                        )
                    })()}

                    {/* Compact Discount & Order Note Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                        <div className="sm:col-span-5 flex items-center gap-1 rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] px-1.5 py-1">
                            <Tag className="w-3.5 h-3.5 text-[#C0392B] flex-shrink-0" />
                            <div className="flex rounded-lg border border-[#E2E0DA] overflow-hidden flex-shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setDiscountType('amount')}
                                    className={`px-1.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                                        discountType === 'amount' ? 'bg-[#2E5A44] text-white' : 'bg-white text-[#5C5950]'
                                    }`}
                                    title="خصم بالقيمة (ج.م)"
                                >
                                    ج.م
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDiscountType('percent')}
                                    className={`px-1.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                                        discountType === 'percent' ? 'bg-[#2E5A44] text-white' : 'bg-white text-[#5C5950]'
                                    }`}
                                    title="خصم بالنسبة (%)"
                                >
                                    %
                                </button>
                            </div>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                max={discountType === 'percent' ? 100 : subtotal}
                                value={discountValue}
                                onChange={(e) => setDiscountValue(e.target.value)}
                                onWheel={(e) => e.target.blur()}
                                placeholder="خصم"
                                className="w-full min-w-0 bg-transparent text-xs font-bold text-[#1A2D23] focus:outline-none text-right [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            {discountAmount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setDiscountValue('')}
                                    className="text-[#9A978F] hover:text-[#C0392B] flex-shrink-0 cursor-pointer"
                                    title="إزالة الخصم"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            )}
                        </div>

                        <div className="sm:col-span-7 flex items-center gap-1.5 rounded-xl border border-[#EAE8E2] bg-[#FAF9F6] px-2.5 py-1">
                            <StickyNote className="w-3.5 h-3.5 text-[#2E5A44] flex-shrink-0" />
                            <input
                                type="text"
                                maxLength={1000}
                                value={orderNotes}
                                onChange={(e) => setOrderNotes(e.target.value)}
                                placeholder="ملاحظة على الطلب (تُطبع أسفل الفاتورة)..."
                                className="w-full min-w-0 bg-transparent text-xs font-medium text-[#1A2D23] placeholder-[#9A978F] focus:outline-none text-right"
                            />
                            {orderNotes && (
                                <button
                                    type="button"
                                    onClick={() => setOrderNotes('')}
                                    className="text-[#9A978F] hover:text-[#C0392B] flex-shrink-0 cursor-pointer"
                                    title="مسح الملاحظة"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Total (Right) | Cash Paid (Center) | Customer Change (Left) */}
                    {paymentType === 'كاش' ? (() => {
                        const hasCashInput = cashReceived !== '' && !isNaN(parseFloat(cashReceived))
                        const cashVal = hasCashInput ? parseFloat(cashReceived) : 0
                        const diff = Math.round((cashVal - total) * 100) / 100
                        const isEnough = hasCashInput && diff >= 0
                        return (
                                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2] flex-wrap sm:flex-nowrap">
                                    {/* Right (Start in RTL): Grand Total */}
                                    <div className="flex items-center gap-1.5 min-w-0 flex-shrink-0">
                                        <span className="text-xs font-bold text-[#1A2D23] whitespace-nowrap">
                                            {discountAmount > 0 ? 'الصافي:' : 'الإجمالي الكلي:'}
                                        </span>
                                        {discountAmount > 0 && (
                                            <span className="text-[10px] text-[#9A978F] flex items-center gap-0.5 whitespace-nowrap">
                                                <span className="line-through">{subtotal.toFixed(2)}</span>
                                                <span className="text-[#C0392B] font-bold">(-{discountAmount.toFixed(2)})</span>
                                            </span>
                                        )}
                                        <span className="text-base font-extrabold text-[#2E5A44] font-mono whitespace-nowrap">
                                            {total.toFixed(2)} <span className="text-xs font-bold font-sans">ج</span>
                                        </span>
                                    </div>

                                    {/* Center: Paid Amount Input */}
                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                        <Banknote className="w-3.5 h-3.5 text-[#2E5A44] flex-shrink-0" />
                                        <label className="text-[11px] font-bold text-[#5C5950] whitespace-nowrap">المدفوع:</label>
                                        <div className="flex items-center gap-1 bg-white border border-[#D6D4CE] rounded-lg px-2 py-0.5 focus-within:border-[#2E5A44]">
                                            <input
                                                ref={cashInputRef}
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={cashReceived}
                                                onChange={(e) => setCashReceived(e.target.value)}
                                                onWheel={(e) => e.target.blur()}
                                                placeholder="0.00"
                                                className="w-20 text-xs font-bold text-[#1A2D23] focus:outline-none text-right [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                            />
                                            <span className="text-[10px] font-bold text-[#9A978F]">ج</span>
                                            {cashReceived !== '' && (
                                                <button
                                                    type="button"
                                                    onClick={() => setCashReceived('')}
                                                    className="text-[#9A978F] hover:text-[#C0392B] cursor-pointer"
                                                    title="مسح"
                                                >
                                                    <X className="w-3 h-3" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Left (End in RTL): Customer Change */}
                                    <div
                                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border flex-shrink-0 whitespace-nowrap ${
                                            !hasCashInput
                                                ? 'bg-white border-[#EAE8E2] text-[#9A978F]'
                                                : isEnough
                                                ? 'bg-[#EAF6EE] border-[#ADCBBB] text-[#2E5A44]'
                                                : 'bg-[#FDEEEC] border-[#F5C2C0] text-[#C0392B]'
                                        }`}
                                    >
                                        <span>{!hasCashInput ? 'باقي العميل:' : isEnough ? 'باقي العميل:' : 'المتبقي:'}</span>
                                        <span className="font-mono text-sm">
                                            {!hasCashInput ? '—' : `${Math.abs(diff).toFixed(2)} ج`}
                                        </span>
                                    </div>
                                </div>
                        )
                    })() : (
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-[#1A2D23]">{discountAmount > 0 ? 'الصافي بعد الخصم:' : 'الإجمالي الكلي:'}</span>
                                {discountAmount > 0 && (
                                    <span className="text-[11px] text-[#9A978F] flex items-center gap-1">
                                        <span className="line-through">{subtotal.toFixed(2)}</span>
                                        <span className="text-[#C0392B] font-bold">(-{discountAmount.toFixed(2)})</span>
                                    </span>
                                )}
                                <span className="text-lg font-bold text-[#2E5A44]">{total.toFixed(2)} ج</span>
                                {paymentType === 'آجل' && paidAmount && (
                                    <span className="text-[10px] text-[#9A978F]">
                                        (دين: <span className="font-bold text-[#C0392B]">{(total - parseFloat(paidAmount || '0')).toFixed(2)} ج</span>)
                                    </span>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={handleCompleteOrder}
                                disabled={isSaving || items.length === 0 || hasBelowMinPrice}
                                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm transition-all duration-150 active:scale-95 text-white disabled:opacity-60 cursor-pointer ${
                                    paymentType === 'آجل'
                                        ? 'bg-[#C0392B] hover:bg-[#A93226]'
                                        : 'bg-[#2E5A44] hover:bg-[#234533]'
                                }`}
                            >
                                <CheckCircle className="w-4 h-4" />
                                <span>
                                    {isSaving
                                        ? 'جاري التسجيل...'
                                        : edit_order
                                        ? 'تحديث الطلب'
                                        : paymentType === 'آجل'
                                        ? 'إتمام الطلب (آجل)'
                                        : 'إتمام الطلب (كاش)'}
                                </span>
                                <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/20 font-mono" dir="ltr">Ctrl+Z</kbd>
                            </button>

                            {!edit_order && (
                                <button
                                    type="button"
                                    onClick={handleSavePendingCart}
                                    disabled={isSaving || items.length === 0}
                                    title="حفظ السلة كسلة معلقة (Ctrl+X)"
                                    className="px-3 flex items-center justify-center gap-1.5 rounded-xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] border border-[#FCD34D] text-xs font-bold transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer"
                                >
                                    <Archive className="w-4 h-4" />
                                    <span className="hidden sm:inline">حفظ كمعلقة</span>
                                    <kbd className="hidden md:inline text-[9px] px-1 py-0.5 rounded bg-white/60 font-mono" dir="ltr">Ctrl+X</kbd>
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={() => onPrintDraft?.({
                                    discount: discountAmount,
                                    notes: orderNotes.trim(),
                                })}
                                disabled={isSaving || isPrinting}
                                className="px-3.5 flex items-center justify-center rounded-xl bg-[#EAE8E2] hover:bg-[#D6D4CE] text-[#5C5950] transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer"
                                title="طباعة مسودة بدون تسجيل الطلب"
                            >
                                {isPrinting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
                            </button>
                        </div>

                        {edit_order && (
                            <button
                                type="button"
                                onClick={() => router.post('/pos/cancel-edit', {}, { onSuccess: () => onClear() })}
                                disabled={isSaving}
                                className="w-full flex items-center justify-center gap-2 py-1.5 rounded-lg font-bold text-xs transition-all duration-150 active:scale-95 bg-[#FDEEEC] border border-[#F5C2C0] text-[#C0392B] hover:bg-[#FADBD8] disabled:opacity-60"
                            >
                                <X className="w-3 h-3" />
                                إلغاء التعديل
                            </button>
                        )}
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={showDeleteConfirm}
                title="حذف الطلب"
                message="هل أنت متأكد من حذف هذا الطلب نهائياً؟ لا يمكن التراجع عن هذا الإجراء."
                confirmLabel="حذف"
                onConfirm={() => {
                    setShowDeleteConfirm(false)
                    router.delete(`/orders/${edit_order.id}`)
                }}
                onCancel={() => setShowDeleteConfirm(false)}
            />

            <ConfirmDialog
                open={showClearConfirm}
                title="تفريغ السلة"
                message="هل أنت متأكد من تفريغ السلة بالكامل؟"
                confirmLabel="تفريغ"
                onConfirm={() => {
                    setShowClearConfirm(false)
                    onClear()
                }}
                onCancel={() => setShowClearConfirm(false)}
            />

            {cashWarning && (
                <div
                    className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-fade-in"
                    onClick={() => {
                        setCashWarning(null)
                        setTimeout(() => cashInputRef.current?.focus(), 0)
                    }}
                    dir="rtl"
                >
                    <div
                        className="bg-white rounded-2xl border-2 border-[#E8A09A] w-full max-w-sm p-6 shadow-2xl relative text-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => {
                                setCashWarning(null)
                                setTimeout(() => cashInputRef.current?.focus(), 0)
                            }}
                            className="absolute left-4 top-4 p-1.5 rounded-lg hover:bg-[#FAF9F6] text-[#9A978F] hover:text-[#1A2D23] cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                        </button>

                        <div className="w-12 h-12 rounded-full bg-[#FDEEEC] flex items-center justify-center mx-auto mb-3">
                            <AlertTriangle className="w-6 h-6 text-[#C0392B]" />
                        </div>
                        <h3 className="text-base font-bold text-[#922B21] mb-1">المبلغ المدفوع أقل من قيمة الطلب</h3>
                        <p className="text-xs text-[#7C7870] mb-4">
                            في الدفع كاش يجب أن يكون المبلغ المدفوع مساوياً لقيمة الطلب أو أكبر منه.
                        </p>

                        <div className="rounded-xl bg-[#FAF9F6] border border-[#EAE8E2] p-3 mb-5 space-y-1.5 text-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-[#5C5950] font-semibold">قيمة الطلب</span>
                                <span className="font-bold text-[#1A2D23]">{cashWarning.total.toFixed(2)} ج.م</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-[#5C5950] font-semibold">المبلغ المدفوع</span>
                                <span className="font-bold text-[#1A2D23]">{cashWarning.paid.toFixed(2)} ج.م</span>
                            </div>
                            <div className="flex items-center justify-between pt-1.5 border-t border-[#EAE8E2]">
                                <span className="text-[#C0392B] font-bold">المبلغ الناقص</span>
                                <span className="font-black text-[#C0392B]">{cashWarning.shortage.toFixed(2)} ج.م</span>
                            </div>
                        </div>

                        <div className="flex gap-2.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setCashWarning(null)
                                    setTimeout(() => cashInputRef.current?.focus(), 0)
                                }}
                                className="flex-1 py-2.5 rounded-xl font-bold text-sm text-white bg-[#C0392B] hover:bg-[#A93226] transition-colors cursor-pointer"
                            >
                                حسناً
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setPaidAmount(String(cashWarning.paid))
                                    setPaymentType('آجل')
                                    setCashWarning(null)
                                }}
                                className="flex-1 py-2.5 rounded-xl font-bold text-sm border border-[#E2E0DA] text-[#5C5950] hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                            >
                                تحويل إلى آجل
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
})

export default Cart
