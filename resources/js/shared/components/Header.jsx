import { Link, usePage } from '@inertiajs/react'
import { Settings, Menu, User } from 'lucide-react'

export default function Header({ title, subtitle, onMenuClick }) {
    const { auth } = usePage().props
    const user = auth?.user
    const initials = user?.name ? user.name.charAt(0).toUpperCase() : 'م'
    const roleLabel = user?.role === 'sub_admin' ? 'أدمن فرعي' : 'مسؤول رئيسي'
    
    return (
        <header className="sticky top-0 z-30 glass">
            <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-3">
                {/* Left: Mobile Menu toggle */}
                <div className="flex items-center gap-4">
                    <button
                        onClick={onMenuClick}
                        className="lg:hidden p-2 rounded-xl transition-colors hover:bg-[#EAE8E2]"
                    >
                        <Menu className="w-5 h-5" style={{ color: '#5C5950' }} />
                    </button>
                </div>

                {/* Right: Profile icon + Settings icon + User Avatar */}
                <div className="flex items-center gap-2">
                    {/* Profile Icon */}
                    <Link
                        href="/profile"
                        className="p-2.5 rounded-xl transition-colors hover:bg-[#EAE8E2]"
                        title="الملف الشخصي"
                    >
                        <User className="w-5 h-5" style={{ color: '#5C5950' }} />
                    </Link>

                    {/* Settings */}
                    <Link
                        href="/settings"
                        className="p-2.5 rounded-xl transition-colors hover:bg-[#EAE8E2]"
                        title="الإعدادات"
                    >
                        <Settings className="w-5 h-5" style={{ color: '#5C5950' }} />
                    </Link>

                    {/* User Avatar -> Profile Link */}
                    <Link
                        href="/profile"
                        title="فتح الملف الشخصي"
                        className="flex items-center gap-3 px-2.5 py-1.5 ml-1 border-l rounded-xl transition-colors hover:bg-[#EAE8E2]"
                        style={{ borderColor: '#E2E0DA' }}
                    >
                        <div className="hidden sm:block text-right">
                            <p className="text-sm font-semibold leading-tight" style={{ color: '#1A2D23' }}>
                                {user?.name || 'المستخدم'}
                            </p>
                            <p className="text-xs" style={{ color: '#9A978F' }}>
                                {roleLabel}
                            </p>
                        </div>
                        <div
                            className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-sm ring-2 ring-white"
                            style={{ background: 'linear-gradient(135deg, #559476, #2E5A44)' }}
                        >
                            {initials}
                        </div>
                    </Link>
                </div>
            </div>
        </header>
    )
}
