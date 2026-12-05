import { useState, useEffect } from 'react'
import { router, useForm, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import ConfirmDialog from '../../shared/components/ConfirmDialog'
import {
    ShieldCheck, Plus, Phone, KeyRound, Eye, EyeOff,
    Copy, Check, Edit2, Trash2, X, CheckCircle, AlertCircle, Power,
} from 'lucide-react'

export default function SubAdminsIndex({ subAdmins = [] }) {
    const { flash } = usePage().props
    const [alert, setAlert] = useState(null)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingAdmin, setEditingAdmin] = useState(null)
    const [deleteTarget, setDeleteTarget] = useState(null)
    const [revealedIds, setRevealedIds] = useState({})
    const [copiedKey, setCopiedKey] = useState(null)

    useEffect(() => {
        if (flash?.success) {
            setAlert({ type: 'success', message: flash.success })
            const t = setTimeout(() => setAlert(null), 4000)
            return () => clearTimeout(t)
        } else if (flash?.error) {
            setAlert({ type: 'error', message: flash.error })
            const t = setTimeout(() => setAlert(null), 6000)
            return () => clearTimeout(t)
        }
    }, [flash])

    const { data, setData, post, put, processing, reset, clearErrors, errors } = useForm({
        name: '',
        phone: '',
        password: '',
        is_active: true,
    })

    const openAdd = () => {
        setEditingAdmin(null)
        reset()
        setData({ name: '', phone: '', password: '', is_active: true })
        clearErrors()
        setIsModalOpen(true)
    }

    const openEdit = (admin) => {
        setEditingAdmin(admin)
        clearErrors()
        setData({
            name: admin.name || '',
            phone: admin.phone || '',
            password: admin.plain_password || '',
            is_active: admin.is_active !== false,
        })
        setIsModalOpen(true)
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        if (editingAdmin) {
            put(`/sub-admins/${editingAdmin.id}`, {
                preserveScroll: true,
                onSuccess: () => setIsModalOpen(false),
            })
        } else {
            post('/sub-admins', {
                preserveScroll: true,
                onSuccess: () => {
                    setIsModalOpen(false)
                    reset()
                },
            })
        }
    }

    const toggleReveal = (id) => {
        setRevealedIds(prev => ({ ...prev, [id]: !prev[id] }))
    }

    const copyText = async (text, key) => {
        try {
            await navigator.clipboard.writeText(text || '')
            setCopiedKey(key)
            setTimeout(() => setCopiedKey(null), 1600)
        } catch {
            // Clipboard fallback ignored
        }
    }

    return (
        <AppLayout title="المسؤولين الفرعيين" subtitle="إدارة حسابات الـ Sub-Admins وصلاحيات الدخول">
            <div className="space-y-6" dir="rtl">
                {alert && (
                    <div
                        className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-semibold animate-fade-in"
                        style={
                            alert.type === 'success'
                                ? { backgroundColor: '#EBF5EF', border: '1px solid #ADCBBB', color: '#2E5A44' }
                                : { backgroundColor: '#FDEEEC', border: '1px solid #E8A09A', color: '#922B21' }
                        }
                    >
                        <div className="flex items-center gap-2">
                            {alert.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                            <span>{alert.message}</span>
                        </div>
                        <button onClick={() => setAlert(null)} className="opacity-60 hover:opacity-100">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {/* Info + Add Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl p-5 border border-[#EAE8E2]">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44] flex-shrink-0">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-[#1A2D23]">صلاحيات المسؤول الفرعي (Sub-Admin)</h2>
                            <p className="text-xs text-[#7C7870] mt-0.5">
                                يسجل الدخول برقم الهاتف وكلمة المرور، ولديه صلاحيات كاملة على النظام ما عدا الإحصائيات وإدارة الموظفين والمسؤولين الفرعيين.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openAdd}
                        className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-sm flex-shrink-0 cursor-pointer"
                        style={{ backgroundColor: '#2E5A44' }}
                    >
                        <Plus className="w-4 h-4" />
                        <span>إضافة مسؤول فرعي</span>
                    </button>
                </div>

                {/* Sub-Admins List */}
                <div className="bg-white rounded-2xl border border-[#EAE8E2] overflow-hidden">
                    {subAdmins.length === 0 ? (
                        <div className="p-12 text-center">
                            <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44]">
                                <ShieldCheck className="w-7 h-7" />
                            </div>
                            <h3 className="text-base font-bold text-[#1A2D23]">لا يوجد مسؤولون فرعيون حتى الآن</h3>
                            <p className="text-xs text-[#9A978F] mt-1">يمكنك إضافة حسابات للموظفين أو الكاشير برقم الهاتف وكلمة مرور مخصصة</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-right border-collapse">
                                <thead>
                                    <tr className="bg-[#FAF9F6] border-b border-[#EAE8E2] text-xs font-bold text-[#5C5950]">
                                        <th className="px-4 py-3.5">الاسم</th>
                                        <th className="px-4 py-3.5">اسم المستخدم (رقم الهاتف)</th>
                                        <th className="px-4 py-3.5">كلمة المرور</th>
                                        <th className="px-4 py-3.5 text-center">حالة الحساب</th>
                                        <th className="px-4 py-3.5 text-center">إجراءات</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F0EDE8]">
                                    {subAdmins.map((admin) => {
                                        const isRevealed = !!revealedIds[admin.id]
                                        const passText = admin.plain_password || ''

                                        return (
                                            <tr key={admin.id} className={`hover:bg-[#FAF9F6] transition-colors ${!admin.is_active ? 'opacity-70' : ''}`}>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="w-9 h-9 rounded-xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44] font-bold">
                                                            {admin.name.charAt(0)}
                                                        </div>
                                                        <div>
                                                            <div className="text-sm font-bold text-[#1A2D23]">{admin.name}</div>
                                                            <div className="text-[11px] text-[#9A978F]">تاريخ الإنشاء: {admin.created_at || '—'}</div>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3.5">
                                                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#FAF9F6] border border-[#EAE8E2]">
                                                        <Phone className="w-3.5 h-3.5 text-[#2E5A44]" />
                                                        <span className="font-mono text-sm font-bold text-[#1A2D23]" dir="ltr">{admin.phone}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => copyText(admin.phone, `phone-${admin.id}`)}
                                                            title="نسخ اسم المستخدم"
                                                            className="text-[#7C7870] hover:text-[#2E5A44] cursor-pointer"
                                                        >
                                                            {copiedKey === `phone-${admin.id}` ? <Check className="w-3.5 h-3.5 text-[#2E5A44]" /> : <Copy className="w-3.5 h-3.5" />}
                                                        </button>
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3.5">
                                                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#FAF9F6] border border-[#EAE8E2]">
                                                        <KeyRound className="w-3.5 h-3.5 text-[#7C7870]" />
                                                        <span className="font-mono text-sm font-bold text-[#1A2D23]" dir="ltr">
                                                            {isRevealed ? (passText || 'غير محفوظة') : '••••••••'}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleReveal(admin.id)}
                                                            title={isRevealed ? 'إخفاء' : 'إظهار كلمة المرور'}
                                                            className="text-[#7C7870] hover:text-[#1A2D23] cursor-pointer"
                                                        >
                                                            {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                                        </button>
                                                        {passText && (
                                                            <button
                                                                type="button"
                                                                onClick={() => copyText(passText, `pass-${admin.id}`)}
                                                                title="نسخ كلمة المرور"
                                                                className="text-[#7C7870] hover:text-[#2E5A44] cursor-pointer"
                                                            >
                                                                {copiedKey === `pass-${admin.id}` ? <Check className="w-3.5 h-3.5 text-[#2E5A44]" /> : <Copy className="w-3.5 h-3.5" />}
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3.5 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => router.patch(`/sub-admins/${admin.id}/toggle-status`, {}, { preserveScroll: true })}
                                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                                                            admin.is_active
                                                                ? 'bg-[#EBF5EF] text-[#2E5A44] border-[#ADCBBB] hover:bg-[#DCEEE4]'
                                                                : 'bg-[#FDEEEC] text-[#C0392B] border-[#E8A09A] hover:bg-[#FADBD8]'
                                                        }`}
                                                    >
                                                        <Power className="w-3.5 h-3.5" />
                                                        <span>{admin.is_active ? 'حساب فعال' : 'حساب موقوف'}</span>
                                                    </button>
                                                </td>

                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEdit(admin)}
                                                            title="تعديل / تغيير كلمة المرور"
                                                            className="p-2 rounded-lg border border-[#EAE8E2] text-[#2E5A44] hover:bg-[#EEF4F1] cursor-pointer"
                                                        >
                                                            <Edit2 className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeleteTarget(admin)}
                                                            title="حذف الحساب"
                                                            className="p-2 rounded-lg border border-[#EAE8E2] text-[#C0392B] hover:bg-[#FDEEEC] cursor-pointer"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* Add/Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs" dir="rtl">
                    <div className="bg-white rounded-3xl border border-[#EAE8E2] w-full max-w-md p-6 shadow-2xl relative">
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(false)}
                            className="absolute left-5 top-5 p-2 rounded-xl hover:bg-[#FAF9F6] text-[#9A978F]"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        <div className="flex items-center gap-2.5 mb-5">
                            <div className="w-10 h-10 rounded-xl bg-[#EEF4F1] flex items-center justify-center text-[#2E5A44]">
                                <ShieldCheck className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-[#1A2D23]">
                                    {editingAdmin ? 'تعديل حساب المسؤول الفرعي' : 'إضافة مسؤول فرعي جديد'}
                                </h3>
                                <p className="text-xs text-[#9A978F]">اسم المستخدم هو رقم الهاتف</p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-[#5C5950] mb-1">الاسم</label>
                                <input
                                    type="text"
                                    required
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="مثال: كاشير محمد"
                                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[#E2E0DA] bg-[#F4F3EF] focus:outline-none focus:border-[#2E5A44]"
                                />
                                {errors.name && <p className="text-xs text-[#C0392B] font-bold mt-1">{errors.name}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#5C5950] mb-1">رقم الهاتف (اسم المستخدم)</label>
                                <input
                                    type="text"
                                    required
                                    value={data.phone}
                                    onChange={(e) => setData('phone', e.target.value)}
                                    placeholder="01012345678"
                                    dir="ltr"
                                    className="w-full px-3.5 py-2.5 rounded-xl text-sm font-bold border border-[#E2E0DA] bg-[#F4F3EF] text-right focus:outline-none focus:border-[#2E5A44]"
                                />
                                {errors.phone && <p className="text-xs text-[#C0392B] font-bold mt-1">{errors.phone}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#5C5950] mb-1">
                                    كلمة المرور {editingAdmin ? '(اتركها كما هي أو عدلها لتغييرها)' : ''}
                                </label>
                                <input
                                    type="text"
                                    required={!editingAdmin}
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    placeholder="كلمة مرور الدخول"
                                    dir="ltr"
                                    className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono font-bold border border-[#E2E0DA] bg-[#F4F3EF] text-right focus:outline-none focus:border-[#2E5A44]"
                                />
                                {errors.password && <p className="text-xs text-[#C0392B] font-bold mt-1">{errors.password}</p>}
                            </div>

                            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={!!data.is_active}
                                    onChange={(e) => setData('is_active', e.target.checked)}
                                    className="w-4 h-4 accent-[#2E5A44]"
                                />
                                <span className="text-xs font-bold text-[#1A2D23]">الحساب فعال ويمكنه تسجيل الدخول</span>
                            </label>

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white bg-[#2E5A44] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                                >
                                    {processing ? 'جارٍ الحفظ...' : (editingAdmin ? 'حفظ التعديلات' : 'إنشاء الحساب')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-5 py-2.5 rounded-xl text-sm font-bold border border-[#E2E0DA] text-[#5C5950] hover:bg-[#FAF9F6] cursor-pointer"
                                >
                                    إلغاء
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={!!deleteTarget}
                title="حذف المسؤول الفرعي"
                message={`هل أنت متأكد من حذف حساب "${deleteTarget?.name}" (${deleteTarget?.phone})؟`}
                confirmText="حذف"
                cancelText="إلغاء"
                variant="danger"
                onConfirm={() => {
                    if (deleteTarget) {
                        router.delete(`/sub-admins/${deleteTarget.id}`, { preserveScroll: true })
                        setDeleteTarget(null)
                    }
                }}
                onCancel={() => setDeleteTarget(null)}
            />
        </AppLayout>
    )
}
