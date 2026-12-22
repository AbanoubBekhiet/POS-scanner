import { AlertTriangle } from 'lucide-react'

export default function ProductPricingFields({ data, setData, errors }) {
    const wholesaleVal = parseFloat(data.wholesale_price !== '' ? data.wholesale_price : data.price) || 0
    const costVal = parseFloat(data.cost_price) || 0
    const minVal = data.min_price !== '' && data.min_price !== null && data.min_price !== undefined
        ? parseFloat(data.min_price)
        : null

    const inputClass = 'w-full px-3.5 py-2 rounded-xl text-sm transition-all focus:outline-none text-right font-medium'
    const baseStyle = { backgroundColor: '#F4F3EF', border: '1px solid #E2E0DA', color: '#1A2D23' }

    const handleWholesaleChange = (val) => {
        setData((prev) => ({
            ...prev,
            wholesale_price: val,
            price: val,
        }))
    }

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>
                        سعر الجملة (الافتراضي) *
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={data.wholesale_price !== '' ? data.wholesale_price : data.price}
                        onChange={(e) => handleWholesaleChange(e.target.value)}
                        className={inputClass}
                        style={{ ...baseStyle, borderColor: '#ADCBBB' }}
                        required
                    />
                    {(errors.wholesale_price || errors.price) && (
                        <p className="text-xs text-[#C0392B] mt-1">{errors.wholesale_price || errors.price}</p>
                    )}
                </div>

                <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>
                        سعر التجزئة <span className="text-[10px] font-normal text-[#9A978F]">(اختياري)</span>
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={data.retail_price}
                        onChange={(e) => setData('retail_price', e.target.value)}
                        className={inputClass}
                        style={baseStyle}
                    />
                    {errors.retail_price && <p className="text-xs text-[#C0392B] mt-1">{errors.retail_price}</p>}
                </div>

                <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>
                        سعر جملة الجملة <span className="text-[10px] font-normal text-[#9A978F]">(اختياري)</span>
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={data.super_wholesale_price}
                        onChange={(e) => setData('super_wholesale_price', e.target.value)}
                        className={inputClass}
                        style={baseStyle}
                    />
                    {errors.super_wholesale_price && (
                        <p className="text-xs text-[#C0392B] mt-1">{errors.super_wholesale_price}</p>
                    )}
                </div>

                <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>
                        أقل سعر بيع (حد أدنى) <span className="text-[10px] font-normal text-[#9A978F]">(اختياري)</span>
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={data.min_price}
                        onChange={(e) => setData('min_price', e.target.value)}
                        className={inputClass}
                        style={{ ...baseStyle, borderColor: '#F5C2C0' }}
                    />
                    {errors.min_price && <p className="text-xs text-[#C0392B] mt-1">{errors.min_price}</p>}
                </div>

                <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#5C5950' }}>
                        سعر التكلفة
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={data.cost_price}
                        onChange={(e) => setData('cost_price', e.target.value)}
                        className={inputClass}
                        style={{ ...baseStyle, borderColor: '#FDE68A' }}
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
