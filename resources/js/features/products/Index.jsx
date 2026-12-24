import { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import { router, useForm, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import { Button, SearchInput, BarcodeSvg } from '../../shared/components'
import ConfirmDialog from '../../shared/components/ConfirmDialog'
import ProductCard from './components/ProductCard'
import CategoryFilter from './components/CategoryFilter'
import ExportModal from './components/ExportModal'
import BarcodeModal from './components/BarcodeModal'
import ProductSuppliesModal from './components/ProductSuppliesModal'
import ProductPricingFields from './components/ProductPricingFields'
import { Plus, LayoutGrid, List, Edit2, Trash2, X, Image as ImageIcon, UploadCloud, Info, Download, FileOutput, Eye, EyeOff, AlertTriangle, Truck, Barcode, Wand2, History } from 'lucide-react'

function BarcodeField({ value, error, onChange, onGenerate, generating, compact = false }) {
    return (
        <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className={compact ? 'block text-xs font-semibold' : 'block text-sm font-semibold'} style={{ color: '#5C5950' }}>
                    الباركود <span className="text-[10px] font-normal text-[#9A978F]">(اختياري — يُنشأ تلقائياً)</span>
                </label>
                <button
                    type="button"
                    onClick={onGenerate}
                    disabled={generating}
                    className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-[#EEF4F1] text-[#2E5A44] border border-[#ADCBBB] hover:bg-[#D5E6DC] transition-colors disabled:opacity-50 cursor-pointer"
                >
                    <Wand2 className="w-3 h-3" />
                    <span>{generating ? 'جاري التوليد...' : 'توليد باركود'}</span>
                </button>
            </div>
            <div className={compact ? 'flex items-center gap-2' : 'space-y-2'}>
                <input
                    type="text"
                    dir="ltr"
                    placeholder="امسح الباركود أو اتركه فارغاً للتوليد التلقائي"
                    value={value || ''}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') e.preventDefault()
                    }}
                    className={`w-full px-3 ${compact ? 'py-2 text-xs' : 'py-2.5 text-sm'} rounded-xl font-mono transition-all focus:outline-none text-left`}
                    style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }}
                />
                {compact && value && value.trim() && (
                    <div className="px-2 py-1 bg-[#FAF9F6] border border-[#EAE8E2] rounded-xl flex-shrink-0 flex items-center justify-center">
                        <BarcodeSvg code={value.trim()} height={22} showText={false} className="w-24" />
                    </div>
                )}
            </div>
            {error && <p className="text-xs text-[#C0392B]">{error}</p>}
            {!compact && value && value.trim() && (
                <div className="p-2.5 bg-[#FAF9F6] border border-[#EAE8E2] rounded-xl flex justify-center">
                    <BarcodeSvg code={value.trim()} height={36} className="w-full max-w-[200px]" />
                </div>
            )}
        </div>
    )
}

