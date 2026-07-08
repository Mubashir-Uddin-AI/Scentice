/**
 * Scentice — Shopping Cart System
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
            if (e.key === 'Escape' && drawer?.classList.contains('open')) {
                close();
            }
        });
    }

    // ── Open / Close Drawer ──────────────────────────────────────────
    function open() {
        drawer?.classList.add('open');
        document.body.classList.add('modal-open');
    }

    function close() {
        drawer?.classList.remove('open');
        document.body.classList.remove('modal-open');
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
        Toast.success(`${product.name} added to cart`);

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
        if (item) Toast.info(`${item.name} removed from cart`);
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
            cartEmpty.style.display = 'flex';
            cartFooter.style.display = 'none';

            // Remove item elements
            cartItems.querySelectorAll('.cart-item').forEach(el => el.remove());
            return;
        }

        // Hide empty state, show footer
        cartEmpty.style.display = 'none';
        cartFooter.style.display = 'block';

        // Remove existing items
        cartItems.querySelectorAll('.cart-item').forEach(el => el.remove());

        // Render each item
        items.forEach(item => {
            const el = document.createElement('div');
            el.className = 'cart-item';
            el.innerHTML = `
                <div class="cart-item-image">
                    <img src="${App.escapeHtml(item.image)}" alt="${App.escapeHtml(item.name)}" width="72" height="90" loading="lazy">
                </div>
                <div class="cart-item-details">
                    <h4 class="cart-item-name">${App.escapeHtml(item.name)}</h4>
                    <p class="cart-item-scent">${App.escapeHtml(item.scent_group)}</p>
                    <span class="cart-item-price">Rs. ${App.formatPrice(item.price * item.qty)}</span>
                    <div class="cart-item-actions">
                        <button class="qty-btn qty-minus" data-id="${item.id}" aria-label="Decrease quantity">−</button>
                        <span class="cart-item-qty">${item.qty}</span>
                        <button class="qty-btn qty-plus" data-id="${item.id}" aria-label="Increase quantity">+</button>
                        <button class="cart-item-remove" data-id="${item.id}" aria-label="Remove ${App.escapeHtml(item.name)}">Remove</button>
                    </div>
                </div>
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

        subtotalEl.textContent = `Rs. ${App.formatPrice(subtotal)}`;
        shippingEl.textContent = shipping === 0 ? 'FREE 🎉' : `Rs. ${App.formatPrice(shipping)}`;
        totalEl.textContent = `Rs. ${App.formatPrice(total)}`;

        // Update free shipping progress bar
        updateShippingBar(subtotal);
    }

    // ── Free Shipping Progress Bar ───────────────────────────────────
    function updateShippingBar(subtotal) {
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
        const count = getTotalQuantity();
        badge.textContent = count;
        badge.style.display = count > 0 ? 'flex' : 'none';
    }

    function bumpBadge() {
        badge.classList.remove('bump');
        void badge.offsetWidth; // Force reflow
        badge.classList.add('bump');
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
