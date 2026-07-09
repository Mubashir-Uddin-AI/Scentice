/**
 * Scentice — Admin Portal JS Controller
 * Handles token authorization, tab switching, dashboard metrics, orders decryption/status updates,
 * perfumes CRUD, collections CRUD, and dynamic page content serialization.
 */

const AdminPortal = (() => {
    // State
    let token = localStorage.getItem('scentice_admin_token');
    let activeTab = 'dashboard';
    let localCollections = [];
    let localPerfumes = [];
    let activePageKey = '';
    let activePageData = null;

    // DOM Elements
    const loginWrapper = document.getElementById('login-wrapper');
    const loginForm = document.getElementById('login-form');
    const sidebarMenuItems = document.querySelectorAll('.sidebar-menu .menu-item');
    const tabViews = document.querySelectorAll('.tab-view');
    const logoutBtn = document.getElementById('admin-logout-btn');

    // Dashboard metrics
    const statsSales = document.getElementById('stats-sales');
    const statsOrders = document.getElementById('stats-orders');
    const statsPending = document.getElementById('stats-pending');
    const statsPerfumes = document.getElementById('stats-perfumes');

    // Tables
    const ordersTableBody = document.getElementById('orders-table-body');
    const productsTableBody = document.getElementById('products-table-body');
    const collectionsTableBody = document.getElementById('collections-table-body');

    // Page Content Editor
    const selectPageKey = document.getElementById('select-page-key');
    const pageContentEditor = document.getElementById('page-content-editor');
    const editorHeading = document.getElementById('editor-heading');
    const editorDynamicFields = document.getElementById('editor-dynamic-fields');
    const editorTitleInput = document.getElementById('editor-title');
    const editorForm = document.getElementById('editor-form');

    // ── Init ──────────────────────────────────────────────────────────
    async function init() {
        setupAuthListeners();
        if (token) {
            const ok = await checkToken();
            if (ok) {
                hideLogin();
                loadTab('dashboard');
            } else {
                showLogin();
            }
        } else {
            showLogin();
        }
        setupTabListeners();
        setupCrudListeners();
    }

    // ── Authentication ────────────────────────────────────────────────
    function showLogin() {
        if (loginWrapper) loginWrapper.style.display = 'flex';
    }

    function hideLogin() {
        if (loginWrapper) loginWrapper.style.display = 'none';
    }

    async function checkToken() {
        try {
            const res = await fetch('/api/admin/verify', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            return res.ok;
        } catch(e) {
            return false;
        }
    }

    function setupAuthListeners() {
        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const usernameInput = document.getElementById('username').value;
                const passwordInput = document.getElementById('password').value;
                
                try {
                    const res = await fetch('/api/admin/login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username: usernameInput, password: passwordInput })
                    });
                    
                    if (!res.ok) {
                        const errData = await res.json();
                        throw new Error(errData.detail || 'Authentication failed');
                    }
                    
                    const data = await res.json();
                    token = data.token;
                    localStorage.setItem('scentice_admin_token', token);
                    hideLogin();
                    if (typeof Toast !== 'undefined') Toast.show('Welcome back, Admin!', 'success');
                    loadTab('dashboard');
                } catch(err) {
                    console.error(err);
                    if (typeof Toast !== 'undefined') Toast.show(err.message || 'Login failed', 'error');
                }
            });
        }

        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                localStorage.removeItem('scentice_admin_token');
                token = null;
                showLogin();
                if (typeof Toast !== 'undefined') Toast.show('Logged out successfully', 'info');
            });
        }
    }

    // ── Tab Switching & Routing ───────────────────────────────────────
    function setupTabListeners() {
        sidebarMenuItems.forEach(item => {
            item.addEventListener('click', () => {
                sidebarMenuItems.forEach(mi => mi.classList.remove('active'));
                item.classList.add('active');
                
                const tab = item.dataset.tab;
                loadTab(tab);
            });
        });
    }

    function loadTab(tab) {
        activeTab = tab;
        
        // Toggle view visibility
        tabViews.forEach(view => {
            if (view.id === `view-${tab}`) {
                view.style.display = 'block';
            } else {
                view.style.display = 'none';
            }
        });

        // Trigger fetches
        if (tab === 'dashboard') loadDashboardStats();
        else if (tab === 'orders') loadOrders();
        else if (tab === 'products') loadProducts();
        else if (tab === 'collections') loadCollections();
        else if (tab === 'content') setupPagesEditor();
    }

    // ── Dashboard Analytics ───────────────────────────────────────────
    async function loadDashboardStats() {
        try {
            const res = await fetch('/api/admin/dashboard', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.status === 401) { showLogin(); return; }
            if (!res.ok) throw new Error();

            const data = await res.json();
            statsSales.textContent = `Rs. ${data.total_sales_pkr.toLocaleString('en-PK')}`;
            statsOrders.textContent = data.orders_count;
            statsPending.textContent = data.pending_verifications;
            statsPerfumes.textContent = data.perfumes_count;
        } catch(e) {
            console.error('Stats error:', e);
        }
    }

    // ── Orders Management ─────────────────────────────────────────────
    async function loadOrders() {
        if (!ordersTableBody) return;
        ordersTableBody.innerHTML = '<tr><td colspan="8">Loading orders...</td></tr>';
        
        try {
            const res = await fetch('/api/admin/orders', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.status === 401) { showLogin(); return; }
            if (!res.ok) throw new Error();

            const orders = await res.json();
            ordersTableBody.innerHTML = '';
            
            if (orders.length === 0) {
                ordersTableBody.innerHTML = '<tr><td colspan="8">No orders placed yet.</td></tr>';
                return;
            }

            orders.forEach(o => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><strong>${escapeHtml(o.order_ref)}</strong></td>
                    <td>${escapeHtml(o.customer_name)}</td>
                    <td>${escapeHtml(o.city)}</td>
                    <td>${escapeHtml(o.payment_method)}</td>
                    <td><code style="font-size:0.8rem;">${escapeHtml(o.payment_txid || '-')}</code></td>
                    <td>Rs. ${parseFloat(o.total_payable).toLocaleString('en-PK')}</td>
                    <td><span class="badge badge-${o.status.toLowerCase()}">${escapeHtml(o.status)}</span></td>
                    <td>
                        <button class="btn-action btn-action-edit btn-view-order" data-id="${o.id}">Manage</button>
                    </td>
                `;
                
                tr.querySelector('.btn-view-order').addEventListener('click', () => {
                    openOrderDetails(o);
                });
                
                ordersTableBody.appendChild(tr);
            });
        } catch(e) {
            console.error(e);
            ordersTableBody.innerHTML = '<tr><td colspan="8" style="color:var(--error);">Failed to load orders.</td></tr>';
        }
    }

    function openOrderDetails(order) {
        document.getElementById('order-detail-ref').textContent = `Order ${order.order_ref}`;
        document.getElementById('order-detail-name').textContent = order.customer_name;
        document.getElementById('order-detail-phone').textContent = order.phone;
        document.getElementById('order-detail-city').textContent = order.city;
        document.getElementById('order-detail-province').textContent = order.province;
        document.getElementById('order-detail-address').textContent = order.address;
        document.getElementById('order-detail-method').textContent = order.payment_method;
        document.getElementById('order-detail-txid').textContent = order.payment_txid || 'N/A';
        document.getElementById('order-detail-date').textContent = new Date(order.created_at).toLocaleString('en-PK');
        document.getElementById('order-detail-total').textContent = `Rs. ${parseFloat(order.total_payable).toLocaleString('en-PK')}`;
        
        // Inject items list
        const itemsList = document.getElementById('order-detail-items');
        itemsList.innerHTML = '';
        order.items.forEach(it => {
            const div = document.createElement('div');
            div.className = 'order-item-row';
            div.innerHTML = `
                <span>${escapeHtml(it.perfume_name)} (x${it.qty})</span>
                <strong>Rs. ${(it.unit_price * it.qty).toLocaleString('en-PK')}</strong>
            `;
            itemsList.appendChild(div);
        });

        // Set form fields
        document.getElementById('order-detail-id').value = order.id;
        document.getElementById('order-status-select').value = order.status;

        openAdminModal('modal-order-details');
    }

    // ── Perfume CRUD Operations ───────────────────────────────────────
    async function loadProducts() {
        if (!productsTableBody) return;
        productsTableBody.innerHTML = '<tr><td colspan="9">Loading products...</td></tr>';

        try {
            // Load collections mapping first if empty
            if (localCollections.length === 0) {
                const colRes = await fetch('/api/admin/collections', {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                localCollections = colRes.ok ? await colRes.json() : [];
                populateCollectionsDropdown();
            }

            const res = await fetch('/api/admin/perfumes', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.status === 401) { showLogin(); return; }
            if (!res.ok) throw new Error();

            localPerfumes = await res.json();
            productsTableBody.innerHTML = '';

            if (localPerfumes.length === 0) {
                productsTableBody.innerHTML = '<tr><td colspan="9">No products in catalog.</td></tr>';
                return;
            }

            localPerfumes.forEach(p => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${p.id}</td>
                    <td><img src="${escapeHtml(p.image_url)}" style="width:36px; height:45px; object-fit:cover; border-radius:4px;" alt=""></td>
                    <td><strong>${escapeHtml(p.name)}</strong></td>
                    <td>${escapeHtml(p.scent_group)}</td>
                    <td>${escapeHtml(p.intensity)}</td>
                    <td>Rs. ${parseFloat(p.price_pkr).toLocaleString('en-PK')}</td>
                    <td>L: ${p.longevity_rating} | S: ${p.sillage_rating}</td>
                    <td style="font-size:0.8rem; color:var(--muted)">
                        T: ${escapeHtml(p.top_note)}<br>
                        H: ${escapeHtml(p.heart_note)}<br>
                        B: ${escapeHtml(p.base_note)}
                    </td>
                    <td>
                        <button class="btn-action btn-action-edit btn-edit-product" data-id="${p.id}">Edit</button>
                        <button class="btn-action btn-action-delete btn-delete-product" data-id="${p.id}">Prune</button>
                    </td>
                `;

                tr.querySelector('.btn-edit-product').addEventListener('click', () => {
                    openProductModal(p);
                });

                tr.querySelector('.btn-delete-product').addEventListener('click', () => {
                    if (confirm(`Are you sure you want to delete ${p.name}?`)) {
                        deleteProduct(p.id);
                    }
                });

                productsTableBody.appendChild(tr);
            });
        } catch(e) {
            console.error(e);
            productsTableBody.innerHTML = '<tr><td colspan="9" style="color:var(--error);">Failed to load products.</td></tr>';
        }
    }

    function populateCollectionsDropdown() {
        const select = document.getElementById('prod-collection');
        if (!select) return;
        select.innerHTML = '<option value="">None</option>';
        localCollections.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = c.name;
            select.appendChild(opt);
        });
    }

    function openProductModal(perfume = null) {
        const form = document.getElementById('product-form');
        form.reset();

        if (perfume) {
            document.getElementById('product-modal-title').textContent = `Edit Fragrance: ${perfume.name}`;
            document.getElementById('product-id').value = perfume.id;
            document.getElementById('prod-name').value = perfume.name;
            document.getElementById('prod-price').value = perfume.price_pkr;
            document.getElementById('prod-group').value = perfume.scent_group;
            document.getElementById('prod-intensity').value = perfume.intensity;
            document.getElementById('prod-top').value = perfume.top_note;
            document.getElementById('prod-heart').value = perfume.heart_note;
            document.getElementById('prod-base').value = perfume.base_note;
            document.getElementById('prod-longevity').value = perfume.longevity_rating;
            document.getElementById('prod-sillage').value = perfume.sillage_rating;
            document.getElementById('prod-image').value = perfume.image_url;
            document.getElementById('prod-image-2').value = perfume.image_url_2 || '';
            document.getElementById('prod-image-3').value = perfume.image_url_3 || '';
            document.getElementById('prod-collection').value = perfume.collection_id || '';
        } else {
            document.getElementById('product-modal-title').textContent = 'Add New Perfume';
            document.getElementById('product-id').value = '';
            document.getElementById('prod-image-2').value = '';
            document.getElementById('prod-image-3').value = '';
        }

        openAdminModal('modal-product');
    }

    async function deleteProduct(id) {
        try {
            const res = await fetch(`/api/admin/perfumes/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                if (typeof Toast !== 'undefined') Toast.show('Fragrance deleted successfully!', 'success');
                loadProducts();
            } else {
                throw new Error();
            }
        } catch(e) {
            if (typeof Toast !== 'undefined') Toast.show('Failed to delete fragrance', 'error');
        }
    }

    // ── Collections CRUD Operations ───────────────────────────────────
    async function loadCollections() {
        if (!collectionsTableBody) return;
        collectionsTableBody.innerHTML = '<tr><td colspan="5">Loading collections...</td></tr>';

        try {
            const res = await fetch('/api/admin/collections', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.status === 401) { showLogin(); return; }
            if (!res.ok) throw new Error();

            localCollections = await res.json();
            populateCollectionsDropdown();
            collectionsTableBody.innerHTML = '';

            if (localCollections.length === 0) {
                collectionsTableBody.innerHTML = '<tr><td colspan="5">No collections in database.</td></tr>';
                return;
            }

            localCollections.forEach(c => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${c.id}</td>
                    <td><strong>${escapeHtml(c.name)}</strong></td>
                    <td style="font-size:0.85rem; color:var(--muted)">${escapeHtml(c.description)}</td>
                    <td style="font-size:0.8rem; word-break:break-all;"><code>${escapeHtml(c.image_url || '-')}</code></td>
                    <td>
                        <button class="btn-action btn-action-edit btn-edit-col" data-id="${c.id}">Edit</button>
                        <button class="btn-action btn-action-delete btn-delete-col" data-id="${c.id}">Prune</button>
                    </td>
                `;

                tr.querySelector('.btn-edit-col').addEventListener('click', () => {
                    openCollectionModal(c);
                });

                tr.querySelector('.btn-delete-col').addEventListener('click', () => {
                    if (confirm(`Are you sure you want to delete ${c.name}? Perfumes in this collection will not be deleted but will be unlinked.`)) {
                        deleteCollection(c.id);
                    }
                });

                collectionsTableBody.appendChild(tr);
            });
        } catch(e) {
            console.error(e);
            collectionsTableBody.innerHTML = '<tr><td colspan="5" style="color:var(--error);">Failed to load collections.</td></tr>';
        }
    }

    function openCollectionModal(col = null) {
        const form = document.getElementById('collection-form');
        form.reset();

        if (col) {
            document.getElementById('collection-modal-title').textContent = `Edit Collection: ${col.name}`;
            document.getElementById('collection-id').value = col.id;
            document.getElementById('col-name').value = col.name;
            document.getElementById('col-desc').value = col.description;
            document.getElementById('col-image').value = col.image_url || '';
        } else {
            document.getElementById('collection-modal-title').textContent = 'Add Olfactory Collection';
            document.getElementById('collection-id').value = '';
        }

        openAdminModal('modal-collection');
    }

    async function deleteCollection(id) {
        try {
            const res = await fetch(`/api/admin/collections/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                if (typeof Toast !== 'undefined') Toast.show('Collection deleted successfully!', 'success');
                loadCollections();
            } else {
                throw new Error();
            }
        } catch(e) {
            if (typeof Toast !== 'undefined') Toast.show('Failed to delete collection', 'error');
        }
    }

    // ── Page Content Config Management ────────────────────────────────
    function setupPagesEditor() {
        if (!selectPageKey) return;
        
        selectPageKey.value = '';
        pageContentEditor.style.display = 'none';

        // Load listener
        selectPageKey.removeEventListener('change', onPageKeySelect);
        selectPageKey.addEventListener('change', onPageKeySelect);
    }

    async function onPageKeySelect() {
        const key = selectPageKey.value;
        if (!key) {
            pageContentEditor.style.display = 'none';
            return;
        }

        activePageKey = key;
        pageContentEditor.style.display = 'block';
        editorDynamicFields.innerHTML = '<p>Loading page details...</p>';

        try {
            const res = await fetch(`/api/pages/${key}`);
            if (!res.ok) throw new Error();

            const data = await res.json();
            activePageData = data;
            
            editorTitleInput.value = data.title;
            editorHeading.textContent = `Configure Section: ${data.title}`;

            const content = JSON.parse(data.content_json);
            renderEditorFields(key, content);
        } catch(e) {
            console.error(e);
            editorDynamicFields.innerHTML = '<p style="color:var(--error);">Failed to load page config.</p>';
        }
    }

    function renderEditorFields(key, content) {
        editorDynamicFields.innerHTML = '';

        if (key === 'about') {
            editorDynamicFields.innerHTML = `
                <div class="form-group">
                    <label>Story Subtitle Header</label>
                    <input type="text" id="about-story-title" class="form-input" value="${escapeHtml(content.story_title || '')}" required>
                </div>
                <div class="form-group">
                    <label>Paragraph 1 (Main Introduction)</label>
                    <textarea id="about-p1" class="form-textarea" rows="3" required>${escapeHtml(content.paragraphs ? content.paragraphs[0] : '')}</textarea>
                </div>
                <div class="form-group">
                    <label>Paragraph 2 (Sourcing and Craft)</label>
                    <textarea id="about-p2" class="form-textarea" rows="3" required>${escapeHtml(content.paragraphs ? content.paragraphs[1] : '')}</textarea>
                </div>
                <div class="form-group">
                    <label>Paragraph 3 (Packaging & Core Sillage)</label>
                    <textarea id="about-p3" class="form-textarea" rows="3" required>${escapeHtml(content.paragraphs ? content.paragraphs[2] : '')}</textarea>
                </div>
                
                <h4 style="font-size:0.8rem; text-transform:uppercase; color:var(--gold); margin:20px 0 10px 0;">Stats Counter Metrics</h4>
                <div class="form-row">
                    <div class="form-group">
                        <label>Stat 1 Number (e.g. 8)</label>
                        <input type="text" id="about-s1-num" class="form-input" value="${escapeHtml(content.stats ? content.stats[0].number : '')}" required>
                    </div>
                    <div class="form-group">
                        <label>Stat 1 Label (e.g. Signature Scents)</label>
                        <input type="text" id="about-s1-lbl" class="form-input" value="${escapeHtml(content.stats ? content.stats[0].label : '')}" required>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Stat 2 Number (e.g. 50ml)</label>
                        <input type="text" id="about-s2-num" class="form-input" value="${escapeHtml(content.stats ? content.stats[1].number : '')}" required>
                    </div>
                    <div class="form-group">
                        <label>Stat 2 Label (e.g. Premium Bottles)</label>
                        <input type="text" id="about-s2-lbl" class="form-input" value="${escapeHtml(content.stats ? content.stats[1].label : '')}" required>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Stat 3 Number (e.g. 24h+)</label>
                        <input type="text" id="about-s3-num" class="form-input" value="${escapeHtml(content.stats ? content.stats[2].number : '')}" required>
                    </div>
                    <div class="form-group">
                        <label>Stat 3 Label (e.g. Lasting Power)</label>
                        <input type="text" id="about-s3-lbl" class="form-input" value="${escapeHtml(content.stats ? content.stats[2].label : '')}" required>
                    </div>
                </div>
                
                <div class="form-group" style="margin-top:15px;">
                    <label>Founder's Message / Motto Quote</label>
                    <input type="text" id="about-founder" class="form-input" value="${escapeHtml(content.founder_message || '')}">
                </div>
            `;
        } else if (key === 'contact') {
            editorDynamicFields.innerHTML = `
                <div class="form-row">
                    <div class="form-group">
                        <label>Support Phone Number</label>
                        <input type="text" id="contact-phone" class="form-input" value="${escapeHtml(content.phone || '')}" required>
                    </div>
                    <div class="form-group">
                        <label>WhatsApp Link Mobile ID (e.g. 923161744253)</label>
                        <input type="text" id="contact-whatsapp" class="form-input" value="${escapeHtml(content.whatsapp || '')}" required>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Instagram Handle (e.g. scentice.shop)</label>
                        <input type="text" id="contact-instagram" class="form-input" value="${escapeHtml(content.instagram || '')}" required>
                    </div>
                    <div class="form-group">
                        <label>Support Email Address</label>
                        <input type="email" id="contact-email" class="form-input" value="${escapeHtml(content.email || '')}" required>
                    </div>
                </div>
                <div class="form-group">
                    <label>Store Showroom Address</label>
                    <input type="text" id="contact-address" class="form-input" value="${escapeHtml(content.address || '')}" required>
                </div>
                <div class="form-group">
                    <label>Operating Timings</label>
                    <input type="text" id="contact-timings" class="form-input" value="${escapeHtml(content.timings || '')}" required>
                </div>
                <div class="form-group">
                    <label>Google Maps Embed URL src</label>
                    <textarea id="contact-map" class="form-textarea" rows="2" required>${escapeHtml(content.map_embed || '')}</textarea>
                </div>
            `;
        } else if (key === 'policies') {
            editorDynamicFields.innerHTML = `
                <h4 style="font-size:0.8rem; text-transform:uppercase; color:var(--gold); margin:10px 0;">Shipping Policy Section</h4>
                <div class="form-group">
                    <label>Shipping Title</label>
                    <input type="text" id="policies-ship-title" class="form-input" value="${escapeHtml(content.shipping ? content.shipping.title : '')}" required>
                </div>
                <div class="form-group">
                    <label>Shipping Content</label>
                    <textarea id="policies-ship-content" class="form-textarea" rows="3" required>${escapeHtml(content.shipping ? content.shipping.content : '')}</textarea>
                </div>
                
                <h4 style="font-size:0.8rem; text-transform:uppercase; color:var(--gold); margin:20px 0 10px 0;">Returns & Exchange Section</h4>
                <div class="form-group">
                    <label>Returns Title</label>
                    <input type="text" id="policies-ret-title" class="form-input" value="${escapeHtml(content.returns ? content.returns.title : '')}" required>
                </div>
                <div class="form-group">
                    <label>Returns Content</label>
                    <textarea id="policies-ret-content" class="form-textarea" rows="3" required>${escapeHtml(content.returns ? content.returns.content : '')}</textarea>
                </div>
                
                <h4 style="font-size:0.8rem; text-transform:uppercase; color:var(--gold); margin:20px 0 10px 0;">Privacy & Security Section</h4>
                <div class="form-group">
                    <label>Privacy Title</label>
                    <input type="text" id="policies-priv-title" class="form-input" value="${escapeHtml(content.privacy ? content.privacy.title : '')}" required>
                </div>
                <div class="form-group">
                    <label>Privacy Content</label>
                    <textarea id="policies-priv-content" class="form-textarea" rows="3" required>${escapeHtml(content.privacy ? content.privacy.content : '')}</textarea>
                </div>
            `;
        }
    }

    async function savePageContent(e) {
        e.preventDefault();
        const saveBtn = editorForm.querySelector('button[type="submit"]');
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving Changes...';

        let contentObj = {};

        if (activePageKey === 'about') {
            contentObj = {
                story_title: document.getElementById('about-story-title').value,
                paragraphs: [
                    document.getElementById('about-p1').value,
                    document.getElementById('about-p2').value,
                    document.getElementById('about-p3').value
                ],
                stats: [
                    { number: document.getElementById('about-s1-num').value, label: document.getElementById('about-s1-lbl').value },
                    { number: document.getElementById('about-s2-num').value, label: document.getElementById('about-s2-lbl').value },
                    { number: document.getElementById('about-s3-num').value, label: document.getElementById('about-s3-lbl').value }
                ],
                founder_message: document.getElementById('about-founder').value
            };
        } else if (activePageKey === 'contact') {
            contentObj = {
                phone: document.getElementById('contact-phone').value,
                whatsapp: document.getElementById('contact-whatsapp').value,
                instagram: document.getElementById('contact-instagram').value,
                email: document.getElementById('contact-email').value,
                address: document.getElementById('contact-address').value,
                timings: document.getElementById('contact-timings').value,
                map_embed: document.getElementById('contact-map').value
            };
        } else if (activePageKey === 'policies') {
            contentObj = {
                shipping: {
                    title: document.getElementById('policies-ship-title').value,
                    content: document.getElementById('policies-ship-content').value
                },
                returns: {
                    title: document.getElementById('policies-ret-title').value,
                    content: document.getElementById('policies-ret-content').value
                },
                privacy: {
                    title: document.getElementById('policies-priv-title').value,
                    content: document.getElementById('policies-priv-content').value
                }
            };
        }

        const payload = {
            title: editorTitleInput.value,
            content_json: JSON.stringify(contentObj)
        };

        try {
            const res = await fetch(`/api/admin/pages/${activePageKey}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error();
            
            if (typeof Toast !== 'undefined') Toast.show('Page config updated successfully!', 'success');
        } catch(err) {
            console.error(err);
            if (typeof Toast !== 'undefined') Toast.show('Failed to save page configuration', 'error');
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Page Changes';
        }
    }

    // ── Forms Submission & Listeners ─────────────────────────────────
    function setupCrudListeners() {
        // Form submits
        const orderStatusForm = document.getElementById('order-status-form');
        if (orderStatusForm) {
            orderStatusForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const id = document.getElementById('order-detail-id').value;
                const statusVal = document.getElementById('order-status-select').value;
                
                try {
                    const res = await fetch(`/api/admin/orders/${id}/status`, {
                        method: 'PUT',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify({ status: statusVal })
                    });
                    
                    if (!res.ok) throw new Error();
                    
                    if (typeof Toast !== 'undefined') Toast.show('Order status updated!', 'success');
                    closeAdminModal('modal-order-details');
                    loadOrders();
                } catch(err) {
                    if (typeof Toast !== 'undefined') Toast.show('Failed to update status', 'error');
                }
            });
        }

        const btnDeleteOrder = document.getElementById('btn-delete-order');
        if (btnDeleteOrder) {
            btnDeleteOrder.addEventListener('click', async () => {
                const id = document.getElementById('order-detail-id').value;
                if (confirm('Are you sure you want to permanently delete this order record?')) {
                    try {
                        const res = await fetch(`/api/admin/orders/${id}`, {
                            method: 'DELETE',
                            headers: { 'Authorization': `Bearer ${token}` }
                        });
                        if (!res.ok) throw new Error();
                        
                        if (typeof Toast !== 'undefined') Toast.show('Order record deleted', 'info');
                        closeAdminModal('modal-order-details');
                        loadOrders();
                    } catch(err) {
                        if (typeof Toast !== 'undefined') Toast.show('Failed to delete order', 'error');
                    }
                }
            });
        }

        const productForm = document.getElementById('product-form');
        if (productForm) {
            productForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const id = document.getElementById('product-id').value;
                
                const colVal = document.getElementById('prod-collection').value;
                const payload = {
                    name: document.getElementById('prod-name').value,
                    price_pkr: parseFloat(document.getElementById('prod-price').value),
                    scent_group: document.getElementById('prod-group').value,
                    intensity: document.getElementById('prod-intensity').value,
                    top_note: document.getElementById('prod-top').value,
                    heart_note: document.getElementById('prod-heart').value,
                    base_note: document.getElementById('prod-base').value,
                    longevity_rating: parseInt(document.getElementById('prod-longevity').value),
                    sillage_rating: parseInt(document.getElementById('prod-sillage').value),
                    image_url: document.getElementById('prod-image').value,
                    image_url_2: document.getElementById('prod-image-2').value || null,
                    image_url_3: document.getElementById('prod-image-3').value || null,
                    collection_id: colVal === '' ? null : parseInt(colVal)
                };

                const method = id ? 'PUT' : 'POST';
                const url = id ? `/api/admin/perfumes/${id}` : '/api/admin/perfumes';

                try {
                    const res = await fetch(url, {
                        method: method,
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify(payload)
                    });

                    if (!res.ok) throw new Error();

                    if (typeof Toast !== 'undefined') {
                        Toast.show(id ? 'Fragrance updated successfully!' : 'New fragrance added to catalog!', 'success');
                    }
                    closeAdminModal('modal-product');
                    loadProducts();
                } catch(err) {
                    if (typeof Toast !== 'undefined') Toast.show('Failed to save product', 'error');
                }
            });
        }

        const collectionForm = document.getElementById('collection-form');
        if (collectionForm) {
            collectionForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const id = document.getElementById('collection-id').value;
                
                const payload = {
                    name: document.getElementById('col-name').value,
                    description: document.getElementById('col-desc').value,
                    image_url: document.getElementById('col-image').value || null
                };

                const method = id ? 'PUT' : 'POST';
                const url = id ? `/api/admin/collections/${id}` : '/api/admin/collections';

                try {
                    const res = await fetch(url, {
                        method: method,
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify(payload)
                    });

                    if (!res.ok) {
                        const errData = await res.json();
                        throw new Error(errData.detail || 'Failed to save collection');
                    }

                    if (typeof Toast !== 'undefined') {
                        Toast.show(id ? 'Collection updated!' : 'Curated collection created!', 'success');
                    }
                    closeAdminModal('modal-collection');
                    loadCollections();
                } catch(err) {
                    if (typeof Toast !== 'undefined') Toast.show(err.message || 'Failed to save collection', 'error');
                }
            });
        }

        if (editorForm) {
            editorForm.addEventListener('submit', savePageContent);
        }

        // Add buttons trigger
        const btnAddProduct = document.getElementById('btn-add-product');
        if (btnAddProduct) {
            btnAddProduct.addEventListener('click', () => {
                openProductModal();
            });
        }

        const btnAddCollection = document.getElementById('btn-add-collection');
        if (btnAddCollection) {
            btnAddCollection.addEventListener('click', () => {
                openCollectionModal();
            });
        }
    }

    // ── Helper functions ──────────────────────────────────────────────
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = String(text);
        return div.innerHTML;
    }

    // ── Public API ───────────────────────────────────────────────────
    return {
        init,
        loadTab
    };
})();

// Helper function to manage active state on modals globally
function openAdminModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        document.body.classList.add('modal-open');
    }
}

function closeAdminModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
        document.body.classList.remove('modal-open');
    }
}

// Boot on DOM load
document.addEventListener('DOMContentLoaded', AdminPortal.init);
