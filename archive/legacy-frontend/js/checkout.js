/**
 * Scentice — Checkout System (Stitch Style)
 * Pakistani localized checkout with cascading Province → City dropdowns,
 * COD / EasyPaisa / JazzCash / IBFT payment methods, and order tracking.
 */

const Checkout = (() => {
    // DOM
    let modal = null;
    let panel = null;
    let backdrop = null;
    let closeBtn = null;
    let form = null;
    let summaryEl = null;
    let provinceSelect = null;
    let citySelect = null;
    let paymentOptions = null;
    let walletDetails = null;
    let bankDetails = null;
    let txidInput = null;
    let placeOrderBtn = null;
    let confirmationPanel = null;
    let confirmationRef = null;
    let confirmationDone = null;
    let trackForm = null;
    let trackRefInput = null;
    let trackResult = null;
    let listenersBound = false;

    let couponInput = null;
    let applyCouponBtn = null;
    let couponResult = null;
    let appliedDiscount = { code: null, amount: 0 };

    // Province/City data (loaded from API)
    let provinceCityMap = {};

    // ── Init ──────────────────────────────────────────────────────────
    function init() {
        modal = document.getElementById('checkout-modal');
        panel = document.getElementById('checkout-panel');
        backdrop = document.getElementById('checkout-backdrop');
        closeBtn = document.getElementById('checkout-close');
        form = document.getElementById('checkout-form');
        summaryEl = document.getElementById('checkout-summary');
        provinceSelect = document.getElementById('checkout-province');
        citySelect = document.getElementById('checkout-city');
        paymentOptions = document.getElementById('payment-options');
        walletDetails = document.getElementById('wallet-details');
        bankDetails = document.getElementById('bank-details');
        txidInput = document.getElementById('checkout-txid');
        placeOrderBtn = document.getElementById('place-order-btn');
        confirmationPanel = document.getElementById('order-confirmation');
        confirmationRef = document.getElementById('confirmation-ref-number');
        confirmationDone = document.getElementById('confirmation-done');
        trackForm = document.getElementById('track-form');
        trackRefInput = document.getElementById('track-ref-input');
        trackResult = document.getElementById('track-result');

        couponInput = document.getElementById('checkout-coupon');
        applyCouponBtn = document.getElementById('apply-coupon-btn');
        couponResult = document.getElementById('coupon-result');

        loadProvinces();
        setupEventListeners();
    }

    // ── Event Listeners ──────────────────────────────────────────────
    function setupEventListeners() {
        if (!listenersBound) {
            closeBtn?.addEventListener('click', close);
            backdrop?.addEventListener('click', close);
            provinceSelect?.addEventListener('change', handleProvinceChange);
            paymentOptions?.addEventListener('change', handlePaymentChange);
            form?.addEventListener('submit', handleFormSubmit);
            applyCouponBtn?.addEventListener('click', applyCoupon);
            confirmationDone?.addEventListener('click', () => {
                close();
                Cart.clearCart();
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
                    close();
                }
            });
            listenersBound = true;
        }

        if (trackForm) {
            trackForm.removeEventListener('submit', handleTrackSubmit);
            trackForm.addEventListener('submit', handleTrackSubmit);
        }
    }

    // ── Open / Close ─────────────────────────────────────────────────
    function open() {
        if (Cart.getItems().length === 0) {
            Toast.error('Your bag is empty.');
            return;
        }

        appliedDiscount = { code: null, amount: 0 };
        if (couponInput) { couponInput.disabled = false; couponInput.value = ''; }
        if (applyCouponBtn) applyCouponBtn.textContent = 'Apply';
        if (couponResult) couponResult.classList.add('hidden');

        if (!modal) return;
        renderSummary();
        resetForm();
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        document.body.classList.add('modal-open');

        // Trigger panel slide in
        requestAnimationFrame(() => {
            panel?.classList.remove('translate-x-full');
            panel?.classList.add('translate-x-0');
        });
    }

    function close() {
        if (!modal) return;
        panel?.classList.remove('translate-x-0');
        panel?.classList.add('translate-x-full');
        document.body.classList.remove('modal-open');

        // Hide modal container after panel finishes sliding out
        panel?.addEventListener('transitionend', function handler() {
            modal.classList.remove('flex');
            modal.classList.add('hidden');
            panel.removeEventListener('transitionend', handler);
        });
    }

    function resetForm() {
        if (form) form.classList.remove('hidden');
        if (confirmationPanel) confirmationPanel.classList.add('hidden');
        if (placeOrderBtn) {
            placeOrderBtn.disabled = false;
            placeOrderBtn.textContent = 'Place Order';
        }
    }

    // ── Load Province/City Data ──────────────────────────────────────
    async function loadProvinces() {
        try {
            const response = await fetch('/api/provinces');
            if (!response.ok) throw new Error('Failed to load provinces');
            provinceCityMap = await response.json();

            // Populate province dropdown
            provinceSelect.innerHTML = '<option value="">Select Province</option>';
            Object.keys(provinceCityMap).forEach(province => {
                const opt = document.createElement('option');
                opt.value = province;
                opt.textContent = province;
                provinceSelect.appendChild(opt);
            });
        } catch (err) {
            console.error('Province load error:', err);
            // Fallback: hardcoded provinces
            const fallback = [
                'Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan',
                'Islamabad Capital Territory', 'Gilgit-Baltistan', 'Azad Kashmir'
            ];
            provinceSelect.innerHTML = '<option value="">Select Province</option>';
            fallback.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p;
                opt.textContent = p;
                provinceSelect.appendChild(opt);
            });
        }
    }

    // ── Province → City Cascade ──────────────────────────────────────
    function handleProvinceChange() {
        const province = provinceSelect.value;
        citySelect.innerHTML = '<option value="">Select City</option>';

        if (!province || !provinceCityMap[province]) {
            citySelect.disabled = true;
            return;
        }

        citySelect.disabled = false;
        provinceCityMap[province].forEach(city => {
            const opt = document.createElement('option');
            opt.value = city;
            opt.textContent = city;
            citySelect.appendChild(opt);
        });
    }

    // ── Payment Method Toggle ────────────────────────────────────────
    function handlePaymentChange(e) {
        const method = e.target.value;

        // Highlight active payment option
        document.querySelectorAll('.checkout-pay-option').forEach(opt => {
            opt.classList.remove('border-secondary', 'bg-secondary/5');
            opt.classList.add('border-outline-variant/50');
        });
        
        const label = e.target.closest('.checkout-pay-option');
        if (label) {
            label.classList.remove('border-outline-variant/50');
            label.classList.add('border-secondary', 'bg-secondary/5');
        }

        // Show/hide payment detail panels
        if (method === 'EasyPaisa' || method === 'JazzCash') {
            walletDetails.classList.remove('hidden');
        } else {
            walletDetails.classList.add('hidden');
        }
        if (method === 'IBFT') {
            bankDetails.classList.remove('hidden');
        } else {
            bankDetails.classList.add('hidden');
        }

        // Update TxID requirement
        if (method === 'EasyPaisa' || method === 'JazzCash') {
            txidInput.required = true;
        } else {
            txidInput.required = false;
            txidInput.value = '';
        }
    }

    // ── Render Order Summary ─────────────────────────────────────────
    function renderSummary() {
        const items = Cart.getItems();
        const subtotal = Cart.getSubtotal();
        const shipping = Cart.getShipping();
        const total = Cart.getTotal();

        let html = '';

        items.forEach(item => {
            html += `
                <div class="flex justify-between items-center py-2 text-xs border-b border-outline-variant/10">
                    <span class="text-on-surface truncate pr-4">${App.escapeHtml(item.name)} <span class="text-secondary font-semibold">× ${item.qty}</span></span>
                    <span class="text-on-surface-variant flex-shrink-0">Rs. ${App.formatPrice(item.price * item.qty)}</span>
                </div>
            `;
        });

        html += `
            <div class="flex justify-between py-2 text-xs mt-3">
                <span class="text-outline uppercase">Subtotal</span>
                <span class="text-on-surface-variant">Rs. ${App.formatPrice(subtotal)}</span>
            </div>
            <div class="flex justify-between py-2 text-xs">
                <span class="text-outline uppercase">Shipping</span>
                <span class="text-on-surface-variant">${shipping === 0 ? 'FREE' : `Rs. ${App.formatPrice(shipping)}`}</span>
            </div>
            <div class="flex justify-between items-center border-t border-outline-variant/30 pt-3 mt-3">
                <span class="font-serif text-base uppercase text-secondary">Total</span>
                <span class="font-serif text-lg text-secondary">Rs. ${App.formatPrice(total)}</span>
            </div>
        `;

        summaryEl.innerHTML = html;
    }

    // ── Form Submit ──────────────────────────────────────────────────
    async function handleFormSubmit(e) {
        e.preventDefault();

        const nameInput = document.getElementById('checkout-name');
        const phoneInput = document.getElementById('checkout-phone');
        const addressInput = document.getElementById('checkout-address');
        const paymentMethod = document.querySelector('input[name="payment_method"]:checked')?.value;

        // Client-side validation
        const name = nameInput.value.trim();
        const phone = phoneInput.value.trim();
        const province = provinceSelect.value;
        const city = citySelect.value;
        const address = addressInput.value.trim();
        const txid = txidInput.value.trim();

        if (!name || name.length < 2) {
            Toast.error('Please enter your full name.');
            nameInput.focus();
            return;
        }

        if (!/^(03)[0-9]{9}$/.test(phone)) {
            Toast.error('Invalid phone number. Must be 11 digits starting with 03.');
            phoneInput.focus();
            return;
        }

        if (!province) {
            Toast.error('Please select your province.');
            provinceSelect.focus();
            return;
        }

        if (!city) {
            Toast.error('Please select your city.');
            citySelect.focus();
            return;
        }

        if (!address || address.length < 5) {
            Toast.error('Please enter your complete address.');
            addressInput.focus();
            return;
        }

        if ((paymentMethod === 'EasyPaisa' || paymentMethod === 'JazzCash') && !txid) {
            Toast.error(`Please enter your ${paymentMethod} Transaction ID.`);
            txidInput.focus();
            return;
        }

        // Build order payload
        const items = Cart.getItems().map(item => ({
            perfume_id: item.id,
            qty: item.qty
        }));

        const orderData = {
            customer_name: name,
            phone: phone,
            province: province,
            city: city,
            address: address,
            payment_method: paymentMethod,
            payment_txid: txid || null,
            discount_code: appliedDiscount.code,
            items: items
        };

        // Disable button & show loading
        placeOrderBtn.disabled = true;
        placeOrderBtn.textContent = 'Processing...';

        try {
            const response = await fetch('/api/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(orderData)
            });

            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.detail || 'Order failed');
            }

            const result = await response.json();

            // Show confirmation
            form.classList.add('hidden');
            confirmationPanel.classList.remove('hidden');
            confirmationRef.textContent = result.order_ref;

            Toast.success('Order placed successfully!');

        } catch (err) {
            console.error('Order error:', err);
            Toast.error(err.message || 'Failed to place order. Please try again.');
            placeOrderBtn.disabled = false;
            placeOrderBtn.textContent = 'Place Order';
        }
    }

    // ── Order Tracking ───────────────────────────────────────────────
    async function handleTrackSubmit(e) {
        e.preventDefault();

        const refId = trackRefInput.value.trim().toUpperCase();

        if (!refId) {
            Toast.error('Please enter your order reference number.');
            return;
        }

        try {
            const response = await fetch(`/api/orders/verify/${encodeURIComponent(refId)}`);

            if (!response.ok) {
                if (response.status === 404) {
                    throw new Error('Order not found. Please check your reference number.');
                }
                throw new Error('Unable to fetch order status.');
            }

            const data = await response.json();

            // Determine status badge class
            let statusBadgeColor = 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/20';
            if (data.status.includes('Verified')) statusBadgeColor = 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20';
            if (data.status.includes('Shipped')) statusBadgeColor = 'bg-blue-500/10 text-blue-500 border border-blue-500/20';
            if (data.status.includes('Delivered')) statusBadgeColor = 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20';

            trackResult.classList.remove('hidden');
            trackResult.innerHTML = `
                <h4 class="font-serif text-lg text-secondary mb-4 border-b border-outline-variant/30 pb-2">Order Reference: ${App.escapeHtml(data.order_ref)}</h4>
                <div class="space-y-3">
                    <div class="flex justify-between items-center text-xs">
                        <span class="text-outline uppercase">Status</span>
                        <span class="px-3 py-1 font-semibold uppercase tracking-wider text-[10px] ${statusBadgeColor}">${App.escapeHtml(data.status)}</span>
                    </div>
                    <div class="flex justify-between items-center text-xs">
                        <span class="text-outline uppercase">Payment</span>
                        <span class="text-on-surface-variant">${App.escapeHtml(data.payment_method)}</span>
                    </div>
                    <div class="flex justify-between items-center text-xs">
                        <span class="text-outline uppercase">Total</span>
                        <span class="text-secondary font-semibold">Rs. ${App.formatPrice(data.total_payable)}</span>
                    </div>
                    <div class="flex justify-between items-center text-xs">
                        <span class="text-outline uppercase">Items</span>
                        <span class="text-on-surface-variant">${data.items_count} bottle(s)</span>
                    </div>
                    <div class="flex justify-between items-center text-xs">
                        <span class="text-outline uppercase">Placed</span>
                        <span class="text-on-surface-variant">${data.created_at ? new Date(data.created_at).toLocaleDateString('en-PK', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A'}</span>
                    </div>
                </div>
            `;

        } catch (err) {
            trackResult.classList.remove('hidden');
            trackResult.innerHTML = `
                <p class="text-error text-xs font-semibold uppercase tracking-wider text-center">${App.escapeHtml(err.message)}</p>
            `;
        }
    }

    // ── Coupon Handling ──────────────────────────────────────────────
    async function applyCoupon() {
        const code = couponInput?.value?.trim();
        if (!code) {
            showCouponResult('Please enter a coupon code.', false);
            return;
        }

        // Get cart subtotal
        const cartItems = typeof Cart !== 'undefined' ? Cart.getItems() : [];
        const subtotal = cartItems.reduce((sum, item) => sum + (item.price * (item.qty || 1)), 0);

        try {
            applyCouponBtn.disabled = true;
            applyCouponBtn.textContent = '...';

            const res = await fetch('/api/coupons/validate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code, subtotal })
            });

            if (!res.ok) throw new Error('Validation failed');
            const result = await res.json();

            if (result.valid) {
                appliedDiscount = { code: result.code, amount: result.discount_amount };
                showCouponResult(result.message, true);
                couponInput.disabled = true;
                applyCouponBtn.textContent = 'Applied ✓';
                // Update order summary if visible
                updateCheckoutSummary();
            } else {
                appliedDiscount = { code: null, amount: 0 };
                showCouponResult(result.message, false);
                applyCouponBtn.textContent = 'Apply';
            }
        } catch (err) {
            showCouponResult('Failed to validate coupon. Try again.', false);
            applyCouponBtn.textContent = 'Apply';
        } finally {
            applyCouponBtn.disabled = false;
        }
    }

    function showCouponResult(message, success) {
        if (!couponResult) return;
        couponResult.classList.remove('hidden');
        couponResult.className = `text-xs px-3 py-2 border ${success ? 'border-success/30 bg-success/5 text-success' : 'border-error/30 bg-error-container text-error'}`;
        couponResult.textContent = message;
    }

    function updateCheckoutSummary() {
        // If there's a summary element showing totals, update it
        if (summaryEl && appliedDiscount.amount > 0) {
            const discountRow = document.getElementById('checkout-discount-row');
            if (!discountRow) {
                const row = document.createElement('div');
                row.id = 'checkout-discount-row';
                row.className = 'flex justify-between text-xs text-success';
                row.innerHTML = `<span>Discount (${appliedDiscount.code})</span><span>-Rs. ${appliedDiscount.amount.toLocaleString('en-PK')}</span>`;
                summaryEl.insertBefore(row, summaryEl.lastElementChild);
            }
        }
    }

    // ── Public API ───────────────────────────────────────────────────
    return { init, open, close };
})();

// Boot on DOM ready
document.addEventListener('DOMContentLoaded', Checkout.init);
