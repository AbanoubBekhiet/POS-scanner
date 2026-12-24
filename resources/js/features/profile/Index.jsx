import { useState, useEffect } from 'react'
import { useForm, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import { User, Mail, Phone, ShieldCheck, Lock, Save, Check, AlertCircle, Eye, EyeOff, Calendar } from 'lucide-react'

export default function ProfileIndex({ profile }) {
    const { auth, flash } = usePage().props
    const user = profile || auth?.user
    const isSubAdmin = user?.role === 'sub_admin'

    const { data, setData, put, processing, errors } = useForm({
        name: user?.name || '',
        email: user?.email || '',
        phone: user?.phone || '',
        current_password: '',
        password: '',
        password_confirmation: '',
    })

    const [showCurrentPwd, setShowCurrentPwd] = useState(false)
    const [showNewPwd, setShowNewPwd] = useState(false)
    const [alert, setAlert] = useState(null)

    useEffect(() => {
        if (flash?.success) {
            setAlert({ type: 'success', message: flash.success })
        } else if (flash?.error) {
            setAlert({ type: 'error', message: flash.error })
        }
    }, [flash])

    useEffect(() => {
        if (!profile) return
        setData((prev) => ({
            ...prev,
            name: profile.name || '',
            email: profile.email || '',
            phone: profile.phone || '',
        }))
    }, [profile?.id, profile?.name, profile?.email, profile?.phone])

    const handleSubmit = (e) => {
        e.preventDefault()
        setAlert(null)
        put('/profile', {
            preserveScroll: true,
            onSuccess: () => {
                setData((prev) => ({
                    ...prev,
                    current_password: '',
                    password: '',
                    password_confirmation: '',
                }))
            },
            onError: (errs) => {
                const firstErr = Object.values(errs)[0]
                if (firstErr) {
                    setAlert({ type: 'error', message: firstErr })
                }
            },
        })
    }

    const initials = (data.name || user?.name || 'م').charAt(0).toUpperCase()

    return (
        <AppLayout title="الملف الشخصي" subtitle="عرض وتعديل بيانات حسابك">
            <div className="max-w-3xl mx-auto space-y-6" dir="rtl">
                {alert && (
                    <div
                        className="p-4 rounded-xl text-sm font-semibold border flex items-center gap-2.5 animate-fade-in"
                        style={{
                            backgroundColor: alert.type === 'success' ? '#EBF5EF' : '#FDEEEC',
                            borderColor: alert.type === 'success' ? '#ADCBBB' : '#E8A09A',
                            color: alert.type === 'success' ? '#2E5A44' : '#922B21',
                        }}
                    >
                        {alert.type === 'success' ? <Check className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
                        <span>{alert.message}</span>
                    </div>
                )}

                {/* Summary Card */}
                <div className="bg-white rounded-3xl border border-[#EAE8E2] p-6 sm:p-8 shadow-sm">
                    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                        <div
                            className="w-20 h-20 rounded-2xl flex items-center justify-center text-white text-3xl font-bold shadow-md flex-shrink-0"
                            style={{ background: 'linear-gradient(135deg, #559476, #2E5A44)' }}
                        >
                            {initials}
                        </div>
                        <div className="flex-1 text-center sm:text-right">
                            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mb-1.5">
                                <h1 className="text-xl font-bold text-[#1A2D23]">
                                    {data.name || user?.name || 'المستخدم'}
                                </h1>
                                <span
                                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full"
                                    style={{
                                        backgroundColor: isSubAdmin ? '#FFF8E1' : '#EBF5EF',
                                        color: isSubAdmin ? '#9A6700' : '#2E5A44',
                                        border: `1px solid ${isSubAdmin ? '#F5D67B' : '#ADCBBB'}`,
                                    }}
                                >
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    {isSubAdmin ? 'أدمن فرعي' : 'مسؤول النظام (Admin)'}
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-sm text-[#5C5950] mt-2">
                                {(data.email || user?.email) && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Mail className="w-4 h-4 text-[#2E5A44]" />
                                        <span dir="ltr">{data.email || user?.email}</span>
                                    </span>
                                )}
                                {(data.phone || user?.phone) && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Phone className="w-4 h-4 text-[#2E5A44]" />
                                        <span dir="ltr">{data.phone || user?.phone}</span>
                                    </span>
                                )}
                                {profile?.created_at && (
                                    <span className="inline-flex items-center gap-1.5 text-[#9A978F]">
                                        <Calendar className="w-4 h-4" />
                                        تاريخ الانضمام: {profile.created_at}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Edit Form */}
                <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-[#EAE8E2] p-6 sm:p-8 shadow-sm space-y-6">
                    <div>
                        <h2 className="text-lg font-bold text-[#1A2D23] mb-1">بيانات الحساب</h2>
                        <p className="text-xs text-[#9A978F]">يمكنك تحديث اسمك وبريدك الإلكتروني ورقم الهاتف</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold mb-2 text-[#5C5950]">الاسم</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    className="w-full pl-4 pr-11 py-3 rounded-xl text-sm font-semibold focus:outline-none border border-[#E2E0DA] bg-[#F4F3EF] text-[#1A2D23] focus:border-[#2E5A44]"
                                    required
                                />
                                <User className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-[#9A978F]" />
                            </div>
                            {errors.name && <p className="text-xs text-[#C0392B] mt-1">{errors.name}</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-semibold mb-2 text-[#5C5950]">
                                {isSubAdmin ? 'البريد الإلكتروني (اختياري)' : 'البريد الإلكتروني المسجل'}
                            </label>
                            <div className="relative">
                                <input
                                    type="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    dir="ltr"
                                    className="w-full pl-4 pr-11 py-3 rounded-xl text-sm font-semibold text-right focus:outline-none border border-[#E2E0DA] bg-[#F4F3EF] text-[#1A2D23] focus:border-[#2E5A44]"
                                    required={!isSubAdmin}
                                />
                                <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-[#9A978F]" />
                            </div>
                            {errors.email && <p className="text-xs text-[#C0392B] mt-1">{errors.email}</p>}
                        </div>

                        <div className="sm:col-span-2">
                            <label className="block text-sm font-semibold mb-2 text-[#5C5950]">
                                {isSubAdmin ? 'رقم الهاتف' : 'رقم الهاتف (اختياري)'}
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={data.phone}
                                    onChange={(e) => setData('phone', e.target.value)}
                                    placeholder="01xxxxxxxxx"
                                    dir="ltr"
                                    className="w-full pl-4 pr-11 py-3 rounded-xl text-sm font-semibold text-right focus:outline-none border border-[#E2E0DA] bg-[#F4F3EF] text-[#1A2D23] focus:border-[#2E5A44]"
                                    required={isSubAdmin}
                                />
                                <Phone className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-[#9A978F]" />
                            </div>
                            {errors.phone && <p className="text-xs text-[#C0392B] mt-1">{errors.phone}</p>}
                        </div>
                    </div>

                    {/* Password Section */}
                    <div className="pt-5 border-t border-[#EAE8E2] space-y-4">
                        <div>
                            <h3 className="text-base font-bold text-[#1A2D23]">تغيير كلمة المرور</h3>
                            <p className="text-xs text-[#9A978F]">اترك الحقول فارغة إذا كنت لا تريد تغيير كلمة المرور</p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-semibold mb-2 text-[#5C5950]">كلمة المرور الحالية</label>
                                <div className="relative">
                                    <input
                                        type={showCurrentPwd ? 'text' : 'password'}
                                        value={data.current_password}
                                        onChange={(e) => setData('current_password', e.target.value)}
                                        placeholder="••••••••"
                                        className="w-full pl-10 pr-10 py-3 rounded-xl text-sm font-semibold focus:outline-none border border-[#E2E0DA] bg-[#F4F3EF] text-[#1A2D23] focus:border-[#2E5A44]"
                                        required={Boolean(data.password)}
                                    />
                                    <Lock className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9A978F]" />
                                    <button
                                        type="button"
                                        onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9A978F] hover:text-[#1A2D23]"
                                    >
                                        {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                                {errors.current_password && <p className="text-xs text-[#C0392B] mt-1">{errors.current_password}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold mb-2 text-[#5C5950]">كلمة المرور الجديدة</label>
                                <div className="relative">
                                    <input
                                        type={showNewPwd ? 'text' : 'password'}
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        placeholder="6 أحرف على الأقل"
                                        className="w-full pl-10 pr-10 py-3 rounded-xl text-sm font-semibold focus:outline-none border border-[#E2E0DA] bg-[#F4F3EF] text-[#1A2D23] focus:border-[#2E5A44]"
                                    />
                                    <Lock className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9A978F]" />
                                    <button
                                        type="button"
                                        onClick={() => setShowNewPwd(!showNewPwd)}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9A978F] hover:text-[#1A2D23]"
                                    >
                                        {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                                {errors.password && <p className="text-xs text-[#C0392B] mt-1">{errors.password}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold mb-2 text-[#5C5950]">تأكيد كلمة المرور</label>
                                <div className="relative">
                                    <input
                                        type={showNewPwd ? 'text' : 'password'}
                                        value={data.password_confirmation}
                                        onChange={(e) => setData('password_confirmation', e.target.value)}
                                        placeholder="••••••••"
                                        className="w-full pl-4 pr-10 py-3 rounded-xl text-sm font-semibold focus:outline-none border border-[#E2E0DA] bg-[#F4F3EF] text-[#1A2D23] focus:border-[#2E5A44]"
                                        required={Boolean(data.password)}
                                    />
                                    <Lock className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9A978F]" />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                        <button
                            type="submit"
                            disabled={processing}
                            className="px-6 py-3 rounded-xl font-bold text-sm text-white transition-all hover:opacity-95 active:scale-95 flex items-center gap-2 shadow-md disabled:opacity-60"
                            style={{ backgroundColor: '#2E5A44' }}
                        >
                            <Save className="w-4 h-4" />
                            {processing ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    )
}
