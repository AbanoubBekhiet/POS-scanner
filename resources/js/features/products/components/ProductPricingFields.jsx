import { AlertTriangle } from 'lucide-react'

export default function ProductPricingFields({ data, setData, errors }) {
    const wholesaleVal = parseFloat(data.wholesale_price !== '' ? data.wholesale_price : data.price) || 0
    const costVal = parseFloat(data.cost_price) || 0
    const minVal = data.min_price !== '' && data.min_price !== null && data.min_price !== undefined
        ? parseFloat(data.min_price)
        : null

    const inputClass = 'w-full px-2.5 py-1.5 rounded-xl text-sm transition-all focus:outline-none text-right font-medium'

    const handleWholesaleChange = (val) => {
        setData((prev) => ({
            ...prev,
            wholesale_price: val,
            price: val,
        }))
    }

    return (
        <div className="p-3 rounded-2xl border border-[#EAE8E2] bg-[#FAF9F6] space-y-2">
            <h4 className="text-xs font-bold text-[#1A2D23]">أسعار المنتج</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                <div>
                    <label className="block text-[11px] font-bold mb-1 text-[#2E5A44] whitespace-nowrap">
                        سعر الجملة *
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={data.wholesale_price !== '' ? data.wholesale_price : data.price}
                        onChange={(e) => handleWholesaleChange(e.target.value)}
                        className={`${inputClass} font-bold bg-white border border-[#ADCBBB] text-[#1A2D23]`}
                        required
                    />
                    {(errors.wholesale_price || errors.price) && (
                        <p className="text-xs text-[#C0392B] mt-1">{errors.wholesale_price || errors.price}</p>
                    )}
                </div>

                <div>
                    <label className="block text-[11px] font-bold mb-1 text-[#1D4ED8] whitespace-nowrap">
                        سعر التجزئة
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="اختياري"
                        value={data.retail_price}
                        onChange={(e) => setData('retail_price', e.target.value)}
                        className={`${inputClass} bg-[#EFF6FF]/40 border border-[#BFDBFE] text-[#1A2D23]`}
                    />
                    {errors.retail_price && <p className="text-xs text-[#C0392B] mt-1">{errors.retail_price}</p>}
                </div>

                <div>
                    <label className="block text-[11px] font-bold mb-1 text-[#6B21A8] whitespace-nowrap">
                        جملة الجملة
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="اختياري"
                        value={data.super_wholesale_price}
                        onChange={(e) => setData('super_wholesale_price', e.target.value)}
                        className={`${inputClass} bg-[#F3E8FF]/40 border border-[#E9D5FF] text-[#1A2D23]`}
                    />
                    {errors.super_wholesale_price && (
                        <p className="text-xs text-[#C0392B] mt-1">{errors.super_wholesale_price}</p>
                    )}
                </div>

                <div>
                    <label className="block text-[11px] font-bold mb-1 text-[#C0392B] whitespace-nowrap">
                        الحد الأدنى
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="غير محدد"
                        value={data.min_price}
                        onChange={(e) => setData('min_price', e.target.value)}
                        className={`${inputClass} bg-white border border-[#F5C2C0] text-[#1A2D23]`}
                    />
                    {errors.min_price && <p className="text-xs text-[#C0392B] mt-1">{errors.min_price}</p>}
                </div>

                <div>
                    <label className="block text-[11px] font-semibold mb-1 text-[#5C5950] whitespace-nowrap">
                        سعر التكلفة
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={data.cost_price}
                        onChange={(e) => setData('cost_price', e.target.value)}
                        className={`${inputClass} bg-white border border-[#FDE68A] text-[#1A2D23]`}
                    />
                    {errors.cost_price && <p className="text-xs text-[#C0392B] mt-1">{errors.cost_price}</p>}
                </div>
            </div>

            {costVal > 0 && wholesaleVal < costVal && (
                <div className="bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] p-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>تنبيه: سعر الجملة أقل من سعر التكلفة!</span>
                </div>
            )}

            {minVal !== null && costVal > 0 && minVal < costVal && (
                <div className="bg-[#FFFBEB] border border-[#FCD34D] text-[#92400E] p-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>ملاحظة: الحد الأدنى لسعر البيع ({minVal.toFixed(2)} ج) أقل من سعر التكلفة ({costVal.toFixed(2)} ج).</span>
                </div>
            )}
        </div>
    )
}
