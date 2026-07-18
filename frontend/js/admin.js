/**
 * Scentice — Admin Portal JS Controller
 * Handles token authorization, tab switching, dashboard metrics, orders decryption/status updates,
 * perfumes CRUD, collections CRUD, and dynamic page content serialization.
 */

const AdminPortal = (() => {
    // Automatically redirect API calls to local server if opened via file:// protocol or port mismatch
    const originalFetch = window.fetch;
    window.fetch = function(input, init) {
        let url = input;
        if (typeof url === 'string' && url.startsWith('/api')) {
            const isLocalFile = window.location.protocol === 'file:';
            const isPortMismatch = window.location.port === '8000';
            if (isLocalFile || isPortMismatch) {
                url = 'http://127.0.0.1:8080' + url;
            }
        }
        return originalFetch(url, init);
    };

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
            const logoutAction = () => {
                localStorage.removeItem('scentice_admin_token');
                token = null;
                showLogin();
                if (typeof Toast !== 'undefined') Toast.show('Logged out successfully', 'info');
            };
            const btn = logoutBtn.querySelector('button');
            if (btn) btn.addEventListener('click', (e) => { e.stopPropagation(); logoutAction(); });
            logoutBtn.addEventListener('click', logoutAction);
        }
    }

    // ── Tab Switching & Routing ───────────────────────────────────────
    function setupTabListeners() {
        sidebarMenuItems.forEach(item => {
            const btn = item.querySelector('button');
            const handler = (e) => {
                e.stopPropagation();
                sidebarMenuItems.forEach(mi => mi.classList.remove('active'));
                item.classList.add('active');
                
                const tab = item.dataset.tab;
                loadTab(tab);
            };
            if (btn) btn.addEventListener('click', handler);
            item.addEventListener('click', handler);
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
    let registeredComponents = [];
    let activeComponents = [];

    function setupPagesEditor() {
        if (!selectPageKey) return;
        
        selectPageKey.value = '';
        pageContentEditor.style.display = 'none';

        // Load listener
        selectPageKey.removeEventListener('change', onPageKeySelect);
        selectPageKey.addEventListener('change', onPageKeySelect);

        // Add Component to Page Button
        const btnAddCompToPage = document.getElementById('btn-add-comp-to-page');
        if (btnAddCompToPage) {
            const newBtn = btnAddCompToPage.cloneNode(true);
            btnAddCompToPage.parentNode.replaceChild(newBtn, btnAddCompToPage);
            newBtn.addEventListener('click', addComponentToPage);
        }
    }

    async function onPageKeySelect() {
        const route = selectPageKey.value;
        if (!route) {
            pageContentEditor.style.display = 'none';
            return;
        }

        activePageKey = route;
        pageContentEditor.style.display = 'block';
        editorDynamicFields.innerHTML = '<p>Loading layout configuration...</p>';

        try {
            // 1. Fetch Registered Components (schemas)
            const compRes = await fetch('/api/cms/components');
            if (!compRes.ok) throw new Error('Failed to fetch components registry');
            registeredComponents = await compRes.json();

            // Populate the "Choose Component" dropdown
            const selectAddComp = document.getElementById('select-add-component');
            if (selectAddComp) {
                selectAddComp.innerHTML = '<option value="">-- Choose Component --</option>';
                registeredComponents.forEach(c => {
                    selectAddComp.innerHTML += `<option value="${c.name}">${c.name} - ${c.description || ''}</option>`;
                });
            }

            // 2. Fetch page layout
            const layoutRes = await fetch(`/api/layout?route=${encodeURIComponent(route)}`);
            let layoutData = { page: { title: 'New Route', seo_description: '', seo_keywords: '', is_published: true }, components: [] };
            
            if (layoutRes.ok) {
                layoutData = await layoutRes.json();
            } else if (layoutRes.status !== 404) {
                throw new Error('Failed to fetch layout');
            }

            // Populate metadata inputs
            editorTitleInput.value = layoutData.page.title || '';
            document.getElementById('editor-seo-desc').value = layoutData.page.seo_description || '';
            document.getElementById('editor-seo-keys').value = layoutData.page.seo_keywords || '';
            document.getElementById('editor-published').checked = layoutData.page.is_published !== false;

            // Cache active components
            activeComponents = layoutData.components.map(c => ({
                name: c.name,
                sort_order: c.sort_order,
                content: c.content,
                is_active: c.is_active !== false
            }));

            renderActiveComponents();

        } catch (err) {
            console.error('Setup pages editor error:', err);
            editorDynamicFields.innerHTML = `<p style="color:var(--error);">${escapeHtml(err.message || 'Error occurred')}</p>`;
        }
    }

    function renderActiveComponents() {
        editorDynamicFields.innerHTML = '';
        if (activeComponents.length === 0) {
            editorDynamicFields.innerHTML = '<p class="text-on-surface-variant text-center py-6">No components active on this page. Choose a component above to add one.</p>';
            return;
        }

        // Sort by sort_order
        activeComponents.sort((a, b) => a.sort_order - b.sort_order);

        activeComponents.forEach((comp, index) => {
            const registry = registeredComponents.find(c => c.name === comp.name);
            const schema = registry ? registry.schema : { properties: {} };
            const prefix = `comp-${index}`;

            const card = document.createElement('div');
            card.className = 'component-config-card bg-surface-container-lowest p-6';
            card.style.border = '1px solid var(--admin-border)';
            card.style.position = 'relative';

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px; border-b:1px solid var(--admin-border); padding-bottom:10px;">
                    <h5 style="font-family: var(--font-heading); font-size:1.1rem; color:var(--gold); display:flex; align-items:center; gap:10px;">
                        <span>#${index + 1}: ${comp.name}</span>
                        <span style="font-size:11px; font-weight:normal; color:var(--muted);">${registry ? registry.description : ''}</span>
                    </h5>
                    <div style="display:flex; align-items:center; gap:15px;">
                        <div class="form-group" style="margin-bottom:0; display:flex; align-items:center; gap:5px;">
                            <label style="margin-bottom:0; font-size:11px;">Order:</label>
                            <input type="number" class="form-input comp-sort-order" value="${comp.sort_order}" style="width:60px; height:28px; padding:0 4px; text-align:center;">
                        </div>
                        <div class="form-group" style="margin-bottom:0; display:flex; align-items:center; gap:5px;">
                            <input type="checkbox" class="comp-is-active" ${comp.is_active ? 'checked' : ''} style="cursor:pointer;">
                            <label style="margin-bottom:0; font-size:11px; cursor:pointer;">Active</label>
                        </div>
                        <button type="button" class="btn-action btn-action-delete delete-active-comp" style="margin:0; padding:4px 8px;">Delete</button>
                    </div>
                </div>
                <div class="component-fields-container">
                    ${generateFormFields(schema, comp.content, prefix)}
                </div>
            `;

            setupComponentCardListeners(card, index, schema, prefix);

            editorDynamicFields.appendChild(card);
        });
    }

    function setupComponentCardListeners(card, index, schema, prefix) {
        // Delete button
        card.querySelector('.delete-active-comp').addEventListener('click', () => {
            activeComponents.splice(index, 1);
            renderActiveComponents();
        });

        // Sort order input change
        card.querySelector('.comp-sort-order').addEventListener('change', (e) => {
            activeComponents[index].sort_order = parseInt(e.target.value) || 0;
        });

        // Active checkbox change
        card.querySelector('.comp-is-active').addEventListener('change', (e) => {
            activeComponents[index].is_active = e.target.checked;
        });

        // Array Add buttons
        card.querySelectorAll('.add-array-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const group = btn.closest('.array-object-group');
                const key = group.dataset.key;
                const container = group.querySelector('.array-items-container');
                const idx = container.children.length;
                
                const registry = registeredComponents.find(c => c.name === activeComponents[index].name);
                const propSchema = registry.schema.properties[key].items;
                const subkeys = Object.keys(propSchema.properties || {});

                const itemRow = document.createElement('div');
                itemRow.className = 'array-item-row';
                itemRow.dataset.index = idx;
                itemRow.style.display = 'flex';
                itemRow.style.gap = '10px';
                itemRow.style.marginBottom = '8px';
                itemRow.style.alignItems = 'center';

                itemRow.innerHTML = `
                    ${subkeys.map(sk => `
                        <input type="text" placeholder="${sk}" class="form-input array-subfield" data-subkey="${sk}" style="height:36px; padding:0 8px;">
                    `).join('')}
                    <button type="button" class="btn-action btn-action-delete remove-array-item" style="margin:0; height:36px; padding:0 12px;">✕</button>
                `;

                itemRow.querySelector('.remove-array-item').addEventListener('click', () => {
                    itemRow.remove();
                });

                container.appendChild(itemRow);
            });
        });

        // Array Remove buttons existing
        card.querySelectorAll('.remove-array-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                btn.closest('.array-item-row').remove();
            });
        });
    }

    function generateFormFields(schema, values, prefix) {
        let html = '';
        const props = schema.properties || {};
        for (const [key, prop] of Object.entries(props)) {
            const fieldId = `${prefix}-${key}`;
            const title = prop.title || key;
            const val = (values && values[key] !== undefined) ? values[key] : (prop.default !== undefined ? prop.default : '');

            if (prop.type === 'boolean') {
                const checked = val ? 'checked' : '';
                html += `
                    <div class="form-group" style="display:flex; align-items:center; gap:10px; margin-bottom:12px;">
                        <input type="checkbox" id="${fieldId}" data-key="${key}" data-type="boolean" ${checked} style="width:20px; height:20px; cursor:pointer;">
                        <label for="${fieldId}" style="margin-bottom:0; cursor:pointer; font-weight:600;">${title}</label>
                    </div>
                `;
            } else if (prop.enum) {
                html += `
                    <div class="form-group" style="margin-bottom:12px;">
                        <label for="${fieldId}">${title}</label>
                        <select id="${fieldId}" data-key="${key}" data-type="enum" class="form-select">
                            ${prop.enum.map(opt => `<option value="${opt}" ${opt === val ? 'selected' : ''}>${opt}</option>`).join('')}
                        </select>
                    </div>
                `;
            } else if (prop.type === 'array') {
                if (prop.items && prop.items.type === 'string') {
                    const arrVal = Array.isArray(val) ? val.join('\n') : '';
                    html += `
                        <div class="form-group" style="margin-bottom:12px;">
                            <label for="${fieldId}">${title} (One paragraph per line)</label>
                            <textarea id="${fieldId}" data-key="${key}" data-type="array-string" class="form-textarea" rows="4">${arrVal}</textarea>
                        </div>
                    `;
                } else if (prop.items && prop.items.type === 'object') {
                    const itemsHtml = (Array.isArray(val) ? val : []).map((item, idx) => {
                        const itemKeys = Object.keys(prop.items.properties || {});
                        return `
                            <div class="array-item-row" data-index="${idx}" style="display:flex; gap:10px; margin-bottom:8px; align-items:center;">
                                ${itemKeys.map(ik => `
                                    <input type="text" placeholder="${ik}" class="form-input array-subfield" data-subkey="${ik}" value="${item[ik] || ''}" style="height:36px; padding:0 8px;">
                                `).join('')}
                                <button type="button" class="btn-action btn-action-delete remove-array-item" style="margin:0; height:36px; padding:0 12px;">✕</button>
                            </div>
                        `;
                    }).join('');

                    html += `
                        <div class="form-group array-object-group" data-key="${key}" data-type="array-object" style="margin-bottom:12px; border:1px dashed var(--admin-border); padding:12px;">
                            <label style="font-weight:600; display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                                <span>${title}</span>
                                <button type="button" class="btn btn-outline btn-sm add-array-item" style="padding:4px 8px; font-size:10px;">+ Add Item</button>
                            </label>
                            <div class="array-items-container">
                                ${itemsHtml}
                            </div>
                        </div>
                    `;
                }
            } else {
                const isLong = key.includes('description') || key.includes('subtitle') || key.includes('content') || key.includes('address') || key.includes('founder') || key.includes('timings');
                if (isLong) {
                    html += `
                        <div class="form-group" style="margin-bottom:12px;">
                            <label for="${fieldId}">${title}</label>
                            <textarea id="${fieldId}" data-key="${key}" data-type="string" class="form-textarea" rows="3">${val}</textarea>
                        </div>
                    `;
                } else {
                    html += `
                        <div class="form-group" style="margin-bottom:12px;">
                            <label for="${fieldId}">${title}</label>
                            <input type="text" id="${fieldId}" data-key="${key}" data-type="string" class="form-input" value="${val}">
                        </div>
                    `;
                }
            }
        }
        return html;
    }

    function serializeFormFields(prefix, schema, wrapperEl) {
        const content = {};
        const props = schema.properties || {};
        for (const [key, prop] of Object.entries(props)) {
            const fieldId = `${prefix}-${key}`;
            const input = wrapperEl.querySelector(`#${fieldId}`);

            if (prop.type === 'boolean') {
                content[key] = input ? input.checked : false;
            } else if (prop.enum) {
                content[key] = input ? input.value : '';
            } else if (prop.type === 'array') {
                if (prop.items && prop.items.type === 'string') {
                    content[key] = input ? input.value.split('\n').map(s => s.trim()).filter(Boolean) : [];
                } else if (prop.items && prop.items.type === 'object') {
                    const itemRows = wrapperEl.querySelectorAll(`.array-object-group[data-key="${key}"] .array-item-row`);
                    const arr = [];
                    itemRows.forEach(row => {
                        const obj = {};
                        row.querySelectorAll('.array-subfield').forEach(sub => {
                            obj[sub.dataset.subkey] = sub.value;
                        });
                        arr.push(obj);
                    });
                    content[key] = arr;
                }
            } else {
                content[key] = input ? input.value : '';
            }
        }
        return content;
    }

    function addComponentToPage() {
        const selectAddComp = document.getElementById('select-add-component');
        const name = selectAddComp.value;
        if (!name) return;

        const registry = registeredComponents.find(c => c.name === name);
        if (!registry) return;

        const defaultContent = {};
        const props = registry.schema.properties || {};
        for (const [key, prop] of Object.entries(props)) {
            defaultContent[key] = prop.default !== undefined ? prop.default : (prop.type === 'array' ? [] : (prop.type === 'boolean' ? false : ''));
        }

        const maxSort = activeComponents.reduce((max, c) => Math.max(max, c.sort_order), 0);

        activeComponents.push({
            name: name,
            sort_order: maxSort + 10,
            content: defaultContent,
            is_active: true
        });

        selectAddComp.value = '';
        renderActiveComponents();
    }

    async function savePageContent(e) {
        e.preventDefault();
        const saveBtn = editorForm.querySelector('button[type="submit"]');
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving Changes...';

        const componentCards = editorDynamicFields.querySelectorAll('.component-config-card');
        const componentsPayload = [];

        try {
            componentCards.forEach((card, index) => {
                const comp = activeComponents[index];
                const registry = registeredComponents.find(c => c.name === comp.name);
                const schema = registry ? registry.schema : { properties: {} };
                const prefix = `comp-${index}`;

                const sortOrder = parseInt(card.querySelector('.comp-sort-order').value) || 0;
                const isActive = card.querySelector('.comp-is-active').checked;

                const content = serializeFormFields(prefix, schema, card);

                componentsPayload.push({
                    name: comp.name,
                    sort_order: sortOrder,
                    content: content,
                    is_active: isActive
                });
            });

            const payload = {
                route: activePageKey,
                page: {
                    title: editorTitleInput.value,
                    seo_description: document.getElementById('editor-seo-desc').value || null,
                    seo_keywords: document.getElementById('editor-seo-keys').value || null,
                    is_published: document.getElementById('editor-published').checked
                },
                components: componentsPayload
            };

            const res = await fetch('/api/layout', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                const errData = await res.json();
                throw new Error(errData.detail || 'Failed to update layout');
            }

            if (typeof Toast !== 'undefined') Toast.show('Layout configuration saved successfully!', 'success');
            
            // Reload configurator
            setupPagesEditor();
        } catch(err) {
            console.error('Save page error:', err);
            if (typeof Toast !== 'undefined') Toast.show(err.message || 'Failed to save layout configuration', 'error');
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save and Persist Layout Changes';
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