export default function ProductsIndex({ products = { data: [], current_page: 1, next_page: null }, total_count = 0, categories = [], unitsList = [], filters = {} }) {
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
    const [selectedCategory, setSelectedCategory] = useState(filters?.category_id || 'all')
    const [stockFilter, setStockFilter] = useState(filters?.stock_filter || 'all')

    useEffect(() => {
        setStockFilter(filters?.stock_filter || 'all')
    }, [filters?.stock_filter])
    
    const [showCostPrice, setShowCostPrice] = useState(() => {
        return localStorage.getItem('show_cost_price_products') === 'true'
    })

    const toggleCostPrice = () => {
        const nextVal = !showCostPrice
        setShowCostPrice(nextVal)
        localStorage.setItem('show_cost_price_products', String(nextVal))
    }
    
    const [isAddOpen, setIsAddOpen] = useState(false)
    const [editingProduct, setEditingProduct] = useState(null)
    const [imagePreview, setImagePreview] = useState(null)
    const [isImportOpen, setIsImportOpen] = useState(false)
    const [importFile, setImportFile] = useState(null)
    const [isExportOpen, setIsExportOpen] = useState(false)
    const [deleteTarget, setDeleteTarget] = useState(null)
    const [hideTarget, setHideTarget] = useState(null)
    const [priceWarning, setPriceWarning] = useState(null)
    const [barcodeProduct, setBarcodeProduct] = useState(null)
    const [generatingBarcode, setGeneratingBarcode] = useState(false)
    const [suppliesProduct, setSuppliesProduct] = useState(null)
    const [suppliesMeta, setSuppliesMeta] = useState(null)
    const [suppliesList, setSuppliesList] = useState([])
    const [suppliesNextPage, setSuppliesNextPage] = useState(null)
    const [loadingSupplies, setLoadingSupplies] = useState(false)
    const [loadingMoreSupplies, setLoadingMoreSupplies] = useState(false)

    const openSuppliesModal = async (product) => {
        setSuppliesProduct(product)
        setSuppliesMeta(null)
        setSuppliesList([])
        setSuppliesNextPage(null)
        setLoadingSupplies(true)
        try {
            const res = await axios.get(`/products/${product.id}/supplies`, {
                params: { page: 1 },
                headers: { Accept: 'application/json' },
            })
            setSuppliesMeta({ product: res.data.product, summary: res.data.summary })
            setSuppliesList(res.data.supplies?.data || [])
            setSuppliesNextPage(res.data.supplies?.next_page ?? null)
        } catch {
            setAlert({ type: 'error', message: 'تعذر تحميل سجل توريدات المنتج' })
            setSuppliesProduct(null)
        } finally {
            setLoadingSupplies(false)
        }
    }

    const loadMoreSupplies = async () => {
        if (!suppliesProduct || !suppliesNextPage || loadingMoreSupplies) return
        setLoadingMoreSupplies(true)
        try {
            const res = await axios.get(`/products/${suppliesProduct.id}/supplies`, {
                params: { page: suppliesNextPage },
                headers: { Accept: 'application/json' },
            })
            const incoming = res.data.supplies?.data || []
            setSuppliesList((prev) => {
                const seen = new Set(prev.map((item) => item.id))
                return [...prev, ...incoming.filter((item) => !seen.has(item.id))]
            })
            setSuppliesNextPage(res.data.supplies?.next_page ?? null)
        } catch {
            setAlert({ type: 'error', message: 'تعذر تحميل المزيد من التوريدات' })
        } finally {
            setLoadingMoreSupplies(false)
        }
    }

    // Infinite Scroll States
    const [loadedProducts, setLoadedProducts] = useState(products.data || [])
    const [nextPage, setNextPage] = useState(products.next_page)
    const [isLoadingMore, setIsLoadingMore] = useState(false)
    const loadMoreRef = useRef(null)
    const scrollToTopOnResetRef = useRef(false)
    const blockObserverUntilRef = useRef(0)

    const scrollProductsToTop = () => {
        const scrollRoot = document.getElementById('products-scroll-container')
        if (scrollRoot) {
            scrollRoot.scrollTop = 0
        }
        window.scrollTo({ top: 0, behavior: 'auto' })
    }

    // Sync loaded products when products prop changes
    useEffect(() => {
        if (products.current_page === 1) {
            setLoadedProducts(products.data || [])
            if (scrollToTopOnResetRef.current) {
                scrollToTopOnResetRef.current = false
                blockObserverUntilRef.current = Date.now() + 600
                scrollProductsToTop()
                requestAnimationFrame(scrollProductsToTop)
            }
        } else {
            setLoadedProducts(prev => {
                const existingIds = new Set(prev.map(p => p.id))
                const newItems = (products.data || []).filter(p => !existingIds.has(p.id))
                return [...prev, ...newItems]
            })
        }
        setNextPage(products.next_page)
        setIsLoadingMore(false)
    }, [products])

    const handleStockFilterChange = (nextFilter) => {
        setStockFilter(nextFilter)
        const queryParams = { page: 1 }
        if (search) queryParams.search = search
        if (selectedCategory && selectedCategory !== 'all') {
            queryParams.category_id = selectedCategory
        }
        if (nextFilter && nextFilter !== 'all') {
            queryParams.stock_filter = nextFilter
        }
        router.get('/products', queryParams, {
            preserveState: true,
            replace: true,
        })
    }

    // Backend filtering (resets to page 1)
    useEffect(() => {
        const timer = setTimeout(() => {
            if (search !== (filters?.search || '') || selectedCategory !== (filters?.category_id || 'all')) {
                const queryParams = { page: 1 }
                if (search) queryParams.search = search
                if (selectedCategory && selectedCategory !== 'all') {
                    queryParams.category_id = selectedCategory
                }
                if (stockFilter && stockFilter !== 'all') {
                    queryParams.stock_filter = stockFilter
                }
                
                router.get('/products', queryParams, { 
                    preserveState: true,
                    replace: true
                })
            }
        }, 300)
        return () => clearTimeout(timer)
    }, [search, selectedCategory])

    // Load more nextPage items
    const loadMore = () => {
        if (!nextPage || isLoadingMore) return
        setIsLoadingMore(true)

        const queryParams = { page: nextPage }
        if (search) queryParams.search = search
        if (selectedCategory && selectedCategory !== 'all') {
            queryParams.category_id = selectedCategory
        }
        if (stockFilter && stockFilter !== 'all') {
            queryParams.stock_filter = stockFilter
        }

        router.get('/products', queryParams, {
            preserveState: true,
            preserveScroll: true,
            only: ['products']
        })
    }

    // Intersection Observer for Infinite Scroll
    useEffect(() => {
        if (!nextPage || isLoadingMore) return

        const scrollRoot = document.getElementById('products-scroll-container')
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting && Date.now() >= blockObserverUntilRef.current) {
                loadMore()
            }
        }, { root: scrollRoot || null, threshold: 0.1 })

        if (loadMoreRef.current) {
            observer.observe(loadMoreRef.current)
        }

        return () => {
            if (loadMoreRef.current) {
                observer.unobserve(loadMoreRef.current)
            }
        }
    }, [nextPage, isLoadingMore, search, selectedCategory, stockFilter])

    const { data, setData, post, processing, reset, clearErrors, errors, setError } = useForm({
        name: '',
        barcode: '',
        price: '',
        wholesale_price: '',
        retail_price: '',
        super_wholesale_price: '',
        min_price: '',
        cost_price: '',
        stock: '',
        unit: unitsList[0] || 'علبة',
        number_of_items_in_unit: 1,
        category_id: '',
        description: '',
        image: null,
        _method: 'POST'
    })

    const handleGenerateBarcode = async () => {
        if (generatingBarcode) return
        setGeneratingBarcode(true)
        try {
            const res = await axios.get('/products/generate-barcode')
            if (res.data?.barcode) {
                setData('barcode', res.data.barcode)
                clearErrors('barcode')
            }
        } catch (err) {
            console.error('Failed to generate barcode', err)
        } finally {
            setGeneratingBarcode(false)
        }
    }

    const handleImageChange = (e) => {
        const file = e.target.files[0]
        if (file) {
            setData('image', file)
            const reader = new FileReader()
            reader.onloadend = () => {
                setImagePreview(reader.result)
            }
            reader.readAsDataURL(file)
        }
    }

    const openAddModal = () => {
        clearErrors()
        reset()
        setData({
            name: '',
            barcode: '',
            price: '',
            wholesale_price: '',
            retail_price: '',
            super_wholesale_price: '',
            min_price: '',
            cost_price: '',
            stock: '',
            unit: unitsList[0] || 'علبة',
            number_of_items_in_unit: 1,
            category_id: categories[0]?.id || '',
            description: '',
            image: null,
            _method: 'POST'
        })
        setImagePreview(null)
        setIsAddOpen(true)
    }

    const openEditModal = (product) => {
        clearErrors()
        setEditingProduct(product)
        const wholesale = product.wholesale_price ?? product.price ?? ''
        setData({
            name: product.name,
            barcode: product.barcode || '',
            price: wholesale,
            wholesale_price: wholesale,
            retail_price: product.retail_price ?? '',
            super_wholesale_price: product.super_wholesale_price ?? '',
            min_price: product.min_price ?? '',
            cost_price: product.cost_price || '',
            stock: product.stock,
            unit: product.unit,
            number_of_items_in_unit: product.number_of_items_in_unit,
            category_id: product.category_id,
            description: product.description || '',
            image: null,
            _method: 'PUT'
        })
        setImagePreview(product.image_url || null)
    }

    const validatePricesNotBelowCost = (form) => {
        const cost = parseFloat(form.cost_price)
        if (isNaN(cost) || cost <= 0) return []
        const checks = [
            { key: 'wholesale_price', label: 'سعر الجملة (الافتراضي)', raw: form.wholesale_price !== '' && form.wholesale_price !== null && form.wholesale_price !== undefined ? form.wholesale_price : form.price },
            { key: 'retail_price', label: 'سعر التجزئة', raw: form.retail_price },
            { key: 'super_wholesale_price', label: 'جملة الجملة', raw: form.super_wholesale_price },
            { key: 'min_price', label: 'الحد الأدنى', raw: form.min_price },
        ]
        const issues = []
        checks.forEach(({ key, label, raw }) => {
            if (raw === '' || raw === null || raw === undefined) return
            const val = parseFloat(raw)
            if (!isNaN(val) && val < cost - 0.0001) {
                issues.push({
                    key,
                    label,
                    price: val,
                    cost,
                    loss: Math.round((cost - val) * 100) / 100,
                })
            }
        })
        return issues
    }

    const handleAddSubmit = (e) => {
        e.preventDefault()
        clearErrors()
        const wholesale = parseFloat(data.wholesale_price !== '' ? data.wholesale_price : data.price)
        const issues = validatePricesNotBelowCost(data)
        if (issues.length > 0) {
            issues.forEach((item) => {
                setError(item.key, `${item.label} لا يمكن أن يكون أقل من سعر التكلفة (${item.cost.toFixed(2)} ج.م)`)
            })
            setPriceWarning({ action: 'add', issues })
            return
        }
        post('/products', {
            onSuccess: () => {
                setIsAddOpen(false)
                reset()
                setImagePreview(null)
            }
        })
    }

    const handleEditSubmit = (e) => {
        e.preventDefault()
        clearErrors()
        const wholesale = parseFloat(data.wholesale_price !== '' ? data.wholesale_price : data.price)
        const issues = validatePricesNotBelowCost(data)
        if (issues.length > 0) {
            issues.forEach((item) => {
                setError(item.key, `${item.label} لا يمكن أن يكون أقل من سعر التكلفة (${item.cost.toFixed(2)} ج.م)`)
            })
            setPriceWarning({ action: 'edit', issues })
            return
        }
        // استخدم router.post مع FormData عشان نضمن إرسال _search و _category_id
        const formData = new FormData()
        formData.append('_method', 'PUT')
        formData.append('name', data.name)
        formData.append('barcode', data.barcode || '')
        formData.append('price', wholesale)
        formData.append('wholesale_price', wholesale)
        formData.append('retail_price', data.retail_price ?? '')
        formData.append('super_wholesale_price', data.super_wholesale_price ?? '')
        formData.append('min_price', data.min_price ?? '')
        formData.append('cost_price', data.cost_price || 0)
        formData.append('stock', data.stock)
        formData.append('unit', data.unit)
        formData.append('number_of_items_in_unit', data.number_of_items_in_unit)
        formData.append('category_id', data.category_id)
        formData.append('description', data.description || '')
        formData.append('_search', search || '')
        formData.append('_category_id', selectedCategory !== 'all' ? selectedCategory : '')
        if (data.image) formData.append('image', data.image)

        scrollToTopOnResetRef.current = true
        blockObserverUntilRef.current = Date.now() + 1000

        router.post(`/products/${editingProduct.id}`, formData, {
            preserveScroll: false,
            onSuccess: () => {
                setEditingProduct(null)
                reset()
                setImagePreview(null)
                scrollProductsToTop()
                requestAnimationFrame(scrollProductsToTop)
            },
            onError: (errs) => {
                scrollToTopOnResetRef.current = false
                blockObserverUntilRef.current = 0
                Object.entries(errs).forEach(([k, v]) => setError(k, v))
            }
        })
    }

    const handleDelete = (product) => {
        setDeleteTarget(product)
    }

    const confirmDelete = () => {
        if (deleteTarget) {
            router.delete(`/products/${deleteTarget.id}`)
            setDeleteTarget(null)
        }
    }

    const handleImportSubmit = (e) => {
        e.preventDefault()
        if (!importFile) return

        const formData = new FormData()
        formData.append('file', importFile)

        router.post('/products/import', formData, {
            onSuccess: () => {
                setIsImportOpen(false)
                setImportFile(null)
            }
        })
    }

    const downloadProductTemplate = () => {
        const headers = ['name', 'barcode', 'price', 'cost_price', 'category', 'stock', 'unit', 'number_of_items_in_unit', 'description']
        const sampleRow = ['منتج تجريبي', '', '150', '100', 'عام', '50', 'علبة', '12', 'وصف المنتج التجريبي']
        const csvContent = '\uFEFF' + [headers.join(','), sampleRow.join(',')].join('\n')
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.setAttribute('download', 'products_import_template.csv')
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
    }

    return (
        <AppLayout title="المنتجات" subtitle={`إجمالي ${total_count || loadedProducts.length} منتج متوفر`} leftScroll>
            {/* Status/Flash Alerts */}
            {alert && (
                <div 
                    className="p-4 rounded-xl text-sm font-semibold text-center mb-6 border transition-all animate-fade-in relative flex items-center justify-between gap-4"
                    style={{
                        backgroundColor: alert.type === 'success' ? '#EBF5EF' : '#FDEEEC',
                        borderColor: alert.type === 'success' ? '#ADCBBB' : '#E8A09A',
                        color: alert.type === 'success' ? '#2E5A44' : '#922B21'
                    }}
                    dir="rtl"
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
            <div className="flex flex-col gap-4 mb-6" dir="rtl">
                {/* Row 1: Categories */}
                <div className="w-full">
                    <CategoryFilter
                        categories={categories}
                        selected={selectedCategory}
                        onChange={setSelectedCategory}
                    />
                </div>
                
                {/* Row 2: Search, Stock Filter and Actions */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex-1 flex flex-wrap items-center gap-2">
                        <SearchInput
                            placeholder="البحث عن المنتجات بالاسم أو الباركود..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="sm:w-64"
                        />
                        <button
                            onClick={toggleCostPrice}
                            className="p-2.5 rounded-xl border border-[#EAE8E2] text-[#7C7870] hover:bg-[#FAF9F6] transition-colors bg-white flex items-center justify-center shadow-sm cursor-pointer"
                            title={showCostPrice ? "إخفاء سعر التكلفة" : "إظهار سعر التكلفة"}
                        >
                            {showCostPrice ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>

                        {/* Stock Filter */}
                        <div className="inline-flex items-center p-1 rounded-xl bg-white border border-[#EAE8E2] shadow-sm">
                            {[
                                { value: 'all', label: 'الترتيب الطبيعي' },
                                { value: 'low_stock', label: 'قربت تنفذ' },
                                { value: 'out_of_stock', label: 'نفذت الكمية' },
                                { value: 'in_stock', label: 'فيها كميات' },
                            ].map((opt) => {
                                const active = stockFilter === opt.value
                                const activeClasses =
                                    opt.value === 'low_stock'
                                        ? 'bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]'
                                        : opt.value === 'out_of_stock'
                                            ? 'bg-[#FDEEEC] text-[#C0392B] border border-[#E8A09A]'
                                            : 'bg-[#2E5A44] text-white border border-[#2E5A44]'
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => handleStockFilterChange(opt.value)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                            active
                                                ? activeClasses
                                                : 'text-[#5C5950] hover:bg-[#FAF9F6] border border-transparent'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            onClick={() => setIsExportOpen(true)}
                            className="px-4 py-2.5 rounded-xl font-bold text-sm border border-[#EAE8E2] text-[#7C7870] transition-all hover:bg-[#FAF9F6] active:scale-95 flex items-center justify-center gap-2"
                        >
                            <FileOutput className="w-4 h-4" />
                            تصدير المنتجات
                        </button>
                        <button
                            onClick={() => setIsImportOpen(true)}
                            className="px-4 py-2.5 rounded-xl font-bold text-sm border border-[#2E5A44] text-[#2E5A44] transition-all hover:bg-[#EEF4F1] active:scale-95 flex items-center justify-center gap-2"
                        >
                            <UploadCloud className="w-4 h-4" />
                            استيراد من إكسل (CSV)
                        </button>
                        <Button icon={Plus} onClick={openAddModal}>إضافة منتج</Button>
                    </div>
                </div>
            </div>

            {/* Product List */}
            <div className="bg-white rounded-2xl border border-surface-100 overflow-hidden text-right" dir="rtl">
                    <table className="w-full text-right">
                        <thead>
                            <tr className="border-b border-[#EAE8E2]" style={{ backgroundColor: '#FAF9F6' }}>
                                <th className="text-right text-xs font-semibold text-[#9A978F] uppercase tracking-wider px-4 py-2 w-12">#</th>
                                <th className="text-right text-xs font-semibold text-[#9A978F] uppercase tracking-wider px-4 py-2">المنتج</th>
                                <th className="text-right text-xs font-semibold text-[#9A978F] uppercase tracking-wider px-4 py-2 hidden md:table-cell">الباركود</th>
                                <th className="text-right text-xs font-semibold text-[#9A978F] uppercase tracking-wider px-4 py-2 hidden sm:table-cell">القسم</th>
                                <th className="text-right text-xs font-semibold text-[#9A978F] uppercase tracking-wider px-4 py-2 hidden lg:table-cell">المورد</th>
                                <th className="text-right text-xs font-semibold text-[#9A978F] uppercase tracking-wider px-4 py-2">سعر البيع</th>
                                {showCostPrice && <th className="text-right text-xs font-semibold text-[#9A978F] uppercase tracking-wider px-4 py-2 hidden lg:table-cell">سعر التكلفة</th>}
                                <th className="text-right text-xs font-semibold text-[#9A978F] uppercase tracking-wider px-4 py-2 hidden md:table-cell">المخزون</th>
                                <th className="text-left text-xs font-semibold text-[#9A978F] uppercase tracking-wider px-4 py-2">الخيارات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loadedProducts.map((product, index) => (
                                <tr key={product.id} className="border-b border-[#FAF9F6] hover:bg-[#FAF9F6]/50 transition-colors">
                                    <td className="px-4 py-1.5 text-xs font-semibold text-[#7C7870]">{index + 1}</td>
                                    <td className="px-4 py-1.5">
                                        <div className="flex items-center gap-2.5">
                                            {product.image_url ? (
                                                <img 
                                                    src={product.image_url} 
                                                    alt={product.name} 
                                                    className="w-7 h-7 rounded-lg object-cover border border-[#EAE8E2]"
                                                />
                                            ) : (
                                                <img
                                                    src="/images/brand-logo.jpg"
                                                    alt={product.name}
                                                    className="w-7 h-7 rounded-lg object-contain bg-white border border-[#EAE8E2] flex-shrink-0"
                                                />
                                            )}
                                            <span className="text-xs sm:text-sm font-semibold text-[#1A2D23] leading-snug">{product.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-1.5 hidden md:table-cell">
                                        {product.barcode ? (
                                            <button
                                                type="button"
                                                onClick={() => setBarcodeProduct(product)}
                                                title="عرض وطباعة الباركود"
                                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF9F6] border border-[#EAE8E2] hover:border-[#2E5A44] hover:bg-[#EEF4F1] text-[11px] font-mono font-bold text-[#1A2D23] transition-colors cursor-pointer"
                                                dir="ltr"
                                            >
                                                <Barcode className="w-3 h-3 text-[#2E5A44]" />
                                                <span>{product.barcode}</span>
                                            </button>
                                        ) : (
                                            <span className="text-xs text-[#B8B5AE]">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-1.5 text-xs text-[#7C7870] hidden sm:table-cell">{product.category_name}</td>
                                    <td className="px-4 py-1.5 hidden lg:table-cell">
                                        {product.supplier_name ? (
                                            <button
                                                type="button"
                                                onClick={() => openSuppliesModal(product)}
                                                title="عرض سجل التوريدات لهذا المنتج"
                                                className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full hover:opacity-80 transition-opacity cursor-pointer"
                                                style={{ backgroundColor: '#EFF6FF', color: '#1D4ED8' }}
                                            >
                                                <Truck className="w-2.5 h-2.5" />
                                                {product.supplier_name}
                                            </button>
                                        ) : (
                                            <span className="text-xs text-[#B8B5AE]">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-1.5">
                                        <div className="text-xs sm:text-sm font-bold text-[#1A2D23] leading-tight">
                                            {(product.wholesale_price ?? product.price).toFixed(2)}
                                        </div>
                                        {(product.retail_price != null || product.super_wholesale_price != null || product.min_price != null) && (
                                            <div className="flex flex-wrap gap-1 mt-0.5">
                                                {product.retail_price != null && (
                                                    <span className="text-[9px] font-bold px-1.5 py-0 rounded bg-[#EFF6FF] text-[#1D4ED8]">
                                                        تجزئة: {Number(product.retail_price).toFixed(2)}
                                                    </span>
                                                )}
                                                {product.super_wholesale_price != null && (
                                                    <span className="text-[9px] font-bold px-1.5 py-0 rounded bg-[#F3E8FF] text-[#6B21A8]">
                                                        ج.ج: {Number(product.super_wholesale_price).toFixed(2)}
                                                    </span>
                                                )}
                                                {product.min_price != null && (
                                                    <span className="text-[9px] font-bold px-1.5 py-0 rounded bg-[#FDEEEC] text-[#C0392B]">
                                                        أدنى: {Number(product.min_price).toFixed(2)}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </td>
                                    {showCostPrice && (
                                        <td className="px-4 py-1.5 hidden lg:table-cell">
                                            {product.cost_price > 0
                                                ? <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: '#FEF3C7', color: '#92400E' }}>{product.cost_price.toFixed(2)} ج.م</span>
                                                : <span className="text-xs text-[#B8B5AE]">—</span>
                                            }
                                        </td>
                                    )}
                                    <td className="px-4 py-1.5 text-xs text-[#7C7870] hidden md:table-cell">
                                        {product.stock <= 0 ? (
                                            <span className="text-[#C0392B] font-semibold">نفذت الكمية ({Number(product.stock).toLocaleString('en-US')})</span>
                                        ) : product.stock <= 5 ? (
                                            <span className="text-[#D4A017] font-semibold">مخزون منخفض ({Number(product.stock).toLocaleString('en-US')} {product.unit})</span>
                                        ) : (
                                            <span>{Number(product.stock).toLocaleString('en-US')} {product.unit}</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-1.5 text-left">
                                        <div className="flex items-center justify-end gap-1">
                                            {product.barcode && (
                                                <button
                                                    onClick={() => setBarcodeProduct(product)}
                                                    className="p-1 rounded-lg hover:bg-[#EEF4F1] text-[#7C7870] hover:text-[#2E5A44] transition-colors"
                                                    title="عرض وطباعة الباركود"
                                                >
                                                    <Barcode className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                            <button
                                                onClick={() => openSuppliesModal(product)}
                                                className="p-1 rounded-lg hover:bg-[#EFF6FF] text-[#7C7870] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                                                title="سجل التوريدات"
                                            >
                                                <History className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => openEditModal(product)}
                                                className="p-1 rounded-lg hover:bg-[#FAF9F6] text-[#7C7870] hover:text-[#2E5A44] transition-colors"
                                                title="تعديل"
                                            >
                                                <Edit2 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => setHideTarget(product)}
                                                className="p-1 rounded-lg hover:bg-[#FEF3C7] text-[#7C7870] hover:text-[#B45309] transition-colors cursor-pointer"
                                                title="إخفاء المنتج (نقله للمنتجات المخفية)"
                                            >
                                                <EyeOff className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(product)}
                                                className="p-1 rounded-lg hover:bg-[#FAF9F6] text-[#7C7870] hover:text-[#C0392B] transition-colors"
                                                title="حذف"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {loadedProducts.length === 0 && (
                                <tr>
                                    <td colSpan={showCostPrice ? 9 : 8} className="px-6 py-12 text-center text-sm font-semibold text-[#9A978F]">
                                        لم يتم العثور على أي منتج مطابق للبحث
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
            </div>

            {/* Infinite Scroll Loader Target */}
            {nextPage && (
                <div ref={loadMoreRef} className="flex justify-center items-center py-8">
                    <div className="w-6 h-6 border-2 border-[#2E5A44] border-t-transparent rounded-full animate-spin"></div>
                </div>
            )}

            {/* ADD MODAL with BLURRED BACKGROUND */}
            {isAddOpen && (
                <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 bg-[#FAF9F6]/70 backdrop-blur-md overflow-y-auto animate-fade-in">
                    <div className="bg-white rounded-3xl border border-[#EAE8E2] w-full max-w-4xl p-4 sm:p-6 shadow-2xl relative my-auto max-h-[96vh] overflow-y-auto">
                        <button
                            onClick={() => setIsAddOpen(false)}
                            className="absolute left-4 top-4 p-2 rounded-xl hover:bg-[#FAF9F6] text-[#9A978F] hover:text-[#1A2D23] transition-colors cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        <h3 className="text-base sm:text-lg font-bold text-[#1A2D23] mb-3.5 text-right">إضافة منتج جديد</h3>

                        <form onSubmit={handleAddSubmit} className="space-y-3 text-right" dir="rtl">
                            {/* Top Row: Image + Name/Category/Barcode */}
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                                <div className="sm:col-span-3">
                                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>صورة المنتج</label>
                                    <label className="flex flex-col items-center justify-center w-full h-[118px] border-2 border-dashed rounded-2xl cursor-pointer hover:bg-[#FAF9F6] transition-colors overflow-hidden p-1.5" style={{ borderColor: '#E2E0DA' }}>
                                        {imagePreview ? (
                                            <img src={imagePreview} alt="Preview" className="w-full h-full object-contain rounded-xl" />
                                        ) : (
                                            <div className="flex flex-col items-center justify-center text-center">
                                                <UploadCloud className="w-6 h-6 text-[#9A978F] mb-1" />
                                                <p className="text-[11px] font-semibold text-[#5C5950]">رفع صورة</p>
                                                <p className="text-[9px] text-[#B8B5AE] mt-0.5">PNG / JPG</p>
                                            </div>
                                        )}
                                        <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                                    </label>
                                    {errors.image && <p className="text-xs text-[#C0392B] mt-1">{errors.image}</p>}
                                </div>

                                <div className="sm:col-span-9 flex flex-col justify-between gap-2.5">
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                        <div className="sm:col-span-2">
                                            <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>اسم المنتج *</label>
                                            <input
                                                type="text"
                                                placeholder="مثال: سماد عضوي 10كجم"
                                                value={data.name}
                                                onChange={(e) => setData('name', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium"
                                                style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }}
                                                required
                                            />
                                            {errors.name && <p className="text-xs text-[#C0392B] mt-1">{errors.name}</p>}
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>القسم *</label>
                                            <select
                                                value={data.category_id}
                                                onChange={(e) => setData('category_id', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium appearance-none"
                                                style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }}
                                                required
                                            >
                                                <option value="" disabled>اختر القسم</option>
                                                {categories.map((cat) => (
                                                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                                                ))}
                                            </select>
                                            {errors.category_id && <p className="text-xs text-[#C0392B] mt-1">{errors.category_id}</p>}
                                        </div>
                                    </div>

                                    <BarcodeField
                                        value={data.barcode}
                                        error={errors.barcode}
                                        onChange={(val) => setData('barcode', val)}
                                        onGenerate={handleGenerateBarcode}
                                        generating={generatingBarcode}
                                        compact
                                    />
                                </div>
                            </div>

                            {/* Multi-pricing row */}
                            <ProductPricingFields data={data} setData={setData} errors={errors} />

                            {/* Stock / Unit / Items row */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div>
                                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>الكمية المتوفرة *</label>
                                    <input type="number" step="any" placeholder="0" value={data.stock}
                                        onChange={(e) => setData('stock', e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium"
                                        style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }} required />
                                    {errors.stock && <p className="text-xs text-[#C0392B] mt-1">{errors.stock}</p>}
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>الوحدة *</label>
                                    <select value={data.unit} onChange={(e) => setData('unit', e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium appearance-none"
                                        style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }} required>
                                        {unitsList.map((u) => (
                                            <option key={u} value={u}>{u}</option>
                                        ))}
                                    </select>
                                    {errors.unit && <p className="text-xs text-[#C0392B] mt-1">{errors.unit}</p>}
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>القطع داخل الوحدة *</label>
                                    <input type="number" placeholder="1" value={data.number_of_items_in_unit}
                                        onChange={(e) => setData('number_of_items_in_unit', e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium"
                                        style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }} required />
                                    {errors.number_of_items_in_unit && <p className="text-xs text-[#C0392B] mt-1">{errors.number_of_items_in_unit}</p>}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>الوصف</label>
                                <textarea
                                    placeholder="اكتب وصفاً مبسطاً للمنتج..."
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                    rows="2"
                                    className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium resize-none"
                                    style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }}
                                />
                                {errors.description && <p className="text-xs text-[#C0392B] mt-1">{errors.description}</p>}
                            </div>

                            <div className="flex gap-3 pt-1">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="flex-1 py-2.5 rounded-xl font-bold text-sm text-white transition-all hover:opacity-95 active:scale-95 shadow-md flex items-center justify-center gap-2 cursor-pointer"
                                    style={{ backgroundColor: '#2E5A44' }}
                                >
                                    {processing ? 'جاري الحفظ...' : 'إضافة المنتج'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsAddOpen(false)}
                                    className="flex-1 py-2.5 rounded-xl font-bold text-sm transition-all hover:bg-[#EAE8E2] border border-[#E2E0DA] cursor-pointer"
                                    style={{ color: '#5C5950' }}
                                >
                                    إلغاء
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* EDIT MODAL with BLURRED BACKGROUND */}
            {editingProduct && (
                <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 bg-[#FAF9F6]/70 backdrop-blur-md overflow-y-auto animate-fade-in">
                    <div className="bg-white rounded-3xl border border-[#EAE8E2] w-full max-w-4xl p-4 sm:p-6 shadow-2xl relative my-auto max-h-[96vh] overflow-y-auto">
                        <button
                            onClick={() => setEditingProduct(null)}
                            className="absolute left-4 top-4 p-2 rounded-xl hover:bg-[#FAF9F6] text-[#9A978F] hover:text-[#1A2D23] transition-colors cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        <h3 className="text-base sm:text-lg font-bold text-[#1A2D23] mb-3.5 text-right">تعديل المنتج</h3>

                        <form onSubmit={handleEditSubmit} className="space-y-3 text-right" dir="rtl">
                            {/* Top Row: Image + Name/Category/Barcode */}
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                                <div className="sm:col-span-3">
                                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>صورة المنتج</label>
                                    <label className="flex flex-col items-center justify-center w-full h-[118px] border-2 border-dashed rounded-2xl cursor-pointer hover:bg-[#FAF9F6] transition-colors overflow-hidden p-1.5" style={{ borderColor: '#E2E0DA' }}>
                                        {imagePreview ? (
                                            <img src={imagePreview} alt="Preview" className="w-full h-full object-contain rounded-xl" />
                                        ) : (
                                            <div className="flex flex-col items-center justify-center text-center">
                                                <UploadCloud className="w-6 h-6 text-[#9A978F] mb-1" />
                                                <p className="text-[11px] font-semibold text-[#5C5950]">تغيير الصورة</p>
                                                <p className="text-[9px] text-[#B8B5AE] mt-0.5">PNG / JPG</p>
                                            </div>
                                        )}
                                        <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                                    </label>
                                    {errors.image && <p className="text-xs text-[#C0392B] mt-1">{errors.image}</p>}
                                </div>

                                <div className="sm:col-span-9 flex flex-col justify-between gap-2.5">
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                        <div className="sm:col-span-2">
                                            <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>اسم المنتج *</label>
                                            <input
                                                type="text"
                                                placeholder="مثال: سماد عضوي 10كجم"
                                                value={data.name}
                                                onChange={(e) => setData('name', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium"
                                                style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }}
                                                required
                                            />
                                            {errors.name && <p className="text-xs text-[#C0392B] mt-1">{errors.name}</p>}
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>القسم *</label>
                                            <select
                                                value={data.category_id}
                                                onChange={(e) => setData('category_id', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium appearance-none"
                                                style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }}
                                                required
                                            >
                                                <option value="" disabled>اختر القسم</option>
                                                {categories.map((cat) => (
                                                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                                                ))}
                                            </select>
                                            {errors.category_id && <p className="text-xs text-[#C0392B] mt-1">{errors.category_id}</p>}
                                        </div>
                                    </div>

                                    <BarcodeField
                                        value={data.barcode}
                                        error={errors.barcode}
                                        onChange={(val) => setData('barcode', val)}
                                        onGenerate={handleGenerateBarcode}
                                        generating={generatingBarcode}
                                        compact
                                    />
                                </div>
                            </div>

                            {/* Multi-pricing row */}
                            <ProductPricingFields data={data} setData={setData} errors={errors} />

                            {/* Stock / Unit / Items row */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div>
                                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>الكمية المتوفرة *</label>
                                    <input type="number" step="any" placeholder="0" value={data.stock}
                                        onChange={(e) => setData('stock', e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium"
                                        style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }} required />
                                    {errors.stock && <p className="text-xs text-[#C0392B] mt-1">{errors.stock}</p>}
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>الوحدة *</label>
                                    <select value={data.unit} onChange={(e) => setData('unit', e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium appearance-none"
                                        style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }} required>
                                        {unitsList.map((u) => (
                                            <option key={u} value={u}>{u}</option>
                                        ))}
                                    </select>
                                    {errors.unit && <p className="text-xs text-[#C0392B] mt-1">{errors.unit}</p>}
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>القطع داخل الوحدة *</label>
                                    <input type="number" placeholder="1" value={data.number_of_items_in_unit}
                                        onChange={(e) => setData('number_of_items_in_unit', e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium"
                                        style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }} required />
                                    {errors.number_of_items_in_unit && <p className="text-xs text-[#C0392B] mt-1">{errors.number_of_items_in_unit}</p>}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>الوصف</label>
                                <textarea
                                    placeholder="اكتب وصفاً مبسطاً للمنتج..."
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                    rows="2"
                                    className="w-full px-3 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium resize-none"
                                    style={{ backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }}
                                />
                                {errors.description && <p className="text-xs text-[#C0392B] mt-1">{errors.description}</p>}
                            </div>

                            <div className="flex gap-3 pt-1">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="flex-1 py-2.5 rounded-xl font-bold text-sm text-white transition-all hover:opacity-95 active:scale-95 shadow-md flex items-center justify-center gap-2 cursor-pointer"
                                    style={{ backgroundColor: '#2E5A44' }}
                                >
                                    {processing ? 'جاري الحفظ...' : 'تعديل المنتج'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEditingProduct(null)}
                                    className="flex-1 py-2.5 rounded-xl font-bold text-sm transition-all hover:bg-[#EAE8E2] border border-[#E2E0DA] cursor-pointer"
                                    style={{ color: '#5C5950' }}
                                >
                                    إلغاء
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Export Modal */}
            {isExportOpen && (
                <ExportModal
                    categories={categories}
                    onClose={() => setIsExportOpen(false)}
                />
            )}

            {/* Import Excel/CSV Modal */}
            {isImportOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
                    <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden border border-[#EAE8E2] shadow-2xl">
                        <div className="px-6 py-4 border-b border-[#FAF9F6] flex items-center justify-between bg-[#FAF9F6]">
                            <h3 className="font-bold text-lg text-[#1A2D23] flex items-center gap-2">
                                <UploadCloud className="w-5 h-5 text-primary-600" />
                                استيراد منتجات من ملف إكسل (CSV)
                            </h3>
                            <button onClick={() => setIsImportOpen(false)} className="p-1 rounded-lg hover:bg-white transition-colors">
                                <X className="w-5 h-5 text-[#9A978F]" />
                            </button>
                        </div>
                        <form onSubmit={handleImportSubmit} className="p-6 space-y-4">
                            <div className="bg-[#FAF9F6] border border-[#EAE8E2] p-4 rounded-xl space-y-3 text-right">
                                <h4 className="font-bold text-xs text-[#1A2D23] flex items-center gap-1.5 justify-end">
                                    <span>تعليمات هامة للاستيراد (Database Column Headers)</span>
                                    <Info className="w-4 h-4 text-primary-600" />
                                </h4>
                                <p className="text-xs text-[#7C7870] leading-relaxed font-semibold">
                                    يرجى حفظ ملف الإكسل بصيغة <strong>CSV (Comma Delimited)</strong>. أسماء الأعمدة في الصف الأول بالإنجليزية حسب أسماء الجدول في قاعدة البيانات:
                                </p>
                                <div className="bg-[#EEF4F1] p-3 rounded-lg border border-[#ADCBBB] text-xs font-mono text-[#2E5A44] text-center select-all block overflow-x-auto whitespace-nowrap dir-ltr">
                                    name, barcode, price, cost_price, category, stock, unit, number_of_items_in_unit, description
                                </div>
                                <p className="text-[10px] text-[#9A978F]">
                                    * أعمدة "name" و "price" و "category" مطلوبة أساسياً (ويمكن استخدام المسميات بالعربية: الاسم، السعر، التصنيف).
                                </p>
                                <button
                                    type="button"
                                    onClick={downloadProductTemplate}
                                    className="w-full py-2 px-3 bg-white hover:bg-[#EEF4F1] text-[#2E5A44] font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 border border-[#ADCBBB] shadow-sm active:scale-98"
                                >
                                    <Download className="w-4 h-4" />
                                    تنزيل نموذج ملف استيراد المنتجات (CSV Template)
                                </button>
                            </div>

                            <div className="space-y-1 text-right">
                                <label className="text-xs font-bold text-[#7C7870]">اختر ملف CSV أو Excel</label>
                                <input
                                    type="file"
                                    accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                                    onChange={e => setImportFile(e.target.files[0])}
                                    className="w-full px-3 py-2 border border-[#EAE8E2] rounded-xl text-sm focus:outline-none focus:border-[#2E5A44]"
                                    required
                                />
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#FAF9F6]">
                                <button
                                    type="button"
                                    onClick={() => setIsImportOpen(false)}
                                    className="px-4 py-2 border border-[#EAE8E2] rounded-xl text-sm font-bold text-[#7C7870] hover:bg-[#FAF9F6]"
                                >
                                    إلغاء
                                </button>
                                <button
                                    type="submit"
                                    disabled={!importFile}
                                    className="px-5 py-2 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50"
                                    style={{ backgroundColor: '#2E5A44' }}
                                >
                                    بدء الاستيراد
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {barcodeProduct && (
                <BarcodeModal
                    product={barcodeProduct}
                    onClose={() => setBarcodeProduct(null)}
                />
            )}

            {suppliesProduct && (
                <ProductSuppliesModal
                    meta={suppliesMeta}
                    supplies={suppliesList}
                    nextPage={suppliesNextPage}
                    loading={loadingSupplies}
                    loadingMore={loadingMoreSupplies}
                    onLoadMore={loadMoreSupplies}
                    productName={suppliesProduct.name}
                    onClose={() => {
                        setSuppliesProduct(null)
                        setSuppliesMeta(null)
                        setSuppliesList([])
                        setSuppliesNextPage(null)
                    }}
                />
            )}

            <ConfirmDialog
                open={hideTarget !== null}
                title="إخفاء المنتج"
                message={`هل تريد إخفاء المنتج "${hideTarget?.name}"؟ لن يظهر في شاشة المبيعات (POS) أو المنتجات المستوردة أو قائمة المنتجات، ولكن سيبقى محفوظاً في الفواتير السابقة ويمكنك إظهاره لاحقاً من صفحة المنتجات المخفية.`}
                confirmLabel="إخفاء المنتج"
                onConfirm={() => {
                    if (hideTarget) {
                        router.patch(`/products/${hideTarget.id}/toggle-hidden`, {}, { preserveScroll: true })
                        setHideTarget(null)
                    }
                }}
                onCancel={() => setHideTarget(null)}
            />

            <ConfirmDialog
                open={deleteTarget !== null}
                title="حذف المنتج"
                message="هل أنت متأكد من حذف هذا المنتج؟ لا يمكن التراجع عن هذا الإجراء."
                confirmLabel="حذف"
                onConfirm={confirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />

            {priceWarning && (
                <div
                    className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
                    dir="rtl"
                    onClick={() => setPriceWarning(null)}
                >
                    <div
                        className="bg-white rounded-3xl border border-[#F5C2C0] w-full max-w-md p-6 shadow-2xl text-right space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start gap-3">
                            <div className="w-11 h-11 rounded-2xl bg-[#FDEEEC] border border-[#F5C2C0] flex items-center justify-center flex-shrink-0 text-[#C0392B]">
                                <AlertTriangle className="w-6 h-6" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="text-base font-extrabold text-[#C0392B]">
                                    تحذير: سعر البيع أقل من سعر التكلفة!
                                </h3>
                                <p className="text-xs font-medium text-[#5C5950] mt-1 leading-relaxed">
                                    لا يمكن {priceWarning.action === 'add' ? 'إضافة المنتج' : 'تعديل المنتج'} لأن الأسعار التالية أقل من سعر التكلفة:
                                </p>
                            </div>
                        </div>

                        <div className="space-y-2 max-h-56 overflow-y-auto">
                            {priceWarning.issues.map((item) => (
                                <div
                                    key={item.key}
                                    className="rounded-xl border border-[#F5C2C0] bg-[#FDF6F5] px-3.5 py-2.5 space-y-1 text-xs"
                                >
                                    <div className="font-bold text-[#1A2D23]">{item.label}</div>
                                    <div className="flex items-center justify-between text-[#5C5950]">
                                        <span>السعر المُدخل: <strong className="text-[#C0392B] font-mono">{item.price.toFixed(2)} ج.م</strong></span>
                                        <span>التكلفة: <strong className="text-[#1A2D23] font-mono">{item.cost.toFixed(2)} ج.م</strong></span>
                                    </div>
                                    <div className="text-[11px] font-bold text-[#C0392B]">
                                        مقدار الخسارة للوحدة: <span className="font-mono">-{item.loss.toFixed(2)} ج.م</span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <button
                            type="button"
                            autoFocus
                            onClick={() => setPriceWarning(null)}
                            className="w-full py-2.5 rounded-xl font-bold text-sm text-white bg-[#C0392B] hover:bg-[#A93226] transition-colors cursor-pointer"
                        >
                            حسناً، سأقوم بالتعديل
                        </button>
                    </div>
                </div>
            )}
        </AppLayout>
    )
}
