import { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import { router, usePage } from '@inertiajs/react'
import { SearchInput } from '../../shared/components'
import Cart from './components/Cart'
import POSProductCard from './components/POSProductCard'
import CategoryFilter from '../products/components/CategoryFilter'
import { Minimize2, ArrowLeft, RefreshCw, Printer, X, Check, AlertCircle, ChevronLeft, ChevronRight, FileText, Calendar } from 'lucide-react'
import { useBarcodeScanner, playScanBeep, normalizeBarcode } from './hooks/useBarcodeScanner'
import { buildPrintHTML } from '../orders/components/OrderDetailsModal'
import { printA5 } from '../../shared/utils/printA5'

export default function POSIndex({ products: paginationData, categories, customers, pendingCarts, activeCart, activeCustomer, defaultCustomerId = null, edit_order, recentOrders = [], completed_order }) {
    const { flash, appSettings } = usePage().props

    const fallbackCustomer = customers?.find(c => c.name === 'بيع يومي') || customers?.[0] || null
    const resolvedDefaultId = defaultCustomerId ?? appSettings?.default_customer_id
    const defaultCustomer = (resolvedDefaultId
        ? customers?.find(c => Number(c.id) === Number(resolvedDefaultId))
        : null) || fallbackCustomer

    // ── Active cart state (starts from server props or localStorage fallback) ──────────────────────────────
    const [cart, setCart] = useState(() => {
        if (edit_order) {
            return activeCart || []
        }
        let localItems = []
        try {
            const saved = localStorage.getItem('pos_active_cart')
            if (saved) {
                const parsed = JSON.parse(saved)
                if (Array.isArray(parsed) && parsed.length > 0) {
                    localItems = parsed
                }
            }
        } catch (e) {}

        if (activeCart && activeCart.length > 0 && localItems.length === 0) {
            return activeCart
        }
        if (localItems.length > 0 && (!activeCart || activeCart.length === 0)) {
            return localItems
        }
        if (localItems.length > (activeCart?.length || 0)) {
            return localItems
        }
        return activeCart || []
    })

    // ── Selected customer state (server activeCustomer or Setting defaultCustomer) ──
    const [selectedCustomer, setSelectedCustomer] = useState(() => activeCustomer || defaultCustomer)
    const [showCart, setShowCart]                 = useState(false)
    const [orderDate, setOrderDate]               = useState('')
    const [isSaving, setIsSaving]                 = useState(false)
    const isSavingRef = useRef(false) // synchronous lock — يمنع الـ double-click حتى قبل ما React يعمل re-render

    // ── Recent orders strip state ──────────────────────────────────────
    const [orders, setOrders]                     = useState(recentOrders || [])
    const [ordersOffset, setOrdersOffset]         = useState(0)
    const ORDERS_PAGE_SIZE = 5
    const ordersStripRef = useRef(null)

    // Sync orders if prop changes (after page reload)
    useEffect(() => { setOrders(recentOrders || []) }, [recentOrders])

    const handleAutoSaveAndEdit = (order) => {
        if (isSaving || isSavingRef.current || edit_order?.id === order.id) return
        if (order.has_returns) {
            setNotice({ type: 'error', text: `الطلب #${order.id} يحتوي على مرتجع سابق ولا يمكن تعديله منعاً لتضارب الحسابات والمخزون` })
            return
        }

        isSavingRef.current = true
        setIsSaving(true)
        if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current)
        if (abortControllerRef.current) abortControllerRef.current.abort()

        router.post(`/pos/auto-save-and-edit/${order.id}`, {
            cart_items: cart,
            customer_id: selectedCustomer?.id || null,
        }, {
            preserveScroll: true,
            onFinish: () => { isSavingRef.current = false; setIsSaving(false) },
            onError: () => { isSavingRef.current = false; setIsSaving(false) },
        })
    }

    const handleGoToOrders = () => {
        if (isSaving) return
        if (cart && cart.length > 0) {
            setIsSaving(true)
            axios.post('/pos/sync-cart', {
                items: cart,
                customer_id: selectedCustomer?.id || null
            }).finally(() => {
                router.visit('/orders', {
                    onFinish: () => setIsSaving(false),
                    onError: () => setIsSaving(false),
                })
            })
        } else {
            router.visit('/orders')
        }
    }

    // ── Synchronize cart and customer when switching orders or entering/leaving edit mode ──
    const currentOrderIdRef = useRef(edit_order?.id)

    useEffect(() => {
        if (currentOrderIdRef.current !== edit_order?.id) {
            currentOrderIdRef.current = edit_order?.id

            if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current)
            if (abortControllerRef.current) abortControllerRef.current.abort()

            // Reset React state immediately from the newly loaded server props
            setCart(activeCart || [])
            setSelectedCustomer(activeCustomer || defaultCustomer)
            setOrderDate('')

            try {
                localStorage.removeItem('pos_active_cart')
            } catch (e) {}
        }
    }, [edit_order?.id, activeCart, activeCustomer, defaultCustomer])

    // Idempotency key — يُمنع التكرار حتى لو ضُغط الزرار مرتين
    // الـ key بيتعمل مرة واحدة وبيرجع نفسه لو اتنادى تاني — ده بيضمن إن الباكيند يكتشف التكرار
    const idempotencyKeyRef = useRef(null)
    const editIdempotencyKeyRef = useRef(null)
    const _makeUUID = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0
        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16)
    })
    const generateIdempotencyKey = () => {
        // لو الـ key موجود بالفعل → رجّع نفسه (double-click protection)
        if (idempotencyKeyRef.current) return idempotencyKeyRef.current
        idempotencyKeyRef.current = _makeUUID()
        return idempotencyKeyRef.current
    }
    const generateEditIdempotencyKey = () => {
        if (editIdempotencyKeyRef.current) return editIdempotencyKeyRef.current
        editIdempotencyKeyRef.current = 'edit-' + _makeUUID()
        return editIdempotencyKeyRef.current
    }
    // إعادة تعيين الـ key بعد نجاح العملية (جاهز للطلب الجاي)
    const resetIdempotencyKeys = () => {
        idempotencyKeyRef.current = null
        editIdempotencyKeyRef.current = null
    }

    // Receipt print preview state
    const [receipt, setReceipt]                   = useState(null)
    const [isPrinting, setIsPrinting]             = useState(false)

    // Change/payment popup (shown after completing or closing receipt preview)
    const [changePopup, setChangePopup]           = useState(null)
    const [pendingChangePopup, setPendingChangePopup] = useState(null)
    const changePopupTimeoutRef                   = useRef(null)

    const showChangePopupNow = (lines) => {
        if (!lines || lines.length === 0) return
        if (changePopupTimeoutRef.current) clearTimeout(changePopupTimeoutRef.current)
        setChangePopup(lines)
        changePopupTimeoutRef.current = setTimeout(() => {
            setChangePopup(null)
            setTimeout(() => searchInputRef.current?.focus(), 50)
        }, 10000)
    }

    const closeReceiptAndShowChange = () => {
        setReceipt(null)
        if (pendingChangePopup) {
            showChangePopupNow(pendingChangePopup)
            setPendingChangePopup(null)
        }
    }

    // Notification states
    const [notice, setNotice]                     = useState(null)
    const noticeTimeoutRef                        = useRef(null)
    const [scanFeedback, setScanFeedback]         = useState(null)
    const scanFeedbackTimeoutRef                  = useRef(null)

    const showNotice = (type, text, durationMs = 5000) => {
        if (noticeTimeoutRef.current) clearTimeout(noticeTimeoutRef.current)
        setNotice({ type, text })
        noticeTimeoutRef.current = setTimeout(() => setNotice(null), durationMs)
    }

    const showScanFeedback = (type, text, durationMs = 3500) => {
        if (scanFeedbackTimeoutRef.current) clearTimeout(scanFeedbackTimeoutRef.current)
        setScanFeedback({ type, text })
        scanFeedbackTimeoutRef.current = setTimeout(() => setScanFeedback(null), durationMs)
    }

    // ── Products infinite-scroll ───────────────────────────────────────
    const [isSearching, setIsSearching]           = useState(false)
    const [displayedProducts, setDisplayedProducts] = useState([])
    const [productSearch, setProductSearch]        = useState({ query: '', category_id: '' })
    const loadMoreRef = useRef(null)
    const searchInputRef = useRef(null)
    const searchTimerRef = useRef(null)
    const lastFetchedSearchRef = useRef({ query: '', category_id: '' })

    useEffect(() => {
        if (!paginationData) return
        if (!paginationData.prev_page_url) {
            setDisplayedProducts(paginationData.data || [])
        } else {
            setDisplayedProducts(prev => {
                const existingIds = new Set(prev.map(p => p.id))
                const uniqueNew = (paginationData.data || []).filter(p => !existingIds.has(p.id))
                return [...prev, ...uniqueNew]
            })
        }
    }, [paginationData])

    useEffect(() => {
        if (isSaving) return
        if (
            productSearch.query === lastFetchedSearchRef.current.query &&
            productSearch.category_id === lastFetchedSearchRef.current.category_id
        ) {
            setIsSearching(false)
            return
        }

        setIsSearching(true)
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
        searchTimerRef.current = setTimeout(() => {
            if (isSaving) {
                setIsSearching(false)
                return
            }
            lastFetchedSearchRef.current = {
                query: productSearch.query,
                category_id: productSearch.category_id,
            }
            router.get(window.location.pathname, {
                query: productSearch.query || undefined,
                category_id: productSearch.category_id || undefined,
            }, {
                preserveState: true,
                preserveScroll: true,
                only: ['products'],
                onFinish: () => setIsSearching(false),
            })
        }, 300)
        return () => {
            if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
        }
    }, [productSearch.query, productSearch.category_id, isSaving])

    useEffect(() => {
        if (!paginationData?.next_page_url || isSearching || isSaving) return
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && !isSaving) {
                    router.get(paginationData.next_page_url, {
                        query: productSearch.query || undefined,
                        category_id: productSearch.category_id || undefined,
                    }, {
                        preserveState: true,
                        preserveScroll: true,
                        only: ['products'],
                    })
                }
            },
            { threshold: 0.1 }
        )
        const el = loadMoreRef.current
        if (el) observer.observe(el)
        return () => { if (el) observer.unobserve(el) }
    }, [paginationData?.next_page_url, isSearching, productSearch, isSaving])

    // ── Flash notifications handler ────────────────────────────────────
    useEffect(() => {
        if (flash?.success) {
            setNotice({ type: 'success', text: flash.success })
            const t = setTimeout(() => setNotice(null), 4000)
            return () => clearTimeout(t)
        }
        if (flash?.error) {
            setNotice({ type: 'error', text: flash.error })
            const t = setTimeout(() => setNotice(null), 5000)
            return () => clearTimeout(t)
        }
    }, [flash?.success, flash?.error])

    // Handle resumed cart flash
    useEffect(() => {
        if (flash?.resumed_cart) {
            const resumedItems = flash.resumed_cart.items || []
            const resumedCustomer = flash.resumed_cart.customer || defaultCustomer
            setCart(resumedItems)
            setSelectedCustomer(resumedCustomer)
            try {
                localStorage.setItem('pos_active_cart', JSON.stringify(resumedItems))
            } catch (e) {}
        }
    }, [flash?.resumed_cart])

    // ── Focus search input on mount ──────────────────────────────────────
    useEffect(() => {
        const t = setTimeout(() => searchInputRef.current?.focus(), 200)
        return () => clearTimeout(t)
    }, [])

    // Handle completed order flash (receipt)
    useEffect(() => {
        const order = completed_order || flash?.completed_order
        if (order) {
            setReceipt(order)
            clearCart()
            // Reset idempotency keys بعد نجاح الطلب — جاهز للطلب الجاي
            resetIdempotencyKeys()

            // Build change popup data
            const salesDelta    = parseFloat(order.sales_delta ?? 0)
            const netTotal      = parseFloat(order.net_total || order.total_price || 0)
            const paidAmount    = parseFloat(order.paid_amount || 0)
            const creditUsed    = parseFloat(order.credit_used || 0)
            const paymentType   = order.payment_type || ''

            let popupLines = []

            if (order.is_edit && Math.abs(salesDelta) > 0.001) {
                // This was an order edit — show delta
                if (salesDelta > 0) {
                    popupLines.push({ label: 'مبلغ إضافي مطلوب من العميل', amount: salesDelta, color: '#C0392B', emoji: '💳' })
                } else {
                    popupLines.push({ label: 'مبلغ يُرجع للعميل', amount: Math.abs(salesDelta), color: '#2E5A44', emoji: '↩️' })
                }
            } else if (paymentType === 'كاش') {
                const toPay = netTotal - creditUsed
                popupLines.push({ label: 'المطلوب من العميل (كاش)', amount: toPay, color: '#2E5A44', emoji: '💵' })
                if (creditUsed > 0) {
                    popupLines.push({ label: 'تم خصمه من رصيد دائن سابق', amount: creditUsed, color: '#5C5950', emoji: '💳' })
                }
            } else if (paymentType === 'آجل') {
                if (paidAmount > 0) {
                    popupLines.push({ label: 'المبلغ المدفوع نقداً', amount: paidAmount, color: '#2E5A44', emoji: '💵' })
                }
                const remainingDebt = netTotal - paidAmount
                if (remainingDebt > 0.005) {
                    popupLines.push({ label: 'المتبقي (دين مسجل على العميل)', amount: remainingDebt, color: '#C0392B', emoji: '📋' })
                }
            }

            if (popupLines.length > 0) {
                setPendingChangePopup(popupLines)
            }
        }
    }, [completed_order, flash?.completed_order, defaultCustomer])

    // ── Ref tracking for instant unmount / navigation persistence ──────
    const cartRef = useRef(cart)
    const syncTimeoutRef = useRef(null)
    const abortControllerRef = useRef(null)

    // ── Sync cart to localStorage immediately & to backend with debounce + race protection ──
    useEffect(() => {
        cartRef.current = cart

        if (!edit_order) {
            try {
                if (cart && cart.length > 0) {
                    localStorage.setItem('pos_active_cart', JSON.stringify(cart))
                } else {
                    localStorage.removeItem('pos_active_cart')
                }
            } catch (e) {}
        }

        // Cancel previous pending sync timeout
        if (syncTimeoutRef.current) {
            clearTimeout(syncTimeoutRef.current)
        }

        // Debounce backend sync by 150ms to batch rapid interactions and avoid race conditions
        syncTimeoutRef.current = setTimeout(() => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort()
            }
            abortControllerRef.current = new AbortController()

            const shouldSyncCustomer = (cart && cart.length > 0) || (selectedCustomer && selectedCustomer.id !== defaultCustomer?.id)

            axios.post('/pos/sync-cart', {
                items: cart,
                customer_id: shouldSyncCustomer ? (selectedCustomer?.id || null) : null
            }, {
                signal: abortControllerRef.current.signal
            }).catch(err => {
                if (!axios.isCancel(err) && err.name !== 'CanceledError') {
                    console.error('Failed to sync cart', err)
                }
            })
        }, 150)

        return () => {
            if (syncTimeoutRef.current) {
                clearTimeout(syncTimeoutRef.current)
            }
        }
    }, [cart, selectedCustomer, edit_order])

    // Save immediately before navigating away or unmounting
    useEffect(() => {
        const handleNavigatingAway = () => {
            if (!edit_order && cartRef.current && cartRef.current.length > 0) {
                try {
                    localStorage.setItem('pos_active_cart', JSON.stringify(cartRef.current))
                } catch (e) {}
            }
        }

        window.addEventListener('beforeunload', handleNavigatingAway)
        const unregisterInertia = router.on('start', handleNavigatingAway)

        return () => {
            window.removeEventListener('beforeunload', handleNavigatingAway)
            unregisterInertia()
        }
    }, [edit_order])

    // ── Cart manipulation ──────────────────────────────────────────────
    const addToCart = (product) => {
        if (isSaving || isSavingRef.current) return
        setCart(prev => {
            const existing = prev.find(i => i.id === product.id)
            if (existing) {
                return prev.map(i => i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i)
            }
            return [...prev, { ...product, quantity: 1 }]
        })
        // أرجع الـ focus على حقل البحث فوراً بعد اختيار أي منتج
        setTimeout(() => searchInputRef.current?.focus(), 0)
    }

    // ── Barcode scanner handler (global + search bar + auto exact match) ──
    const autoMatchTimerRef = useRef(null)
    const lastAutoHandledRef = useRef({ code: '', at: 0 })
    const inFlightBarcodeRef = useRef({ code: '', at: 0 })

    const lookupAndAddBarcode = async (rawCode, meta = {}) => {
        if (isSaving || isSavingRef.current || receipt) return

        const code = normalizeBarcode(rawCode)
        const fallbackCode = normalizeBarcode(meta.fallbackCode || rawCode)
        if (!code && !fallbackCode) return

        // Prevent duplicate concurrent lookup when both autoMatch and burst timer fire for the same scan
        if (
            !meta.explicitSubmit &&
            inFlightBarcodeRef.current.code === code &&
            Date.now() - inFlightBarcodeRef.current.at < 500
        ) {
            return
        }
        inFlightBarcodeRef.current = { code, at: Date.now() }

        // Stop any pending search debounce so the scan doesn't trigger a redundant Inertia reload
        if (searchTimerRef.current) {
            clearTimeout(searchTimerRef.current)
            searchTimerRef.current = null
            setIsSearching(false)
        }
        if (autoMatchTimerRef.current) {
            clearTimeout(autoMatchTimerRef.current)
            autoMatchTimerRef.current = null
        }

        // Dismiss payment popup automatically if scanning the next customer's item
        if (changePopup) {
            if (changePopupTimeoutRef.current) clearTimeout(changePopupTimeoutRef.current)
            setChangePopup(null)
        }

        if (meta.fromSearchInput && meta.isScannerBurst) {
            setProductSearch(prev => (prev.query ? { ...prev, query: '' } : prev))
        }

        try {
            const res = await axios.get('/pos/barcode', {
                headers: {
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
                params: {
                    code,
                    fallback_code: fallbackCode && fallbackCode !== code ? fallbackCode : undefined,
                },
            })

            if (res.data?.found && res.data?.product) {
                lastAutoHandledRef.current = { code, at: Date.now() }
                addToCart(res.data.product)
                setProductSearch(prev => (prev.query ? { ...prev, query: '' } : prev))
                playScanBeep('success')
                const msg = `تمت إضافة "${res.data.product.name}" (${res.data.product.barcode || code})`
                showNotice('success', msg, 2500)
                showScanFeedback('success', msg, 3000)
            }
        } catch (err) {
            const status = err?.response?.status
            if (meta.silentOnMiss && status === 404) return

            if (!status || (status !== 404 && status !== 422)) {
                console.error('POS barcode lookup error:', err)
                const serverErr = status
                    ? `تعذر التحقق من الباركود (${status})`
                    : `تعذر الاتصال بالخادم للتحقق من الباركود`
                playScanBeep('error')
                showNotice('error', serverErr, 4500)
                showScanFeedback('error', serverErr, 4500)
                return
            }

            const looksLikeCode = /^[A-Za-z0-9\-_.:/\[\]]{4,}$/.test(code) || /^\d{4,}$/.test(code)
            if (meta.isScannerBurst || !meta.fromSearchInput || looksLikeCode) {
                if (meta.fromSearchInput && (meta.isScannerBurst || looksLikeCode)) {
                    setProductSearch(prev => (prev.query ? { ...prev, query: '' } : prev))
                }
                playScanBeep('error')
                const errMsg = `لا يوجد منتج بالباركود: ${code}`
                showNotice('error', errMsg, 4500)
                showScanFeedback('error', errMsg, 4500)
                setTimeout(() => searchInputRef.current?.focus(), 0)
            }
        }
    }

    useBarcodeScanner({
        enabled: !isSaving && !receipt,
        searchInputRef,
        onScan: lookupAndAddBarcode,
    })

    // Auto-detect exact barcode entered into search input (handles paste, IME, Alt+Numpad, or scanners without Enter)
    useEffect(() => {
        if (isSaving || receipt) return
        const code = normalizeBarcode(productSearch.query)
        if (!code || code.length < 4) return

        // Avoid double-adding right after keydown scan already handled this code
        if (
            lastAutoHandledRef.current.code === code &&
            Date.now() - lastAutoHandledRef.current.at < 600
        ) {
            return
        }

        const localExact = displayedProducts.find(p => normalizeBarcode(p.barcode) === code)
        if (localExact && code.length >= 6) {
            lastAutoHandledRef.current = { code, at: Date.now() }
            if (searchTimerRef.current) {
                clearTimeout(searchTimerRef.current)
                searchTimerRef.current = null
                setIsSearching(false)
            }
            addToCart(localExact)
            setProductSearch(prev => (prev.query ? { ...prev, query: '' } : prev))
            playScanBeep('success')
            const msg = `تمت إضافة "${localExact.name}" (${localExact.barcode || code})`
            showNotice('success', msg, 2500)
            showScanFeedback('success', msg, 3000)
            return
        }

        if (code.length < 6) return

        if (autoMatchTimerRef.current) clearTimeout(autoMatchTimerRef.current)
        autoMatchTimerRef.current = setTimeout(() => {
            lookupAndAddBarcode(code, {
                fromSearchInput: true,
                isScannerBurst: false,
                silentOnMiss: true,
            })
        }, 160)

        return () => {
            if (autoMatchTimerRef.current) clearTimeout(autoMatchTimerRef.current)
        }
    }, [productSearch.query, displayedProducts, isSaving, receipt])

    const increment = (id) => {
        setCart(prev => prev.map(i => {
            if (i.id === id) {
                return { ...i, quantity: i.quantity + 1 }
            }
            return i
        }))
    }

    const decrement = (id) => setCart(prev => {
        const item = prev.find(i => i.id === id)
        if (item && item.quantity <= 1) {
            return prev.filter(i => i.id !== id)
        }
        return prev.map(i => i.id === id ? { ...i, quantity: i.quantity - 1 } : i)
    })
    const changeQuantity = (id, newQty) => {
        if (newQty <= 0) {
            setCart(prev => prev.filter(i => i.id !== id))
            return
        }
        setCart(prev => prev.map(i => {
            if (i.id === id) {
                return { ...i, quantity: newQty }
            }
            return i
        }))
    }
    const remove    = (id) => setCart(prev => prev.filter(i => i.id !== id))
    const changePrice = (id, newPrice) => {
        const currentCart = cartRef.current?.length ? cartRef.current : cart
        const targetItem = currentCart.find(i => i.id === id)
        const catalogProduct = displayedProducts.find(p => p.id === id) || paginationData?.data?.find(p => p.id === id)
        const costPrice = parseFloat(targetItem?.cost_price ?? catalogProduct?.cost_price ?? 0)

        const prevPrice = parseFloat(targetItem?.price ?? 0)
        if (targetItem && newPrice !== prevPrice && costPrice > 0 && newPrice < costPrice) {
            showNotice(
                'warning',
                `تنبيه: السعر المدخل (${newPrice.toFixed(2)} ج) للمنتج "${targetItem.name}" أقل من سعر التكلفة (${costPrice.toFixed(2)} ج)`,
                6000
            )
        }

        setCart(prev => prev.map(i => i.id === id ? { ...i, price: newPrice } : i))
    }
    const clearCart = ()   => {
        setCart([])
        setSelectedCustomer(defaultCustomer)
        setOrderDate('')
        try {
            localStorage.removeItem('pos_active_cart')
        } catch (e) {}
    }

    // ── Complete order (creates order, reduces stock) ─────────────────
    const handleCompleteOrder = (customer, paymentType = 'كاش', paidAmount = 0, selectedOrderDate = null) => {
        // ── GUARD: منع أي تكرار بأي شكل ──
        if (cart.length === 0 || isSaving || isSavingRef.current) return
        isSavingRef.current = true  // synchronous lock فوري قبل أي async
        setIsSaving(true)

        const total = cart.reduce((s, i) => s + i.price * i.quantity, 0)

        // إنشاء idempotency key جديد لكل طلب جديد (مش تعديل)
        const ikey = edit_order ? null : generateIdempotencyKey()
        // إنشاء edit idempotency key ثابت لنفس التعديل (مش بيتغير لو ضغط مرتين)
        const editKey = edit_order ? generateEditIdempotencyKey() : null

        // ── حفظ البيانات قبل ما نمسح السلة ──
        const submitData = {
            customer_id: customer.id,
            items: cart.map(item => ({
                id: item.id,
                quantity: item.quantity,
                price: item.price
            })),
            total_price: parseFloat(total.toFixed(2)),
            payment_type: paymentType,
            paid_amount: paymentType === 'آجل' ? paidAmount : 0,
            created_at: selectedOrderDate || orderDate || null,
            idempotency_key: ikey,
            edit_idempotency_key: editKey,
        }

        const isEdit = !!edit_order
        const endpoint = isEdit ? `/pos/update-order/${edit_order.id}` : '/pos/complete-order';

        // ── مسح السلة فوراً قبل الإرسال — حتى لو حصل أي re-render مش هيلاقي حاجة ──
        setCart([])
        cartRef.current = [] // مسح الـ ref فوراً عشان handleNavigatingAway ما يرجعش يخزن في localStorage
        try {
            localStorage.removeItem('pos_active_cart')
        } catch (e) {}

        router.post(endpoint, submitData, {
            preserveState: true,
            preserveScroll: true,
            onSuccess: (page) => {
                const completedOrder = page?.props?.completed_order || page?.props?.flash?.completed_order
                if (completedOrder) {
                    setReceipt(completedOrder)
                }
                clearCart()
                resetIdempotencyKeys()
            },
            onFinish: () => {
                isSavingRef.current = false
                setIsSaving(false)
            },
            onError: () => {
                // عند الخطأ: نعيد تعيين الـ keys عشان المستخدم يقدر يحاول تاني
                resetIdempotencyKeys()
                isSavingRef.current = false
                setIsSaving(false)
            },
        })
    }

    const cartItemCount = cart.reduce((s, i) => s + i.quantity, 0)

    // ── Draft print: prints cart without saving to database ──
    const handlePrintDraft = async () => {
        if (cart.length === 0 || isPrinting) return;
        setIsPrinting(true);
        
        try {
            const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
            const orderLike = {
                id: 'مسودة',
                order_number: 'مسودة',
                date: new Date().toLocaleString('ar-EG'),
                customer: selectedCustomer?.name || 'عميل نقدي',
                customer_name: selectedCustomer?.name || 'عميل نقدي',
                customer_address: selectedCustomer?.address || '—',
                customer_phone: selectedCustomer?.phone || '—',
                products: cart,
                items: cart,
                total: total,
                total_price: total,
                discount: 0,
                net_total: total,
                payment_type: 'مسودة',
                paid_amount: 0,
                previous_balance: selectedCustomer ? selectedCustomer.balance : 0,
                credit_used: 0,
            };
            
            const html = buildPrintHTML(orderLike, appSettings || {});
            await printA5(html);
        } finally {
            setIsPrinting(false);
            closeReceiptAndShowChange();
        }
    };

    // ── Direct print: uses NativePHP System::print for A5 page size ──
    const handleDirectPrint = async () => {
        if (!receipt || isPrinting) return;
        setIsPrinting(true);
        try {
            // Build order-like object from receipt for buildPrintHTML
            const orderLike = {
                id: receipt.order_number,
                order_number: receipt.order_number,
                date: receipt.date,
                customer: receipt.customer_name,
                customer_name: receipt.customer_name,
                customer_address: receipt.customer_address,
                customer_phone: receipt.customer_phone,
                products: receipt.items,
                items: receipt.items,
                total: receipt.total_price,
                total_price: receipt.total_price,
                discount: receipt.discount,
                net_total: receipt.net_total,
                payment_type: receipt.payment_type,
                paid_amount: receipt.paid_amount,
                previous_balance: receipt.previous_balance,
                credit_used: receipt.credit_used,
            };
            const html = buildPrintHTML(orderLike, appSettings || {});
            await printA5(html);
        } finally {
            setIsPrinting(false);
            closeReceiptAndShowChange();
        }
    }

    return (
        <div className="h-screen flex flex-col overflow-hidden text-right" style={{ backgroundColor: '#FAF9F6' }} dir="rtl">
            <style dangerouslySetInnerHTML={{__html: `
                @page { size: ${appSettings?.receipt_paper_size === '80mm' ? '80mm 200mm' : (appSettings?.receipt_paper_size === 'A4' ? '210mm 297mm' : '148mm 210mm')}; margin: ${appSettings?.receipt_paper_size === '80mm' ? '2mm 4mm' : (appSettings?.receipt_paper_size === 'A4' ? '14mm' : '12mm')}; }
                @media print {
                    body * {
                        visibility: hidden;
                    }
                    #print-receipt-area, #print-receipt-area * {
                        visibility: visible;
                    }
                    #print-receipt-area {
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 100%;
                        background: white !important;
                        box-shadow: none !important;
                        border: none !important;
                        padding: 0 !important;
                    }
                    .no-print {
                        display: none !important;
                    }
                }
            `}} />

            {/* ── Header ── */}
            <header className="flex flex-col bg-white border-b border-[#EAE8E2] flex-shrink-0">
                {/* Top bar */}
                <div className="flex items-center gap-3 px-4 sm:px-5 py-2 border-b border-[#F0EDE8]">
                    {/* Back button + title */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                            onClick={() => router.visit('/')}
                            className="p-1.5 rounded-lg hover:bg-[#FAF9F6] transition-colors border border-[#EAE8E2]"
                        >
                            <ArrowLeft className="w-4 h-4 text-[#5C5950]" />
                        </button>
                        <h1 className="text-sm font-bold text-[#1A2D23] font-serif whitespace-nowrap">شاشة المبيعات</h1>
                    </div>

                    {/* Order Date Picker in the center of top header */}
                    <div className="flex-1 flex items-center justify-center px-2 min-w-0">
                        <div className="flex items-center gap-1.5 bg-[#FAF9F6] border border-[#E2E0DA] rounded-lg px-2 py-1">
                            <Calendar className="w-3.5 h-3.5 text-[#2E5A44] flex-shrink-0" title="تاريخ الفاتورة (اختياري)" />
                            <input
                                type="datetime-local"
                                value={orderDate}
                                onChange={e => setOrderDate(e.target.value)}
                                title="اختر تاريخ الفاتورة إذا كان قديماً"
                                className="text-xs bg-transparent focus:outline-none text-[#1A2D23] font-semibold"
                            />
                            {orderDate && (
                                <button
                                    type="button"
                                    onClick={() => setOrderDate('')}
                                    className="p-0.5 rounded hover:bg-[#EAE8E2] text-[#9A978F] hover:text-[#C0392B]"
                                    title="إرجاع للوقت الحالي"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* View All Orders Button */}
                    <button
                        onClick={handleGoToOrders}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAE8E2] bg-white hover:bg-[#FAF9F6] text-xs font-bold text-[#1A2D23] transition-colors shadow-sm flex-shrink-0"
                        title="فتح صفحة جميع الطلبات"
                    >
                        <FileText className="w-3.5 h-3.5 text-[#2E5A44]" />
                        <span>كل الطلبات</span>
                    </button>

                    {/* Toast Notification */}
                    {notice && (
                        <div
                            title={notice.text}
                            className={`hidden md:flex flex-shrink-0 items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold shadow-sm max-w-md ${
                            notice.type === 'success'
                                ? 'bg-[#EAF6EE] border-[#B7E1C5] text-[#2E5A44]'
                                : notice.type === 'warning'
                                ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
                                : 'bg-[#FDEEEC] border-[#F5C2C0] text-[#C0392B]'
                        }`}>
                            {notice.type === 'success' ? <Check className="w-3.5 h-3.5 flex-shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />}
                            <span className="truncate">{notice.text}</span>
                        </div>
                    )}

                    {/* Mobile cart toggle */}
                    <button
                        onClick={() => setShowCart(!showCart)}
                        className="lg:hidden flex-shrink-0 relative p-2 rounded-lg bg-[#D5E6DC] text-[#2E5A44] border border-[#ADCBBB]"
                    >
                        <span className="text-xs font-bold">السلة</span>
                        {cartItemCount > 0 && (
                            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#2E5A44] text-white text-[9px] font-bold flex items-center justify-center">
                                {cartItemCount}
                        </span>
                    )}
                </button>
            </div>

                {/* ── Orders strip ── */}
                {orders.length > 0 && (
                    <div className="flex items-center gap-2 px-3 py-1.5 border-t border-[#F0EDE8] bg-[#FAFAF8]" dir="rtl">
                        {/* Prev */}
                        <button
                            onClick={() => setOrdersOffset(o => Math.max(0, o - ORDERS_PAGE_SIZE))}
                            disabled={ordersOffset === 0}
                            className="flex-shrink-0 p-1.5 rounded-lg border border-[#EAE8E2] bg-white hover:bg-[#EEF4F1] disabled:opacity-25 transition-colors shadow-xs"
                            title="الطلبات السابقة"
                        >
                            <ChevronRight className="w-4 h-4 text-[#5C5950]" />
                        </button>

                        {/* Orders slice filling full width */}
                        <div className="grid grid-cols-5 gap-2 flex-1 min-w-0">
                            {orders.slice(ordersOffset, ordersOffset + ORDERS_PAGE_SIZE).map(order => (
                                <button
                                    key={order.id}
                                    onClick={() => handleAutoSaveAndEdit(order)}
                                    disabled={isSaving || edit_order?.id === order.id}
                                    title={order.has_returns ? `الطلب #${order.id} يحتوي على مرتجع سابق (لا يمكن تعديله)` : `${order.customer} — ${order.total.toFixed(2)} ج — ${order.created_at}`}
                                    className={`flex items-center justify-between gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-95 disabled:opacity-60 min-w-0 overflow-hidden ${
                                        order.has_returns
                                            ? 'bg-[#FFF9F5] border-[#F2D7C7] text-[#9A6B50] hover:bg-[#FEEFE6]'
                                            : edit_order?.id === order.id
                                            ? 'bg-[#D5E6DC] border-[#2E5A44] text-[#2E5A44] shadow-xs ring-1 ring-[#2E5A44]'
                                            : 'bg-white border-[#EAE8E2] text-[#1A2D23] hover:bg-[#EEF4F1] hover:border-[#ADCBBB] shadow-xs'
                                    }`}
                                >
                                    <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                                        <span className="text-[#9A978F] font-semibold text-[11px]">#</span>
                                        <span className="font-black text-xs text-[#1A2D23]">{order.id}</span>
                                        {order.has_returns && (
                                            <span className="text-[9px] bg-[#FDEEEC] text-[#C0392B] px-1 py-0.5 rounded border border-[#F5C2C0] whitespace-nowrap">مرتجع</span>
                                        )}
                                        <span className="text-[#5C5950] font-normal text-[11px] truncate">{order.customer}</span>
                                    </div>
                                    <span className="text-[#2E5A44] font-black text-xs whitespace-nowrap flex-shrink-0 mr-1">{order.total.toFixed(0)} ج</span>
                                </button>
                            ))}
                        </div>

                        {/* Next */}
                        <button
                            onClick={() => setOrdersOffset(o => Math.min(orders.length - ORDERS_PAGE_SIZE, o + ORDERS_PAGE_SIZE))}
                            disabled={ordersOffset + ORDERS_PAGE_SIZE >= orders.length}
                            className="flex-shrink-0 p-1.5 rounded-lg border border-[#EAE8E2] bg-white hover:bg-[#EEF4F1] disabled:opacity-25 transition-colors shadow-xs"
                            title="الطلبات التالية"
                        >
                            <ChevronLeft className="w-4 h-4 text-[#5C5950]" />
                        </button>
                    </div>
                )}
            </header>

            {/* Mobile notification fallback */}
            {notice && (
                <div className={`md:hidden flex items-center gap-2 p-3 border-b text-xs font-bold ${
                    notice.type === 'success'
                        ? 'bg-[#EAF6EE] border-[#B7E1C5] text-[#2E5A44]'
                        : notice.type === 'warning'
                        ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
                        : 'bg-[#FDEEEC] border-[#F5C2C0] text-[#C0392B]'
                }`}>
                    {notice.text}
                </div>
            )}

            {/* ── Main Workspace ── */}
            <div className="flex-1 flex overflow-hidden">

                {/* COLUMN 1: Products Catalogue — 1/3 width */}
                <div className={`flex flex-col overflow-hidden border-l border-[#EAE8E2] bg-[#FAF9F6] ${showCart ? 'hidden lg:flex' : 'flex'}`}
                    style={{ width: '33%', minWidth: '240px', flexShrink: 0 }}>

                    {/* Search + Category Filter */}
                    <div className="px-3 py-2.5 space-y-2 bg-white border-b border-[#EAE8E2] flex-shrink-0">
                        <SearchInput
                            placeholder="ابحث بالاسم أو امسح الباركود..."
                            value={productSearch.query}
                            onChange={(e) => setProductSearch({ ...productSearch, query: e.target.value })}
                            ref={searchInputRef}
                        />
                        {scanFeedback && (
                            <div
                                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold ${
                                    scanFeedback.type === 'success'
                                        ? 'bg-[#EAF6EE] border-[#B7E1C5] text-[#2E5A44]'
                                        : 'bg-[#FDEEEC] border-[#F5C2C0] text-[#C0392B]'
                                }`}
                            >
                                {scanFeedback.type === 'success'
                                    ? <Check className="w-3.5 h-3.5 flex-shrink-0" />
                                    : <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                                }
                                <span className="truncate">{scanFeedback.text}</span>
                            </div>
                        )}
                        <CategoryFilter
                            categories={categories}
                            selected={productSearch.category_id}
                            onChange={(categoryId) => setProductSearch({
                                ...productSearch,
                                category_id: categoryId === 'all' ? '' : categoryId,
                            })}
                        />
                    </div>

                    {/* Products Grid — 3 columns compact */}
                    <div className="flex-1 overflow-y-auto px-2 py-1.5">
                        {displayedProducts.length === 0 ? (
                            <div className="h-full flex items-center justify-center">
                                <p className="text-xs text-[#9A978F] font-semibold text-center">لا توجد منتجات</p>
                            </div>
                        ) : (
                            <>
                                <div className="flex flex-col gap-1">
                                    {displayedProducts.map((product) => (
                                        <POSProductCard
                                            key={product.id}
                                            product={product}
                                            onAdd={addToCart}
                                        />
                                    ))}
                                </div>
                                <div ref={loadMoreRef} className="py-4 flex justify-center">
                                    {isSearching && (
                                        <span className="flex items-center gap-1.5 text-[10px] text-[#9A978F] animate-pulse">
                                            <RefreshCw className="w-3 h-3 animate-spin" />
                                            تحميل...
                                        </span>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* COLUMN 2: Active Cart — 2/3 width */}
                <div className={`flex-1 flex-col border-r border-[#EAE8E2] bg-white ${showCart ? 'flex' : 'hidden lg:flex'} overflow-hidden`}>
                    <div className="lg:hidden p-2 border-b border-[#EAE8E2] bg-[#FAF9F6]">
                        <button
                            onClick={() => setShowCart(false)}
                            className="flex items-center gap-1.5 text-xs font-bold text-[#5C5950] hover:text-[#1A2D23]"
                        >
                            <Minimize2 className="w-3.5 h-3.5" />
                            العودة للمنتجات
                        </button>
                    </div>
                    <div className="flex-1 overflow-hidden">
                        <Cart
                            items={cart}
                            onIncrement={increment}
                            onDecrement={decrement}
                            onQuantityChange={changeQuantity}
                            onRemove={remove}
                            onPriceChange={changePrice}
                            onClear={clearCart}
                            onCompleteOrder={handleCompleteOrder}
                            onPrintDraft={handlePrintDraft}
                            isPrinting={isPrinting}
                            customers={customers}
                            selectedCustomer={selectedCustomer}
                            setSelectedCustomer={setSelectedCustomer}
                            isSaving={isSaving}
                            edit_order={edit_order}
                            orderDate={orderDate}
                        />
                    </div>
                </div>
            </div>

            {/* ── Saving / Switching Order Overlay (Race Condition Guard) ── */}
            {isSaving && (
                <div className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-3 bg-white/70 backdrop-blur-[2px]" dir="rtl">
                    <div className="w-10 h-10 border-4 border-[#2E5A44] border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-bold text-[#1A2D23] bg-white px-4 py-2 rounded-xl shadow-md border border-[#EAE8E2]">
                        جاري معالجة الطلب وتحميل البيانات...
                    </span>
                </div>
            )}

            {/* ── Change / Payment Popup (10s auto-dismiss) ── */}
            {changePopup && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-8 flex flex-col items-center gap-5 animate-[zoomIn_0.2s_ease-out]" dir="rtl">
                        <div className="text-2xl font-black text-[#1A2D23] mb-1">تفاصيل الدفع</div>
                        {changePopup.map((line, i) => (
                            <div key={i} className="w-full text-center rounded-2xl py-5 px-4" style={{ backgroundColor: line.color === '#2E5A44' ? '#EAF6EE' : '#FDEEEC', border: `2px solid ${line.color}` }}>
                                <div className="text-4xl mb-2">{line.emoji}</div>
                                <div className="text-sm font-bold mb-1" style={{ color: line.color }}>{line.label}</div>
                                {line.amount !== null ? (
                                    <div className="text-5xl font-black" style={{ color: line.color }}>
                                        {line.amount.toFixed(2)} <span className="text-2xl">ج.م</span>
                                    </div>
                                ) : (
                                    <div className="text-3xl font-black" style={{ color: line.color }}>✓</div>
                                )}
                            </div>
                        ))}
                        <button
                            onClick={() => {
                                if (changePopupTimeoutRef.current) clearTimeout(changePopupTimeoutRef.current);
                                setChangePopup(null);
                                setTimeout(() => searchInputRef.current?.focus(), 50);
                            }}
                            className="w-full py-3 rounded-xl font-bold text-sm text-white transition-all hover:opacity-90 cursor-pointer shadow-md active:scale-95"
                            style={{ backgroundColor: '#2E5A44' }}
                        >
                            إغلاق
                        </button>
                        <p className="text-xs text-[#9A978F]">سيُغلق تلقائياً خلال 10 ثواني</p>
                    </div>
                </div>
            )}

            {/* ── Receipt Print Modal with Blurred Background ── */}
            {receipt && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#1A2D23]/40 backdrop-blur-md p-4 overflow-y-auto">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col animate-[zoomIn_0.2s_ease-out]">

                        {/* Header controls (No print) */}
                        <div className="no-print flex items-center justify-between px-6 py-4 bg-[#FAF9F6] border-b border-[#EAE8E2]">
                            <h3 className="text-base font-bold text-[#1A2D23]">معاينة وتفاصيل الفاتورة</h3>
                            <button
                                onClick={closeReceiptAndShowChange}
                                className="p-1.5 rounded-lg hover:bg-[#EAE8E2] text-[#9A978F] transition-colors cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Printable Area */}
                        <div className="p-8 overflow-y-auto max-h-[70vh] flex-1 text-[#111]" id="print-receipt-area" style={{ fontFamily: "Arial, sans-serif" }}>

                            {/* Header Section */}
                            {(appSettings?.receipt_banner ?? 'معرض الباشا') && (
                                <div className="text-center font-black text-lg mb-2 text-[#1A2D23] tracking-wide">
                                    {appSettings?.receipt_banner ?? 'معرض الباشا'}
                                </div>
                            )}
                            <div className="flex justify-between items-start pb-4 mb-4 border-b-2 border-[#1A2D23] text-right">
                                <div className="space-y-1">
                                    <h2 className="text-xl font-bold text-[#1A2D23]">
                                        {appSettings?.receipt_name || 'فاتورة طلب'}
                                    </h2>
                                    <p className="text-xs text-[#555]">فاتورة بيع</p>
                                    <div className="text-xs space-y-1 mt-2 text-[#333]">
                                        <div><strong>رقم الفاتورة:</strong> {receipt.order_number || receipt.id}</div>
                                        <div><strong>التاريخ:</strong> {receipt.date}</div>
                                        <div className="flex items-center gap-1 flex-wrap text-sm sm:text-base font-bold text-[#111]">
                                            <strong>العميل:</strong>
                                            <span className="text-base sm:text-lg font-extrabold">{receipt.customer_name}</span>
                                            {parseFloat(receipt.previous_balance || 0) !== 0 && (
                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                                    parseFloat(receipt.previous_balance || 0) > 0 ? 'bg-[#FDEEEC] text-[#C0392B]' : 'bg-[#EAF6EE] text-[#2E5A44]'
                                                }`}>
                                                    (رصيد سابق: {parseFloat(receipt.previous_balance || 0) > 0 ? `${parseFloat(receipt.previous_balance).toFixed(2)} ج.م` : `${Math.abs(parseFloat(receipt.previous_balance)).toFixed(2)} - ج.م`})
                                                </span>
                                            )}
                                        </div>
                                        {receipt.customer_address && receipt.customer_address !== '—' && (
                                            <div><strong>العنوان:</strong> {receipt.customer_address}</div>
                                        )}
                                        {(receipt.customer_phone || receipt.customer_phone_number || receipt.phone) && (
                                            <div><strong>هاتف العميل:</strong> {receipt.customer_phone || receipt.customer_phone_number || receipt.phone}</div>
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
                                        <div className="w-14 h-14 rounded-full flex items-center justify-center text-white font-black text-xl mb-2 shadow"
                                            style={{ background: 'linear-gradient(135deg, #559476, #2E5A44)' }}>
                                            {(appSettings?.receipt_name || 'م').charAt(0).toUpperCase()}
                                        </div>
                                    )}
                                    {(appSettings?.phone1 || appSettings?.phone2) && (
                                        <div className="text-xs text-[#333] font-bold text-right leading-relaxed">
                                            📞 {[appSettings.phone1, appSettings.phone2].filter(Boolean).join('\n📞 ')}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Items Table */}
                            <table className="w-full text-sm border-collapse mb-4">
                                <thead>
                                    <tr className="bg-[#f5f5f5] border-b-2 border-[#ccc]">
                                        <th className="py-2 px-1 text-center font-bold text-[#333]">رقم المنتج</th>
                                        <th className="py-2 px-1 text-right font-bold text-[#333]">المنتج</th>
                                        <th className="py-2 px-1 text-center font-bold text-[#333]">الكمية</th>
                                        <th className="py-2 px-1 text-center font-bold text-[#333]">السعر</th>
                                        <th className="py-2 px-1 text-center font-bold text-[#333]">الإجمالي</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {receipt.items.map((item, idx) => (
                                        <tr key={idx} className="border-b border-[#eee]">
                                            <td className="py-2 px-1 text-center font-bold text-[15px] text-[#111]">{idx + 1}</td>
                                            <td className="py-2 px-1 text-right font-bold text-[15px] text-[#111]">{item.name}</td>
                                            <td className="py-2 px-1 text-center font-bold text-[15px] text-[#111]">
                                                {item.quantity}{item.unit ? ' ' + item.unit : ''}
                                                {parseInt(item.number_of_items_in_unit || 0) > 1 && (
                                                    <div className="text-[10px] text-[#777]">
                                                        ({parseInt(item.number_of_items_in_unit) * item.quantity} قطعة)
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-2 px-2 text-center font-bold text-[15px] text-[#111] border border-[#111]">
                                                {parseFloat(item.price).toFixed(2)}
                                            </td>
                                            <td className="py-2 px-2 text-center font-bold text-[15px] text-[#111] border border-[#111]">
                                                {parseFloat(item.total_price).toFixed(2)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>



                            {/* Payment Type */}
                            {receipt.payment_type && (
                                <div className="py-2 border-t border-dashed border-[#ccc] text-sm text-right mb-2 flex justify-between items-center">
                                    <span className="text-[#555]">نوع الدفع</span>
                                    <span className={`font-bold text-sm px-3 py-1 rounded-lg ${
                                        receipt.payment_type === 'آجل'
                                            ? 'bg-[#FDEEEC] text-[#C0392B] border border-[#F5C2C0]'
                                            : 'bg-[#EAF6EE] text-[#2E5A44] border border-[#B7E1C5]'
                                    }`}>{receipt.payment_type}</span>
                                </div>
                            )}

                            {/* Summary / Totals */}
                            <div className="border-t-2 border-[#111] pt-3 text-sm space-y-2">
                                <div className="flex justify-between font-black text-xl sm:text-2xl">
                                    <span className="text-[#1A2D23] font-black">الإجمالي</span>
                                    <span className="text-[#2E5A44] font-black text-xl sm:text-2xl">{parseFloat(receipt.net_total || receipt.total_price || 0).toFixed(2)} ج.م</span>
                                </div>
                            </div>

                            {/* Footer Note */}
                            <div className="mt-8 text-center text-xs text-[#777] border-t border-dashed border-[#ccc] pt-4">
                                شكراً لتعاملكم معنا
                            </div>
                        </div>

                        {/* Actions (No print) */}
                        <div className="no-print px-6 py-4 bg-[#FAF9F6] border-t border-[#EAE8E2] flex gap-3">
                            <button
                                onClick={() => handleDirectPrint()}
                                disabled={isPrinting}
                                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm bg-[#2E5A44] hover:bg-[#234533] text-white transition-all shadow-md active:scale-95 disabled:opacity-60"
                            >
                                {isPrinting ? (
                                    <>
                                        <RefreshCw className="w-4 h-4 animate-spin" />
                                        جاري الطباعة...
                                    </>
                                ) : (
                                    <>
                                        <Printer className="w-4 h-4" />
                                        طباعة الفاتورة
                                    </>
                                )}
                            </button>
                            <button
                                onClick={closeReceiptAndShowChange}
                                disabled={isPrinting}
                                className="flex-1 py-3 rounded-xl font-bold text-sm bg-white border border-[#D6D4CE] text-[#5C5950] hover:bg-[#EAE8E2] transition-all active:scale-95 disabled:opacity-60"
                            >
                                إغلاق
                            </button>
                        </div>

                    </div>
                </div>
            )}
        </div>
    )
}