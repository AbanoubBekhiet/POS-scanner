import { useState, useRef, useEffect } from 'react'
import { router, usePage } from '@inertiajs/react'
import { ArrowRight, Plus, Trash2, Search, X, ShoppingCart, User, Phone, MapPin, Package, CheckCircle, AlertCircle, ChevronUp, ChevronDown, Edit } from 'lucide-react'
import AppLayout from '../../shared/layouts/AppLayout'
import InvoiceDatePicker, { parseToLocalDateTime, combineDateTimePayload } from './components/InvoiceDatePicker'

// ── Searchable Product Select ──────────────────────────────────────────────
function ProductSearchSelect({ products, value, onChange }) {
    const [search, setSearch] = useState('')
    const [isOpen, setIsOpen] = useState(false)
    const containerRef = useRef(null)

    const selectedProduct = products.find(p => String(p.id) === String(value))

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setIsOpen(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    const filteredProducts = products.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.barcode && p.barcode.toLowerCase().includes(search.toLowerCase())) ||
        (p.unit && p.unit.toLowerCase().includes(search.toLowerCase()))
    )

    const getProductLabel = (p) => {
        if (!p) return ''
        return p.unit ? `${p.name} (${p.unit})` : p.name
    }

    return (
        <div ref={containerRef} className="relative w-full text-right">
            <div className="relative">
                <input
                    type="text"
                    value={isOpen ? search : getProductLabel(selectedProduct)}
                    onChange={(e) => {
                        setSearch(e.target.value)
                        if (!isOpen) setIsOpen(true)
                    }}
                    onFocus={() => {
                        setSearch('')
                        setIsOpen(true)
                    }}
                    placeholder={selectedProduct ? getProductLabel(selectedProduct) : "ابحث عن المنتج..."}
                    title={getProductLabel(selectedProduct)}
                    className="w-full h-11 px-3 pl-9 rounded-xl border border-[#D6D4CE] bg-white text-sm font-semibold text-[#1A2D23] focus:outline-none focus:border-[#2E5A44] transition-colors"
                />
                <Search className="w-4 h-4 text-[#9A978F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                {value && (
                    <button
                        type="button"
                        onClick={() => {
                            onChange('')
                            setSearch('')
                            setIsOpen(true)
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9A978F] hover:text-[#C0392B] p-1 rounded"
                        title="إلغاء التحديد"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                )}
            </div>

            {isOpen && (
                <div className="absolute z-50 w-full min-w-full md:min-w-[420px] right-0 mt-1 bg-white border border-[#EAE8E2] rounded-xl shadow-2xl max-h-[480px] overflow-y-auto divide-y divide-[#FAF9F6] text-right">
                    {filteredProducts.length === 0 ? (
                        <div className="p-4 text-xs text-[#9A978F] text-center font-medium">لا يوجد منتج مطابق للبحث</div>
                    ) : (
                        filteredProducts.map(p => {
                            const isSelected = String(value) === String(p.id)
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => {
                                        onChange(p.id)
                                        setSearch('')
                                        setIsOpen(false)
                                    }}
                                    className={`w-full text-right px-3.5 py-2.5 text-xs transition-colors hover:bg-[#EEF4F1] flex flex-col gap-1.5 ${
                                        isSelected ? 'bg-[#EEF4F1] text-[#2E5A44]' : 'text-[#1A2D23]'
                                    }`}
                                >
                                    {/* Full Product Name without truncation */}
                                    <div className="font-bold text-xs sm:text-sm text-[#1A2D23] leading-snug break-words whitespace-normal text-right">
                                        {p.name}
                                        {p.unit && (
                                            <span className="text-xs font-semibold text-[#2E5A44] mr-1.5">
                                                ({p.unit})
                                            </span>
                                        )}
                                    </div>

                                    {/* Product Details & Stock Badge */}
                                    <div className="flex items-center gap-2 text-[10px] text-[#7C7870] flex-wrap">
                                        {p.barcode && (
                                            <span className="bg-[#FAF9F6] px-2 py-0.5 rounded border border-[#EAE8E2] font-mono" dir="ltr">
                                                {p.barcode}
                                            </span>
                                        )}
                                        {p.unit && (
                                            <span className="bg-[#FAF9F6] px-2 py-0.5 rounded border border-[#EAE8E2]">
                                                الوحدة: <strong className="text-[#2E5A44]">{p.unit}</strong>
                                            </span>
                                        )}
                                        <span className="bg-[#FAF9F6] px-2 py-0.5 rounded border border-[#EAE8E2]">
                                            المخزون الحالي: <strong className="text-[#2E5A44]">{p.stock}</strong>
                                        </span>
                                        <span className="bg-[#FAF9F6] px-2 py-0.5 rounded border border-[#EAE8E2]">
                                            سعر الشراء / التكلفة: <strong className="text-[#2E5A44]">{p.cost_price || p.price || 0} ج.م</strong>
                                        </span>
                                    </div>
                                </button>
                            )
                        })
                    )}
                </div>
            )}
        </div>
    )
}

