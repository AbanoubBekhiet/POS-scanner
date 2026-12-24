import { router } from '@inertiajs/react'
import {
    AlertTriangle,
    ArrowLeft,
    Package,
    PackageX,
    Users,
    Truck,
    UserCheck,
} from 'lucide-react'
import AppLayout from '../../shared/layouts/AppLayout'
import TopProducts from './components/TopProducts'
import SalesChart from './components/SalesChart'

export default function DashboardIndex({
    salesData    = [],
    topProducts  = [],
    recentOrders = [],
    quickStats   = {},
    productStats = { total_products: 0, low_stock_products: 0, out_of_stock_products: 0 },
}) {
    const statCards = [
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
            {/* Product Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 mb-5" dir="rtl">
                {/* Total Products */}
                <div
                    onClick={() => router.visit('/products')}
                    className="bg-white rounded-2xl border border-[#EAE8E2] p-5 flex items-center justify-between gap-4 hover:border-[#ADCBBB] hover:shadow-md transition-all cursor-pointer group"
                >
                    <div className="flex items-center gap-4">
                        <div className="w-13 h-13 rounded-2xl bg-[#EEF4F1] flex items-center justify-center flex-shrink-0">
                            <Package className="w-6 h-6 text-[#2E5A44]" />
                        </div>
                        <div className="text-right">
                            <p className="text-xs font-bold text-[#9A978F] mb-1">إجمالي المنتجات</p>
                            <div className="flex items-baseline gap-2">
                                <span className="text-2xl sm:text-3xl font-black text-[#1A2D23] tabular-nums">
                                    {Number(productStats.total_products ?? 0).toLocaleString('en-US')}
                                </span>
                                <span className="text-xs font-semibold text-[#7C7870]">منتج</span>
                            </div>
                            <p className="text-[11px] text-[#9A978F] mt-1">عرض كل المنتجات المتاحة</p>
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2E5A44] opacity-75 group-hover:opacity-100 transition-opacity flex-shrink-0">
                        <span>عرض</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                    </span>
                </div>

                {/* Low Stock Products */}
                <div
                    onClick={() => router.get('/products', { stock_filter: 'low_stock' })}
                    className="bg-white rounded-2xl border border-[#EAE8E2] p-5 flex items-center justify-between gap-4 hover:border-[#F5D67B] hover:shadow-md transition-all cursor-pointer group"
                >
                    <div className="flex items-center gap-4">
                        <div className="w-13 h-13 rounded-2xl bg-[#FFF8E1] flex items-center justify-center flex-shrink-0">
                            <AlertTriangle className="w-6 h-6 text-[#D97706]" />
                        </div>
                        <div className="text-right">
                            <p className="text-xs font-bold text-[#9A978F] mb-1">المنتجات اللي قربت تنفذ</p>
                            <div className="flex items-baseline gap-2 flex-wrap">
                                <span className="text-2xl sm:text-3xl font-black text-[#D97706] tabular-nums">
                                    {Number(productStats.low_stock_products ?? 0).toLocaleString('en-US')}
                                </span>
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFF8E1] text-[#B45309] border border-[#F5D67B]">
                                    ≤ 5 قطع
                                </span>
                            </div>
                            <p className="text-[11px] text-[#9A978F] mt-1">منتجات تحتاج لإعادة توريد قريباً</p>
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B45309] opacity-75 group-hover:opacity-100 transition-opacity flex-shrink-0">
                        <span>عرض</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                    </span>
                </div>

                {/* Out of Stock Products */}
                <div
                    onClick={() => router.get('/products', { stock_filter: 'out_of_stock' })}
                    className="bg-white rounded-2xl border border-[#EAE8E2] p-5 flex items-center justify-between gap-4 hover:border-[#E8A09A] hover:shadow-md transition-all cursor-pointer group"
                >
                    <div className="flex items-center gap-4">
                        <div className="w-13 h-13 rounded-2xl bg-[#FDEEEC] flex items-center justify-center flex-shrink-0">
                            <PackageX className="w-6 h-6 text-[#C0392B]" />
                        </div>
                        <div className="text-right">
                            <p className="text-xs font-bold text-[#9A978F] mb-1">المنتجات اللي نفذت</p>
                            <div className="flex items-baseline gap-2 flex-wrap">
                                <span className="text-2xl sm:text-3xl font-black text-[#C0392B] tabular-nums">
                                    {Number(productStats.out_of_stock_products ?? 0).toLocaleString('en-US')}
                                </span>
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FDEEEC] text-[#922B21] border border-[#E8A09A]">
                                    نفذت الكمية
                                </span>
                            </div>
                            <p className="text-[11px] text-[#9A978F] mt-1">منتجات رصيدها صفر بالمخزن</p>
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#C0392B] opacity-75 group-hover:opacity-100 transition-opacity flex-shrink-0">
                        <span>عرض</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                    </span>
                </div>
            </div>

            {/* Quick Summary KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6" dir="rtl">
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
