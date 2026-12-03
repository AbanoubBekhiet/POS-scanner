import { useState } from 'react'
import { Sidebar, Header } from '../components'
export default function AppLayout({ children, title, subtitle, leftScroll = false }) {
    const [collapsed, setCollapsed] = useState(false)
    const [mobileOpen, setMobileOpen] = useState(false)

    return (
        <div className={leftScroll ? 'h-screen overflow-hidden flex flex-col' : 'min-h-screen'} dir="rtl" style={{ backgroundColor: '#FAF9F6' }}>

            {/* Mobile Overlay */}
            {mobileOpen && (
                <div
                    className="fixed inset-0 z-30 lg:hidden"
                    style={{ backgroundColor: 'rgba(26,29,22,0.35)' }}
                    onClick={() => setMobileOpen(false)}
                />
            )}

            {/* Sidebar */}
            <div className={`
                fixed inset-y-0 right-0 z-40
                transform transition-transform duration-300 ease-in-out
                lg:translate-x-0
                ${mobileOpen ? 'translate-x-0' : 'translate-x-full'}
            `}>
                <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
            </div>

            {/* Main Content */}
            <div className={`transition-all duration-300 ${leftScroll ? 'flex-1 min-h-0 flex flex-col' : ''} ${collapsed ? 'lg:mr-20' : 'lg:mr-64'}`}>
                <Header
                    title={title}
                    subtitle={subtitle}
                    onMenuClick={() => setMobileOpen(!mobileOpen)}
                />
                <main
                    id={leftScroll ? 'products-scroll-container' : undefined}
                    className={`p-4 sm:p-6 lg:p-8 ${leftScroll ? 'flex-1 min-h-0 overflow-y-auto normal-rtl-scroll' : ''}`}
                >
                    {children}
                </main>
            </div>
        </div>
    )
}