export default function ReceiveOrder({ selectedSupplier = null, suppliers = [], products = [], edit_order = null }) {
    const { flash } = usePage().props
    const [supplierId, setSupplierId] = useState(edit_order ? edit_order.supplier_id : (selectedSupplier?.id || ''))
    
    // Initialize items from edit_order if present, otherwise default to one empty row
    const initialItems = edit_order?.items?.length > 0 
        ? edit_order.items.map(item => ({
            product_id: item.product_id,
            quantity: item.quantity,
            price: item.price
        }))
        : [{ product_id: '', quantity: 1, price: '' }]
        
    const [items, setItems] = useState(initialItems)
    const [notes, setNotes] = useState(edit_order?.notes || '')
    const [paymentType, setPaymentType] = useState(edit_order?.payment_type || 'cash')
    
    // Parse backend date/time without UTC shift
    const parsedInitial = edit_order?.created_at_date
        ? { date: edit_order.created_at_date, time: edit_order.created_at_time || '12:00' }
        : parseToLocalDateTime(edit_order?.created_at)

    const [orderDate, setOrderDate] = useState(parsedInitial.date)
    const [orderTime, setOrderTime] = useState(parsedInitial.time)

    // Sync state when entering or leaving edit mode across Inertia visits
    useEffect(() => {
        if (edit_order) {
            setSupplierId(edit_order.supplier_id)
            setItems(
                edit_order.items?.length > 0
                    ? edit_order.items.map(item => ({
                        product_id: item.product_id,
                        quantity: item.quantity,
                        price: item.price,
                    }))
                    : [{ product_id: '', quantity: 1, price: '' }]
            )
            setNotes(edit_order.notes || '')
            setPaymentType(edit_order.payment_type || 'cash')
            const dt = edit_order.created_at_date
                ? { date: edit_order.created_at_date, time: edit_order.created_at_time || '12:00' }
                : parseToLocalDateTime(edit_order.created_at)
            setOrderDate(dt.date)
            setOrderTime(dt.time)
        } else {
            setSupplierId(selectedSupplier?.id || '')
        }
    }, [edit_order?.id, selectedSupplier?.id])
    
    const [submitting, setSubmitting] = useState(false)
    const [errorMessage, setErrorMessage] = useState('')
    const [successMessage, setSuccessMessage] = useState('')

    // Show flash messages from the server
    useEffect(() => {
        if (flash?.success) {
            setSuccessMessage(flash.success)
            setErrorMessage('')
            const timer = setTimeout(() => setSuccessMessage(''), 6000)
            return () => clearTimeout(timer)
        }
        if (flash?.error) {
            setErrorMessage(flash.error)
            setSuccessMessage('')
            const timer = setTimeout(() => setErrorMessage(''), 8000)
            return () => clearTimeout(timer)
        }
    }, [flash])

    const currentSupplier = suppliers.find(s => String(s.id) === String(supplierId)) || selectedSupplier

    const addItem = () => setItems([...items, { product_id: '', quantity: 1, price: '' }])
    const removeItem = (idx) => setItems(items.filter((_, i) => i !== idx))

    const updateItem = (idx, field, value) => {
        const next = [...items]
        next[idx] = { ...next[idx], [field]: value }
        if (field === 'product_id' && value) {
            const prod = products.find(p => p.id === parseInt(value))
            if (prod) next[idx].price = prod.cost_price ?? prod.price ?? ''
        }
        setItems(next)
    }

    const totalAmount = items.reduce((sum, it) => {
        return sum + (parseFloat(it.quantity) || 0) * (parseFloat(it.price) || 0)
    }, 0)

    const totalUnits = items.reduce((sum, it) => sum + (parseFloat(it.quantity) || 0), 0)

    const resetForm = () => {
        setItems([{ product_id: '', quantity: 1, price: '' }])
        setNotes('')
        setPaymentType('cash')
        setOrderDate('')
        setOrderTime('')
        setErrorMessage('')
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        setErrorMessage('')
        setSuccessMessage('')

        if (!supplierId) {
            setErrorMessage('يرجى اختيار المورد أولاً.')
            return
        }

        const validItems = items.filter(it => it.product_id && parseFloat(it.quantity) > 0 && it.price !== '')
        if (validItems.length === 0) {
            setErrorMessage('يرجى إضافة صنف واحد على الأقل مع تحديد الكمية وسعر الشراء.')
            return
        }

        setSubmitting(true)
        
        const payload = {
            supplier_id: supplierId,
            items: validItems,
            notes,
            payment_type: paymentType,
            created_at: combineDateTimePayload(orderDate, orderTime)
        }
        
        const options = {
            onSuccess: () => {
                resetForm()
            },
            onError: (errs) => {
                setSubmitting(false)
                setErrorMessage(errs.error || 'حدث خطأ أثناء حفظ الطلب.')
            },
            onFinish: () => setSubmitting(false)
        }

        if (edit_order) {
            router.put(`/suppliers/received-orders/${edit_order.id}`, payload, options)
        } else {
            router.post(`/suppliers/${supplierId}/received-orders`, payload, options)
        }
    }


    return (
        <AppLayout title="تسجيل طلب وارد من مورد" subtitle="إدخال واستلام البضاعة وتحديث المخزون وحساب المورد">
            <div className="max-w-5xl mx-auto space-y-6 pb-12" dir="rtl">
                
                {/* ── Back Navigation & Header ── */}
                <div className="flex items-center justify-between">
                    <button
                        type="button"
                        onClick={() => router.visit(currentSupplier ? `/suppliers/${currentSupplier.id}/orders` : '/suppliers')}
                        className="flex items-center gap-2 text-sm font-bold text-[#2E5A44] hover:opacity-80 transition-opacity"
                    >
                        <ArrowRight className="w-4 h-4" />
                        العودة إلى قائمة الموردين
                    </button>
                    {edit_order && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            <Edit className="w-3.5 h-3.5" />
                            وضع تعديل الفاتورة الواردة #{edit_order.id}
                        </span>
                    )}
                </div>

                {successMessage && (
                    <div className="bg-[#EAF6EE] border border-[#ADCBBB] text-[#2E5A44] p-4 rounded-2xl text-sm font-semibold flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <CheckCircle className="w-5 h-5 flex-shrink-0" />
                            <span>{successMessage}</span>
                        </div>
                        <button onClick={() => setSuccessMessage('')} className="opacity-70 hover:opacity-100 transition-opacity">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {errorMessage && (
                    <div className="bg-[#FDEEEC] border border-[#F5C2C0] text-[#C0392B] p-4 rounded-2xl text-sm font-semibold flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <AlertCircle className="w-5 h-5 flex-shrink-0" />
                            <span>{errorMessage}</span>
                        </div>
                        <button onClick={() => setErrorMessage('')} className="opacity-70 hover:opacity-100 transition-opacity">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">

                    {/* ── 1. Supplier Selection Card ── */}
                    <div className="bg-white rounded-2xl p-6 border border-[#EAE8E2] shadow-sm">
                        <h3 className="text-base font-bold text-[#1A2D23] mb-4 flex items-center gap-2">
                            <User className="w-5 h-5 text-[#2E5A44]" />
                            بيانات المورد
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                            <div>
                                <label className="block text-xs font-bold text-[#5C5950] mb-1.5">اختر المورد *</label>
                                <select
                                    value={supplierId}
                                    onChange={(e) => setSupplierId(e.target.value)}
                                    className="w-full h-11 px-3 rounded-xl border border-[#D6D4CE] bg-white text-sm font-bold text-[#1A2D23] focus:outline-none focus:border-[#2E5A44]"
                                    required
                                >
                                    <option value="">-- اختر جهة التوريد --</option>
                                    {suppliers.map(s => (
                                        <option key={s.id} value={s.id}>
                                            {s.name} {s.contact_name && s.contact_name !== '—' ? `(${s.contact_name})` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {currentSupplier && (
                                <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#EAE8E2] space-y-1.5 text-xs text-[#5C5950]">
                                    <div className="flex justify-between items-center">
                                        <span className="font-bold text-sm text-[#1A2D23]">{currentSupplier.name}</span>
                                        {currentSupplier.balance !== undefined && (
                                            <span className={`px-2.5 py-0.5 rounded-md font-bold text-[11px] ${
                                                currentSupplier.balance > 0 ? 'bg-[#FDEEEC] text-[#C0392B]' : 'bg-[#EAF6EE] text-[#2E5A44]'
                                            }`}>
                                                {currentSupplier.balance > 0 ? `رصيد مستحق: ${currentSupplier.balance.toFixed(2)} ج.م` : 'لا توجد مستحقات'}
                                            </span>
                                        )}
                                    </div>
                                    {currentSupplier.phone && currentSupplier.phone !== '—' && (
                                        <div className="flex items-center gap-1.5">
                                            <Phone className="w-3.5 h-3.5 text-[#9A978F]" />
                                            <span>{currentSupplier.phone}</span>
                                        </div>
                                    )}
                                    {currentSupplier.address && currentSupplier.address !== '—' && (
                                        <div className="flex items-center gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 text-[#9A978F]" />
                                            <span>{currentSupplier.address}</span>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ── 2. Received Items List Card ── */}
                    <div className="bg-white rounded-2xl p-6 border border-[#EAE8E2] shadow-sm space-y-4">
                        <div className="flex items-center justify-between border-b border-[#EAE8E2] pb-3">
                            <h3 className="text-base font-bold text-[#1A2D23] flex items-center gap-2">
                                <Package className="w-5 h-5 text-[#2E5A44]" />
                                الأصناف الواردة في الفاتورة
                            </h3>
                            <span className="text-xs font-bold text-[#7C7870]">
                                عدد الأصناف: <strong className="text-[#2E5A44]">{items.length}</strong>
                            </span>
                        </div>

                        <div className="space-y-3">
                            {/* Header label row for desktops */}
                            <div className="hidden md:grid grid-cols-12 gap-3 text-xs font-bold text-[#5C5950] px-3">
                                <div className="col-span-5">اسم المنتج</div>
                                <div className="col-span-3">الكمية الواردة</div>
                                <div className="col-span-3">سعر الشراء / التكلفة (ج.م)</div>
                                <div className="col-span-1 text-center">إلغاء</div>
                            </div>

                            {items.map((item, idx) => {
                                const selectedProd = products.find(p => p.id === parseInt(item.product_id))
                                return (
                                    <div key={idx} className="grid grid-cols-12 gap-3 items-center bg-[#FAF9F6] p-3.5 rounded-2xl border border-[#EAE8E2]">
                                        {/* Product selection */}
                                        <div className="col-span-12 md:col-span-5">
                                            <label className="block md:hidden text-xs font-bold text-[#5C5950] mb-1">المنتج *</label>
                                            <ProductSearchSelect
                                                products={products}
                                                value={item.product_id}
                                                onChange={(val) => updateItem(idx, 'product_id', val)}
                                            />
                                        </div>

                                        {/* Quantity */}
                                        <div className="col-span-6 md:col-span-3">
                                            <label className="block md:hidden text-xs font-bold text-[#5C5950] mb-1">الكمية *</label>
                                            <div className="relative flex items-center">
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0.01"
                                                    value={item.quantity}
                                                    onChange={e => updateItem(idx, 'quantity', e.target.value)}
                                                    onWheel={e => e.target.blur()}
                                                    className="w-full h-11 px-3 pl-8 rounded-xl border border-[#D6D4CE] bg-white text-sm font-bold text-[#1A2D23] focus:outline-none focus:border-[#2E5A44] text-center [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                                    required
                                                />
                                                <div className="absolute left-2 flex flex-col gap-0.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => updateItem(idx, 'quantity', (parseFloat(item.quantity || 0) + 1).toString())}
                                                        className="bg-[#EEF4F1] hover:bg-[#D5E6DC] rounded-t flex items-center justify-center h-4 w-5 transition-colors"
                                                    >
                                                        <ChevronUp className="w-3 h-3 text-[#2E5A44]" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => updateItem(idx, 'quantity', Math.max(0.01, (parseFloat(item.quantity || 0) - 1)).toString())}
                                                        className="bg-[#EEF4F1] hover:bg-[#D5E6DC] rounded-b flex items-center justify-center h-4 w-5 transition-colors"
                                                    >
                                                        <ChevronDown className="w-3 h-3 text-[#2E5A44]" />
                                                    </button>
                                                </div>
                                                {selectedProd?.unit && (
                                                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#2E5A44] bg-[#EEF4F1] px-1.5 py-0.5 rounded">
                                                        {selectedProd.unit}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Cost Price */}
                                        <div className="col-span-5 md:col-span-3">
                                            <label className="block md:hidden text-xs font-bold text-[#5C5950] mb-1">سعر الشراء *</label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={item.price}
                                                onChange={e => updateItem(idx, 'price', e.target.value)}
                                                placeholder="0.00"
                                                className="w-full h-11 px-3 rounded-xl border border-[#D6D4CE] bg-white text-sm font-bold text-[#1A2D23] focus:outline-none focus:border-[#2E5A44]"
                                                required
                                            />
                                        </div>

                                        {/* Delete Action */}
                                        <div className="col-span-1 flex justify-center">
                                            <button
                                                type="button"
                                                onClick={() => removeItem(idx)}
                                                disabled={items.length === 1}
                                                className="p-2 rounded-xl text-[#9A978F] hover:bg-[#FDEEEC] hover:text-[#C0392B] disabled:opacity-30 transition-colors"
                                                title="حذف الصنف"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>

                                        {/* Subtotal line */}
                                        {item.product_id && item.quantity && item.price !== '' && (
                                            <div className="col-span-12 text-left text-xs font-bold text-[#2E5A44] pt-1 border-t border-[#EAE8E2]/60">
                                                إجمالي الصنف: {(parseFloat(item.price) * parseFloat(item.quantity || 0)).toFixed(2)} ج.م
                                            </div>
                                        )}
                                    </div>
                                )
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={addItem}
                            className="w-full py-3 border-2 border-dashed border-[#ADCBBB] rounded-2xl text-sm font-bold text-[#2E5A44] hover:bg-[#EEF4F1] transition-colors flex items-center justify-center gap-2"
                        >
                            <Plus className="w-4 h-4" /> إضافة صنف آخر بالفاتورة
                        </button>
                    </div>

                    {/* ── 3. Payment & Summary Section ── */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                        {/* Notes & Payment method */}
                        <div className="md:col-span-2 bg-white rounded-2xl p-6 border border-[#EAE8E2] shadow-sm space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-[#5C5950] mb-2">نوع دافع/سداد الفاتورة *</label>
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setPaymentType('cash')}
                                        className={`p-4 rounded-xl border text-right transition-all flex flex-col justify-between ${
                                            paymentType === 'cash'
                                                ? 'border-[#2E5A44] bg-[#EAF6EE] text-[#2E5A44] font-bold shadow-sm'
                                                : 'border-[#EAE8E2] bg-white text-[#5C5950] hover:bg-[#FAF9F6]'
                                        }`}
                                    >
                                        <span className="text-sm font-bold">نقداً (كاش)</span>
                                        <span className="text-[11px] text-[#7C7870] mt-1">مدفوعة بالكامل للمورد</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setPaymentType('credit')}
                                        className={`p-4 rounded-xl border text-right transition-all flex flex-col justify-between ${
                                            paymentType === 'credit'
                                                ? 'border-[#C0392B] bg-[#FDEEEC] text-[#C0392B] font-bold shadow-sm'
                                                : 'border-[#EAE8E2] bg-white text-[#5C5950] hover:bg-[#FAF9F6]'
                                        }`}
                                    >
                                        <span className="text-sm font-bold">آجل (دين للمورد)</span>
                                        <span className="text-[11px] text-[#7C7870] mt-1">تضاف لقائمة مستحقات المورد</span>
                                    </button>
                                </div>
                            </div>

                            <InvoiceDatePicker
                                orderDate={orderDate}
                                orderTime={orderTime}
                                onChange={({ date, time }) => {
                                    setOrderDate(date)
                                    setOrderTime(time)
                                }}
                                isEdit={Boolean(edit_order)}
                                originalDate={parsedInitial.date}
                                originalTime={parsedInitial.time}
                            />

                            <div>
                                <label className="block text-xs font-bold text-[#5C5950] mb-1.5">ملاحظات على الطلب الوارد (اختياري)</label>
                                <textarea
                                    value={notes}
                                    onChange={e => setNotes(e.target.value)}
                                    rows={3}
                                    placeholder="أي ملاحظات حول هذا الطلب الوارد..."
                                    className="w-full p-3 rounded-xl border border-[#D6D4CE] bg-white text-xs font-semibold text-[#1A2D23] focus:outline-none focus:border-[#2E5A44] resize-none"
                                />
                            </div>
                        </div>

                        {/* Summary & Submit Card */}
                        <div className="md:col-span-1 bg-white rounded-2xl p-6 border border-[#EAE8E2] shadow-sm flex flex-col justify-between space-y-4">
                            <div className="space-y-3">
                                <h4 className="text-sm font-bold text-[#1A2D23] border-b border-[#EAE8E2] pb-2">
                                    ملخص الطلب الوارد
                                </h4>

                                <div className="flex justify-between text-xs text-[#5C5950]">
                                    <span>إجمالي الأصناف:</span>
                                    <strong className="text-[#1A2D23]">{items.length} صنف</strong>
                                </div>

                                <div className="flex justify-between text-xs text-[#5C5950]">
                                    <span>إجمالي الوحدات/القطع:</span>
                                    <strong className="text-[#1A2D23]">{totalUnits} وحدة</strong>
                                </div>

                                <div className="border-t border-dashed border-[#D6D4CE] pt-3 flex justify-between items-center text-sm font-black text-[#1A2D23]">
                                    <span>إجمالي قيمة الطلب:</span>
                                    <span className="text-lg font-black text-[#2E5A44]">
                                        {totalAmount.toFixed(2)} ج.م
                                    </span>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full flex justify-center items-center gap-2 py-4 rounded-xl text-white font-bold text-sm bg-[#2E5A44] hover:bg-[#1A2D23] transition-all disabled:opacity-50"
                            >
                                <CheckCircle className="w-5 h-5" />
                                {edit_order ? 'تحديث الطلب الوارد' : 'تأكيد وحفظ الطلب الوارد'}
                            </button>
                            
                            {edit_order && (
                                <button
                                    type="button"
                                    onClick={() => router.post('/suppliers/received-orders/cancel-edit', {}, { onSuccess: () => resetForm() })}
                                    disabled={submitting}
                                    className="w-full flex justify-center items-center gap-2 py-3 mt-3 rounded-xl font-bold text-sm border border-[#D6D4CE] text-[#5C5950] bg-white hover:bg-[#EAE8E2] transition-all disabled:opacity-50"
                                >
                                    إلغاء التعديل
                                </button>
                            )}
                        </div>

                    </div>

                </form>

            </div>
        </AppLayout>
    )
}
