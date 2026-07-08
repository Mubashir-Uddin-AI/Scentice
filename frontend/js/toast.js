/**
 * Scentice — Toast Notification System
 * Custom floating toasts replacing browser alerts.
 * Bottom-right on desktop, top-center on mobile.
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
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <span class="toast-icon">${icons[type] || icons.info}</span>
            <span>${message}</span>
        `;

        container.appendChild(toast);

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
        toast.classList.add('toast-exit');
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }

    // Public API
    return {
        success: (msg, dur) => show(msg, 'success', dur),
        error: (msg, dur) => show(msg, 'error', dur),
        info: (msg, dur) => show(msg, 'info', dur)
    };
})();
