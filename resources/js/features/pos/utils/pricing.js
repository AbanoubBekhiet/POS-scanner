export const PRICE_TIERS = [
    { key: 'wholesale',       label: 'جملة',        shortLabel: 'جملة',  field: 'wholesale_price' },
    { key: 'super_wholesale', label: 'جملة الجملة', shortLabel: 'ج.ج',   field: 'super_wholesale_price' },
    { key: 'retail',          label: 'تجزئة',       shortLabel: 'تجزئة', field: 'retail_price' },
]

export function isValidPriceTier(tier) {
    return PRICE_TIERS.some((t) => t.key === tier)
}

export function getTierLabel(tier) {
    return PRICE_TIERS.find((t) => t.key === tier)?.label || 'جملة'
}

export function getTierShortLabel(tier) {
    return PRICE_TIERS.find((t) => t.key === tier)?.shortLabel || 'جملة'
}

export function resolveTierPrice(product, tier = 'wholesale') {
    if (!product) return 0
    const fallback = parseFloat(product.wholesale_price ?? product.price ?? 0) || 0
    const tierDef = PRICE_TIERS.find((t) => t.key === tier)
    if (!tierDef) return fallback
    const raw = product[tierDef.field]
    if (raw === null || raw === undefined || raw === '') return fallback
    const parsed = parseFloat(raw)
    return isNaN(parsed) ? fallback : parsed
}
