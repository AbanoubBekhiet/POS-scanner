import { useState, useEffect, useRef, useCallback } from 'react'
import { router, usePage, Link, useForm } from '@inertiajs/react'
import AppLayout from '../../shared/layouts/AppLayout'
import {
    ArrowRight, ArrowDownCircle, ArrowUpCircle, Wallet, Receipt,
    User, Phone, Store, MapPin, X, Check, AlertCircle
} from 'lucide-react'

export default function AccountDetails({ customer, transactions = { data: [], current_page: 1, next_page: null }, balance = 0, total_debts = 0, total_payments = 0 }) {
    const { flash } = usePage().props
    const [alert, setAlert] = useState(null)

    useEffect(() => {
        if (flash?.success) {
            setAlert({ type: 'success', message: flash.success })
            const t = setTimeout(() => setAlert(null), 4000)
            return () => clearTimeout(t)
        } else if (flash?.error) {
            setAlert({ type: 'error', message: flash.error })
            const t = setTimeout(() => setAlert(null), 6000)
            return () => clearTimeout(t)
        }
    }, [flash])

    // Transaction forms
    const [showPaymentForm, setShowPaymentForm] = useState(false)
    const [showDebtForm, setShowDebtForm] = useState(false)

    const paymentForm = useForm({ amount: '', description: '' })
    const debtForm = useForm({ amount: '', description: '' })

    // Infinite scroll states
    const [loadedTransactions, setLoadedTransactions] = useState(transactions.data || [])
    const [nextPage, setNextPage] = useState(transactions.next_page)
    const [isLoadingMore, setIsLoadingMore] = useState(false)
    const loadMoreRef = useRef(null)

    useEffect(() => {
        if (transactions.current_page === 1) {
            setLoadedTransactions(transactions.data || [])
        } else {
            setLoadedTransactions(prev => {
                const existingIds = new Set(prev.map(t => t.id))
                const newItems = (transactions.data || []).filter(t => !existingIds.has(t.id))
                return [...prev, ...newItems]
            })
        }
        setNextPage(transactions.next_page)
        setIsLoadingMore(false)
    }, [transactions])

    const loadMore = useCallback(() => {
        if (!nextPage || isLoadingMore) return
        setIsLoadingMore(true)
        router.get(`/customers/${customer.id}/account`, { page: nextPage }, {
            preserveState: true,
            preserveScroll: true,
            only: ['transactions'],
        })
    }, [nextPage, isLoadingMore, customer.id])

    useEffect(() => {
        if (!nextPage || isLoadingMore) return
        const observer = new IntersectionObserver(
            (entries) => { if (entries[0].isIntersecting) loadMore() },
            { threshold: 0.1 }
        )
        if (loadMoreRef.current) observer.observe(loadMoreRef.current)
        return () => { if (loadMoreRef.current) observer.unobserve(loadMoreRef.current) }
    }, [nextPage, isLoadingMore, loadMore])

    const handlePayment = (e) => {
        e.preventDefault()
        const amt = parseFloat(paymentForm.data.amount)
        if (!amt || amt <= 0) return

        router.post(`/customers/${customer.id}/transaction`, {
            amount: -amt,  // negative = payment
            description: paymentForm.data.description || null,
        }, {
            onSuccess: () => {
                setShowPaymentForm(false)
                paymentForm.reset()
            }
        })
    }

    const handleDebt = (e) => {
        e.preventDefault()
        const amt = parseFloat(debtForm.data.amount)
        if (!amt || amt <= 0) return

        router.post(`/customers/${customer.id}/transaction`, {
            amount: amt,  // positive = debt
            description: debtForm.data.description || null,
        }, {
            onSuccess: () => {
                setShowDebtForm(false)
                debtForm.reset()
            }
        })
    }

    return (
        <AppLayout title={`حساب ${customer.name}`} subtitle="سجل المعاملات والمديونيات">
            <div className="space-y-5" dir="rtl">

                {/* Alert */}
                {alert && (
                    <div
                        className="p-4 rounded-xl text-sm font-semibold text-center border transition-all animate-fade-in relative flex items-center justify-between gap-4"
                        style={{
                            backgroundColor: alert.type === 'success' ? '#EBF5EF' : '#FDEEEC',
                            borderColor: alert.type === 'success' ? '#ADCBBB' : '#E8A09A',
                            color: alert.type === 'success' ? '#2E5A44' : '#922B21'
                        }}
                    >
                        <span className="flex items-center gap-2">
                            {alert.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                            {alert.message}
                        </span>
                        <button onClick={() => setAlert(null)} className="opacity-70 hover:opacity-100">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {/* Back Button */}
                <Link
                    href="/customers-accounts"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-[#2E5A44] bg-white border border-[#EAE8E2] hover:bg-[#EEF4F1] transition-all active:scale-95"
                >
                    <ArrowRight className="w-4 h-4" />
                    رجوع لحسابات العملاء
                </Link>

                {/* Customer Info + Balance Summary */}
                <div className="bg-white rounded-2xl border border-[#EAE8E2] p-5 sm:p-6">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        {/* Customer Info */}
                        <div className="flex items-center gap-4">
                            <div
                                className="w-14 h-14 rounded-full flex items-center justify-center text-white text-xl font-bold shadow-md flex-shrink-0"
                                style={{ background: balance > 0 ? 'linear-gradient(135deg, #E74C3C, #C0392B)' : 'linear-gradient(135deg, #559476, #2E5A44)' }}
                            >
                                {customer.name.charAt(0)}
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-[#1A2D23]">{customer.name}</h2>
                                <div className="flex items-center gap-4 mt-1 text-xs text-[#9A978F]">
                                    {customer.shop_name !== '—' && (
                                        <span className="flex items-center gap-1">
                                            <Store className="w-3.5 h-3.5" />
                                            {customer.shop_name}
                                        </span>
                                    )}
                                    {customer.phone !== '—' && (
                                        <span className="flex items-center gap-1">
                                            <Phone className="w-3.5 h-3.5" />
                                            {customer.phone}
                                        </span>
                                    )}
                                    {customer.address !== '—' && (
                                        <span className="flex items-center gap-1">
                                            <MapPin className="w-3.5 h-3.5" />
                                            {customer.address}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Balance Cards */}
                    <div className="grid grid-cols-1 gap-3 mt-5">
                        <div className={`text-center p-4 rounded-xl border ${
                            balance > 0 
                                ? 'bg-[#FDEEEC] border-[#F5C2C0]' 
                                : balance < 0 
                                    ? 'bg-[#EAF6EE] border-[#B7E1C5]' 
                                    : 'bg-[#FAF9F6] border-[#EAE8E2]'
                        }`}>
                            <p className="text-xs font-bold text-[#9A978F] mb-1">
                                {balance > 0 ? 'الرصيد المتبقي (مستحق عليه)' : balance < 0 ? 'الرصيد المتبقي (له رصيد زائد)' : 'الرصيد المتبقي'}
                            </p>
                            <p className={`text-xl font-bold ${
                                balance > 0 
                                    ? 'text-[#C0392B]' 
                                    : balance < 0 
                                        ? 'text-[#2E5A44]' 
                                        : 'text-[#1A2D23]'
                            }`}>
                                {Math.abs(balance).toFixed(2)}
                            </p>
                            <p className="text-xs text-[#B8B5AE] mt-0.5">ج.م</p>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2 mt-4">
                        <button
                            onClick={() => { setShowPaymentForm(true); setShowDebtForm(false) }}
                            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold bg-[#2E5A44] text-white hover:bg-[#234533] transition-all active:scale-95"
                        >
                            <ArrowUpCircle className="w-4 h-4" />
                            تسجيل دفع
                        </button>
                        <button
                            onClick={() => { setShowDebtForm(true); setShowPaymentForm(false) }}
                            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold bg-[#C0392B] text-white hover:bg-[#A93226] transition-all active:scale-95"
                        >
                            <ArrowDownCircle className="w-4 h-4" />
                            إضافة مبلغ
                        </button>
                    </div>
                </div>

                {/* Payment Form */}
                {showPaymentForm && (
                    <div className="bg-white rounded-2xl border border-[#B7E1C5] p-5 animate-fade-in">
                        <form onSubmit={handlePayment} className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <ArrowUpCircle className="w-5 h-5 text-[#2E5A44]" />
                                    <h4 className="text-sm font-bold text-[#1A2D23]">تسجيل دفع من العميل</h4>
                                </div>
                                <button type="button" onClick={() => setShowPaymentForm(false)} className="p-1 rounded-lg hover:bg-[#EAE8E2]">
                                    <X className="w-4 h-4 text-[#9A978F]" />
                                </button>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-[#7C7870] mb-1 block">المبلغ (ج.م) *</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    value={paymentForm.data.amount}
                                    onChange={e => paymentForm.setData('amount', e.target.value)}
                                    placeholder="0.00"
                                    className="w-full px-3 py-2.5 border border-[#EAE8E2] rounded-xl text-sm focus:outline-none focus:border-[#2E5A44] text-right"
                                    required
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-[#7C7870] mb-1 block">ملاحظات (اختياري)</label>
                                <input
                                    type="text"
                                    value={paymentForm.data.description}
                                    onChange={e => paymentForm.setData('description', e.target.value)}
                                    placeholder="سبب الدفع أو ملاحظة..."
                                    className="w-full px-3 py-2 border border-[#EAE8E2] rounded-xl text-sm focus:outline-none focus:border-[#2E5A44] text-right"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={paymentForm.processing || !paymentForm.data.amount}
                                className="w-full py-2.5 rounded-xl text-sm font-bold text-white bg-[#2E5A44] hover:bg-[#234533] transition-all active:scale-95 disabled:opacity-60"
                            >
                                {paymentForm.processing ? 'جاري التسجيل...' : 'تأكيد تسجيل الدفع'}
                            </button>
                        </form>
                    </div>
                )}

                {/* Debt Form */}
                {showDebtForm && (
                    <div className="bg-white rounded-2xl border border-[#F5C2C0] p-5 animate-fade-in">
                        <form onSubmit={handleDebt} className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <ArrowDownCircle className="w-5 h-5 text-[#C0392B]" />
                                    <h4 className="text-sm font-bold text-[#1A2D23]">إضافة مبلغ على العميل</h4>
                                </div>
                                <button type="button" onClick={() => setShowDebtForm(false)} className="p-1 rounded-lg hover:bg-[#EAE8E2]">
                                    <X className="w-4 h-4 text-[#9A978F]" />
                                </button>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-[#7C7870] mb-1 block">المبلغ (ج.م) *</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    value={debtForm.data.amount}
                                    onChange={e => debtForm.setData('amount', e.target.value)}
                                    placeholder="0.00"
                                    className="w-full px-3 py-2.5 border border-[#EAE8E2] rounded-xl text-sm focus:outline-none focus:border-[#C0392B] text-right"
                                    required
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-[#7C7870] mb-1 block">ملاحظات (اختياري)</label>
                                <input
                                    type="text"
                                    value={debtForm.data.description}
                                    onChange={e => debtForm.setData('description', e.target.value)}
                                    placeholder="سبب الإضافة أو ملاحظة..."
                                    className="w-full px-3 py-2 border border-[#EAE8E2] rounded-xl text-sm focus:outline-none focus:border-[#C0392B] text-right"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={debtForm.processing || !debtForm.data.amount}
                                className="w-full py-2.5 rounded-xl text-sm font-bold text-white bg-[#C0392B] hover:bg-[#A93226] transition-all active:scale-95 disabled:opacity-60"
                            >
                                {debtForm.processing ? 'جاري التسجيل...' : 'تأكيد إضافة المبلغ'}
                            </button>
                        </form>
                    </div>
                )}

                {/* Transaction History */}
                <div className="bg-white rounded-2xl border border-[#EAE8E2] overflow-hidden">
                    <div className="px-5 py-4 border-b border-[#EAE8E2] bg-[#FAF9F6]">
                        <p className="text-sm font-bold text-[#1A2D23] flex items-center gap-2">
                            <Receipt className="w-4 h-4 text-[#2E5A44]" />
                            سجل المعاملات ({loadedTransactions.length})
                        </p>
                    </div>

                    {loadedTransactions.length === 0 ? (
                        <div className="py-16 text-center">
                            <Wallet className="w-10 h-10 mx-auto mb-3 text-[#D6D4CE]" />
                            <p className="text-sm text-[#9A978F] font-semibold">لا يوجد معاملات مسجلة لهذا العميل</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-[#F5F4F0]">
                            {loadedTransactions.map((tx) => {
                                const isDebt = tx.amount > 0
                                return (
                                    <div
                                        key={tx.id}
                                        className={`px-5 py-4 flex items-center justify-between hover:bg-[#FAFAF8] transition-colors ${
                                            isDebt ? '' : ''
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${
                                                isDebt ? 'bg-[#FDEEEC]' : 'bg-[#EAF6EE]'
                                            }`}>
                                                {isDebt ? (
                                                    <ArrowDownCircle className="w-4 h-4 text-[#C0392B]" />
                                                ) : (
                                                    <ArrowUpCircle className="w-4 h-4 text-[#2E5A44]" />
                                                )}
                                            </div>
                                            <div>
                                                <p className={`text-sm font-bold ${isDebt ? 'text-[#C0392B]' : 'text-[#2E5A44]'}`}>
                                                    {isDebt ? '+' : '-'} {Math.abs(tx.amount).toFixed(2)} ج.م
                                                </p>
                                                {tx.description && (
                                                    <p className="text-xs text-[#7C7870] mt-0.5">{tx.description}</p>
                                                )}
                                            </div>
                                        </div>
                                        <div className="text-left flex-shrink-0">
                                            <p className="text-[10px] text-[#B8B5AE] font-semibold">{tx.date}</p>
                                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                                                isDebt
                                                    ? 'bg-[#FDEEEC] text-[#C0392B]'
                                                    : 'bg-[#EAF6EE] text-[#2E5A44]'
                                            }`}>
                                                {isDebt ? 'إضافة دين' : 'دفع'}
                                            </span>
                                        </div>
                                    </div>
                                )
                            })}

                            {/* Infinite scroll observer target */}
                            {nextPage && (
                                <div ref={loadMoreRef} className="py-6 text-center text-xs text-[#9A978F] font-semibold flex items-center justify-center gap-2">
                                    <span className="w-4 h-4 rounded-full border-2 border-[#2E5A44] border-t-transparent animate-spin"></span>
                                    <span>جاري تحميل المعاملات السابقة...</span>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    )
}
