import { useState, useEffect } from 'react'
import { router, useForm, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import { SearchInput } from '../../shared/components'
import ConfirmDialog from '../../shared/components/ConfirmDialog'
import { Plus, Edit2, Trash2, X, Image as ImageIcon, UploadCloud } from 'lucide-react'

export default function UnitsIndex({ units, filters }) {
    const { flash } = usePage().props
    const [alert, setAlert] = useState(null)

    useEffect(() => {
        if (flash?.success) {
            setAlert({ type: 'success', message: flash.success })
            const timer = setTimeout(() => setAlert(null), 4000)
            return () => clearTimeout(timer)
        } else if (flash?.error) {
            setAlert({ type: 'error', message: flash.error })
            const timer = setTimeout(() => setAlert(null), 8000)
            return () => clearTimeout(timer)
        }
    }, [flash])

    const [search, setSearch] = useState(filters?.search || '')
    const [isAddOpen, setIsAddOpen] = useState(false)
    const [editingUnit, setEditingUnit] = useState(null)
    const [deleteTarget, setDeleteTarget] = useState(null)
    

    useEffect(() => {
        const timer = setTimeout(() => {
            if (search !== (filters?.search || '')) {
                router.get('/units', { search }, { preserveState: true, replace: true })
            }
        }, 300)
        return () => clearTimeout(timer)
    }, [search])

    const { data, setData, post, processing, reset, clearErrors, errors } = useForm({
        name: '',
        
    })

    const openAddModal = () => {
        reset()
        clearErrors()
        setIsAddOpen(true)
    }

    const openEditModal = (unit) => {
        clearErrors()
        setEditingUnit(unit)
        setData({
            name: unit.name,
        })
    }


    const handleAddSubmit = (e) => {
        e.preventDefault()
        post('/units', {
            onSuccess: () => {
                setIsAddOpen(false)
                reset()
            }
        })
    }

    const handleUpdateSubmit = (e) => {
        e.preventDefault()
        post(`/units/${editingUnit.id}`, {
            onSuccess: () => {
                setEditingUnit(null)
                reset()
            }
        })
    }

    const handleDelete = (id) => {
        setDeleteTarget(id)
    }

    const confirmDelete = () => {
        if (deleteTarget) {
            router.delete(`/units/${deleteTarget}`)
            setDeleteTarget(null)
        }
    }

    return (
        <AppLayout title="وحدةات المخزون" subtitle="إدارة ووحدة المنتجات لسهولة الوصول والمبيعات">
            <div className="space-y-5" dir="rtl">
                {/* Status/Flash Alerts */}
                {alert && (
                    <div 
                        className="p-4 rounded-xl text-sm font-semibold text-center border transition-all animate-fade-in relative flex items-center justify-between gap-4"
                        style={{
                            backgroundColor: alert.type === 'success' ? '#EBF5EF' : '#FDEEEC',
                            borderColor: alert.type === 'success' ? '#ADCBBB' : '#E8A09A',
                            color: alert.type === 'success' ? '#2E5A44' : '#922B21'
                        }}
                    >
                        <span className="flex-1 text-right">{alert.message}</span>
                        <button 
                            onClick={() => setAlert(null)}
                            className="opacity-70 hover:opacity-100 transition-opacity"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {/* Toolbar */}
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#EAE8E2] flex flex-col sm:flex-row items-center justify-between gap-4">
                    <SearchInput
                        placeholder="ابحث عن وحدة..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full sm:w-80"
                    />
                    <button
                        onClick={openAddModal}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-white transition-all hover:opacity-95 active:scale-95 flex items-center justify-center gap-2"
                        style={{ backgroundColor: '#2E5A44' }}
                    >
                        <Plus className="w-4 h-4" />
                        إضافة وحدة جديد
                    </button>
                </div>

                {/* Units List */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {units.map((cat, i) => (
                        <div
                            key={cat.id}
                            className="bg-white rounded-2xl p-5 border border-[#EAE8E2] flex flex-col justify-between transition-all hover:shadow-md hover:border-[#ADCBBB] animate-fade-in text-right"
                            style={{ animationDelay: `${i * 50}ms` }}
                        >
                            <div>
                                {/* Card Image / Emoji Header */}
                                <div className="flex items-center gap-4 mb-4">
                                    {cat.image_url ? (
                                        <img
                                            src={cat.image_url}
                                            alt={cat.name}
                                            className="w-14 h-14 rounded-xl object-cover border border-[#EAE8E2]"
                                        />
                                    ) : (
                                        <img
                                            src="/images/brand-logo.jpg"
                                            alt={cat.name}
                                            className="w-14 h-14 rounded-xl object-contain bg-white border border-[#EAE8E2] flex-shrink-0"
                                        />
                                    )}
                                    <div>
                                        <h4 className="text-sm font-bold text-[#1A2D23]">{cat.name}</h4>
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#EAE8E2] text-[#5C5950]">
                                            {cat.products_count} منتج
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-4 border-t border-[#FAF9F6]">
                                <div className="flex items-center gap-1.5">
                                    <button
                                        onClick={() => openEditModal(cat)}
                                        className="p-2 rounded-lg hover:bg-[#EAE8E2] text-[#5C5950] transition-colors"
                                        title="تعديل"
                                    >
                                        <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        onClick={() => handleDelete(cat.id)}
                                        className="p-2 rounded-lg hover:bg-[#FDEEEC] text-[#C0392B] transition-colors"
                                        title="حذف"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}

                    {units.length === 0 && (
                        <div className="col-span-full bg-white rounded-2xl p-12 text-center border border-[#EAE8E2]">
                            <p className="text-sm font-semibold text-[#9A978F]">لم يتم العثور على أي وحدة مطابق للبحث</p>
                        </div>
                    )}
                </div>

                {isAddOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#FAF9F6]/70 backdrop-blur-md overflow-y-auto animate-fade-in">
                        <div className="bg-white rounded-3xl border border-[#EAE8E2] w-full max-w-lg p-6 sm:p-8 shadow-2xl relative">
                            <button
                                onClick={() => setIsAddOpen(false)}
                                className="absolute left-6 top-6 p-2 rounded-xl hover:bg-[#FAF9F6] text-[#9A978F] hover:text-[#1A2D23] transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>

                            <h3 className="text-lg font-bold text-[#1A2D23] mb-6 text-right">إضافة وحدة جديد</h3>

                            <form onSubmit={handleAddSubmit} className="space-y-5 text-right">
                                

                                <div>
                                    <label className="block text-sm font-semibold mb-1.5" style={{ color: '#5C5950' }}>اسم الوحدة</label>
                                    <input
                                        type="text"
                                        placeholder="مثال: كرتونة"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        className="w-full px-4 py-2.5 rounded-xl text-sm transition-all focus:outline-none text-right font-medium"
                                        style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }}
                                        required
                                    />
                                    {errors.name && <p className="text-xs text-[#C0392B] mt-1">{errors.name}</p>}
                                </div>

                                <div className="flex gap-3 pt-2">
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="flex-1 py-3 rounded-xl font-bold text-white transition-all hover:opacity-95 active:scale-95 shadow-md flex items-center justify-center gap-2"
                                        style={{ backgroundColor: '#2E5A44' }}
                                    >
                                        {processing ? 'جاري الحفظ...' : 'إضافة الوحدة'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsAddOpen(false)}
                                        className="flex-1 py-3 rounded-xl font-bold transition-all hover:bg-[#EAE8E2] border border-[#E2E0DA]"
                                        style={{ color: '#5C5950' }}
                                    >
                                        إلغاء
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {editingUnit && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#FAF9F6]/70 backdrop-blur-md overflow-y-auto animate-fade-in">
                        <div className="bg-white rounded-3xl border border-[#EAE8E2] w-full max-w-lg p-6 sm:p-8 shadow-2xl relative">
                            <button
                                onClick={() => setEditingUnit(null)}
                                className="absolute left-6 top-6 p-2 rounded-xl hover:bg-[#FAF9F6] text-[#9A978F] hover:text-[#1A2D23] transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>

                            <h3 className="text-lg font-bold text-[#1A2D23] mb-6 text-right">تعديل الوحدة: {editingUnit.name}</h3>

                            <form onSubmit={handleUpdateSubmit} className="space-y-5 text-right">
                                {/* Image Upload Zone */}
                                

                                <div>
                                    <label className="block text-sm font-semibold mb-1.5" style={{ color: '#5C5950' }}>اسم الوحدة</label>
                                    <input
                                        type="text"
                                        placeholder="مثال: كرتونة"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        className="w-full px-4 py-2.5 rounded-xl text-sm transition-all focus:outline-none text-right font-medium"
                                        style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }}
                                        required
                                    />
                                    {errors.name && <p className="text-xs text-[#C0392B] mt-1">{errors.name}</p>}
                                </div>

                                <div className="flex gap-3 pt-2">
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="flex-1 py-3 rounded-xl font-bold text-white transition-all hover:opacity-95 active:scale-95 shadow-md flex items-center justify-center gap-2"
                                        style={{ backgroundColor: '#2E5A44' }}
                                    >
                                        {processing ? 'جاري التحديث...' : 'تحديث الوحدة'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setEditingUnit(null)}
                                        className="flex-1 py-3 rounded-xl font-bold transition-all hover:bg-[#EAE8E2] border border-[#E2E0DA]"
                                        style={{ color: '#5C5950' }}
                                    >
                                        إلغاء
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>

            <ConfirmDialog
                open={deleteTarget !== null}
                title="حذف الوحدة"
                message="هل أنت متأكد من حذف هذه الوحدة؟ لا يمكن التراجع عن هذا الإجراء."
                confirmLabel="حذف"
                onConfirm={confirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </AppLayout>
    )
}
