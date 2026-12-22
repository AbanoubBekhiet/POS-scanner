import { useState, useRef, useEffect } from 'react'
import { router, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import ConfirmDialog from '../../shared/components/ConfirmDialog'
import { Store, Save, UploadCloud, X, CheckCircle, AlertCircle, Image as ImageIcon, Phone, FileText, Trash2, User, Search, ChevronDown, Printer, Barcode, RefreshCw, TrendingUp, Banknote, CreditCard, Tag, Clock } from 'lucide-react'

export default function SettingsIndex({ settings = {}, customers = [], printers: initialPrinters = [], printersSource: initialPrintersSource = 'electron' }) {
    const { flash, errors } = usePage().props

    const [receiptBanner, setReceiptBanner]       = useState(settings.receipt_banner ?? 'معرض الباشا')
    const [receiptName, setReceiptName]           = useState(settings.receipt_name || 'أبو الدهب')
    const [phone1, setPhone1]                     = useState(settings.phone1 || '')
    const [phone2, setPhone2]                     = useState(settings.phone2 || '')
    const resolvedInitialCustomerId = settings.default_customer_id || customers[0]?.id || ''
    const [defaultCustomerId, setDefaultCustomerId] = useState(resolvedInitialCustomerId)
    const [customerSearch, setCustomerSearch]     = useState('')
    const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)
    const customerDropdownRef = useRef(null)

    const [printers, setPrinters]                       = useState(initialPrinters || [])
    const [printersSource, setPrintersSource]           = useState(initialPrintersSource || 'electron')
    const [loadingPrinters, setLoadingPrinters]         = useState(false)
    const [printersError, setPrintersError]             = useState('')
    const [defaultBarcodePrinter, setDefaultBarcodePrinter] = useState(settings.default_barcode_printer || '')
    const [defaultReceiptPrinter, setDefaultReceiptPrinter] = useState(settings.default_receipt_printer || '')
    const [receiptPaperSize, setReceiptPaperSize]           = useState(settings.receipt_paper_size || 'A5')
    const [barcodePaperSize, setBarcodePaperSize]           = useState(settings.barcode_paper_size || '80mm')
    const [posDefaultPaymentType, setPosDefaultPaymentType] = useState(settings.pos_default_payment_type || 'آجل')
    const [posDefaultPriceTier, setPosDefaultPriceTier]     = useState(settings.pos_default_price_tier || 'wholesale')
    const [posShowProfit, setPosShowProfit]                 = useState(Boolean(settings.pos_show_profit))
    const [posAutoPrint, setPosAutoPrint]                   = useState(Boolean(settings.pos_auto_print))
    const [posShiftsEnabled, setPosShiftsEnabled]           = useState(settings.pos_shifts_enabled !== false)

    const [logoFile, setLogoFile]       = useState(null)
    const [logoPreview, setLogoPreview] = useState(settings.receipt_logo_url || null)
    const [logoRemoved, setLogoRemoved] = useState(false)
    const [processing, setProcessing]   = useState(false)
    const fileRef = useRef(null)

    useEffect(() => {
        if (settings.receipt_logo_url) {
            setLogoPreview(settings.receipt_logo_url)
        } else if (!logoFile) {
            setLogoPreview(null)
        }
        if (settings.receipt_banner !== undefined) setReceiptBanner(settings.receipt_banner ?? 'معرض الباشا')
        if (settings.receipt_name) setReceiptName(settings.receipt_name)
        if (settings.phone1 !== undefined) setPhone1(settings.phone1 || '')
        if (settings.phone2 !== undefined) setPhone2(settings.phone2 || '')
        setDefaultCustomerId(settings.default_customer_id || customers[0]?.id || '')
        setDefaultBarcodePrinter(settings.default_barcode_printer || '')
        setDefaultReceiptPrinter(settings.default_receipt_printer || '')
        setReceiptPaperSize(settings.receipt_paper_size || 'A5')
        setBarcodePaperSize(settings.barcode_paper_size || '80mm')
        setPosDefaultPaymentType(settings.pos_default_payment_type || 'آجل')
        setPosDefaultPriceTier(settings.pos_default_price_tier || 'wholesale')
        setPosShowProfit(Boolean(settings.pos_show_profit))
        setPosAutoPrint(Boolean(settings.pos_auto_print))
        setPosShiftsEnabled(settings.pos_shifts_enabled !== false)
    }, [settings, customers])

    useEffect(() => {
        setPrinters(initialPrinters || [])
        setPrintersSource(initialPrintersSource || 'electron')
    }, [initialPrinters, initialPrintersSource])

    const refreshPrinters = async () => {
        if (loadingPrinters) return
        setLoadingPrinters(true)
        setPrintersError('')
        try {
            const res = await fetch('/settings/printers', {
                headers: { Accept: 'application/json' },
            })
            if (!res.ok) {
                throw new Error('Failed to fetch printers')
            }
            const data = await res.json()
            setPrinters(Array.isArray(data?.printers) ? data.printers : [])
            setPrintersSource(data?.source || 'electron')
        } catch {
            setPrintersError('تعذر تحديث قائمة الطابعات المتصلة حالياً')
        } finally {
            setLoadingPrinters(false)
        }
    }

    useEffect(() => {
        const handleOutside = (e) => {
            if (customerDropdownRef.current && !customerDropdownRef.current.contains(e.target)) {
                setShowCustomerDropdown(false)
            }
        }
        document.addEventListener('mousedown', handleOutside)
        return () => document.removeEventListener('mousedown', handleOutside)
    }, [])

    const selectedDefaultCustomer = customers.find(c => Number(c.id) === Number(defaultCustomerId)) || null
    const filteredCustomers = customers.filter(c =>
        c.name.toLowerCase().includes(customerSearch.toLowerCase())
    )

    const handleLogoChange = (e) => {
        const file = e.target.files[0]
        if (!file) return
        setLogoFile(file)
        setLogoRemoved(false)
        const reader = new FileReader()
        reader.onloadend = () => setLogoPreview(reader.result)
        reader.readAsDataURL(file)
    }

    const removeLogo = () => {
        setLogoFile(null)
        setLogoPreview(null)
        setLogoRemoved(true)
        if (fileRef.current) fileRef.current.value = ''
    }

    const restoreDefaultLogo = () => {
        setLogoFile(null)
        setLogoPreview('/images/receipt-logo.png')
        setLogoRemoved(false)
        if (fileRef.current) fileRef.current.value = ''
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        const effectiveCustomerId = defaultCustomerId || customers[0]?.id
        if (!effectiveCustomerId) return
        setProcessing(true)

        router.post('/settings', {
            receipt_banner: receiptBanner,
            receipt_name: receiptName,
            phone1: phone1,
            phone2: phone2,
            default_customer_id: effectiveCustomerId,
            default_barcode_printer: defaultBarcodePrinter,
            default_receipt_printer: defaultReceiptPrinter,
            receipt_paper_size: receiptPaperSize,
            barcode_paper_size: barcodePaperSize,
            pos_default_payment_type: posDefaultPaymentType,
            pos_default_price_tier: posDefaultPriceTier,
            pos_show_profit: posShowProfit ? '1' : '0',
            pos_auto_print: posAutoPrint ? '1' : '0',
            pos_shifts_enabled: posShiftsEnabled ? '1' : '0',
            receipt_logo: logoFile,
            remove_logo: logoRemoved && !logoFile ? '1' : '0',
            reset_default_logo: (logoPreview === '/images/receipt-logo.png' && !logoFile) ? '1' : '0',
        }, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setLogoFile(null)
                setLogoRemoved(false)
                if (fileRef.current) fileRef.current.value = ''
                router.reload({ only: ['appSettings'] })
            },
            onFinish: () => setProcessing(false),
        })
    }

    const inputClass = "w-full px-4 py-3 rounded-xl text-sm font-medium focus:outline-none transition-all"
    const inputStyle = { backgroundColor: '#F4F3EF', border: '1.5px solid #E2E0DA', color: '#1A2D23' }
    const focusStyle = { borderColor: '#3A7259', boxShadow: '0 0 0 3px rgba(58,114,89,0.1)' }
    const blurStyle  = { borderColor: '#E2E0DA', boxShadow: 'none' }

    return (
        <AppLayout title="الإعدادات" subtitle="إعدادات الفاتورة وبيانات المحل">
            <div className="max-w-2xl mx-auto" dir="rtl">

                {/* Flash messages */}
                {flash?.success && (
                    <div className="mb-6 flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold animate-fade-in"
                        style={{ backgroundColor: '#EBF5EF', border: '1px solid #ADCBBB', color: '#2E5A44' }}>
                        <CheckCircle className="w-4 h-4 flex-shrink-0" />
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="mb-6 flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold animate-fade-in"
                        style={{ backgroundColor: '#FDEEEC', border: '1px solid #E8A09A', color: '#922B21' }}>
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                        {flash.error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">

                    {/* Section header */}
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: '#EEF4F1' }}>
                            <Store className="w-5 h-5" style={{ color: '#2E5A44' }} />
                        </div>
                        <div>
                            <h2 className="text-base font-bold" style={{ color: '#1A2D23' }}>إعدادات الفاتورة</h2>
                            <p className="text-xs" style={{ color: '#9A978F' }}>هذه البيانات ستظهر على الفاتورة المطبوعة</p>
                        </div>
                    </div>

                    {/* Card */}
                    <div className="rounded-2xl p-6 space-y-6" style={{ backgroundColor: '#FFFFFF', border: '1px solid #EAE8E2' }}>

                        {/* Receipt Banner & Store Name */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label className="block text-sm font-bold mb-2" style={{ color: '#1A2D23' }}>
                                    عنوان منتصف أعلى الفاتورة
                                </label>
                                <p className="text-xs mb-3" style={{ color: '#9A978F' }}>
                                    يظهر هذا العنوان في منتصف أعلى الفاتورة (مثل: معرض الباشا)
                                </p>
                                <input
                                    type="text"
                                    value={receiptBanner}
                                    onChange={e => setReceiptBanner(e.target.value)}
                                    placeholder="مثال: معرض الباشا"
                                    className={inputClass}
                                    style={inputStyle}
                                    onFocus={e => Object.assign(e.target.style, focusStyle)}
                                    onBlur={e => Object.assign(e.target.style, blurStyle)}
                                />
                                {errors?.receipt_banner && (
                                    <p className="text-xs mt-1.5 text-[#C0392B] font-bold">
                                        {errors.receipt_banner}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="block text-sm font-bold mb-2" style={{ color: '#1A2D23' }}>
                                    اسم البرنامج / المحل
                                </label>
                                <p className="text-xs mb-3" style={{ color: '#9A978F' }}>
                                    هذا الاسم سيُطبع في رأس الفاتورة
                                </p>
                                <input
                                    type="text"
                                    value={receiptName}
                                    onChange={e => setReceiptName(e.target.value)}
                                    placeholder="مثال: أبو الدهب للتجارة"
                                    required
                                    className={inputClass}
                                    style={inputStyle}
                                    onFocus={e => Object.assign(e.target.style, focusStyle)}
                                    onBlur={e => Object.assign(e.target.style, blurStyle)}
                                />
                                {errors?.receipt_name && (
                                    <p className="text-xs mt-1.5 text-[#C0392B] font-bold">
                                        {errors.receipt_name}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Divider */}
                        <div style={{ borderTop: '1px solid #EAE8E2' }} />

                        {/* Phone Numbers */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-bold mb-2" style={{ color: '#1A2D23' }}>
                                <Phone className="w-4 h-4" style={{ color: '#2E5A44' }} />
                                أرقام التواصل
                            </label>
                            <p className="text-xs mb-3" style={{ color: '#9A978F' }}>
                                ستظهر أرقام الهاتف أسفل الفاتورة المطبوعة
                            </p>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>رقم الهاتف الأول</label>
                                    <input
                                        type="text"
                                        value={phone1}
                                        onChange={e => setPhone1(e.target.value)}
                                        placeholder="مثال: 01012345678"
                                        className={inputClass}
                                        style={inputStyle}
                                        onFocus={e => Object.assign(e.target.style, focusStyle)}
                                        onBlur={e => Object.assign(e.target.style, blurStyle)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>رقم الهاتف الثاني</label>
                                    <input
                                        type="text"
                                        value={phone2}
                                        onChange={e => setPhone2(e.target.value)}
                                        placeholder="مثال: 01198765432"
                                        className={inputClass}
                                        style={inputStyle}
                                        onFocus={e => Object.assign(e.target.style, focusStyle)}
                                        onBlur={e => Object.assign(e.target.style, blurStyle)}
                                    />
                                </div>
                            </div>
                        </div>



                        {/* Default Customer for POS */}
                        <div style={{ borderTop: '1px solid #EAE8E2' }} />

                        <div>
                            <label className="flex items-center gap-2 text-sm font-bold mb-2" style={{ color: '#1A2D23' }}>
                                <User className="w-4 h-4" style={{ color: '#2E5A44' }} />
                                العميل الافتراضي في شاشة المبيعات (POS)
                            </label>
                            <p className="text-xs mb-3" style={{ color: '#9A978F' }}>
                                سيتم اختيار هذا العميل تلقائياً عند فتح شاشة المبيعات أو بدء فاتورة جديدة
                            </p>

                            <div className="relative" ref={customerDropdownRef}>
                                <button
                                    type="button"
                                    onClick={() => setShowCustomerDropdown(v => !v)}
                                    className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer"
                                    style={{ backgroundColor: '#F4F3EF', border: '1.5px solid #E2E0DA', color: '#1A2D23' }}
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <User className="w-4 h-4 text-[#2E5A44] flex-shrink-0" />
                                        <span className={selectedDefaultCustomer ? 'text-[#1A2D23] truncate' : 'text-[#9A978F]'}>
                                            {selectedDefaultCustomer ? selectedDefaultCustomer.name : 'اختر العميل الافتراضي...'}
                                        </span>
                                    </div>
                                    <ChevronDown className={`w-4 h-4 text-[#9A978F] flex-shrink-0 transition-transform ${showCustomerDropdown ? 'rotate-180' : ''}`} />
                                </button>

                                {showCustomerDropdown && (
                                    <div className="absolute top-full right-0 left-0 mt-1.5 bg-white border border-[#EAE8E2] rounded-xl shadow-xl z-40 overflow-hidden">
                                        <div className="p-2 border-b border-[#F0EDE8]">
                                            <div className="relative">
                                                <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#9A978F]" />
                                                <input
                                                    type="text"
                                                    value={customerSearch}
                                                    onChange={(e) => setCustomerSearch(e.target.value)}
                                                    placeholder="ابحث عن عميل..."
                                                    autoFocus
                                                    className="w-full pr-8 pl-3 py-2 text-sm rounded-lg border border-[#E2E0DA] focus:outline-none focus:border-[#3A7259] text-right"
                                                />
                                            </div>
                                        </div>

                                        <div className="max-h-56 overflow-y-auto">
                                            {filteredCustomers.length === 0 ? (
                                                <div className="py-5 text-center text-xs text-[#9A978F]">لا يوجد عملاء مطابقون</div>
                                            ) : (
                                                filteredCustomers.map(c => {
                                                    const isSelected = Number(defaultCustomerId) === Number(c.id)
                                                    return (
                                                        <button
                                                            key={c.id}
                                                            type="button"
                                                            onClick={() => {
                                                                setDefaultCustomerId(c.id)
                                                                setCustomerSearch('')
                                                                setShowCustomerDropdown(false)
                                                            }}
                                                            className={`w-full text-right px-4 py-2.5 text-sm flex items-center justify-between gap-2 border-b border-[#F9F7F4] last:border-0 transition-colors cursor-pointer ${
                                                                isSelected ? 'bg-[#EEF4F1] text-[#2E5A44] font-bold' : 'text-[#1A2D23] hover:bg-[#FAF9F6]'
                                                            }`}
                                                        >
                                                            <div className="flex items-center gap-2">
                                                                <div className="w-6 h-6 rounded-full bg-[#D5E6DC] flex items-center justify-center flex-shrink-0">
                                                                    <User className="w-3 h-3 text-[#2E5A44]" />
                                                                </div>
                                                                <span>{c.name}</span>
                                                            </div>
                                                            {isSelected && <CheckCircle className="w-4 h-4 text-[#2E5A44]" />}
                                                        </button>
                                                    )
                                                })
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {errors?.default_customer_id && (
                                <p className="text-xs mt-1.5 text-[#C0392B] font-bold">
                                    {errors.default_customer_id}
                                </p>
                            )}
                        </div>

                        {/* Divider */}
                        <div style={{ borderTop: '1px solid #EAE8E2' }} />

                        {/* Logo Upload */}
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <label className="block text-sm font-bold" style={{ color: '#1A2D23' }}>
                                    شعار المحل
                                </label>
                                {settings?.is_static_logo && logoPreview === '/images/receipt-logo.png' && (
                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: '#EEF4F1', color: '#2E5A44' }}>
                                        شعار افتراضي
                                    </span>
                                )}
                            </div>
                            <p className="text-xs mb-3" style={{ color: '#9A978F' }}>
                                سيظهر الشعار في أعلى الفاتورة المطبوعة — PNG, JPG, WEBP حتى 10 ميجابايت
                            </p>

                            {logoPreview ? (
                                <div className="relative inline-block">
                                    <img
                                        src={logoPreview}
                                        alt="شعار المحل"
                                        className="w-40 h-40 object-contain rounded-2xl border"
                                        style={{ borderColor: '#E2E0DA', backgroundColor: '#F4F3EF' }}
                                    />
                                    <button
                                        type="button"
                                        onClick={removeLogo}
                                        title="حذف الشعار"
                                        className="absolute -top-2 -left-2 w-7 h-7 rounded-full flex items-center justify-center text-white shadow-md transition-opacity hover:opacity-90 cursor-pointer"
                                        style={{ backgroundColor: '#C0392B' }}
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => fileRef.current?.click()}
                                        className="mt-3 flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                                        style={{ color: '#2E5A44', backgroundColor: '#EEF4F1', border: '1px solid #ADCBBB' }}
                                    >
                                        <UploadCloud className="w-3.5 h-3.5" />
                                        تغيير الشعار
                                    </button>
                                </div>
                            ) : (
                                <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => fileRef.current?.click()}
                                    onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
                                    className="flex flex-col items-center justify-center w-full h-44 rounded-2xl cursor-pointer transition-all hover:bg-[#F4F3EF] hover:border-[#3A7259]"
                                    style={{ border: '2px dashed #CBD5E1', backgroundColor: '#FAF9F6' }}
                                >
                                    <ImageIcon className="w-10 h-10 mb-3" style={{ color: '#94A3B8' }} />
                                    <p className="text-sm font-bold" style={{ color: '#1E293B' }}>اضغط لاختيار شعار جديد</p>
                                    <p className="text-xs mt-1" style={{ color: '#64748B' }}>PNG, JPG, WEBP — حتى 10 ميجابايت</p>
                                    {settings?.is_static_logo && (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                restoreDefaultLogo()
                                            }}
                                            className="mt-3 text-xs font-bold px-3 py-1.5 rounded-xl text-[#2E5A44] bg-[#EEF4F1] hover:bg-[#DCEEE4] transition-colors cursor-pointer border border-[#ADCBBB]"
                                        >
                                            استعادة الشعار الافتراضي
                                        </button>
                                    )}
                                </div>
                            )}

                            {/* Single hidden file input */}
                            <input
                                id="receipt_logo_input"
                                ref={fileRef}
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                                onClick={e => { e.target.value = null }}
                                onChange={handleLogoChange}
                                className="hidden"
                            />

                            {errors?.receipt_logo && (
                                <p className="text-xs mt-2 text-[#C0392B] font-bold">
                                    {errors.receipt_logo}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Printers Section */}
                    <div className="flex items-center justify-between gap-3 pt-2">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                                style={{ backgroundColor: '#EEF4F1' }}>
                                <Printer className="w-5 h-5" style={{ color: '#2E5A44' }} />
                            </div>
                            <div>
                                <h2 className="text-base font-bold" style={{ color: '#1A2D23' }}>إعدادات الطابعات</h2>
                                <p className="text-xs" style={{ color: '#9A978F' }}>عرض الطابعات المتصلة بالجهاز وتحديد طابعة الباركود وطابعة الفواتير</p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={refreshPrinters}
                            disabled={loadingPrinters}
                            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border border-[#ADCBBB] bg-[#EEF4F1] text-[#2E5A44] hover:bg-[#DCEEE4] transition-colors cursor-pointer disabled:opacity-60"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${loadingPrinters ? 'animate-spin' : ''}`} />
                            <span>{loadingPrinters ? 'جارٍ البحث...' : 'تحديث الطابعات'}</span>
                        </button>
                    </div>

                    <div className="rounded-2xl p-6 space-y-6" style={{ backgroundColor: '#FFFFFF', border: '1px solid #EAE8E2' }}>
                        {/* Connected Printers List */}
                        <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                                <label className="text-sm font-bold" style={{ color: '#1A2D23' }}>
                                    الطابعات المتصلة بالجهاز
                                </label>
                                <span
                                    className="text-xs font-bold px-2.5 py-1 rounded-full"
                                    style={{
                                        backgroundColor: printers.length > 0 ? '#EEF4F1' : '#F4F3EF',
                                        color: printers.length > 0 ? '#2E5A44' : '#7C7870',
                                    }}
                                >
                                    {printers.length > 0 ? `${printers.length} طابعة متصلة` : 'لا توجد طابعات متصلة'}
                                </span>
                            </div>

                            {printersError && (
                                <p className="text-xs mb-3 text-[#C0392B] font-bold">{printersError}</p>
                            )}

                            {printers.length === 0 ? (
                                <div className="rounded-xl p-5 text-center border border-dashed border-[#D8D5CD] bg-[#FAF9F6]">
                                    <Printer className="w-8 h-8 mx-auto mb-2 text-[#9A978F]" />
                                    <p className="text-sm font-bold text-[#1A2D23]">لا توجد طابعات متصلة بالجهاز حالياً</p>
                                    <p className="text-xs text-[#9A978F] mt-1">
                                        تأكد من توصيل طابعة الباركود أو طابعة الفواتير وتعريفها على الجهاز ثم اضغط &quot;تحديث الطابعات&quot;
                                    </p>
                                    {printersSource === 'unavailable' && (
                                        <p className="text-[11px] text-[#B9770E] font-semibold mt-2">
                                            ملاحظة: يتم اكتشاف الطابعات تلقائياً عند تشغيل البرنامج من تطبيق سطح المكتب
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {printers.map((printer) => {
                                        const isBarcodeDefault = defaultBarcodePrinter === printer.name
                                        const isReceiptDefault = defaultReceiptPrinter === printer.name

                                        return (
                                            <div
                                                key={printer.name}
                                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border transition-colors"
                                                style={{
                                                    backgroundColor: (isBarcodeDefault || isReceiptDefault) ? '#F7FAF8' : '#FAF9F6',
                                                    borderColor: (isBarcodeDefault || isReceiptDefault) ? '#ADCBBB' : '#EAE8E2',
                                                }}
                                            >
                                                <div className="flex items-start gap-3 min-w-0">
                                                    <div className="w-9 h-9 rounded-lg bg-white border border-[#EAE8E2] flex items-center justify-center flex-shrink-0 text-[#2E5A44]">
                                                        <Printer className="w-4 h-4" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="text-sm font-bold text-[#1A2D23] truncate">
                                                                {printer.display_name || printer.name}
                                                            </span>
                                                            {printer.is_default && (
                                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F4F3EF] text-[#5C5950] border border-[#E2E0DA]">
                                                                    افتراضي النظام
                                                                </span>
                                                            )}
                                                            {isBarcodeDefault && (
                                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EEF4F1] text-[#2E5A44] border border-[#ADCBBB]">
                                                                    طابعة الباركود
                                                                </span>
                                                            )}
                                                            {isReceiptDefault && (
                                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#2E5A44] text-white">
                                                                    طابعة الفواتير
                                                                </span>
                                                            )}
                                                        </div>
                                                        {printer.display_name && printer.display_name !== printer.name && (
                                                            <p className="text-[11px] text-[#7C7870] font-mono truncate mt-0.5" dir="ltr">
                                                                {printer.name}
                                                            </p>
                                                        )}
                                                        {printer.description && (
                                                            <p className="text-xs text-[#9A978F] truncate mt-0.5">
                                                                {printer.description}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 flex-shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDefaultBarcodePrinter(isBarcodeDefault ? '' : printer.name)}
                                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                                            isBarcodeDefault
                                                                ? 'bg-[#2E5A44] text-white border-[#2E5A44]'
                                                                : 'bg-white text-[#2E5A44] border-[#ADCBBB] hover:bg-[#EEF4F1]'
                                                        }`}
                                                    >
                                                        <Barcode className="w-3.5 h-3.5" />
                                                        <span>{isBarcodeDefault ? 'محددة للباركود' : 'تعيين للباركود'}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDefaultReceiptPrinter(isReceiptDefault ? '' : printer.name)}
                                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                                            isReceiptDefault
                                                                ? 'bg-[#1A2D23] text-white border-[#1A2D23]'
                                                                : 'bg-white text-[#1A2D23] border-[#E2E0DA] hover:bg-[#F4F3EF]'
                                                        }`}
                                                    >
                                                        <FileText className="w-3.5 h-3.5" />
                                                        <span>{isReceiptDefault ? 'محددة للريسبتس' : 'تعيين للريسبتس'}</span>
                                                    </button>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>

                        <div style={{ borderTop: '1px solid #EAE8E2' }} />

                        {/* Default Barcode & Receipt Printer + Paper Size Selectors */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="rounded-xl p-4 border border-[#EAE8E2] bg-[#FAF9F6] space-y-4">
                                <div>
                                    <label className="flex items-center gap-2 text-sm font-bold mb-1.5" style={{ color: '#1A2D23' }}>
                                        <Barcode className="w-4 h-4" style={{ color: '#2E5A44' }} />
                                        طابعة الباركود الافتراضية
                                    </label>
                                    <p className="text-xs mb-2.5" style={{ color: '#9A978F' }}>
                                        تُستخدم لطباعة ملصقات الباركود للمنتجات
                                    </p>
                                    <select
                                        value={defaultBarcodePrinter}
                                        onChange={(e) => setDefaultBarcodePrinter(e.target.value)}
                                        className={inputClass}
                                        style={{ ...inputStyle, backgroundColor: '#FFFFFF' }}
                                    >
                                        <option value="">طابعة النظام الافتراضية (تلقائي)</option>
                                        {defaultBarcodePrinter && !printers.some(p => p.name === defaultBarcodePrinter) && (
                                            <option value={defaultBarcodePrinter}>
                                                {defaultBarcodePrinter} (غير متصلة حالياً)
                                            </option>
                                        )}
                                        {printers.map(p => (
                                            <option key={p.name} value={p.name}>
                                                {p.display_name || p.name}{p.is_default ? ' (افتراضي النظام)' : ''}
                                            </option>
                                        ))}
                                    </select>
                                    {defaultBarcodePrinter && !printers.some(p => p.name === defaultBarcodePrinter) && printersSource !== 'unavailable' && (
                                        <p className="text-[11px] mt-1.5 font-semibold" style={{ color: '#B9770E' }}>
                                            هذه الطابعة غير ظاهرة ضمن الطابعات المتصلة حالياً
                                        </p>
                                    )}
                                    {errors?.default_barcode_printer && (
                                        <p className="text-xs mt-1.5 text-[#C0392B] font-bold">
                                            {errors.default_barcode_printer}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold mb-1.5" style={{ color: '#1A2D23' }}>
                                        مقاس ورق طابعة الباركود
                                    </label>
                                    <select
                                        value={barcodePaperSize}
                                        onChange={(e) => setBarcodePaperSize(e.target.value)}
                                        className={inputClass}
                                        style={{ ...inputStyle, backgroundColor: '#FFFFFF' }}
                                    >
                                        <option value="80mm">رول حراري 80 مللي (الافتراضي)</option>
                                        <option value="50x30mm">ملصق 50 × 30 مللي</option>
                                        <option value="40x30mm">ملصق 40 × 30 مللي</option>
                                        <option value="A5">ورق A5 (148 × 210 مم)</option>
                                        <option value="A4">ورق A4 (210 × 297 مم)</option>
                                    </select>
                                    <p className="text-[11px] mt-1.5" style={{ color: '#9A978F' }}>
                                        المقاس الافتراضي لطابعة الباركود مضبوط على 80 مللي
                                    </p>
                                    {errors?.barcode_paper_size && (
                                        <p className="text-xs mt-1 text-[#C0392B] font-bold">
                                            {errors.barcode_paper_size}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="rounded-xl p-4 border border-[#EAE8E2] bg-[#FAF9F6] space-y-4">
                                <div>
                                    <label className="flex items-center gap-2 text-sm font-bold mb-1.5" style={{ color: '#1A2D23' }}>
                                        <FileText className="w-4 h-4" style={{ color: '#2E5A44' }} />
                                        طابعة الفواتير (الريسبتس) الافتراضية
                                    </label>
                                    <p className="text-xs mb-2.5" style={{ color: '#9A978F' }}>
                                        تُستخدم لطباعة الفواتير والريسيت من شاشة المبيعات والطلبات
                                    </p>
                                    <select
                                        value={defaultReceiptPrinter}
                                        onChange={(e) => setDefaultReceiptPrinter(e.target.value)}
                                        className={inputClass}
                                        style={{ ...inputStyle, backgroundColor: '#FFFFFF' }}
                                    >
                                        <option value="">طابعة النظام الافتراضية (تلقائي)</option>
                                        {defaultReceiptPrinter && !printers.some(p => p.name === defaultReceiptPrinter) && (
                                            <option value={defaultReceiptPrinter}>
                                                {defaultReceiptPrinter} (غير متصلة حالياً)
                                            </option>
                                        )}
                                        {printers.map(p => (
                                            <option key={p.name} value={p.name}>
                                                {p.display_name || p.name}{p.is_default ? ' (افتراضي النظام)' : ''}
                                            </option>
                                        ))}
                                    </select>
                                    {defaultReceiptPrinter && !printers.some(p => p.name === defaultReceiptPrinter) && printersSource !== 'unavailable' && (
                                        <p className="text-[11px] mt-1.5 font-semibold" style={{ color: '#B9770E' }}>
                                            هذه الطابعة غير ظاهرة ضمن الطابعات المتصلة حالياً
                                        </p>
                                    )}
                                    {errors?.default_receipt_printer && (
                                        <p className="text-xs mt-1.5 text-[#C0392B] font-bold">
                                            {errors.default_receipt_printer}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold mb-1.5" style={{ color: '#1A2D23' }}>
                                        مقاس ورق الفواتير (A4 / A5 / 80mm)
                                    </label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {[
                                            { value: 'A5', label: 'A5', desc: '148 × 210 مم' },
                                            { value: 'A4', label: 'A4', desc: '210 × 297 مم' },
                                            { value: '80mm', label: '80mm', desc: 'رول حراري 80 مللي' },
                                        ].map(opt => {
                                            const active = receiptPaperSize === opt.value
                                            return (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() => setReceiptPaperSize(opt.value)}
                                                    className={`px-2.5 py-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                                                        active
                                                            ? 'bg-[#2E5A44] text-white border-[#2E5A44] shadow-sm'
                                                            : 'bg-white text-[#1A2D23] border-[#E2E0DA] hover:bg-[#F4F3EF]'
                                                    }`}
                                                >
                                                    <div className="text-sm font-bold" dir="ltr">{opt.label}</div>
                                                    <div className={`text-[10px] mt-0.5 ${active ? 'text-[#DCEEE4]' : 'text-[#9A978F]'}`}>
                                                        {opt.desc}
                                                    </div>
                                                </button>
                                            )
                                        })}
                                    </div>
                                    {errors?.receipt_paper_size && (
                                        <p className="text-xs mt-1.5 text-[#C0392B] font-bold">
                                            {errors.receipt_paper_size}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>


                    {/* POS Settings Card */}
                    <div className="mt-6 bg-white rounded-3xl border border-[#EAE8E2] p-5 sm:p-6 space-y-5">
                        <div className="flex items-center gap-3 pb-4 border-b border-[#F0EDE8]">
                            <div className="w-10 h-10 rounded-2xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44]">
                                <Store className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-[#1A2D23]">إعدادات شاشة المبيعات (POS)</h3>
                                <p className="text-xs text-[#9A978F]">تخصيص القيم الافتراضية وسلوك الطباعة وإظهار الأرباح</p>
                            </div>
                        </div>

                        {/* Default Payment Type */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-bold mb-2 text-[#1A2D23]">
                                <Banknote className="w-4 h-4 text-[#2E5A44]" />
                                نوع البيع الافتراضي للفاتورة
                            </label>
                            <div className="grid grid-cols-2 gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setPosDefaultPaymentType('كاش')}
                                    className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold border-2 transition-all cursor-pointer ${
                                        posDefaultPaymentType === 'كاش'
                                            ? 'bg-[#2E5A44] text-white border-[#2E5A44] shadow-sm'
                                            : 'bg-white text-[#5C5950] border-[#E2E0DA] hover:bg-[#FAF9F6]'
                                    }`}
                                >
                                    <Banknote className="w-4 h-4" />
                                    كاش
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPosDefaultPaymentType('آجل')}
                                    className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold border-2 transition-all cursor-pointer ${
                                        posDefaultPaymentType === 'آجل'
                                            ? 'bg-[#C0392B] text-white border-[#C0392B] shadow-sm'
                                            : 'bg-white text-[#5C5950] border-[#E2E0DA] hover:bg-[#FAF9F6]'
                                    }`}
                                >
                                    <CreditCard className="w-4 h-4" />
                                    آجل
                                </button>
                            </div>
                        </div>

                        {/* Default Price Tier (no app tier) */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-bold mb-2 text-[#1A2D23]">
                                <Tag className="w-4 h-4 text-[#2E5A44]" />
                                السعر الافتراضي في الـ POS
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { value: 'wholesale', label: 'جملة' },
                                    { value: 'super_wholesale', label: 'جملة الجملة' },
                                    { value: 'retail', label: 'تجزئة' },
                                ].map((tier) => {
                                    const active = posDefaultPriceTier === tier.value
                                    return (
                                        <button
                                            key={tier.value}
                                            type="button"
                                            onClick={() => setPosDefaultPriceTier(tier.value)}
                                            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                                                active
                                                    ? 'bg-[#2E5A44] text-white border-[#2E5A44] shadow-sm'
                                                    : 'bg-white text-[#1A2D23] border-[#E2E0DA] hover:bg-[#F4F3EF]'
                                            }`}
                                        >
                                            {tier.label}
                                        </button>
                                    )
                                })}
                            </div>
                        </div>

                        {/* Toggles */}
                        <div className="space-y-3 pt-2 border-t border-[#F0EDE8]">
                            <div className="flex items-center justify-between gap-4 p-3 rounded-2xl bg-[#FAF9F6] border border-[#EAE8E2]">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-white border border-[#EAE8E2] flex items-center justify-center text-[#2E5A44]">
                                        <TrendingUp className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-[#1A2D23]">إظهار مكسب الفاتورة في الـ POS</p>
                                        <p className="text-[11px] text-[#9A978F]">يتيح للأدمن إظهار أو إخفاء صافي أرباح السلة أثناء البيع</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={posShowProfit}
                                    onClick={() => setPosShowProfit((v) => !v)}
                                    className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer flex-shrink-0 ${
                                        posShowProfit ? 'bg-[#2E5A44]' : 'bg-[#D6D4CE]'
                                    }`}
                                >
                                    <span
                                        className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${
                                            posShowProfit ? 'left-1' : 'right-1'
                                        }`}
                                    />
                                </button>
                            </div>

                            <div className="flex items-center justify-between gap-4 p-3 rounded-2xl bg-[#FAF9F6] border border-[#EAE8E2]">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-white border border-[#EAE8E2] flex items-center justify-center text-[#2E5A44]">
                                        <Printer className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-[#1A2D23]">طباعة الفاتورة تلقائياً بعد إتمام الطلب</p>
                                        <p className="text-[11px] text-[#9A978F]">عند التفعيل يتم إرسال الفاتورة للطباعة فوراً بدون فتح المعاينة</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={posAutoPrint}
                                    onClick={() => setPosAutoPrint((v) => !v)}
                                    className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer flex-shrink-0 ${
                                        posAutoPrint ? 'bg-[#2E5A44]' : 'bg-[#D6D4CE]'
                                    }`}
                                >
                                    <span
                                        className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${
                                            posAutoPrint ? 'left-1' : 'right-1'
                                        }`}
                                    />
                                </button>
                            </div>

                            <div className="flex items-center justify-between gap-4 p-3 rounded-2xl bg-[#FAF9F6] border border-[#EAE8E2]">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-white border border-[#EAE8E2] flex items-center justify-center text-[#2E5A44]">
                                        <Clock className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-[#1A2D23]">العمل بنظام الشفتات في الـ POS</p>
                                        <p className="text-[11px] text-[#9A978F]">عند التعطيل لن تظهر نافذة بدء الشفت عند فتح الـ POS ولن يُشترط فتح شفت لإتمام الفواتير</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={posShiftsEnabled}
                                    onClick={() => setPosShiftsEnabled((v) => !v)}
                                    className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer flex-shrink-0 ${
                                        posShiftsEnabled ? 'bg-[#2E5A44]' : 'bg-[#D6D4CE]'
                                    }`}
                                >
                                    <span
                                        className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${
                                            posShiftsEnabled ? 'left-1' : 'right-1'
                                        }`}
                                    />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex justify-end items-center border-t border-[#EAE8E2] pt-6 mt-6">
                        <button
                            type="submit"
                            disabled={processing}
                            className="flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 active:scale-95 disabled:opacity-60 shadow-md"
                            style={{ backgroundColor: '#2E5A44', boxShadow: '0 4px 12px rgba(46,90,68,0.3)' }}
                        >
                            <Save className="w-4 h-4" />
                            {processing ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
                        </button>
                    </div>
                </form>
            </div>

        </AppLayout>
    )
}
