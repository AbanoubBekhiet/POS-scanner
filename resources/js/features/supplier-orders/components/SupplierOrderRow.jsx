import { Trash2, Eye, Printer, Edit } from 'lucide-react'

export default function SupplierOrderRow({ order, onDelete, onDetails, onPrint, onEdit }) {
    const paymentBadge = order.payment_type === 'credit'
        ? { label: 'آجل', bg: '#FDEEEC', color: '#C0392B', border: '#F5C2C0' }
        : { label: 'كاش', bg: '#EAF6EE', color: '#2E5A44', border: '#B7E1C5' }

    return (
        <>
            {/* Desktop Row */}
            <tr
                className="hidden sm:table-row transition-colors group text-right"
                style={{ borderBottom: '1px solid #FAF9F6' }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = '#FAF9F6'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                dir="rtl"
            >
                <td className="px-6 py-4 text-right">
                    <span className="text-sm font-semibold" style={{ color: '#2E5A44' }}>#{order.id}</span>
                </td>
                <td className="px-6 py-4 text-right">
                    <div className="flex items-center gap-3 justify-start">
                        <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                            style={{ background: 'linear-gradient(135deg, #D5E6DC, #ADCBBB)', color: '#1A2D23' }}
                        >
                            {order.supplier.charAt(0)}
                        </div>
                        <div>
                            <p className="text-sm font-medium" style={{ color: '#3C3A33' }}>{order.supplier}</p>
                            {order.supplier_phone && (
                                <p className="text-[11px]" style={{ color: '#9A978F' }}>{order.supplier_phone}</p>
                            )}
                        </div>
                    </div>
                </td>
                <td className="px-6 py-4 text-sm text-right" style={{ color: '#7C7870' }}>{order.items} منتجات</td>
                <td className="px-6 py-4 text-right">
                    <span className="text-sm font-bold" style={{ color: '#1A2D23' }}>{order.total}</span>
                </td>
                <td className="px-6 py-4 text-sm text-right" style={{ color: '#B8B5AE' }}>{order.date}</td>
                <td className="px-6 py-4 text-right">
                    <span
                        className="text-[10px] font-bold px-2 py-1 rounded-lg border"
                        style={{ backgroundColor: paymentBadge.bg, color: paymentBadge.color, borderColor: paymentBadge.border }}
                    >
                        {paymentBadge.label}
                    </span>
                </td>
                <td className="px-6 py-4 text-left">
                    <div className="flex items-center gap-1 justify-end">
                        <button onClick={onDetails} title="تفاصيل الطلب" className="p-1.5 rounded-lg transition-colors hover:bg-[#EEF4F1] cursor-pointer">
                            <Eye className="w-4 h-4" style={{ color: '#2E5A44' }} />
                        </button>
                        <button onClick={onEdit} title="تعديل الطلب" className="p-1.5 rounded-lg transition-colors hover:bg-[#EAF6EE] cursor-pointer">
                            <Edit className="w-4 h-4 text-[#2E5A44]" />
                        </button>
                        <button onClick={onPrint} title="طباعة" className="p-1.5 rounded-lg transition-colors hover:bg-[#EEF4F1] cursor-pointer">
                            <Printer className="w-4 h-4" style={{ color: '#7C7870' }} />
                        </button>
                        {onDelete && (
                            <button onClick={onDelete} title="حذف الطلب" className="p-1.5 rounded-lg transition-colors hover:bg-[#FDEEEC] hover:text-[#C0392B] cursor-pointer">
                                <Trash2 className="w-4 h-4" style={{ color: '#B8B5AE' }} />
                            </button>
                        )}
                    </div>
                </td>
            </tr>

            {/* Mobile Card */}
            <div className="sm:hidden p-4 text-right" style={{ borderBottom: '1px solid #EAE8E2' }} dir="rtl">
                <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                        <div
                            className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
                            style={{ background: 'linear-gradient(135deg, #D5E6DC, #ADCBBB)', color: '#1A2D23' }}
                        >
                            {order.supplier.charAt(0)}
                        </div>
                        <div className="text-right">
                            <p className="text-sm font-semibold" style={{ color: '#3C3A33' }}>{order.supplier}</p>
                            <p className="text-xs" style={{ color: '#B8B5AE' }}>#{order.id} · {order.date}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1">
                        <button onClick={onDetails} className="p-1.5 rounded-lg hover:bg-[#EEF4F1] transition-colors"><Eye className="w-4 h-4" style={{ color: '#2E5A44' }} /></button>
                        <button onClick={onEdit} className="p-1.5 rounded-lg hover:bg-[#EAF6EE] transition-colors"><Edit className="w-4 h-4 text-[#2E5A44]" /></button>
                        <button onClick={onPrint} className="p-1.5 rounded-lg hover:bg-[#EEF4F1] transition-colors"><Printer className="w-4 h-4 text-[#7C7870]" /></button>
                        {onDelete && <button onClick={onDelete} className="p-1.5 rounded-lg hover:bg-[#FDEEEC] transition-colors"><Trash2 className="w-4 h-4 text-[#B8B5AE]" /></button>}
                    </div>
                </div>
                <div className="flex items-center justify-between mt-3">
                    <span className="text-sm font-bold" style={{ color: '#1A2D23' }}>{order.total}</span>
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-lg border" style={{ backgroundColor: paymentBadge.bg, color: paymentBadge.color, borderColor: paymentBadge.border }}>
                            {paymentBadge.label}
                        </span>
                        <span className="text-xs" style={{ color: '#B8B5AE' }}>{order.items} منتجات</span>
                    </div>
                </div>
            </div>
        </>
    )
}
