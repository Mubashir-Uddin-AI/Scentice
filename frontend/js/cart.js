/**
 * Scentice — Shopping Cart System (Stitch Style)
 * Sliding drawer, localStorage persistence, free shipping progress bar,
 * quantity management, and cart badge updates.
 */

const Cart = (() => {
    // Config
    const STORAGE_KEY = 'scentice_cart';
    const FREE_SHIPPING_THRESHOLD = 5000;
    const SHIPPING_FEE = 200;

    // State
    let items = [];

    // DOM
    const drawer = document.getElementById('cart-drawer');
    const panel = document.getElementById('cart-drawer-panel');
    const backdrop = document.getElementById('cart-drawer-backdrop');
    const closeBtn = document.getElementById('cart-close');
    const toggleBtn = document.getElementById('cart-toggle');
    const badge = document.getElementById('cart-badge');
    const cartItems = document.getElementById('cart-items');
    const cartEmpty = document.getElementById('cart-empty');
    const cartFooter = document.getElementById('cart-footer');
    const subtotalEl = document.getElementById('cart-subtotal');
    const shippingEl = document.getElementById('cart-shipping');
    const totalEl = document.getElementById('cart-total');
    const shippingFill = document.getElementById('shipping-progress-fill');
    const shippingMessage = document.getElementById('shipping-message');
    const checkoutBtn = document.getElementById('checkout-btn');
    const emptyShopBtn = document.getElementById('cart-empty-shop');

    // ── Init ──────────────────────────────────────────────────────────
    function init() {
        loadFromStorage();
        renderCart();
        setupEventListeners();
    }

    // ── Event Listeners ──────────────────────────────────────────────
    function setupEventListeners() {
        toggleBtn?.addEventListener('click', open);
        closeBtn?.addEventListener('click', close);
        backdrop?.addEventListener('click', close);
        emptyShopBtn?.addEventListener('click', close);

        checkoutBtn?.addEventListener('click', () => {
            close();
            if (typeof Checkout !== 'undefined') {
                Checkout.open();
            }
        });

        // Keyboard: Escape to close
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && drawer && !drawer.classList.contains('hidden')) {
                close();
            }
        });
    }

    // ── Open / Close Drawer ──────────────────────────────────────────
    function open() {
        if (!drawer) return;
        drawer.classList.remove('hidden');
        document.body.classList.add('modal-open');
        
        // Trigger slide-in transition
        requestAnimationFrame(() => {
            panel?.classList.add('active');
            backdrop?.classList.add('active');
        });
    }

    function close() {
        if (!drawer) return;
        panel?.classList.remove('active');
        backdrop?.classList.remove('active');
        document.body.classList.remove('modal-open');
        
        // Hide modal container after transition finishes
        panel?.addEventListener('transitionend', function handler() {
            if (!panel.classList.contains('active')) {
                drawer.classList.add('hidden');
            }
            panel.removeEventListener('transitionend', handler);
        });
    }

    // ── Add Item ─────────────────────────────────────────────────────
    function addItem(product) {
        const existing = items.find(i => i.id === product.id);

        if (existing) {
            if (getTotalQuantity() >= 10) {
                Toast.error('Maximum 10 bottles per order.');
                return;
            }
            existing.qty += 1;
        } else {
            if (getTotalQuantity() >= 10) {
                Toast.error('Maximum 10 bottles per order.');
                return;
            }
            items.push({
                id: product.id,
                name: product.name,
                price: product.price,
                image: product.image,
                scent_group: product.scent_group,
                qty: 1
            });
        }

        saveToStorage();
        renderCart();
        bumpBadge();
        Toast.success(`${product.name} added to bag`);

        // Auto-open drawer on first add
        if (items.length === 1) {
            setTimeout(open, 200);
        }
    }

    // ── Update Quantity ──────────────────────────────────────────────
    function updateQuantity(productId, delta) {
        const item = items.find(i => i.id === productId);
        if (!item) return;

        const newQty = item.qty + delta;
        const totalOther = getTotalQuantity() - item.qty;

        if (newQty <= 0) {
            removeItem(productId);
            return;
        }

        if (totalOther + newQty > 10) {
            Toast.error('Maximum 10 bottles per order.');
            return;
        }

        item.qty = newQty;
        saveToStorage();
        renderCart();
    }

    // ── Remove Item ──────────────────────────────────────────────────
    function removeItem(productId) {
        const item = items.find(i => i.id === productId);
        items = items.filter(i => i.id !== productId);
        saveToStorage();
        renderCart();
        if (item) Toast.info(`${item.name} removed from bag`);
    }

    // ── Clear Cart ───────────────────────────────────────────────────
    function clearCart() {
        items = [];
        saveToStorage();
        renderCart();
    }

    // ── Render Cart ──────────────────────────────────────────────────
    function renderCart() {
        updateBadge();

        if (items.length === 0) {
            // Show empty state
            if (cartEmpty) cartEmpty.style.display = 'flex';
            if (cartFooter) cartFooter.style.display = 'none';

            // Remove item elements
            cartItems?.querySelectorAll('.cart-item-row').forEach(el => el.remove());
            return;
        }

        // Hide empty state, show footer
        if (cartEmpty) cartEmpty.style.display = 'none';
        if (cartFooter) cartFooter.style.display = 'block';

        // Remove existing items
        cartItems?.querySelectorAll('.cart-item-row').forEach(el => el.remove());

        // Render each item
        items.forEach(item => {
            const el = document.createElement('div');
            el.className = 'cart-item-row flex gap-4 py-4 border-b border-outline-variant/20 animate-slide-up';
            el.innerHTML = `
                <!-- Sharp Image Frame -->
                <div class="w-16 h-20 overflow-hidden luxury-border flex-shrink-0 bg-surface-container-low">
                    <img src="${App.escapeHtml(item.image)}" alt="${App.escapeHtml(item.name)}" class="w-full h-full object-cover" width="72" height="90" loading="lazy">
                </div>
                
                <!-- Details -->
                <div class="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                        <h4 class="font-serif text-sm text-on-surface truncate">${App.escapeHtml(item.name)}</h4>
                        <p class="text-[9px] font-semibold tracking-widest text-outline uppercase mt-0.5">${App.escapeHtml(item.scent_group)}</p>
                    </div>
                    <div class="flex items-center justify-between mt-2">
                        <!-- Qty Selector -->
                        <div class="flex items-center space-x-2">
                            <button class="qty-btn qty-minus w-6 h-6 border border-outline-variant/35 text-xs text-on-surface-variant hover:border-secondary hover:text-secondary duration-200 flex items-center justify-center" data-id="${item.id}" aria-label="Decrease quantity">−</button>
                            <span class="text-xs font-semibold px-1 min-w-[14px] text-center">${item.qty}</span>
                            <button class="qty-btn qty-plus w-6 h-6 border border-outline-variant/35 text-xs text-on-surface-variant hover:border-secondary hover:text-secondary duration-200 flex items-center justify-center" data-id="${item.id}" aria-label="Increase quantity">+</button>
                        </div>
                        <span class="text-xs font-semibold text-secondary">Rs. ${App.formatPrice(item.price * item.qty)}</span>
                    </div>
                </div>
                
                <!-- Close cross to remove -->
                <button class="cart-item-remove self-start text-on-surface-variant hover:text-error transition-colors text-lg font-light leading-none" data-id="${item.id}" aria-label="Remove ${App.escapeHtml(item.name)}">&times;</button>
            `;

            // Quantity buttons
            el.querySelector('.qty-minus').addEventListener('click', () => updateQuantity(item.id, -1));
            el.querySelector('.qty-plus').addEventListener('click', () => updateQuantity(item.id, 1));
            el.querySelector('.cart-item-remove').addEventListener('click', () => removeItem(item.id));

            cartItems.appendChild(el);
        });

        // Update totals
        const subtotal = getSubtotal();
        const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
        const total = subtotal + shipping;

        if (subtotalEl) subtotalEl.textContent = `Rs. ${App.formatPrice(subtotal)}`;
        if (shippingEl) shippingEl.textContent = shipping === 0 ? 'FREE 🎉' : `Rs. ${App.formatPrice(shipping)}`;
        if (totalEl) totalEl.textContent = `Rs. ${App.formatPrice(total)}`;

        // Update free shipping progress bar
        updateShippingBar(subtotal);
    }

    // ── Free Shipping Progress Bar ───────────────────────────────────
    function updateShippingBar(subtotal) {
        if (!shippingFill || !shippingMessage) return;
        
        const progress = Math.min((subtotal / FREE_SHIPPING_THRESHOLD) * 100, 100);
        shippingFill.style.width = `${progress}%`;

        if (subtotal >= FREE_SHIPPING_THRESHOLD) {
            shippingMessage.innerHTML = `🎉 You've unlocked <strong>Free Delivery</strong> across Pakistan!`;
        } else {
            const remaining = FREE_SHIPPING_THRESHOLD - subtotal;
            shippingMessage.innerHTML = `Add <strong>Rs. ${App.formatPrice(remaining)}</strong> more to unlock <strong>Free Delivery</strong> 🚚`;
        }
    }

    // ── Badge ────────────────────────────────────────────────────────
    function updateBadge() {
        if (!badge) return;
        const count = getTotalQuantity();
        badge.textContent = count;
        badge.style.transform = count > 0 ? 'scale(1)' : 'scale(0)';
    }

    function bumpBadge() {
        if (!badge) return;
        badge.classList.remove('scale-110');
        void badge.offsetWidth; // Force reflow
        badge.classList.add('scale-110');
        setTimeout(() => badge.classList.remove('scale-110'), 200);
    }

    // ── Helpers ──────────────────────────────────────────────────────
    function getSubtotal() {
        return items.reduce((sum, item) => sum + (item.price * item.qty), 0);
    }

    function getTotalQuantity() {
        return items.reduce((sum, item) => sum + item.qty, 0);
    }

    function getShipping() {
        return getSubtotal() >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    }

    // ── Local Storage ────────────────────────────────────────────────
    function saveToStorage() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        } catch (e) {
            console.warn('Cart save failed:', e);
        }
    }

    function loadFromStorage() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                items = JSON.parse(stored);
            }
        } catch (e) {
            console.warn('Cart load failed:', e);
            items = [];
        }
    }

    // ── Public API ───────────────────────────────────────────────────
    return {
        init,
        addItem,
        removeItem,
        clearCart,
        open,
        close,
        getItems: () => [...items],
        getSubtotal,
        getShipping,
        getTotal: () => getSubtotal() + getShipping(),
        getTotalQuantity
    };
})();

// Boot on DOM ready
document.addEventListener('DOMContentLoaded', Cart.init);
