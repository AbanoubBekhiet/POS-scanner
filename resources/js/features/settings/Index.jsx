import { useState, useRef, useEffect } from 'react'
import { router, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import ConfirmDialog from '../../shared/components/ConfirmDialog'
import { Store, Save, UploadCloud, X, CheckCircle, AlertCircle, Image as ImageIcon, Phone, FileText, Trash2 } from 'lucide-react'

export default function SettingsIndex({ settings = {} }) {
    const { flash, errors } = usePage().props

    const [receiptName, setReceiptName] = useState(settings.receipt_name || 'أبو الدهب')
    const [phone1, setPhone1]           = useState(settings.phone1 || '')
    const [phone2, setPhone2]           = useState(settings.phone2 || '')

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
        if (settings.receipt_name) setReceiptName(settings.receipt_name)
        if (settings.phone1 !== undefined) setPhone1(settings.phone1 || '')
        if (settings.phone2 !== undefined) setPhone2(settings.phone2 || '')
    }, [settings])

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
        setProcessing(true)

        router.post('/settings', {
            receipt_name: receiptName,
            phone1: phone1,
            phone2: phone2,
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

                        {/* Receipt Name */}
                        <div>
                            <label className="block text-sm font-bold mb-2" style={{ color: '#1A2D23' }}>
                                اسم البرنامج / المحل
                            </label>
                            <p className="text-xs mb-3" style={{ color: '#9A978F' }}>
                                هذا الاسم سيُطبع في أعلى الفاتورة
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
