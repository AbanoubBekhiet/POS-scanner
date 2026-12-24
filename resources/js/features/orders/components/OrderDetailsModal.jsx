import { X, Printer, Package, RotateCcw, Tag, Edit } from 'lucide-react'
import { usePage, router } from '@inertiajs/react'
import { printA5 } from '../../../shared/utils/printA5'

// Helper: safely parse a number from a possibly formatted string like "3,025.00 ج.م"
function safeParseNumber(val) {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    // Remove any non-numeric chars except dot and minus
    const cleaned = String(val).replace(/[^0-9.\-]/g, '');
    return parseFloat(cleaned) || 0;
}

export default function OrderDetailsModal({ order, onClose, onDiscount, onReturn }) {
    const { appSettings, auth } = usePage().props
    const isAdmin = auth?.user?.role === 'admin'
    
    // Calculate active products and updated totals based on returns
    const allProducts = order.products || order.items || [];
    let calculatedTotal = 0;
    let totalUnits = 0;
    const activeProducts = [];

    allProducts.forEach(p => {
        const qty = parseFloat(p.quantity || 0);
        const returnedQty = parseFloat(p.returned_qty || 0);
        const netQty = qty - returnedQty;
        
        if (netQty > 0) {
            const price = parseFloat(p.price || 0);
            const netTotalPrice = netQty * price;
            calculatedTotal += netTotalPrice;
            totalUnits += netQty;
            activeProducts.push({
                ...p,
                netQty: netQty,
                netTotalPrice: netTotalPrice
            });
        }
    });

    const displayTotal = calculatedTotal;
    const displayDiscount = safeParseNumber(order.discount || 0);
    const displayNetTotal = Math.max(0, displayTotal - displayDiscount);

    // Calculate the amount refunded (due to returns and/or later discounts)
    // using the original gross total (before any discounts or returns)
    const originalGrossTotal = safeParseNumber(order.total || order.total_price || 0);
    const lostValue = Math.max(0, originalGrossTotal - displayNetTotal);
    const displayPaidAmount = safeParseNumber(order.paid_amount || 0) - lostValue;

    const handlePrint = () => {
        const printContent = buildPrintHTML(order, appSettings)
        printA5(printContent)
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.45)' }} onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col" dir="rtl">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-[#EAE8E2] flex-shrink-0">
                    <div>
                        <h3 className="text-base font-bold" style={{ color: '#1A2D23' }}>تفاصيل الطلب</h3>
                        <p className="text-xs font-semibold" style={{ color: '#2E5A44' }}>{order.id}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={handlePrint} title="طباعة" className="p-1.5 rounded-lg hover:bg-[#EEF4F1] transition-colors">
                            <Printer className="w-4 h-4" style={{ color: '#2E5A44' }} />
                        </button>
                        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F4F3EF] transition-colors">
                            <X className="w-4 h-4 text-[#9A978F]" />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-8 text-[#111] space-y-4" style={{ fontFamily: "Arial, sans-serif" }}>
                    {/* Header Section */}
                    {(appSettings?.receipt_banner ?? 'معرض الباشا') && (
                        <div className="text-center font-black text-lg mb-2 text-[#1A2D23] tracking-wide">
                            {appSettings?.receipt_banner ?? 'معرض الباشا'}
                        </div>
                    )}
                    <div className="flex justify-between items-start pb-4 mb-4 border-b-2 border-[#1A2D23] text-right">
                        <div className="space-y-1">
                            <h2 className="text-base font-bold text-[#1A2D23]">
                                {appSettings?.receipt_name || 'فاتورة طلب'}
                            </h2>
                            <p className="text-xs text-[#555]">فاتورة بيع</p>
                            <div className="text-xs space-y-1 mt-2 text-[#333]">
                                <div><strong>رقم الفاتورة:</strong> {order.id || order.order_number}</div>
                                <div><strong>التاريخ:</strong> {order.date}</div>
                                {order.shift && (
                                    <div><strong>الشفت:</strong> {order.shift.day_label} — {order.shift.employee_name}</div>
                                )}
                                <div className="flex items-center gap-1 flex-wrap text-sm sm:text-base font-bold text-[#111]">
                                    <strong>العميل:</strong>
                                    <span className="text-base sm:text-lg font-extrabold">{order.customer || order.customer_name || 'عميل نقدي'}</span>
                                    {safeParseNumber(order.previous_balance || 0) !== 0 && (
                                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                            safeParseNumber(order.previous_balance || 0) > 0 ? 'bg-[#FDEEEC] text-[#C0392B]' : 'bg-[#EAF6EE] text-[#2E5A44]'
                                        }`}>
                                            (رصيد سابق: {safeParseNumber(order.previous_balance || 0) > 0 ? `${safeParseNumber(order.previous_balance).toFixed(2)} ج.م` : `${Math.abs(safeParseNumber(order.previous_balance)).toFixed(2)} - ج.م`})
                                        </span>
                                    )}
                                </div>
                                {order.customer_address && order.customer_address !== '—' && (
                                    <div><strong>العنوان:</strong> {order.customer_address}</div>
                                )}
                                {(order.customer_phone || order.customer_phone_number || order.phone) && (
                                    <div><strong>هاتف العميل:</strong> {order.customer_phone || order.customer_phone_number || order.phone}</div>
                                )}
                            </div>
                        </div>
                        <div className="flex flex-col items-end text-right">
                            <img
                                src={appSettings?.receipt_logo_url || '/images/brand-logo.jpg'}
                                alt="logo"
                                className="max-h-16 max-w-[120px] object-contain mb-2"
                            />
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
                                <th className="py-2 px-1 text-center font-bold text-[#333]">السعر</th>
                                <th className="py-2 px-1 text-center font-bold text-[#333]">الإجمالي</th>
                            </tr>
                        </thead>
                        <tbody>
                            {activeProducts.map((p, idx) => (
                                <tr key={idx} className="border-b border-[#eee]">
                                    <td className="py-2 px-1 text-right text-[#111]">
                                        {idx + 1} - {p.name}
                                    </td>
                                    <td className="py-2 px-1 text-center text-[#111]">
                                        {p.netQty}{p.unit ? ' ' + p.unit : ''}
                                        {parseInt(p.number_of_items_in_unit || 0) > 1 && (
                                            <div className="text-[10px] text-[#777]">
                                                ({parseInt(p.number_of_items_in_unit) * p.netQty} قطعة)
                                            </div>
                                        )}
                                    </td>
                                    <td className="py-2 px-1 text-center text-[#111]">
                                        {parseFloat(p.price || 0).toFixed(2)}
                                    </td>
                                    <td className="py-2 px-1 text-center text-[#111] font-semibold">
                                        {p.netTotalPrice.toFixed(2)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>



                    {/* Payment Type */}
                    {order.payment_type && (
                        <div className="py-2 border-t border-dashed border-[#ccc] text-sm text-right mb-2 flex justify-between items-center">
                            <span className="text-[#555]">نوع الدفع</span>
                            <span className={`font-bold text-xs px-3 py-1 rounded-lg ${
                                order.payment_type === 'آجل'
                                    ? (order.paid_amount > 0 ? 'bg-[#FFF8E1] text-[#F39C12] border border-[#FCD34D]' : 'bg-[#FDEEEC] text-[#C0392B] border border-[#F5C2C0]')
                                    : 'bg-[#EAF6EE] text-[#2E5A44] border border-[#B7E1C5]'
                            }`}>{order.payment_type === 'آجل' && order.paid_amount > 0 ? `آجل (مدفوع جزئي: ${order.paid_amount} ج.م)` : order.payment_type}</span>
                        </div>
                    )}

                    {/* Returns history */}
                    {(order.returns || []).length > 0 && (() => {
                        const totalRefund = order.returns.reduce((sum, r) => sum + parseFloat(r.refund_amount || 0), 0)
                        return (
                            <div className="border-t border-dashed border-[#FCD34D] pt-3 mb-2">
                                {/* Summary banner */}
                                <div className="flex items-center justify-between mb-2 px-3 py-2 rounded-xl" style={{ backgroundColor: '#FEF3C7', border: '1.5px solid #FCD34D' }}>
                                    <div className="flex items-center gap-1.5 text-amber-800 font-bold text-sm">
                                        <RotateCcw className="w-4 h-4" />
                                        <span>إجمالي المرتجعات</span>
                                        <span className="text-[11px] font-semibold text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full">
                                            {order.returns.length} مرتجع
                                        </span>
                                    </div>
                                    <span className="text-amber-900 font-black text-base">{totalRefund.toFixed(2)} ج.م</span>
                                </div>
                                {/* Individual returns */}
                                <div className="space-y-1.5">
                                    {order.returns.map((r, i) => (
                                        <div key={i} className="rounded-xl px-3 py-2.5 text-xs" style={{ backgroundColor: '#FFFBEB', border: '1px solid #FDE68A' }}>
                                            <div className="flex justify-between items-start font-bold text-amber-900 mb-1">
                                                <span className="flex items-center gap-1">
                                                    <span className="text-amber-500">↩</span>
                                                    {r.product_name}
                                                </span>
                                                <span className="text-sm font-black text-[#C0392B]">
                                                    {parseFloat(r.refund_amount || 0).toFixed(2)} ج.م
                                                </span>
                                            </div>
                                            <div className="flex justify-between text-amber-700 text-[11px]">
                                                <span>كمية مُرجعة: <strong>{r.quantity}</strong></span>
                                                <span>{r.date}</span>
                                            </div>
                                            {r.reason && (
                                                <div className="mt-1 text-[11px] text-amber-600 italic">السبب: {r.reason}</div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )
                    })()}

                    {/* Adjustments history (order edits) */}
                    {(order.adjustments || []).length > 0 && (() => {
                        const totalDelta = order.adjustments.reduce((sum, a) => sum + parseFloat(a.sales_delta || 0), 0)
                        return (
                            <div className="border-t border-dashed border-blue-200 pt-3 mb-2">
                                {/* Summary banner */}
                                <div className="flex items-center justify-between mb-2 px-3 py-2 rounded-xl"
                                    style={{ backgroundColor: totalDelta >= 0 ? '#EFF6FF' : '#EAF6EE', border: `1.5px solid ${totalDelta >= 0 ? '#BFDBFE' : '#B7E1C5'}` }}>
                                    <div className="flex items-center gap-1.5 font-bold text-sm" style={{ color: totalDelta >= 0 ? '#1E40AF' : '#2E5A44' }}>
                                        <Edit className="w-4 h-4" />
                                        <span>سجل تعديلات الفاتورة</span>
                                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                                            style={{ backgroundColor: totalDelta >= 0 ? '#DBEAFE' : '#D1FAE5', color: totalDelta >= 0 ? '#1D4ED8' : '#065F46' }}>
                                            {order.adjustments.length} تعديل
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-[10px] font-semibold mb-0.5" style={{ color: '#888' }}>صافي الفرق</div>
                                        <div className="font-black text-sm" style={{ color: totalDelta > 0 ? '#C0392B' : totalDelta < 0 ? '#2E5A44' : '#555' }}>
                                            {totalDelta > 0 ? '+' : ''}{totalDelta.toFixed(2)} ج.م
                                        </div>
                                    </div>
                                </div>
                                {/* Individual adjustments */}
                                <div className="space-y-1.5">
                                    {order.adjustments.map((a, i) => {
                                        const delta = parseFloat(a.sales_delta || 0)
                                        const isPositive = delta > 0
                                        return (
                                            <div key={i} className="rounded-xl px-3 py-2.5 text-xs"
                                                style={{ backgroundColor: isPositive ? '#FFF1F2' : '#F0FDF4', border: `1px solid ${isPositive ? '#FECDD3' : '#BBF7D0'}` }}>
                                                <div className="flex justify-between items-center font-bold mb-1"
                                                    style={{ color: isPositive ? '#BE123C' : '#166534' }}>
                                                    <span className="flex items-center gap-1.5">
                                                        <span style={{ fontSize: '15px' }}>{isPositive ? '📈' : '📉'}</span>
                                                        <span>{isPositive ? 'زيادة على الفاتورة' : 'نقص من الفاتورة'}</span>
                                                    </span>
                                                    <span className="text-sm font-black">
                                                        {isPositive ? '+' : ''}{delta.toFixed(2)} ج.م
                                                    </span>
                                                </div>
                                                <div className="flex justify-between text-[11px]" style={{ color: isPositive ? '#9F1239' : '#14532D' }}>
                                                    <span>{isPositive ? '💳 العميل يدفع إضافي' : '↩️ يُرجع للعميل'}</span>
                                                    <span>{a.adjustment_date}</span>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )
                    })()}

                    {/* Summary / Totals */}
                    <div className="border-t-2 border-[#111] pt-3 text-sm space-y-2">
                        <div className="flex justify-between font-black text-xl sm:text-2xl">
                            <span className="text-[#1A2D23] font-black">الإجمالي</span>
                            <span className="text-[#2E5A44] font-black text-xl sm:text-2xl">{displayNetTotal.toFixed(2)} ج.م</span>
                        </div>

                        {/* يستلم / يدفع بعد تعديل الفاتورة */}
                        {order.sales_delta !== undefined && order.sales_delta !== null && parseFloat(order.sales_delta) !== 0 && (
                            <div className={`border rounded-xl p-3 flex justify-between items-center font-bold text-sm mt-2 ${parseFloat(order.sales_delta) > 0 ? 'bg-[#FDEEEC] border-[#F5C2C0] text-[#C0392B]' : 'bg-[#EAF6EE] border-[#B7E1C5] text-[#2E5A44]'}`}>
                                <span>{parseFloat(order.sales_delta) > 0 ? '💳 مبلغ إضافي على العميل' : '↩️ يُرجع للعميل'}</span>
                                <span className="text-lg font-black">{Math.abs(parseFloat(order.sales_delta)).toFixed(2)} ج.م</span>
                            </div>
                        )}

                        {isAdmin && order.profit !== undefined && order.profit !== null && (
                            <div className="border-t border-dashed border-[#ccc] pt-2 flex justify-between text-xs text-[#2E5A44] font-bold">
                                <span>أرباح الطلب (الفوائد)</span>
                                <span>{parseFloat(order.profit || 0).toFixed(2)} ج.م</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer actions */}
                <div className="flex gap-2 p-4 border-t border-[#EAE8E2] flex-shrink-0">
                    {!order.return_status && (
                        <button onClick={() => { router.get(`/pos/edit-order/${order.raw_id || order.id}`) }}
                            className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border border-[#B7E1C5] hover:opacity-90 transition-colors"
                            style={{ backgroundColor: '#EAF6EE', color: '#2E5A44' }}>
                            <Edit className="w-3.5 h-3.5" /> تعديل
                        </button>
                    )}
                    <button onClick={() => { onClose(); onDiscount(order) }}
                        className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border border-[#EAE8E2] hover:bg-[#F4F3EF] transition-colors"
                        style={{ color: '#5C5950' }}>
                        <Tag className="w-3.5 h-3.5" /> خصم
                    </button>
                    <button onClick={handlePrint}
                        className="flex-1 py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-all hover:opacity-90"
                        style={{ backgroundColor: '#2E5A44' }}>
                        <Printer className="w-3.5 h-3.5" /> طباعة
                    </button>
                </div>
            </div>
        </div>
    )
}


export function buildPrintHTML(order, appSettings = {}) {
    const {
        receipt_banner      = 'معرض الباشا',
        receipt_name        = '',
        receipt_logo_url    = null,
        receipt_logo_base64 = null,
        phone1              = '',
        phone2              = '',
        receipt_paper_size  = 'A5',
    } = appSettings || {};

    const escapeHtml = (val) => String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const safeBanner = receipt_banner ? escapeHtml(receipt_banner) : '';

    const id = order.id || order.order_number || '';
    const date = order.date || '';
    const customer = order.customer || order.customer_name || 'عميل نقدي';
    const address = order.customer_address || '';
    const customerPhone = order.customer_phone || order.customer_phone_number || order.phone || '';
    const allProducts = order.products || order.items || [];
    
    let calculatedTotal = 0;
    let totalUnits = 0;
    const activeProducts = [];

    allProducts.forEach(p => {
        const qty = parseFloat(p.quantity || 0);
        const returnedQty = parseFloat(p.returned_qty || 0);
        const netQty = qty - returnedQty;
        
        if (netQty > 0) {
            const price = parseFloat(p.price || 0);
            const netTotalPrice = netQty * price;
            calculatedTotal += netTotalPrice;
            totalUnits += netQty;
            activeProducts.push({
                ...p,
                netQty: netQty,
                netTotalPrice: netTotalPrice
            });
        }
    });

    const total = calculatedTotal;
    const discount = safeParseNumber(order.discount || 0);
    const net_total = Math.max(0, total - discount);
    const notes = String(order.notes ?? '').trim();
    const safeNotes = notes ? escapeHtml(notes) : '';
    
    // Adjust the paid amount by subtracting the total value of returned products and discounts
    const originalGrossTotalForPrint = safeParseNumber(order.total || order.total_price || 0);
    const printLostValue = Math.max(0, originalGrossTotalForPrint - net_total);

    const paymentType = order.payment_type || '';
    const paidAmount = safeParseNumber(order.paid_amount || 0) - printLostValue;
    const previousBalance = parseFloat(order.previous_balance || 0);
    const creditUsed = parseFloat(order.credit_used || 0);
    const finalBalance = previousBalance + net_total - paidAmount;

    // Prefer base64 logo if available to avoid external HTTP requests during printing
    const baseUrl = window.location.origin;
    let printLogoUrl = receipt_logo_base64 || receipt_logo_url || '/images/brand-logo.jpg';
    if (printLogoUrl && !printLogoUrl.startsWith('http') && !printLogoUrl.startsWith('data:')) {
        printLogoUrl = baseUrl + (printLogoUrl.startsWith('/') ? '' : '/') + printLogoUrl;
    }
    const logoHtml = `<img src="${printLogoUrl}" alt="logo" />`;

    const rows = activeProducts.map((p, idx) => {
        const qty = p.netQty;
        const price = parseFloat(p.price || 0);
        const totalPrice = p.netTotalPrice;
        const unitLabel = p.unit ? ` ${p.unit}` : '';
        const pieces = parseInt(p.number_of_items_in_unit || 0);
        const piecesLabel = pieces > 1 ? `<br><small style="color:#777;font-size:11px">(${pieces * qty} قطعة)</small>` : '';
        return `
        <tr>
            <td>${idx + 1}</td>
            <td style="text-align:right">${p.name}</td>
            <td>${qty}${unitLabel}${piecesLabel}</td>
            <td>${price.toFixed(2)}</td>
            <td>${totalPrice.toFixed(2)}</td>
        </tr>`;
    }).join('');
    const normalizedPaper = String(receipt_paper_size || 'A5').toLowerCase();
    const is80mm = normalizedPaper === '80mm';
    const isA4 = normalizedPaper === 'a4';

    if (is80mm) {
        const thermalLogoHtml = printLogoUrl
            ? `<img src="${printLogoUrl}" alt="logo" style="max-height:44px;max-width:100px;object-fit:contain;margin:0 auto 4px;display:block;" />`
            : '';

        const thermalRows = activeProducts.map((p) => {
            const qty = p.netQty;
            const price = parseFloat(p.price || 0);
            const totalPrice = p.netTotalPrice;
            const unitLabel = p.unit ? ` ${p.unit}` : '';
            const pieces = parseInt(p.number_of_items_in_unit || 0);
            const piecesLabel = pieces > 1 ? `<br><small style="font-size:9px">(${pieces * qty} قطعة)</small>` : '';
            return `
            <tr>
                <td style="text-align:right;word-break:break-word;">${p.name}</td>
                <td>${qty}${unitLabel}${piecesLabel}</td>
                <td>${price.toFixed(2)}</td>
                <td>${totalPrice.toFixed(2)}</td>
            </tr>`;
        }).join('');

        const estimatedRowsMm = activeProducts.reduce((sum, p) => {
            const nameLines = Math.max(1, Math.ceil(String(p.name || '').length / 16));
            const pieces = parseInt(p.number_of_items_in_unit || 0);
            return sum + 7 + (nameLines - 1) * 4 + (pieces > 1 ? 4 : 0);
        }, 0);

        const deltaVal = parseFloat(order.sales_delta ?? 0);
        const hasDelta = (order.sales_delta || order.sales_delta === 0) && deltaVal !== 0;
        const deltaHtml = hasDelta ? (() => {
            const label = deltaVal > 0 ? 'مبلغ إضافي على العميل' : 'يُرجع للعميل';
            return `<div style="margin-top:6px;padding:5px 6px;border:1.5px solid #000;display:flex;justify-content:space-between;align-items:center;font-weight:bold;font-size:11px;">
                <span>${label}</span>
                <span style="font-size:12px;">${Math.abs(deltaVal).toFixed(2)} ج.م</span>
            </div>`;
        })() : '';

        const thermalHeightMm = Math.max(
            100,
            Math.ceil(
                95
                + estimatedRowsMm
                + (printLogoUrl ? 14 : 0)
                + (previousBalance !== 0 ? 10 : 0)
                + (address && address !== '—' ? 5 : 0)
                + (customerPhone ? 5 : 0)
                + (hasDelta ? 14 : 0)
                + (discount > 0 ? 12 : 0)
                + (safeNotes ? 12 + Math.ceil(notes.length / 26) * 5 : 0)
                + (phone1 || phone2 ? 10 : 0)
            )
        );

        return `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><title>فاتورة طباعة</title>
        <style>
            @page { size: 80mm ${thermalHeightMm}mm; margin: 2mm 4mm; }
            * { margin:0; padding:0; box-sizing:border-box }
            body { width: 72mm; font-family: Arial, 'Noto Sans Arabic', sans-serif; font-size:11px; color:#000; padding: 1mm 0; }
            .center { text-align: center; }
            .store-banner { font-size: 15px; font-weight: 900; margin-bottom: 2px; }
            .store-sub { font-size: 12px; font-weight: bold; margin-bottom: 4px; }
            .divider { border-top: 1px dashed #000; margin: 5px 0; }
            .meta-row { font-size: 10.5px; line-height: 1.45; }
            table { width: 100%; border-collapse: collapse; margin: 5px 0; table-layout: fixed; }
            th { border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 4px 2px; font-size: 10px; font-weight: bold; text-align: center; }
            th:first-child { text-align: right; width: 42%; }
            th:nth-child(2) { width: 18%; }
            th:nth-child(3) { width: 18%; }
            th:nth-child(4) { width: 22%; }
            td { border-bottom: 1px dashed #999; padding: 4px 2px; font-size: 10.5px; font-weight: bold; text-align: center; vertical-align: top; }
            .totals-box { border-top: 1.5px solid #000; padding-top: 5px; margin-top: 4px; }
            .total-line { display: flex; justify-content: space-between; font-size: 14px; font-weight: 900; }
            .phones { text-align: center; font-size: 10.5px; font-weight: bold; margin-top: 6px; }
            .footer { text-align: center; font-size: 10.5px; font-weight: bold; margin-top: 5px; }
        </style>
        </head><body>
            <div class="center">
                ${thermalLogoHtml}
                ${safeBanner ? `<div class="store-banner">${safeBanner}</div>` : ''}
                ${receipt_name ? `<div class="store-sub">${escapeHtml(receipt_name)}</div>` : ''}
            </div>
            <div class="divider"></div>
            <div class="meta-row">
                <div><strong>رقم الفاتورة:</strong> ${id}</div>
                <div><strong>التاريخ:</strong> ${date}</div>
                <div><strong>العميل:</strong> ${customer}</div>
                ${previousBalance !== 0 ? `<div><strong>رصيد سابق:</strong> ${previousBalance > 0 ? `${previousBalance.toFixed(2)} ج.م (عليه)` : `${Math.abs(previousBalance).toFixed(2)} - ج.م (له)`}</div>` : ''}
                ${address && address !== '—' ? `<div><strong>العنوان:</strong> ${address}</div>` : ''}
                ${customerPhone ? `<div><strong>الهاتف:</strong> ${customerPhone}</div>` : ''}
                ${paymentType ? `<div><strong>الدفع:</strong> ${paymentType}</div>` : ''}
            </div>
            <table>
                <thead>
                    <tr>
                        <th>المنتج</th>
                        <th>الكمية</th>
                        <th>السعر</th>
                        <th>الإجمالي</th>
                    </tr>
                </thead>
                <tbody>${thermalRows}</tbody>
            </table>
            <div class="totals-box">
                ${discount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:bold;margin-bottom:2px;"><span>الإجمالي قبل الخصم</span><span>${total.toFixed(2)} ج.م</span></div><div style="display:flex;justify-content:space-between;font-size:11px;font-weight:bold;margin-bottom:3px;"><span>الخصم</span><span>- ${discount.toFixed(2)} ج.م</span></div>` : ''}
                <div class="total-line"><span>${discount > 0 ? 'الصافي' : 'الإجمالي'}</span><span>${net_total.toFixed(2)} ج.م</span></div>
                ${deltaHtml}
            </div>
            ${phone1 || phone2 ? `<div class="phones">${[phone1, phone2].filter(Boolean).join(' • ')}</div>` : ''}
            <div class="footer">شكراً لتعاملكم معنا</div>
            ${safeNotes ? `<div style="margin-top:6px;padding:4px 6px;border:1px solid #000;border-radius:3px;font-size:10.5px;text-align:right;white-space:pre-wrap;word-break:break-word;"><strong>ملاحظة:</strong> ${safeNotes}</div>` : ''}
        </body></html>`;
    }

    const pageSize = isA4 ? '210mm 297mm' : '148mm 210mm';
    const pageMargin = isA4 ? '14mm' : '12mm';

    let balanceHtml = '';
    if (previousBalance !== 0 || creditUsed > 0) {
        let prevBalanceText = '';
        if (previousBalance > 0) {
            prevBalanceText = `<span style="font-weight:bold;color:#C0392B">${previousBalance.toFixed(2)} ج.م (دين على العميل)</span>`;
        } else if (previousBalance < 0) {
            prevBalanceText = `<span style="font-weight:bold;color:#2E5A44">${Math.abs(previousBalance).toFixed(2)} - ج.م (رصيد دائن)</span>`;
        } else {
            prevBalanceText = `<span>0.00 ج.م</span>`;
        }

        balanceHtml += `
        <div style="margin-top:6px;font-size:13px;display:flex;justify-content:space-between">
            <span>رصيد الحساب السابق</span>
            ${prevBalanceText}
        </div>`;

        if (creditUsed > 0) {
            balanceHtml += `
            <div style="margin-top:4px;font-size:13px;display:flex;justify-content:space-between">
                <span>رصيد دائن مستخدم للخصم</span>
                <span style="font-weight:bold;color:#2E5A44">${creditUsed.toFixed(2)} - ج.م</span>
            </div>`;
        }
    }

    let finalBalanceText = '';
    if (finalBalance > 0) {
        finalBalanceText = `<span style="color:#C0392B">${finalBalance.toFixed(2)} ج.م (دين متبقي)</span>`;
    } else if (finalBalance < 0) {
        finalBalanceText = `<span style="color:#2E5A44">${Math.abs(finalBalance).toFixed(2)} - ج.م (رصيد دائن للعميل)</span>`;
    } else {
        finalBalanceText = `<span>0.00 ج.م</span>`;
    }

    const finalBalanceHtml = `
    <div style="margin-top:8px;padding-top:6px;border-top:1px dashed #ccc;font-size:14px;font-weight:bold;display:flex;justify-content:space-between">
        <span>رصيد الحساب بعد الطلب</span>
        ${finalBalanceText}
    </div>`;

    return `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><title>فاتورة طباعة</title>
    <style>
        @page { size: ${pageSize}; margin: ${pageMargin}; }
        * { margin:0; padding:0; box-sizing:border-box }
        body { font-family: Arial, 'Noto Sans Arabic', sans-serif; font-size:${isA4 ? '14px' : '13px'}; color:#111; padding: ${isA4 ? '12px' : '10px'}; }
        .print-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 10px;
            padding-bottom: 8px;
            border-bottom: 2px solid #222;
        }
        .print-header img {
            max-height: ${isA4 ? '95px' : '80px'};
            max-width: ${isA4 ? '180px' : '150px'};
            object-fit: contain;
            margin-bottom: 4px;
        }
        .header-right {
            text-align: right;
        }
        .header-right h1 {
            font-size: 14px;
            font-weight: bold;
            color: #1A2D23;
            margin-bottom: 3px;
        }
        .header-right .sub-type {
            display: none;
        }
        .meta-info {
            font-size: 11px;
            line-height: 1.4;
        }
        .header-left {
            text-align: left;
            display: flex;
            flex-direction: column;
            align-items: flex-end;
        }
        .header-left .phones {
            font-size: 11px;
            color: #333;
            font-weight: bold;
            line-height: 1.4;
            text-align: left;
        }
        table { width:100%; border-collapse:collapse; margin-top: 6px; margin-bottom:10px; border: 1px solid #111; }
        th { background:#f5f5f5; padding:5px 4px; text-align:center; font-size:11px; border:1px solid #111; font-weight:bold; }
        th:nth-child(2) { text-align:right }
        td { padding:5px 4px; border:1px solid #111; text-align:center; font-size:13px; font-weight:bold; }
        td:nth-child(2) { text-align:right; font-size:14px; }
        .unit-count { font-size:11px; color:#333; padding:5px 0; text-align:right; margin-bottom:6px; }
        .totals { border-top:1.5px solid #111; padding-top:6px }
        .totals div { display:flex; justify-content:space-between; margin-bottom:4px; font-size:12px }
        .totals .net { font-weight:bold; font-size:14px; margin-top:4px; border-top:1px solid #ccc; padding-top:5px }
        .footer { display:none; }
    </style>
    </head><body>
    ${safeBanner ? `<div style="text-align: center; font-size: 18px; font-weight: 900; margin-bottom: 4px; padding-top: 2px; letter-spacing: 0.5px;">${safeBanner}</div>` : ''}
    <div class="print-header">
        <div class="header-right">
            <h1>${receipt_name || 'فاتورة طلب'}</h1>
            <p class="sub-type">فاتورة بيع</p>
            <div class="meta-info">
                <div><strong>رقم الفاتورة:</strong> ${id}</div>
                <div><strong>التاريخ:</strong> ${date}</div>
                 <div style="font-size:15px; font-weight:bold; margin-top:2px; margin-bottom:2px;">
                    <strong>العميل:</strong> <span style="font-size:16px; font-weight:bold;">${customer}</span>
                    ${previousBalance !== 0 ? `
                        <span style="margin-right:8px;font-size:11px;font-weight:bold;padding:2px 6px;border-radius:4px;${
                            previousBalance > 0 ? 'background-color:#FDEEEC;color:#C0392B;' : 'background-color:#EAF6EE;color:#2E5A44;'
                        }">
                            (رصيد سابق: ${previousBalance > 0 ? `${previousBalance.toFixed(2)} ج.م (عليه)` : `${Math.abs(previousBalance).toFixed(2)} - ج.م (له)`})
                        </span>
                    ` : ''}
                </div>
                ${address && address !== '—' ? `<div><strong>العنوان:</strong> ${address}</div>` : ''}
                ${customerPhone ? `<div><strong>هاتف العميل:</strong> ${customerPhone}</div>` : ''}
                ${paymentType ? `<div><strong>نوع الدفع:</strong> <span style="font-weight:bold;color:${paymentType === 'آجل' ? '#C0392B' : '#2E5A44'}">${paymentType}</span></div>` : ''}
            </div>
        </div>
        <div class="header-left">
            ${logoHtml}
            ${phone1 || phone2 ? `<div class="phones">📞 ${[phone1, phone2].filter(Boolean).join('<br>')}</div>` : ''}
        </div>
    </div>
    <table>
        <thead>
            <tr>
                <th>رقم المنتج</th>
                <th style="text-align:right">المنتج</th>
                <th>الكمية</th>
                <th>السعر</th>
                <th>الإجمالي</th>
            </tr>
        </thead>
        <tbody>${rows}</tbody>
    </table>
    <div class="totals">
        ${discount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:14px;font-weight:bold;margin-bottom:4px;"><span>الإجمالي قبل الخصم</span><span>${total.toFixed(2)} ج.م</span></div><div style="display:flex;justify-content:space-between;font-size:14px;font-weight:bold;color:#C0392B;margin-bottom:4px;"><span>الخصم</span><span>- ${discount.toFixed(2)} ج.م</span></div>` : ''}
        <div class="net" style="font-size:19px; font-weight:800; display:flex; justify-content:space-between;"><span>${discount > 0 ? 'الصافي' : 'الإجمالي'}</span><span style="font-size:20px; font-weight:black;">${net_total.toFixed(2)} ج.م</span></div>
        ${(() => {
            const delta = parseFloat(order.sales_delta ?? 0);
            if (!order.sales_delta && order.sales_delta !== 0) return '';
            if (delta === 0) return '';
            const label = delta > 0 ? 'مبلغ إضافي على العميل' : 'يُرجع للعميل';
            const color = delta > 0 ? '#C0392B' : '#2E5A44';
            const bg    = delta > 0 ? '#FDEEEC' : '#EAF6EE';
            return `<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:${bg};border:1.5px solid ${color};display:flex;justify-content:space-between;align-items:center;font-weight:bold;font-size:14px;color:${color}">
                <span>${label}</span>
                <span style="font-size:16px;font-weight:900">${Math.abs(delta).toFixed(2)} ج.م</span>
            </div>`;
        })()}
    </div>
    <div class="footer">شكراً لتعاملكم معنا</div>
    ${safeNotes ? `<div style="margin-top:14px;padding:8px 12px;border:1px solid #333;border-radius:6px;background:#faf9f6;font-size:12px;line-height:1.6;text-align:right;white-space:pre-wrap;word-break:break-word;"><strong>ملاحظة:</strong> ${safeNotes}</div>` : ''}
    </body></html>`;
}
