import { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import { router, usePage } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import { SearchInput } from '../../shared/components'
import CategoryFilter from './components/CategoryFilter'
import ProductSuppliesModal from './components/ProductSuppliesModal'
import { Eye, EyeOff, Image as ImageIcon, Truck, Barcode, History, X, CheckCircle, AlertCircle, ArrowRight } from 'lucide-react'

export default function HiddenProductsIndex({
    products = { data: [], current_page: 1, next_page: null },
    total_count = 0,
    categories = [],
    filters = {},
}) {
    const { flash } = usePage().props
    const [alert, setAlert] = useState(null)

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

    const [search, setSearch] = useState(filters?.search || '')
    const [selectedCategory, setSelectedCategory] = useState(filters?.category_id || 'all')

    const [loadedProducts, setLoadedProducts] = useState(products.data || [])
    const [nextPage, setNextPage] = useState(products.next_page)
    const [isLoadingMore, setIsLoadingMore] = useState(false)
    const loadMoreRef = useRef(null)

    const [suppliesProduct, setSuppliesProduct] = useState(null)
    const [suppliesMeta, setSuppliesMeta] = useState(null)
    const [suppliesList, setSuppliesList] = useState([])
    const [suppliesNextPage, setSuppliesNextPage] = useState(null)
    const [loadingSupplies, setLoadingSupplies] = useState(false)
    const [loadingMoreSupplies, setLoadingMoreSupplies] = useState(false)

    useEffect(() => {
        if (products.current_page === 1) {
            setLoadedProducts(products.data || [])
        } else {
            setLoadedProducts((prev) => {
                const seen = new Set(prev.map((p) => p.id))
                return [...prev, ...(products.data || []).filter((p) => !seen.has(p.id))]
            })
        }
        setNextPage(products.next_page)
        setIsLoadingMore(false)
    }, [products])

    useEffect(() => {
        const timer = setTimeout(() => {
            if (search !== (filters?.search || '') || selectedCategory !== (filters?.category_id || 'all')) {
                const queryParams = { page: 1 }
                if (search) queryParams.search = search
                if (selectedCategory && selectedCategory !== 'all') {
                    queryParams.category_id = selectedCategory
                }
                router.get('/hidden-products', queryParams, { preserveState: true, replace: true })
            }
        }, 300)
        return () => clearTimeout(timer)
    }, [search, selectedCategory])

    const loadMore = () => {
        if (!nextPage || isLoadingMore) return
        setIsLoadingMore(true)
        const queryParams = { page: nextPage }
        if (search) queryParams.search = search
        if (selectedCategory && selectedCategory !== 'all') {
            queryParams.category_id = selectedCategory
        }
        router.get('/hidden-products', queryParams, {
            preserveState: true,
            preserveScroll: true,
            only: ['products'],
        })
    }

    useEffect(() => {
        if (!nextPage || isLoadingMore) return
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) loadMore()
            },
            { threshold: 0.1 }
        )
        if (loadMoreRef.current) observer.observe(loadMoreRef.current)
        return () => observer.disconnect()
    }, [nextPage, isLoadingMore, search, selectedCategory])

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

    const unhideProduct = (product) => {
        router.patch(`/products/${product.id}/toggle-hidden`, {}, { preserveScroll: true })
    }

    return (
        <AppLayout
            title="المنتجات المخفية"
            subtitle="منتجات مستبعدة من الـ POS والموردين وصفحة المنتجات دون حذفها من الفواتير"
        >
            {alert && (
                <div
                    className="mb-6 flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-semibold animate-fade-in"
                    style={
                        alert.type === 'success'
                            ? { backgroundColor: '#EBF5EF', border: '1px solid #ADCBBB', color: '#2E5A44' }
                            : { backgroundColor: '#FDEEEC', border: '1px solid #E8A09A', color: '#922B21' }
                    }
                    dir="rtl"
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

            <div className="space-y-4 mb-5" dir="rtl">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl p-4 border border-[#EAE8E2]">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center">
                            <EyeOff className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-sm font-bold text-[#1A2D23]">إجمالي المنتجات المخفية</h2>
                                <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309]">
                                    {total_count} منتج
                                </span>
                            </div>
                            <p className="text-xs text-[#7C7870] mt-0.5">
                                اضغط على "إظهار" لإعادة أي منتج إلى البيع والموردين وقائمة المنتجات
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => router.visit('/products')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#EAE8E2] text-xs font-bold text-[#1A2D23] hover:bg-[#FAF9F6] cursor-pointer"
                    >
                        <ArrowRight className="w-4 h-4 text-[#2E5A44]" />
                        <span>العودة للمنتجات</span>
                    </button>
                </div>

                {categories.length > 0 && (
                    <CategoryFilter
                        categories={categories}
                        selected={selectedCategory}
                        onChange={setSelectedCategory}
                    />
                )}

                <div className="flex items-center justify-between gap-3">
                    <SearchInput
                        placeholder="البحث في المنتجات المخفية بالاسم أو الباركود..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="sm:w-80"
                    />
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#EAE8E2] overflow-hidden text-right" dir="rtl">
                <div className="overflow-x-auto">
                    <table className="w-full text-right">
                        <thead>
                            <tr className="border-b border-[#EAE8E2]" style={{ backgroundColor: '#FAF9F6' }}>
                                <th className="text-right text-xs font-semibold text-[#9A978F] px-4 py-2 w-12">#</th>
                                <th className="text-right text-xs font-semibold text-[#9A978F] px-4 py-2">المنتج</th>
                                <th className="text-right text-xs font-semibold text-[#9A978F] px-4 py-2 hidden md:table-cell">الباركود</th>
                                <th className="text-right text-xs font-semibold text-[#9A978F] px-4 py-2 hidden sm:table-cell">القسم</th>
                                <th className="text-right text-xs font-semibold text-[#9A978F] px-4 py-2 hidden lg:table-cell">المورد</th>
                                <th className="text-right text-xs font-semibold text-[#9A978F] px-4 py-2">سعر البيع</th>
                                <th className="text-right text-xs font-semibold text-[#9A978F] px-4 py-2 hidden md:table-cell">المخزون</th>
                                <th className="text-left text-xs font-semibold text-[#9A978F] px-4 py-2">إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loadedProducts.map((product, index) => (
                                <tr key={product.id} className="border-b border-[#FAF9F6] hover:bg-[#FAF9F6]/60 transition-colors">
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
                                            <span className="text-xs sm:text-sm font-semibold text-[#1A2D23]">{product.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-1.5 hidden md:table-cell">
                                        {product.barcode ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF9F6] border border-[#EAE8E2] text-[11px] font-mono font-bold text-[#1A2D23]" dir="ltr">
                                                <Barcode className="w-3 h-3 text-[#2E5A44]" />
                                                {product.barcode}
                                            </span>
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
                                                className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full cursor-pointer"
                                                style={{ backgroundColor: '#EFF6FF', color: '#1D4ED8' }}
                                            >
                                                <Truck className="w-2.5 h-2.5" />
                                                {product.supplier_name}
                                            </button>
                                        ) : (
                                            <span className="text-xs text-[#B8B5AE]">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-1.5 text-xs sm:text-sm font-bold text-[#1A2D23]">{product.price.toFixed(2)}</td>
                                    <td className="px-4 py-1.5 text-xs text-[#7C7870] hidden md:table-cell">
                                        {Number(product.stock).toLocaleString('en-US')} {product.unit}
                                    </td>
                                    <td className="px-4 py-1.5 text-left">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => openSuppliesModal(product)}
                                                title="سجل التوريدات"
                                                className="p-1.5 rounded-lg hover:bg-[#EFF6FF] text-[#7C7870] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                                            >
                                                <History className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => unhideProduct(product)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAF6EE] text-[#2E5A44] border border-[#B7E1C5] hover:opacity-90 text-xs font-bold cursor-pointer"
                                            >
                                                <Eye className="w-3.5 h-3.5" />
                                                <span>إظهار</span>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {loadedProducts.length === 0 && (
                                <tr>
                                    <td colSpan="8" className="px-6 py-12 text-center text-sm font-semibold text-[#9A978F]">
                                        لا توجد منتجات مخفية حالياً
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {nextPage && (
                <div ref={loadMoreRef} className="flex justify-center items-center py-8">
                    <div className="w-6 h-6 border-2 border-[#2E5A44] border-t-transparent rounded-full animate-spin" />
                </div>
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
        </AppLayout>
    )
}
