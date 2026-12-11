import { X, Printer, Edit } from 'lucide-react'
import { usePage, router } from '@inertiajs/react'
import { printA5 } from '../../../shared/utils/printA5'

export default function SupplierOrderDetailsModal({ order, onClose }) {
    const { appSettings } = usePage().props
    const items = order.products || []

    const handlePrint = () => {
        const html = buildSupplierPrintHTML(order, appSettings)
        printA5(html)
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.45)' }}
            onClick={(e) => e.target === e.currentTarget && onClose()}
        >
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col" dir="rtl">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-[#EAE8E2] flex-shrink-0">
                    <div>
                        <h3 className="text-base font-bold" style={{ color: '#1A2D23' }}>تفاصيل طلب المورد</h3>
                        <p className="text-xs font-semibold" style={{ color: '#2E5A44' }}>#{order.id}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={handlePrint} title="طباعة" className="p-1.5 rounded-lg hover:bg-[#EEF4F1] transition-colors cursor-pointer">
                            <Printer className="w-4 h-4" style={{ color: '#2E5A44' }} />
                        </button>
                        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F4F3EF] transition-colors cursor-pointer">
                            <X className="w-4 h-4 text-[#9A978F]" />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-8 text-[#111] space-y-4" style={{ fontFamily: 'Arial, sans-serif' }}>
                    {(appSettings?.receipt_banner ?? 'معرض الباشا') && (
                        <div className="text-center font-black text-lg mb-2 text-[#1A2D23] tracking-wide">
                            {appSettings?.receipt_banner ?? 'معرض الباشا'}
                        </div>
                    )}

                    <div className="flex justify-between items-start pb-4 mb-4 border-b-2 border-[#1A2D23] text-right">
                        <div className="space-y-1">
                            <h2 className="text-base font-bold text-[#1A2D23]">
                                {appSettings?.receipt_name || 'فاتورة توريد'}
                            </h2>
                            <p className="text-xs text-[#555]">طلب وارد من مورد</p>
                            <div className="text-xs space-y-1 mt-2 text-[#333]">
                                <div><strong>رقم الطلب:</strong> #{order.id}</div>
                                <div><strong>التاريخ:</strong> {order.date}</div>
                                <div className="flex items-center gap-1 flex-wrap text-sm sm:text-base font-bold text-[#111]">
                                    <strong>المورد:</strong>
                                    <span className="text-base sm:text-lg font-extrabold">{order.supplier}</span>
                                </div>
                                {order.supplier_address && order.supplier_address !== '—' && (
                                    <div><strong>العنوان:</strong> {order.supplier_address}</div>
                                )}
                                {order.supplier_phone && order.supplier_phone !== '—' && (
                                    <div><strong>هاتف المورد:</strong> {order.supplier_phone}</div>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-col items-end text-right">
                            {appSettings?.receipt_logo_url ? (
                                <img
                                    src={appSettings.receipt_logo_url}
                                    alt="logo"
                                    className="max-h-16 max-w-[120px] object-contain mb-2"
                                />
                            ) : (
                                <div
                                    className="w-14 h-14 rounded-full flex items-center justify-center text-white font-black text-xl mb-2 shadow"
                                    style={{ background: 'linear-gradient(135deg, #559476, #2E5A44)' }}
                                >
                                    {(appSettings?.receipt_name || 'م').charAt(0).toUpperCase()}
                                </div>
                            )}
                            {(appSettings?.phone1 || appSettings?.phone2) && (
                                <div className="text-xs text-[#333] font-bold text-right leading-relaxed whitespace-pre-line">
                                    📞 {[appSettings.phone1, appSettings.phone2].filter(Boolean).join('\n📞 ')}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Items Table */}
                    <table className="w-full text-sm border-collapse mb-4">
                        <thead>
                            <tr className="bg-[#f5f5f5] border-b-2 border-[#ccc]">
                                <th className="py-2 px-1 text-right font-bold text-[#333]">المنتج</th>
                                <th className="py-2 px-1 text-center font-bold text-[#333]">الكمية</th>
                                <th className="py-2 px-1 text-center font-bold text-[#333]">سعر الشراء</th>
                                <th className="py-2 px-1 text-center font-bold text-[#333]">الإجمالي</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((p, idx) => (
                                <tr key={idx} className="border-b border-[#eee]">
                                    <td className="py-2 px-1 text-right text-[#111]">
                                        {idx + 1} - {p.name}
                                    </td>
                                    <td className="py-2 px-1 text-center text-[#111]">
                                        {p.quantity}{p.unit ? ` ${p.unit}` : ''}
                                    </td>
                                    <td className="py-2 px-1 text-center text-[#111]">
                                        {parseFloat(p.price || 0).toFixed(2)}
                                    </td>
                                    <td className="py-2 px-1 text-center text-[#111] font-semibold">
                                        {parseFloat(p.total_price || 0).toFixed(2)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {/* Payment Type */}
                    <div className="py-2 border-t border-dashed border-[#ccc] text-sm text-right mb-2 flex justify-between items-center">
                        <span className="text-[#555]">نوع الدفع</span>
                        <span
                            className={`font-bold text-xs px-3 py-1 rounded-lg ${
                                order.payment_type === 'credit'
                                    ? 'bg-[#FDEEEC] text-[#C0392B] border border-[#F5C2C0]'
                                    : 'bg-[#EAF6EE] text-[#2E5A44] border border-[#B7E1C5]'
                            }`}
                        >
                            {order.payment_label || (order.payment_type === 'credit' ? 'آجل' : 'كاش')}
                        </span>
                    </div>

                    {order.notes && (
                        <div className="rounded-xl bg-[#FAF9F6] border border-[#EAE8E2] px-3 py-2 text-xs text-[#5C5950]">
                            <strong>ملاحظات:</strong> {order.notes}
                        </div>
                    )}

                    {/* Total */}
                    <div className="border-t-2 border-[#111] pt-3 text-sm space-y-2">
                        <div className="flex justify-between font-black text-xl sm:text-2xl">
                            <span className="text-[#1A2D23] font-black">الإجمالي</span>
                            <span className="text-[#2E5A44] font-black text-xl sm:text-2xl">
                                {parseFloat(order.total_price || 0).toFixed(2)} ج.م
                            </span>
                        </div>
                    </div>
                </div>

                {/* Footer actions */}
                <div className="flex gap-2 p-4 border-t border-[#EAE8E2] flex-shrink-0">
                    <button
                        onClick={() => router.get(`/suppliers/received-orders/${order.raw_id || order.id}/edit`)}
                        className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border border-[#B7E1C5] hover:opacity-90 transition-colors cursor-pointer"
                        style={{ backgroundColor: '#EAF6EE', color: '#2E5A44' }}
                    >
                        <Edit className="w-3.5 h-3.5" /> تعديل
                    </button>
                    <button
                        onClick={handlePrint}
                        className="flex-1 py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-all hover:opacity-90 cursor-pointer"
                        style={{ backgroundColor: '#2E5A44' }}
                    >
                        <Printer className="w-3.5 h-3.5" /> طباعة
                    </button>
                </div>
            </div>
        </div>
    )
}

export function buildSupplierPrintHTML(order, appSettings = {}) {
    const {
        receipt_banner      = 'معرض الباشا',
        receipt_name        = '',
        receipt_logo_url    = null,
        receipt_logo_base64 = null,
        phone1              = '',
        phone2              = '',
        receipt_paper_size  = 'A5',
    } = appSettings || {}

    const escapeHtml = (val) => String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')

    const safeBanner = receipt_banner ? escapeHtml(receipt_banner) : ''
    const items = order.products || []
    const total = parseFloat(order.total_price || 0)

    const baseUrl = window.location.origin
    let printLogoUrl = receipt_logo_base64 || receipt_logo_url
    if (printLogoUrl && !printLogoUrl.startsWith('http') && !printLogoUrl.startsWith('data:')) {
        printLogoUrl = baseUrl + (printLogoUrl.startsWith('/') ? '' : '/') + printLogoUrl
    }

    const normalizedPaper = String(receipt_paper_size || 'A5').toLowerCase()
    const is80mm = normalizedPaper === '80mm'
    const isA4 = normalizedPaper === 'a4'
    const paymentLabel = order.payment_label || (order.payment_type === 'credit' ? 'آجل' : 'كاش')

    if (is80mm) {
        const thermalLogoHtml = printLogoUrl
            ? `<img src="${printLogoUrl}" alt="logo" style="max-height:44px;max-width:100px;object-fit:contain;margin:0 auto 4px;display:block;" />`
            : ''

        const thermalRows = items.map((p) => {
            const qty = parseFloat(p.quantity || 0)
            const price = parseFloat(p.price || 0)
            const rowTotal = parseFloat(p.total_price || 0)
            const unitLabel = p.unit ? ` ${p.unit}` : ''
            return `
            <tr>
                <td style="text-align:right;word-break:break-word;">${escapeHtml(p.name)}</td>
                <td>${qty}${escapeHtml(unitLabel)}</td>
                <td>${price.toFixed(2)}</td>
                <td>${rowTotal.toFixed(2)}</td>
            </tr>`
        }).join('')

        return `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><style>
            @page { size: 80mm auto; margin: 2mm 3mm; }
            body { font-family: Tahoma, Arial, sans-serif; font-size: 11px; color: #000; direction: rtl; width: 72mm; margin: 0 auto; }
            .center { text-align: center; }
            .bold { font-weight: 700; }
            .line { border-top: 1px dashed #000; margin: 6px 0; }
            table { width: 100%; border-collapse: collapse; font-size: 10px; }
            th, td { padding: 3px 2px; border-bottom: 1px dotted #999; text-align: center; }
            th { border-bottom: 1px solid #000; font-weight: 700; }
        </style></head><body>
            <div class="center">
                ${thermalLogoHtml}
                ${safeBanner ? `<div class="bold" style="font-size:13px">${safeBanner}</div>` : ''}
                ${receipt_name ? `<div class="bold">${escapeHtml(receipt_name)}</div>` : ''}
                <div>طلب وارد من مورد #${escapeHtml(order.id)}</div>
            </div>
            <div class="line"></div>
            <div><strong>المورد:</strong> ${escapeHtml(order.supplier)}</div>
            <div><strong>التاريخ:</strong> ${escapeHtml(order.date)}</div>
            <div><strong>الدفع:</strong> ${escapeHtml(paymentLabel)}</div>
            ${order.notes ? `<div><strong>ملاحظات:</strong> ${escapeHtml(order.notes)}</div>` : ''}
            <div class="line"></div>
            <table>
                <thead><tr><th style="text-align:right">المنتج</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead>
                <tbody>${thermalRows}</tbody>
            </table>
            <div class="line"></div>
            <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:900;">
                <span>الإجمالي الكلي</span><span>${total.toFixed(2)} ج.م</span>
            </div>
        </body></html>`
    }

    const rows = items.map((p, idx) => {
        const qty = parseFloat(p.quantity || 0)
        const price = parseFloat(p.price || 0)
        const rowTotal = parseFloat(p.total_price || 0)
        const unitLabel = p.unit ? ` ${p.unit}` : ''
        return `
        <tr>
            <td>${idx + 1}</td>
            <td style="text-align:right">${escapeHtml(p.name)}</td>
            <td>${qty}${escapeHtml(unitLabel)}</td>
            <td>${price.toFixed(2)}</td>
            <td>${rowTotal.toFixed(2)}</td>
        </tr>`
    }).join('')

    const fallbackChar = (receipt_name || 'م').charAt(0).toUpperCase()
    const logoHtml = printLogoUrl
        ? `<img src="${printLogoUrl}" alt="logo" style="max-height:70px;max-width:130px;object-fit:contain;" />`
        : `<div style="width:70px;height:70px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:900;font-size:28px;background:#2E5A44;">${fallbackChar}</div>`

    return `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><style>
        @page { size: ${isA4 ? '210mm 297mm' : '148mm 210mm'}; margin: ${isA4 ? '14mm' : '10mm'}; }
        body { font-family: Arial, Tahoma, sans-serif; color: #111; direction: rtl; margin: 0; padding: 12px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: ${isA4 ? '13px' : '12px'}; }
        th, td { border: 1px solid #ddd; padding: 7px 6px; text-align: center; }
        th { background: #f4f4f4; font-weight: bold; }
    </style></head><body>
        ${safeBanner ? `<div style="text-align:center;font-weight:900;font-size:20px;margin-bottom:8px;color:#1A2D23;">${safeBanner}</div>` : ''}
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1A2D23;padding-bottom:10px;">
            <div>
                <h2 style="margin:0 0 4px 0;color:#1A2D23;">${escapeHtml(receipt_name || 'فاتورة توريد')}</h2>
                <div style="font-size:12px;line-height:1.7;">
                    <div><strong>رقم طلب المورد:</strong> #${escapeHtml(order.id)}</div>
                    <div><strong>التاريخ:</strong> ${escapeHtml(order.date)}</div>
                    <div><strong>المورد:</strong> ${escapeHtml(order.supplier)}</div>
                    ${order.supplier_phone ? `<div><strong>الهاتف:</strong> ${escapeHtml(order.supplier_phone)}</div>` : ''}
                    ${order.supplier_address ? `<div><strong>العنوان:</strong> ${escapeHtml(order.supplier_address)}</div>` : ''}
                    <div><strong>نوع الدفع:</strong> ${escapeHtml(paymentLabel)}</div>
                </div>
            </div>
            <div style="text-align:left;">
                ${logoHtml}
                ${(phone1 || phone2) ? `<div style="font-size:11px;margin-top:6px;font-weight:bold;">${[phone1, phone2].filter(Boolean).map(p => '📞 ' + escapeHtml(p)).join('<br>')}</div>` : ''}
            </div>
        </div>
        <table>
            <thead>
                <tr><th>#</th><th style="text-align:right">المنتج</th><th>الكمية</th><th>سعر الشراء</th><th>الإجمالي</th></tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        ${order.notes ? `<div style="margin-top:10px;font-size:12px;"><strong>ملاحظات:</strong> ${escapeHtml(order.notes)}</div>` : ''}
        <div style="margin-top:14px;border-top:2px solid #111;padding-top:8px;display:flex;justify-content:space-between;font-size:18px;font-weight:900;">
            <span>الإجمالي</span><span style="color:#2E5A44;">${total.toFixed(2)} ج.م</span>
        </div>
    </body></html>`
}
