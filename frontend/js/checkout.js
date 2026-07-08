/**
 * Scentice — Checkout System
 * Pakistani localized checkout with cascading Province → City dropdowns,
 * COD / EasyPaisa / JazzCash / IBFT payment methods, and order tracking.
 */

const Checkout = (() => {
    // DOM
    const modal = document.getElementById('checkout-modal');
    const backdrop = document.getElementById('checkout-backdrop');
    const closeBtn = document.getElementById('checkout-close');
    const form = document.getElementById('checkout-form');
    const summaryEl = document.getElementById('checkout-summary');
    const provinceSelect = document.getElementById('checkout-province');
    const citySelect = document.getElementById('checkout-city');
    const paymentOptions = document.getElementById('payment-options');
    const walletDetails = document.getElementById('wallet-details');
    const bankDetails = document.getElementById('bank-details');
    const txidInput = document.getElementById('checkout-txid');
    const placeOrderBtn = document.getElementById('place-order-btn');
    const confirmationPanel = document.getElementById('order-confirmation');
    const confirmationRef = document.getElementById('confirmation-ref-number');
    const confirmationDone = document.getElementById('confirmation-done');
    const trackForm = document.getElementById('track-form');
    const trackRefInput = document.getElementById('track-ref-input');
    const trackResult = document.getElementById('track-result');

    // Province/City data (loaded from API)
    let provinceCityMap = {};

    // ── Init ──────────────────────────────────────────────────────────
    function init() {
        loadProvinces();
        setupEventListeners();
    }

    // ── Event Listeners ──────────────────────────────────────────────
    function setupEventListeners() {
        closeBtn?.addEventListener('click', close);
        backdrop?.addEventListener('click', close);

        // Province → City cascading
        provinceSelect?.addEventListener('change', handleProvinceChange);

        // Payment method toggle
        paymentOptions?.addEventListener('change', handlePaymentChange);

        // Form submit
        form?.addEventListener('submit', handleFormSubmit);

        // Confirmation done button
        confirmationDone?.addEventListener('click', () => {
            close();
            Cart.clearCart();
        });

        // Order tracking
        trackForm?.addEventListener('submit', handleTrackSubmit);

        // Keyboard: Escape to close
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal?.classList.contains('active')) {
                close();
            }
        });
    }

    // ── Open / Close ─────────────────────────────────────────────────
    function open() {
        if (Cart.getItems().length === 0) {
            Toast.error('Your cart is empty.');
            return;
        }

        renderSummary();
        resetForm();
        modal?.classList.add('active');
        document.body.classList.add('modal-open');
    }

    function close() {
        modal?.classList.remove('active');
        document.body.classList.remove('modal-open');
    }

    function resetForm() {
        form.style.display = 'block';
        confirmationPanel.style.display = 'none';
        placeOrderBtn.disabled = false;
        placeOrderBtn.textContent = 'Place Order';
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
        document.querySelectorAll('.payment-option').forEach(opt => {
            opt.classList.remove('active');
        });
        e.target.closest('.payment-option').classList.add('active');

        // Show/hide payment detail panels
        walletDetails.style.display = (method === 'EasyPaisa' || method === 'JazzCash') ? 'block' : 'none';
        bankDetails.style.display = method === 'IBFT' ? 'block' : 'none';

        // Update TxID requirement
        if (method === 'EasyPaisa' || method === 'JazzCash') {
            txidInput.required = true;
            const walletAccountNumber = document.getElementById('wallet-account-number');
            if (walletAccountNumber) {
                walletAccountNumber.textContent = '0316-1744253';
            }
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
                <div class="checkout-item">
                    <span class="checkout-item-name">${App.escapeHtml(item.name)} × ${item.qty}</span>
                    <span class="checkout-item-total">Rs. ${App.formatPrice(item.price * item.qty)}</span>
                </div>
            `;
        });

        html += `
            <div class="checkout-divider"></div>
            <div class="checkout-item">
                <span class="checkout-item-name">Subtotal</span>
                <span class="checkout-item-total">Rs. ${App.formatPrice(subtotal)}</span>
            </div>
            <div class="checkout-item">
                <span class="checkout-item-name">Shipping</span>
                <span class="checkout-item-total">${shipping === 0 ? 'FREE 🎉' : `Rs. ${App.formatPrice(shipping)}`}</span>
            </div>
            <div class="checkout-divider"></div>
            <div class="checkout-total-row">
                <span>Total</span>
                <span>Rs. ${App.formatPrice(total)}</span>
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
            form.style.display = 'none';
            confirmationPanel.style.display = 'block';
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
            let statusClass = 'pending';
            if (data.status.includes('Verified')) statusClass = 'verified';
            if (data.status.includes('Shipped')) statusClass = 'shipped';
            if (data.status.includes('Delivered')) statusClass = 'delivered';

            trackResult.style.display = 'block';
            trackResult.innerHTML = `
                <h4>Order ${App.escapeHtml(data.order_ref)}</h4>
                <div class="track-detail">
                    <span class="track-detail-label">Status</span>
                    <span class="track-status-badge ${statusClass}">${App.escapeHtml(data.status)}</span>
                </div>
                <div class="track-detail">
                    <span class="track-detail-label">Payment</span>
                    <span class="track-detail-value">${App.escapeHtml(data.payment_method)}</span>
                </div>
                <div class="track-detail">
                    <span class="track-detail-label">Total</span>
                    <span class="track-detail-value">Rs. ${App.formatPrice(data.total_payable)}</span>
                </div>
                <div class="track-detail">
                    <span class="track-detail-label">Items</span>
                    <span class="track-detail-value">${data.items_count} bottle(s)</span>
                </div>
                <div class="track-detail">
                    <span class="track-detail-label">Placed</span>
                    <span class="track-detail-value">${data.created_at ? new Date(data.created_at).toLocaleDateString('en-PK', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A'}</span>
                </div>
            `;

        } catch (err) {
            trackResult.style.display = 'block';
            trackResult.innerHTML = `
                <p style="color: var(--error); text-align: center;">${App.escapeHtml(err.message)}</p>
            `;
        }
    }

    // ── Public API ───────────────────────────────────────────────────
    return { init, open, close };
})();

// Boot on DOM ready
document.addEventListener('DOMContentLoaded', Checkout.init);
