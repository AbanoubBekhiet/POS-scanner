import { AlertTriangle } from 'lucide-react'

function ProfitMarginHint({ priceRaw, costVal }) {
    if (!costVal || costVal <= 0) return null
    if (priceRaw === '' || priceRaw === null || priceRaw === undefined) return null
    const priceVal = parseFloat(priceRaw)
    if (isNaN(priceVal)) return null

    const profit = Math.round((priceVal - costVal) * 100) / 100
    const pct = Math.round(((profit / costVal) * 100) * 10) / 10
    const isPos = profit > 0.0001
    const isNeg = profit < -0.0001

    return (
        <div
            className={`mt-1 px-1.5 py-0.5 rounded-lg text-[10px] font-bold flex items-center justify-between gap-1 border whitespace-nowrap ${
                isPos
                    ? 'bg-[#EAF6EE] border-[#ADCBBB] text-[#2E5A44]'
                    : isNeg
                    ? 'bg-[#FDEEEC] border-[#F5C2C0] text-[#C0392B]'
                    : 'bg-[#F4F3EF] border-[#E2E0DA] text-[#5C5950]'
            }`}
            title={`الربح = ${profit.toFixed(2)} ج.م (${pct.toFixed(1)}% من التكلفة)`}
        >
            <span>{isNeg ? 'خسارة' : 'ربح'}: {isPos ? '+' : ''}{pct.toFixed(1)}%</span>
            <span className="font-mono" dir="ltr">{isPos ? '+' : ''}{profit.toFixed(2)} ج</span>
        </div>
    )
}

export default function ProductPricingFields({ data, setData, errors }) {
    const wholesaleRaw = data.wholesale_price !== '' ? data.wholesale_price : data.price
    const wholesaleVal = parseFloat(wholesaleRaw) || 0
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
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-xs font-bold text-[#1A2D23]">أسعار المنتج</h4>
                {costVal > 0 && (
                    <span className="text-[10px] font-semibold text-[#7C7870]">
                        نسبة الربح محسوبة من سعر التكلفة ({costVal.toFixed(2)} ج)
                    </span>
                )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                <div>
                    <label className="block text-[11px] font-bold mb-1 text-[#2E5A44] whitespace-nowrap">
                        سعر الجملة (الافتراضي) *
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={wholesaleRaw}
                        onChange={(e) => handleWholesaleChange(e.target.value)}
                        className={`${inputClass} font-bold bg-white border border-[#ADCBBB] text-[#1A2D23]`}
                        required
                    />
                    <ProfitMarginHint priceRaw={wholesaleRaw} costVal={costVal} />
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
                    <ProfitMarginHint priceRaw={data.retail_price} costVal={costVal} />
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
                    <ProfitMarginHint priceRaw={data.super_wholesale_price} costVal={costVal} />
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
                    <ProfitMarginHint priceRaw={data.min_price} costVal={costVal} />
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
