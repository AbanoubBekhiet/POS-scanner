import { Link, usePage } from '@inertiajs/react'
import {
    LayoutDashboard,
    Package,
    ShoppingCart,
    ClipboardList,
    ClipboardCheck,
    Users,
    Layers,
    Truck,
    BarChart3,
    Plus,
    HelpCircle,
    LogOut,
    Settings,
    EyeOff,
    Wallet,
    Building2,
    Scale,
    UserCheck,
    ShieldCheck,
    Clock,
} from 'lucide-react'

const navItems = [
    { name: 'لوحة التحكم',        icon: LayoutDashboard, href: '/' },
    { name: 'المنتجات',          icon: Package,         href: '/products' },
    { name: 'التصنيفات',        icon: Layers,          href: '/categories' },
    { name: 'الوحدات',          icon: Scale,           href: '/units' },
    { name: 'العملاء',          icon: Users,           href: '/customers' },
    { name: 'حسابات العملاء',   icon: Wallet,          href: '/customers-accounts' },
    { name: 'الطلبات',          icon: ClipboardList,   href: '/orders' },
    { name: 'الشفتات',          icon: Clock,           href: '/shifts',    requiresShifts: true },
    { name: 'الموردين',         icon: Truck,           href: '/suppliers' },
    { name: 'طلبات الموردين',   icon: ClipboardCheck,  href: '/supplier-orders' },
    { name: 'حسابات الموردين',  icon: Building2,       href: '/suppliers-accounts' },
    { name: 'الموظفين',         icon: UserCheck,       href: '/employees',   adminOnly: true },
    { name: 'المسؤولين الفرعيين', icon: ShieldCheck,   href: '/sub-admins',  adminOnly: true },
    { name: 'الإحصائيات',       icon: BarChart3,       href: '/statistics',  adminOnly: true },
    { name: 'الإعدادات',        icon: Settings,        href: '/settings' },
    { name: 'المنتجات المخفية',  icon: EyeOff,          href: '/hidden-products' },
]

export default function Sidebar({ collapsed, onToggle }) {
    const { url, props } = usePage()
    const isMainAdmin = props?.auth?.user?.role === 'admin'
    const shiftsEnabled = props?.appSettings?.pos_shifts_enabled !== false
    const visibleNavItems = navItems.filter((item) => {
        if (item.adminOnly && !isMainAdmin) return false
        if (item.requiresShifts && !shiftsEnabled) return false
        return true
    })

    const isActive = (href) => {
        if (href === '/') return url === '/'
        return url.startsWith(href)
    }

    return (
        <aside
            className={`
                h-full border-l transition-all duration-300 ease-in-out
                flex flex-col
                ${collapsed ? 'w-20' : 'w-60'}
            `}
            style={{ backgroundColor: '#F4F3EF', borderColor: '#E2E0DA' }}
        >
            {/* Brand */}
            <div className="flex items-center gap-3 px-5 py-5 border-b" style={{ borderColor: '#E2E0DA' }}>
                <img
                    src="/images/brand-logo.jpg"
                    alt="أبو الدهب"
                    className="w-10 h-10 rounded-full object-contain flex-shrink-0 shadow-sm bg-white border border-[#E2E0DA]"
                />
                {!collapsed && (
                    <div className="animate-fade-in min-w-0 text-right">
                        <h1 className="text-base font-bold tracking-tight leading-tight" style={{ color: '#2E5A44' }}>
                            أبو الدهب
                        </h1>
                        <p className="text-[10px] uppercase tracking-widest" style={{ color: '#9A978F' }}>
                            منظومة الإدارة
                        </p>
                    </div>
                )}
            </div>

            {/* Navigation */}
            <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto">
                {visibleNavItems.map((item) => {
                    const active = isActive(item.href)
                    return (
                        <Link
                            key={item.name}
                            href={item.href}
                            className={`
                                group flex items-center gap-3 px-3 py-2.5 rounded-xl
                                transition-all duration-200
                                ${collapsed ? 'justify-center' : ''}
                            `}
                            style={active
                                ? { backgroundColor: '#D5E6DC', color: '#2E5A44' }
                                : { color: '#5C5950' }
                            }
                            onMouseEnter={e => { if (!active) e.currentTarget.style.backgroundColor = '#EAE8E2' }}
                            onMouseLeave={e => { if (!active) e.currentTarget.style.backgroundColor = 'transparent' }}
                            title={collapsed ? item.name : undefined}
                        >
                            <item.icon
                                className="w-5 h-5 flex-shrink-0 transition-colors"
                                style={{ color: active ? '#2E5A44' : '#7C7870' }}
                            />
                            {!collapsed && (
                                <span className={`text-sm animate-fade-in ${active ? 'font-bold' : 'font-medium'}`}>
                                    {item.name}
                                </span>
                            )}
                        </Link>
                    )
                })}
            </nav>

            {/* Bottom Section */}
            <div className="px-3 pb-3 space-y-1">
                {/* New Order CTA */}
                <Link
                    href="/pos"
                    className={`
                        flex items-center justify-center gap-2 py-3 rounded-xl
                        font-bold text-sm text-white transition-all duration-200
                        hover:opacity-90 active:scale-[0.97] shadow-md
                        ${collapsed ? 'px-2' : 'px-4'}
                    `}
                    style={{ backgroundColor: '#2E5A44', boxShadow: '0 4px 12px rgba(46,90,68,0.3)' }}
                >
                    <Plus className="w-5 h-5" />
                    {!collapsed && <span>طلب جديد</span>}
                </Link>

                <div className="pt-2 border-t mt-2 space-y-0.5" style={{ borderColor: '#E2E0DA' }}>
                    {!collapsed && (
                            <Link
                                href="/auth/logout"
                                method="post"
                                as="button"
                                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors hover:bg-[#EAE8E2] text-right"
                                style={{ color: '#7C7870' }}
                            >
                                <LogOut className="w-4.5 h-4.5" style={{ color: '#9A978F' }} />
                                تسجيل الخروج
                            </Link>
                    )}
                </div>
            </div>
        </aside>
    )
}

