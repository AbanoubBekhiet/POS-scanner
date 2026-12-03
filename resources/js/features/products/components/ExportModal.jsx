import { useState } from 'react'
import { X, FileDown, FileText, CheckCircle2 } from 'lucide-react'

export default function ExportModal({ categories = [], onClose }) {
    const [format, setFormat] = useState('excel')
    const [selectedCategories, setSelectedCategories] = useState([])
    const [selectAll, setSelectAll] = useState(true)

    const handleCategoryToggle = (catId) => {
        setSelectAll(false)
        if (selectedCategories.includes(catId)) {
            setSelectedCategories(selectedCategories.filter(id => id !== catId))
        } else {
            setSelectedCategories([...selectedCategories, catId])
        }
    }

    const handleSelectAll = () => {
        setSelectAll(!selectAll)
        if (!selectAll) {
            setSelectedCategories([])
        }
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        const form = document.createElement('form')
        form.method = 'POST'
        form.action = '/products/export'

        const csrfToken = document.head.querySelector('meta[name="csrf-token"]')?.content
        if (csrfToken) {
            const csrfInput = document.createElement('input')
            csrfInput.type = 'hidden'
            csrfInput.name = '_token'
            csrfInput.value = csrfToken
            form.appendChild(csrfInput)
        }

        const formatInput = document.createElement('input')
        formatInput.type = 'hidden'
        formatInput.name = 'format'
        formatInput.value = format
        form.appendChild(formatInput)

        if (!selectAll && selectedCategories.length > 0) {
            selectedCategories.forEach(catId => {
                const catInput = document.createElement('input')
                catInput.type = 'hidden'
                catInput.name = 'categories[]'
                catInput.value = catId
                form.appendChild(catInput)
            })
        }

        document.body.appendChild(form)
        form.submit()
        document.body.removeChild(form)
        onClose()
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)' }}>
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col" dir="rtl" style={{ border: '1px solid #EAE8E2' }}>
                <div className="flex items-center justify-between p-5" style={{ backgroundColor: '#FAF9F6', borderBottom: '1px solid #EAE8E2' }}>
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-white border border-[#EAE8E2]">
                            <FileDown className="w-5 h-5 text-[#2E5A44]" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold" style={{ color: '#1A2D23' }}>تصدير المنتجات</h3>
                            <p className="text-sm" style={{ color: '#7C7870' }}>اختر التنسيق والأقسام للتصدير</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-white transition-colors">
                        <X className="w-5 h-5 text-[#9A978F]" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-6">
                    <div>
                        <label className="block text-sm font-bold mb-3" style={{ color: '#3C3A33' }}>صيغة الملف</label>
                        <div className="flex gap-4">
                            <button
                                type="button"
                                onClick={() => setFormat('excel')}
                                className={`flex-1 flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-colors ${format === 'excel' ? 'border-[#2E5A44] bg-[#F2F7F4]' : 'border-[#EAE8E2] hover:bg-[#FAF9F6]'}`}
                            >
                                <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8 text-green-600">
                                    <path d="M14 2H6C4.89543 2 4 2.89543 4 4V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V8L14 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    <path d="M14 2V8H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    <path d="M8 13L16 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    <path d="M8 17L16 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                                <span className="font-bold text-sm" style={{ color: '#1A2D23' }}>Excel</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setFormat('pdf')}
                                className={`flex-1 flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-colors ${format === 'pdf' ? 'border-[#2E5A44] bg-[#F2F7F4]' : 'border-[#EAE8E2] hover:bg-[#FAF9F6]'}`}
                            >
                                <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8 text-red-500">
                                    <path d="M14 2H6C4.89543 2 4 2.89543 4 4V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V8L14 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    <path d="M14 2V8H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    <path d="M9 15H15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    <path d="M9 12H15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                                <span className="font-bold text-sm" style={{ color: '#1A2D23' }}>PDF</span>
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-bold mb-3" style={{ color: '#3C3A33' }}>الأقسام</label>
                        <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-1">
                            <button
                                type="button"
                                onClick={handleSelectAll}
                                className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors border ${selectAll ? 'bg-[#2E5A44] text-white border-[#2E5A44]' : 'bg-white text-[#7C7870] border-[#EAE8E2] hover:border-[#B8B5AE]'}`}
                            >
                                كل الأقسام
                            </button>
                            {categories.map(cat => (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => handleCategoryToggle(cat.id)}
                                    className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors border ${!selectAll && selectedCategories.includes(cat.id) ? 'bg-[#2E5A44] text-white border-[#2E5A44]' : 'bg-white text-[#7C7870] border-[#EAE8E2] hover:border-[#B8B5AE]'}`}
                                >
                                    {cat.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="mt-4 flex gap-3 pt-4 border-t border-[#EAE8E2]">
                        <button type="button" onClick={onClose} className="flex-1 px-6 py-3 rounded-xl font-bold transition-colors" style={{ backgroundColor: '#F4F3EF', color: '#7C7870' }}>إلغاء</button>
                        <button type="submit" className="flex-1 px-6 py-3 rounded-xl text-white font-bold transition-colors" style={{ backgroundColor: '#2E5A44' }}>تصدير</button>
                    </div>
                </form>
            </div>
        </div>
    )
}
