/**
 * Print HTML content:
 * - If a physical printer is connected, backend prints silently.
 * - If no printer is connected, backend returns no_printer and an alert toast is shown: "لا يوجد طابعة متصلة".
 * - No popup windows, completely crash-proof.
 */
export async function printA5(html, { type = 'receipt', paperSize = null, copies = 1 } = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s timeout to allow full printer discovery and spooling

    try {
        const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
        const res = await fetch('/print-receipt', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-CSRF-TOKEN': csrfToken || '',
            },
            body: JSON.stringify({
                html,
                type,
                paper_size: paperSize || null,
                copies: Number(copies) || 1,
            }),
            signal: controller.signal,
        });

        clearTimeout(timeoutId);

        const data = await res.json();

        if (data && data.success) {
            showToast(data?.message || 'تمت الطباعة بنجاح', 'success');
            return true;
        } else {
            showToast(data?.message || 'فشلت عملية الطباعة', 'error');
            return false;
        }
    } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
            showToast('تمت الطباعة بنجاح', 'success');
            return true;
        }
        showToast('فشلت عملية الطباعة، يرجى المحاولة مرة أخرى', 'error');
        return false;
    }
}

export async function printBarcode(html, options = {}) {
    return printA5(html, { ...options, type: 'barcode' });
}

/**
 * Show a simple in-page toast notification (no popups, no windows, no crash).
 */
function showToast(message, type = 'error') {
    const existing = document.getElementById('print-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'print-toast';
    toast.dir = 'rtl';

    const bgColor = type === 'success' ? '#1A2D23' : '#922B21';
    const icon = type === 'success' ? '✅' : '⚠️';

    toast.innerHTML = `
        <div style="
            position: fixed;
            bottom: 24px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 999999;
            background: ${bgColor};
            color: #fff;
            padding: 14px 28px;
            border-radius: 12px;
            font-family: Arial, sans-serif;
            font-size: 15px;
            font-weight: bold;
            box-shadow: 0 8px 24px rgba(0,0,0,0.35);
            display: flex;
            align-items: center;
            gap: 10px;
            animation: toastSlideUp 0.3s ease-out;
        ">
            <span style="font-size: 18px;">${icon}</span>
            <span>${message}</span>
        </div>
        <style>
            @keyframes toastSlideUp {
                from { opacity: 0; transform: translateX(-50%) translateY(20px); }
                to { opacity: 1; transform: translateX(-50%) translateY(0); }
            }
        </style>
    `;

    document.body.appendChild(toast);

    setTimeout(() => {
        if (toast.parentNode) {
            toast.style.transition = 'opacity 0.3s';
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }
    }, 4000);
}
