import { router } from '@inertiajs/react'
import {
    AlertTriangle,
    ArrowLeft,
    CheckCircle,
    Package,
    Users,
    Truck,
    UserCheck,
} from 'lucide-react'
import AppLayout from '../../shared/layouts/AppLayout'
import TopProducts from './components/TopProducts'
import SalesChart from './components/SalesChart'

export default function DashboardIndex({
    salesData       = [],
    topProducts     = [],
    recentOrders    = [],
    quickStats      = {},
    lowStockSummary = { total: 0, out_of_stock: 0, near_empty: 0, items: [] },
}) {
    const hasLowStock = (lowStockSummary?.total ?? 0) > 0

    const goToLowStock = () => {
        router.get('/products', { stock_filter: 'low_stock' })
    }

    const statCards = [
        {
            key: 'products',
            label: 'إجمالي المنتجات',
            value: Number(quickStats?.products_count ?? 0).toLocaleString('en-US'),
            sub: `${Number(quickStats?.categories_count ?? 0).toLocaleString('en-US')} قسم`,
            href: '/products',
            icon: Package,
            iconBg: 'bg-[#EEF4F1]',
            iconColor: 'text-[#2E5A44]',
        },
        {
            key: 'customers',
            label: 'إجمالي العملاء',
            value: Number(quickStats?.customers_count ?? 0).toLocaleString('en-US'),
            sub: 'عميل مسجل',
            href: '/customers',
            icon: Users,
            iconBg: 'bg-[#EFF6FF]',
            iconColor: 'text-[#1D4ED8]',
        },
        {
            key: 'suppliers',
            label: 'إجمالي الموردين',
            value: Number(quickStats?.suppliers_count ?? 0).toLocaleString('en-US'),
            sub: 'مورد مسجل',
            href: '/suppliers',
            icon: Truck,
            iconBg: 'bg-[#F3E8FF]',
            iconColor: 'text-[#6B21A8]',
        },
        {
            key: 'employees',
            label: 'الموظفون النشطون',
            value: Number(quickStats?.active_employees_count ?? 0).toLocaleString('en-US'),
            sub: `من أصل ${Number(quickStats?.total_employees_count ?? 0).toLocaleString('en-US')} موظف`,
            href: '/employees',
            icon: UserCheck,
            iconBg: 'bg-[#F4F3EF]',
            iconColor: 'text-[#3C3A33]',
        },
    ]

    return (
        <AppLayout title="لوحة التحكم" subtitle="أهلاً بك مجدداً! إليك نظرة سريعة على أداء المتجر.">
            {/* Top Low-Stock Alert Banner (before charts) */}
            <div className="mb-4" dir="rtl">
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

            {/* Quick Summary KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6" dir="rtl">
                {statCards.map((card) => {
                    const Icon = card.icon
                    return (
                        <button
                            key={card.key}
                            type="button"
                            onClick={() => router.visit(card.href)}
                            className="bg-white rounded-2xl border border-[#EAE8E2] p-3.5 text-right hover:border-[#ADCBBB] hover:shadow-sm transition-all cursor-pointer flex items-start justify-between gap-2.5 group"
                        >
                            <div className="min-w-0 flex-1">
                                <span className="text-[11px] font-bold text-[#7C7870] block truncate">
                                    {card.label}
                                </span>
                                <span className="text-xl font-black text-[#1A2D23] mt-1 block leading-tight tabular-nums">
                                    {card.value}
                                </span>
                                <span className="text-[10px] font-semibold text-[#9A978F] mt-1 block truncate">
                                    {card.sub}
                                </span>
                            </div>
                            <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105 ${card.iconBg} ${card.iconColor}`}
                            >
                                <Icon className="w-4 h-4" />
                            </div>
                        </button>
                    )
                })}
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
