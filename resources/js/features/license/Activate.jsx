import { useForm, usePage } from '@inertiajs/react'
import { Key, CheckCircle, AlertCircle } from 'lucide-react'
import { useState } from 'react'

export default function Activate() {
    const { license, flash } = usePage().props
    const [showSuccess, setShowSuccess] = useState(!!flash?.success)
    const { data, setData, post, processing, errors } = useForm({ key: '' })

    const handleSubmit = (e) => {
        e.preventDefault()
        post('/license/activate', {
            onSuccess: () => setShowSuccess(true),
        })
    }

    const formatKey = (val) => {
        // Auto-format to XXXX-XXXX-XXXX-XXXX as user types
        const clean = val.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
        const chunks = clean.match(/.{1,4}/g) || []
        return chunks.join('-').slice(0, 19)
    }

    return (
        <div
            className="min-h-screen flex items-center justify-center p-4"
            dir="rtl"
            style={{
                background: 'linear-gradient(135deg, #1A2D23 0%, #2E5A44 50%, #1A2D23 100%)',
            }}
        >
            {/* Background decorative circles */}
            <div
                className="absolute top-0 right-0 w-96 h-96 rounded-full opacity-10"
                style={{ background: 'radial-gradient(circle, #5A9E7B 0%, transparent 70%)', transform: 'translate(30%, -30%)' }}
            />
            <div
                className="absolute bottom-0 left-0 w-80 h-80 rounded-full opacity-10"
                style={{ background: 'radial-gradient(circle, #5A9E7B 0%, transparent 70%)', transform: 'translate(-30%, 30%)' }}
            />

            <div
                className="relative w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
                style={{ backgroundColor: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(20px)' }}
            >
                {/* Header stripe */}
                <div className="h-2" style={{ background: 'linear-gradient(90deg, #2E5A44, #5A9E7B, #2E5A44)' }} />

                <div className="p-8">
                    {/* Icon */}
                    <div className="flex justify-center mb-6">
                        <div
                            className="w-20 h-20 rounded-2xl flex items-center justify-center shadow-lg"
                            style={{ background: 'linear-gradient(135deg, #2E5A44, #5A9E7B)' }}
                        >
                            {license?.is_activated ? (
                                <CheckCircle className="w-10 h-10 text-white" />
                            ) : (
                                <Key className="w-10 h-10 text-white" />
                            )}
                        </div>
                    </div>

                    {/* Title */}
                    <div className="text-center mb-6">
                        <h1 className="text-2xl font-black mb-2" style={{ color: '#1A2D23' }}>
                            {license?.is_activated ? 'البرنامج مفعّل' : 'تفعيل البرنامج'}
                        </h1>
                        <p className="text-sm" style={{ color: '#7C7870' }}>
                            {license?.is_activated
                                ? 'لديك ترخيص دائم نشط على هذا الجهاز'
                                : 'أدخل كود التفعيل لتشغيل البرنامج بدون قيود'}
                        </p>
                    </div>


                    {/* Already activated */}
                    {license?.is_activated && (
                        <div
                            className="rounded-2xl p-4 mb-6 flex items-center gap-3"
                            style={{ backgroundColor: '#EBF5EF', border: '1.5px solid #ADCBBB' }}
                        >
                            <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#2E5A44' }} />
                            <div>
                                <p className="text-sm font-bold" style={{ color: '#1A2D23' }}>البرنامج مفعّل بنجاح</p>
                                <p className="text-xs mt-0.5" style={{ color: '#5C8A6E' }}>
                                    {license.activated_at
                                        ? `تم التفعيل بتاريخ: ${new Date(license.activated_at).toLocaleDateString('ar-EG')}`
                                        : 'ترخيص دائم نشط'}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Success flash */}
                    {(flash?.success || showSuccess) && (
                        <div
                            className="rounded-2xl p-4 mb-6 flex items-center gap-3"
                            style={{ backgroundColor: '#EBF5EF', border: '1.5px solid #ADCBBB' }}
                        >
                            <CheckCircle className="w-5 h-5 text-green-600" />
                            <p className="text-sm font-bold" style={{ color: '#1A2D23' }}>{flash?.success || 'تم التفعيل بنجاح!'}</p>
                        </div>
                    )}

                    {/* Activation Form (hide if already activated) */}
                    {!license?.is_activated && (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            {/* Device ID Display Box */}
                            {license?.machine_id && (
                                <div className="rounded-xl p-3 bg-[#FAF9F6] border border-[#EAE8E2] text-center space-y-1">
                                    <span className="text-[11px] font-bold text-[#7C7870]">رمز جهازك (Machine ID):</span>
                                    <div className="flex items-center justify-center gap-2">
                                        <span className="font-mono font-bold text-sm text-[#1A2D23] bg-[#EEF4F1] px-2.5 py-0.5 rounded-lg border border-[#ADCBBB]">
                                            {license.machine_id}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                navigator.clipboard.writeText(license.machine_id)
                                                alert('تم نسخ رمز الجهاز بنجاح!')
                                            }}
                                            className="px-2 py-1 text-xs font-bold rounded-lg bg-[#2E5A44] text-white hover:opacity-90 transition-opacity"
                                        >
                                            نسخ الرمز
                                        </button>
                                    </div>
                                    <p className="text-[10px] text-[#9A978F]">أرسل هذا الرمز للمطور للحصول على كود التفعيل المخصص لجهازك</p>
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <label className="block text-xs font-bold" style={{ color: '#5C5950' }}>
                                    كود التفعيل
                                </label>
                                <input
                                    type="text"
                                    placeholder="XXXX-XXXX-XXXX-XXXX"
                                    value={data.key}
                                    onChange={e => setData('key', formatKey(e.target.value))}
                                    className="w-full text-center px-4 py-3.5 rounded-xl font-mono font-black text-lg tracking-[0.25em] focus:outline-none transition-all"
                                    style={{
                                        backgroundColor: '#F4F3EF',
                                        border: errors.key ? '2px solid #EF4444' : '2px solid #E2E0DA',
                                        color: '#1A2D23',
                                        letterSpacing: '0.2em',
                                    }}
                                    maxLength={19}
                                    autoComplete="off"
                                    spellCheck={false}
                                    autoFocus
                                />
                                {errors.key && (
                                    <p className="text-xs text-red-500 flex items-center gap-1 mt-1">
                                        <AlertCircle className="w-3 h-3" />
                                        {errors.key}
                                    </p>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={processing || !data.key}
                                className="w-full py-3.5 rounded-xl text-sm font-black text-white transition-all hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg"
                                style={{ background: 'linear-gradient(135deg, #2E5A44, #3D7A5E)' }}
                            >
                                <Key className="w-4 h-4" />
                                {processing ? 'جارٍ التحقق...' : 'تفعيل البرنامج الآن'}
                            </button>

                            <p className="text-center text-xs" style={{ color: '#9A978F' }}>
                                تواصل مع المطوّر للحصول على كود تفعيل دائم
                            </p>
                        </form>
                    )}

                    {/* Go back to app if activated */}
                    {license?.is_activated && (
                        <a
                            href="/"
                            className="w-full mt-4 py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 hover:opacity-90 transition-all"
                            style={{ background: 'linear-gradient(135deg, #2E5A44, #3D7A5E)' }}
                        >
                            <CheckCircle className="w-4 h-4" />
                            العودة للتطبيق
                        </a>
                    )}
                </div>
            </div>
        </div>
    )
}
