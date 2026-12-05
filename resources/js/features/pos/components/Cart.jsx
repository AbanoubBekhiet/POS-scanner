import { useState, useRef, useEffect } from 'react'
import { router } from '@inertiajs/react'
import CartItem from './CartItem'
import ConfirmDialog from '../../../shared/components/ConfirmDialog'
import { Trash2, User, Search, X, ChevronDown, AlertCircle, CheckCircle, CreditCard, Banknote, Printer, RefreshCw } from 'lucide-react'

export default function Cart({
    items,
    onIncrement,
    onDecrement,
    onQuantityChange,
    onRemove,
    onPriceChange,
    onClear,
    onCompleteOrder,
    onPrintDraft,
    isPrinting,
    customers,
    selectedCustomer,
    setSelectedCustomer,
    isSaving = false,
    edit_order = null,
    orderDate = '',
    completeTriggerRef = null
}) {
    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    
    const [customerSearch, setCustomerSearch]     = useState('')
    const [showDropdown, setShowDropdown]         = useState(false)
    const [saveError, setSaveError]               = useState(false)
    const [errorMessage, setErrorMessage]         = useState('')
    const [paymentType, setPaymentType]           = useState('كاش')
    const [paidAmount, setPaidAmount]             = useState('')
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

    const dropdownRef = useRef(null)

    const filteredCustomers = customers.filter(c =>
        c.name.toLowerCase().includes(customerSearch.toLowerCase())
    )

    // Close dropdown on outside click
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

    const handleCompleteOrder = () => {
        if (isSaving || items.length === 0) return
        if (!selectedCustomer) {
            setErrorMessage('يجب اختيار عميل أولاً لإتمام الطلب')
            setSaveError(true)
            setShowDropdown(true)
            setTimeout(() => setSaveError(false), 3000)
            return
        }
        const paid = paymentType === 'كاش' ? total : parseFloat(paidAmount || '0')
        onCompleteOrder?.(selectedCustomer, paymentType, paid, orderDate || null)
    }

    if (completeTriggerRef) {
        completeTriggerRef.current = handleCompleteOrder
    }

    return (
        <div className="bg-white rounded-2xl border border-[#EAE8E2] flex flex-col h-full text-right" dir="rtl">

            {/* ── Header ── */}
            <div className="flex items-center gap-2 px-3 py-1 border-b border-[#EAE8E2] flex-wrap">

                {/* Title + counts */}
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

                {/* Payment toggle + input — shown when cart has items */}
                {items.length > 0 && (
                    <div className="flex-1 flex items-center gap-1.5 min-w-0">
                        {/* كاش / آجل toggle */}
                        <button
                            onClick={() => setPaymentType('كاش')}
                            className={`flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition-all border ${
                                paymentType === 'كاش'
                                    ? 'bg-[#2E5A44] text-white border-[#2E5A44] shadow-sm'
                                    : 'bg-white text-[#5C5950] border-[#E2E0DA] hover:bg-[#FAF9F6]'
                            }`}
                        >
                            <Banknote className="w-3 h-3" />
                            كاش
                        </button>
                        <button
                            onClick={() => setPaymentType('آجل')}
                            className={`flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition-all border ${
                                paymentType === 'آجل'
                                    ? 'bg-[#C0392B] text-white border-[#C0392B] shadow-sm'
                                    : 'bg-white text-[#5C5950] border-[#E2E0DA] hover:bg-[#FAF9F6]'
                            }`}
                        >
                            <CreditCard className="w-3 h-3" />
                            آجل
                        </button>

                        {/* Paid amount input (آجل only) */}
                        {paymentType === 'آجل' && (
                            <div className="flex items-center gap-1 flex-1 min-w-0">
                                <input
                                    type="number"
                                    step="0.01" min="0" max={total}
                                    value={paidAmount}
                                    onChange={e => setPaidAmount(e.target.value)}
                                    placeholder="مدفوع..."
                                    className="w-0 flex-1 px-2 py-0.5 border border-[#F5C2C0] rounded text-[11px] focus:outline-none focus:border-[#C0392B] text-right bg-[#FFF8F7] min-w-0"
                                />
                                <span className="text-[10px] text-[#9A978F] font-bold whitespace-nowrap">ج.م</span>
                            </div>
                        )}
                    </div>
                )}

            </div>

            {/* ── Customer Searchable Dropdown ── */}
            <div className="px-3 py-1 border-b border-[#FAF9F6] bg-[#FAF9F6]/50">
                <div className="relative" ref={dropdownRef}>

                    {/* Trigger */}
                    <button
                        onClick={() => setShowDropdown(v => !v)}
                        className={`w-full flex items-center gap-2 px-3 py-1 rounded-xl text-sm transition-all duration-200 focus:outline-none ${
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
                            <button onClick={clearCustomer} className="p-0.5 rounded hover:bg-[#EAE8E2]">
                                <X className="w-3.5 h-3.5 text-[#9A978F]" />
                            </button>
                        ) : (
                            <ChevronDown className={`w-4 h-4 text-[#9A978F] transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`} />
                        )}
                    </button>

                    {/* Error hint */}
                    {saveError && (
                        <div className="flex items-center gap-1.5 mt-1.5 px-1">
                            <AlertCircle className="w-3.5 h-3.5 text-[#C0392B] flex-shrink-0" />
                            <span className="text-xs text-[#C0392B] font-semibold">{errorMessage}</span>
                        </div>
                    )}

                    {/* Dropdown */}
                    {showDropdown && (
                        <div className="absolute top-full right-0 left-0 mt-1 bg-white border border-[#EAE8E2] rounded-xl shadow-lg z-50 overflow-hidden font-sans">
                            {/* Search box */}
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

                            {/* List */}
                            <div className="max-h-48 overflow-y-auto">
                                {filteredCustomers.length === 0 ? (
                                    <div className="py-6 text-center text-xs text-[#9A978F]">لا يوجد عملاء مطابقون</div>
                                ) : (
                                    filteredCustomers.map(c => (
                                        <button
                                            key={c.id}
                                            onClick={() => selectCustomer(c)}
                                            className="w-full text-right px-3 py-2.5 text-sm hover:bg-[#FAF9F6] transition-colors flex items-center justify-between gap-2 border-b border-[#F9F7F4] last:border-0"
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
                className="flex-1 overflow-y-scroll px-3 py-1.5 cart-items-scroll" 
                dir="ltr"
                style={{ direction: 'ltr' }}
            >
                <div dir="rtl" style={{ direction: 'rtl' }} className="h-full flex flex-col">
                    {items.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full py-12 text-center">
                            <p className="text-sm font-bold text-[#5C5950]">السلة فارغة حالياً</p>
                            <p className="text-xs text-[#9A978F] mt-1">اضغط على أي منتج لإضافته</p>
                            
                            {edit_order && (
                                <div className="mt-8 p-4 bg-[#FDEEEC] border border-[#F5C2C0] rounded-xl max-w-xs">
                                    <p className="text-xs font-bold text-[#C0392B] mb-2">هل ترغب في إلغاء هذا الطلب بالكامل؟</p>
                                    <p className="text-[10px] text-[#922B21] mb-3">لقد قمت بإزالة جميع المنتجات من الطلب. إذا كنت ترغب في حذفه نهائياً، اضغط على الزر أدناه.</p>
                                    <div className="flex flex-col gap-2">
                                        <button
                                            onClick={() => setShowDeleteConfirm(true)}
                                            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#C0392B] text-white text-xs font-bold hover:bg-[#A93226]"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            حذف الطلب نهائياً
                                        </button>
                                        <button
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
                        <div className="overflow-x-auto w-full">
                            <table className="w-full text-sm text-right">
                                <thead className="text-xs text-[#5C5950] bg-[#FAF9F6] border-b border-[#EAE8E2] sticky top-0 z-10">
                                    <tr>
                                        <th className="px-1 py-1.5 font-semibold text-center w-6">#</th>
                                        <th className="px-2 py-1.5 font-semibold text-right">اسم الصنف</th>
                                        <th className="px-2 py-1.5 font-semibold text-center">الوحدة</th>
                                        <th className="px-2 py-1.5 font-semibold text-center">السعر</th>
                                        <th className="px-2 py-1.5 font-semibold text-center">الكمية</th>
                                        <th className="px-2 py-1.5 font-semibold text-left">إجمالي منتج</th>
                                        <th className="px-1 py-1.5"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F0EEE8]">
                                    {items.map((item, index) => (
                                        <CartItem
                                            key={item.id}
                                            index={index}
                                            item={item}
                                            onIncrement={onIncrement}
                                            onDecrement={onDecrement}
                                            onQuantityChange={onQuantityChange}
                                            onRemove={onRemove}
                                            onPriceChange={onPriceChange}
                                        />
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* ── Footer ── */}
            {items.length > 0 && (
                <div className="border-t border-[#EAE8E2] px-4 py-2 space-y-1.5">

                    {/* ── Delta box (تعديل الطلب فقط) ── */}
                    {edit_order && (() => {
                        const originalTotal = parseFloat(edit_order.total || 0)
                        const delta = total - originalTotal
                        if (Math.abs(delta) < 0.01) return null
                        const isMore = delta > 0
                        return (
                            <div
                                className="rounded-xl px-3 py-2.5 flex items-center justify-between flex-row-reverse text-xs font-bold"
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

                    {/* Total row */}
                    <div className="flex items-center justify-between flex-row-reverse">
                        <span className="text-sm font-bold text-[#1A2D23]">الإجمالي الكلي</span>
                        <div className="flex items-center gap-2">
                            {paymentType === 'آجل' && paidAmount && (
                                <span className="text-[10px] text-[#9A978F]">دين: <span className="font-bold text-[#C0392B]">{(total - parseFloat(paidAmount || '0')).toFixed(2)} ج</span></span>
                            )}
                            <span className="text-lg font-bold text-[#2E5A44]">{total.toFixed(2)} ج</span>
                        </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        {/* Complete Order Button */}
                        <div className="flex gap-2">
                            <button
                                onClick={handleCompleteOrder}
                                disabled={isSaving || items.length === 0}
                                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm transition-all duration-150 active:scale-95 text-white disabled:opacity-60 ${
                                    paymentType === 'آجل'
                                        ? 'bg-[#C0392B] hover:bg-[#A93226]'
                                        : 'bg-[#2E5A44] hover:bg-[#234533]'
                                }`}
                            >
                                <CheckCircle className="w-4 h-4" />
                                <span>{isSaving ? 'جاري التسجيل...' : (edit_order ? 'تحديث الطلب' : (paymentType === 'آجل' ? 'إتمام الطلب (آجل)' : 'إتمام الطلب (كاش)'))}</span>
                                <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/20 font-mono" dir="ltr">Ctrl+Z</kbd>
                            </button>
                            
                            <button
                                onClick={onPrintDraft}
                                disabled={isSaving || isPrinting}
                                className="px-4 flex items-center justify-center rounded-xl bg-[#EAE8E2] hover:bg-[#D6D4CE] text-[#5C5950] transition-all duration-150 active:scale-95 disabled:opacity-60"
                                title="طباعة مسودة بدون تسجيل الطلب"
                            >
                                {isPrinting ? (
                                    <RefreshCw className="w-5 h-5 animate-spin" />
                                ) : (
                                    <Printer className="w-5 h-5" />
                                )}
                            </button>
                        </div>

                        {/* Cancel Edit Button */}
                        {edit_order && (
                            <button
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
        </div>
    )
}
