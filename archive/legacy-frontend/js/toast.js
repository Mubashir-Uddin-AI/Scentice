/**
 * Scentice — Toast Notification System (Stitch Style)
 * Custom floating toasts replacing browser alerts.
 * Uses sharp design, matte black backgrounds, and gold accents.
 */

const Toast = (() => {
    const container = document.getElementById('toast-container');
    const DURATION = 3000;

    const icons = {
        success: '✓',
        error: '✕',
        info: 'ℹ'
    };

    /**
     * Show a toast notification.
     * @param {string} message - The notification text.
     * @param {'success'|'error'|'info'} type - Toast variant.
     * @param {number} [duration] - Auto-dismiss time in ms.
     */
    function show(message, type = 'success', duration = DURATION) {
        if (!container) return;
        
        const toast = document.createElement('div');
        
        // Match Stitch Luxury Noir style: bg-surface-container-high, text-on-background, sharp borders, gold accent
        toast.className = `flex items-center gap-4 px-5 py-4 bg-[#292a2a] text-[#e3e2e2] border-l-2 border-secondary border border-outline-variant/30 shadow-2xl pointer-events-auto transition-all duration-300 transform translate-x-full max-w-[360px] cursor-pointer`;
        
        // Custom icon color
        let iconColor = 'text-secondary';
        if (type === 'error') iconColor = 'text-error';
        if (type === 'info') iconColor = 'text-outline';
        
        toast.innerHTML = `
            <span class="font-bold text-base ${iconColor}">${icons[type] || icons.info}</span>
            <span class="text-xs font-medium tracking-wide leading-relaxed">${message}</span>
        `;

        container.appendChild(toast);

        // Slide in
        requestAnimationFrame(() => {
            toast.style.transform = 'translateX(0)';
        });

        // Auto-dismiss
        const timer = setTimeout(() => {
            dismiss(toast);
        }, duration);

        // Click to dismiss
        toast.addEventListener('click', () => {
            clearTimeout(timer);
            dismiss(toast);
        });
    }

    function dismiss(toast) {
        toast.style.transform = 'translateX(120%)';
        toast.style.opacity = '0';
        toast.addEventListener('transitionend', () => {
            toast.remove();
        });
    }

    // Public API
    return {
        show,
        success: (msg, dur) => show(msg, 'success', dur),
        error: (msg, dur) => show(msg, 'error', dur),
        info: (msg, dur) => show(msg, 'info', dur)
    };
})();
