import { router } from '@inertiajs/react'
import { AlertTriangle, ArrowLeft, CheckCircle } from 'lucide-react'
import AppLayout from '../../shared/layouts/AppLayout'
import TopProducts from './components/TopProducts'
import SalesChart from './components/SalesChart'

export default function DashboardIndex({
    salesData       = [],
    topProducts     = [],
    recentOrders    = [],
    lowStockSummary = { total: 0, out_of_stock: 0, near_empty: 0, items: [] },
}) {
    const hasLowStock = (lowStockSummary?.total ?? 0) > 0

    const goToLowStock = () => {
        router.get('/products', { stock_filter: 'low_stock' })
    }

    return (
        <AppLayout title="لوحة التحكم" subtitle="أهلاً بك مجدداً! إليك نظرة سريعة على أداء المتجر.">
            {/* Top Low-Stock Alert Banner (before charts) */}
            <div className="mb-6" dir="rtl">
                <button
                    type="button"
                    onClick={goToLowStock}
                    className={`w-full text-right rounded-2xl p-4 sm:p-5 border transition-all hover:shadow-md cursor-pointer flex flex-col gap-3 ${
                        hasLowStock
                            ? 'bg-[#FFFBEB] border-[#FCD34D] hover:border-[#F59E0B]'
                            : 'bg-[#EEF4F1] border-[#ADCBBB] hover:border-[#2E5A44]'
                    }`}
                >
                    <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                        <div className="flex items-center gap-3">
                            <div
                                className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${
                                    hasLowStock ? 'bg-[#FEF3C7] text-[#B45309]' : 'bg-white text-[#2E5A44]'
                                }`}
                            >
                                {hasLowStock ? <AlertTriangle className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="text-base font-bold text-[#1A2D23]">المنتجات اللي قربت تنفذ</h2>
                                    <span
                                        className={`text-xs font-black px-2.5 py-0.5 rounded-full ${
                                            hasLowStock
                                                ? 'bg-[#FDEEEC] text-[#C0392B] border border-[#F5C2C0]'
                                                : 'bg-white text-[#2E5A44] border border-[#ADCBBB]'
                                        }`}
                                    >
                                        {lowStockSummary.total ?? 0} منتج
                                    </span>
                                </div>
                                <p className="text-xs text-[#5C5950] mt-0.5">
                                    {hasLowStock
                                        ? `مخزون منخفض (5 أو أقل): ${lowStockSummary.near_empty ?? 0} منتج • نفذت الكمية (0 أو أقل): ${lowStockSummary.out_of_stock ?? 0} منتج`
                                        : 'جميع المنتجات متوفرة بكميات كافية حالياً'}
                                </p>
                            </div>
                        </div>

                        <span
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold ${
                                hasLowStock
                                    ? 'bg-[#D97706] text-white'
                                    : 'bg-[#2E5A44] text-white'
                            }`}
                        >
                            <span>عرض المنتجات اللي قربت تنفذ</span>
                            <ArrowLeft className="w-3.5 h-3.5" />
                        </span>
                    </div>

                    {hasLowStock && (lowStockSummary.items || []).length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#FDE68A]/80 w-full">
                            {lowStockSummary.items.map((item) => (
                                <span
                                    key={item.id}
                                    className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white border ${
                                        item.stock <= 0
                                            ? 'border-[#F5C2C0] text-[#C0392B]'
                                            : 'border-[#FCD34D] text-[#92400E]'
                                    }`}
                                >
                                    <span className="truncate max-w-[180px]">{item.name}</span>
                                    <span className="px-1.5 py-0.5 rounded bg-[#FAF9F6] text-[10px]">
                                        {Number(item.stock).toLocaleString('en-US')} {item.unit}
                                    </span>
                                </span>
                            ))}
                        </div>
                    )}
                </button>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-5 mb-7">
                <div className="xl:col-span-2">
                    <SalesChart salesData={salesData} />
                </div>
                <TopProducts topProducts={topProducts} />
            </div>
        </AppLayout>
    )
}
