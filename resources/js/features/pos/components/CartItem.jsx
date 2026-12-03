import { useState, useEffect, useRef } from 'react'
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react'

export default function CartItem({ index, item, onIncrement, onDecrement, onQuantityChange, onRemove, onPriceChange }) {
    const [isEditing, setIsEditing] = useState(false)
    const [tempPrice, setTempPrice] = useState(item.price)
    const [tempQty, setTempQty] = useState(item.quantity)
    const qtyFocusedRef = useRef(false)

    useEffect(() => {
        // Only sync from parent when the input is NOT focused
        // This prevents overwriting intermediate input like "1." or "2,"
        if (!qtyFocusedRef.current) {
            setTempQty(item.quantity)
        }
    }, [item.quantity])

    useEffect(() => {
        setTempPrice(item.price)
    }, [item.price])

    const handlePriceBlur = () => {
        const val = parseFloat(tempPrice)
        if (!isNaN(val) && val >= 0) {
            onPriceChange(item.id, val)
        } else {
            setTempPrice(item.price)
        }
    }

    const handleQtyChange = (e) => {
        let valStr = e.target.value;
        
        // Convert Arabic/Indic numerals to English
        const arabicNumbers = [/٠/g, /١/g, /٢/g, /٣/g, /٤/g, /٥/g, /٦/g, /٧/g, /٨/g, /٩/g];
        for (let i = 0; i < 10; i++) {
            valStr = valStr.replace(arabicNumbers[i], i);
        }
        
        // Convert comma to dot
        valStr = valStr.replace(',', '.');
        
        // Allow only valid characters (numbers, dot, minus)
        valStr = valStr.replace(/[^0-9.-]/g, '');

        setTempQty(valStr);

        const val = parseFloat(valStr);
        if (!isNaN(val) && val > 0) {
            onQuantityChange(item.id, val);
        }
    }

    const handleQtyFocus = () => {
        qtyFocusedRef.current = true;
    }

    const handleQtyBlur = () => {
        qtyFocusedRef.current = false;
        const val = parseFloat(tempQty);
        if (isNaN(val) || val <= 0) {
            onRemove(item.id);
        } else {
            onQuantityChange(item.id, val);
            setTempQty(val);
        }
    }

    return (
        <tr className="hover:bg-[#FAF9F6] transition-colors group">
            {/* Numbering */}
            <td className="px-1 py-1 text-center text-xs font-bold text-[#9A978F]">
                {index + 1}
            </td>
            
            {/* Name */}
            <td className="px-2 py-1 max-w-[140px]">
                <p className="text-sm font-bold text-[#1A2D23] truncate leading-tight" title={item.name}>{item.name}</p>
            </td>

            {/* Unit */}
            <td className="px-2 py-1 text-center">
                {item.unit ? (
                    <span className="text-[10px] font-bold bg-[#D5E6DC] text-[#2E5A44] px-1.5 py-0.5 rounded-full inline-block">
                        {item.unit}
                    </span>
                ) : <span className="text-[#9A978F] text-xs">-</span>}
            </td>

            {/* Price (editable) */}
            <td className="px-2 py-1 text-center">
                <div className="flex items-center justify-center gap-1">
                    <input
                        type="number"
                        value={tempPrice}
                        onChange={(e) => setTempPrice(e.target.value)}
                        onBlur={handlePriceBlur}
                        onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
                        className="w-16 text-center text-xs font-bold text-[#1A2D23] bg-transparent border-b border-transparent hover:border-[#E2E0DA] focus:border-[#2E5A44] focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        min="0" step="0.01"
                    />
                    <span className="text-xs text-[#9A978F] whitespace-nowrap">ج</span>
                </div>
            </td>

            {/* Quantity */}
            <td className="px-2 py-1">
                <div className="flex items-center justify-center gap-1">
                    <button
                        onClick={() => onDecrement(item.id)}
                        className="w-6 h-6 rounded bg-[#EAE8E2] hover:bg-[#D6D4CE] flex items-center justify-center transition-colors"
                    >
                        <ChevronDown className="w-3 h-3 text-[#5C5950]" />
                    </button>
                    <input
                        type="text"
                        inputMode="decimal"
                        value={tempQty}
                        onChange={handleQtyChange}
                        onFocus={handleQtyFocus}
                        onBlur={handleQtyBlur}
                        onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
                        className="w-10 text-center text-xs font-bold text-[#1A2D23] bg-transparent border-b border-transparent hover:border-[#E2E0DA] focus:border-[#2E5A44] focus:outline-none"
                    />
                    <button
                        onClick={() => onIncrement(item.id)}
                        className="w-6 h-6 rounded bg-[#D5E6DC] hover:bg-[#B9D8C6] flex items-center justify-center transition-colors"
                    >
                        <ChevronUp className="w-3 h-3 text-[#2E5A44]" />
                    </button>
                </div>
            </td>

            {/* Total */}
            <td className="px-2 py-1 text-left">
                <span className="text-sm font-bold text-[#1A2D23] whitespace-nowrap tabular-nums block">
                    {(item.price * item.quantity).toFixed(2)} ج
                </span>
            </td>

            {/* Delete */}
            <td className="px-1 py-1 text-left">
                <button
                    onClick={() => onRemove(item.id)}
                    className="p-1 rounded-lg text-[#C0392B] hover:bg-[#FDEEEC] active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                    title="حذف الصنف"
                >
                    <Trash2 className="w-4 h-4 text-[#C0392B]" />
                </button>
            </td>
        </tr>
    )
}
