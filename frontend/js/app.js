/**
 * Scentice — Core Application
 * Handles catalog fetching, collections loading, product drawer rendering, 
 * reviews submission, live search, catalog sorting, particles overlay, 
 * mobile menu, scroll reveal animations, and smooth navigation.
 */

const App = (() => {
    // State
    let allPerfumes = [];
    let allCollections = [];
    let activeFilter = 'all'; // can be 'all' or scent group
    let activeCollectionFilter = null; // can be collection_id

    // DOM Elements
    const productGrid = document.getElementById('product-grid');
    const productLoader = document.getElementById('product-loader');
    const filterBar = document.getElementById('filter-bar');
    const navbar = document.getElementById('navbar');
    const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
    const navLinks = document.getElementById('nav-links');
    const heroCanvas = document.getElementById('hero-particles');

    // Collections Grid
    const collectionsGrid = document.getElementById('collections-grid');

    // Search and Sort
    const catalogSearch = document.getElementById('catalog-search');
    const catalogSort = document.getElementById('catalog-sort');

    // Product Drawer
    const productDrawer = document.getElementById('product-drawer');
    const productDrawerClose = document.getElementById('product-drawer-close');
    const productDrawerBackdrop = document.getElementById('product-drawer-backdrop');
    const productDrawerBody = document.getElementById('product-drawer-body');

    // ── Init ──────────────────────────────────────────────────────────
    function init() {
        fetchCollections();
        fetchPerfumes();
        setupNavbar();
        setupFilters();
        setupSearchAndSort();
        setupDrawerListeners();
        setupMobileMenu();
        setupScrollAnimations();
        initHeroParticles();
        setupSmoothScroll();
    }

    // ── Fetch Collections ─────────────────────────────────────────────
    async function fetchCollections() {
        if (!collectionsGrid) return;
        try {
            const response = await fetch('/api/collections');
            if (!response.ok) throw new Error('Failed to fetch collections');
            allCollections = await response.json();
            renderCollections(allCollections);
        } catch (err) {
            console.error('Collections fetch error:', err);
            collectionsGrid.innerHTML = `
                <p style="color: var(--error); text-align: center; width: 100%;">Unable to load collections.</p>
            `;
        }
    }

    function renderCollections(collections) {
        collectionsGrid.innerHTML = '';
        if (collections.length === 0) {
            collectionsGrid.innerHTML = '<p>No collections available.</p>';
            return;
        }

        collections.forEach(col => {
            const card = document.createElement('div');
            card.className = 'collection-card';
            card.innerHTML = `
                <img src="${escapeHtml(col.image_url || '/static/images/hero_banner.png')}" 
                     class="collection-card-img" alt="${escapeHtml(col.name)}">
                <div class="collection-card-overlay">
                    <h3 class="collection-card-title">${escapeHtml(col.name)}</h3>
                    <p class="collection-card-desc">${escapeHtml(col.description)}</p>
                </div>
            `;
            
            // Clicking collection filters fragrances by this collection
            card.addEventListener('click', () => {
                activeCollectionFilter = col.id;
                
                // Highlight filter active state
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                
                // Add a visual notification that we are filtering by collection
                if (typeof Toast !== 'undefined') {
                    Toast.show(`Showing ${col.name}`, 'info');
                }
                
                filterAndRender();
                
                // Scroll to fragrances section
                const target = document.getElementById('collection');
                if (target) {
                    const navHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-height'));
                    const top = target.getBoundingClientRect().top + window.scrollY - navHeight;
                    window.scrollTo({ top, behavior: 'smooth' });
                }
            });
            
            collectionsGrid.appendChild(card);
        });
    }

    // ── Fetch Perfume Catalog ────────────────────────────────────────
    async function fetchPerfumes() {
        try {
            const response = await fetch('/api/perfumes');
            if (!response.ok) throw new Error('Failed to fetch catalog');

            allPerfumes = await response.json();
            filterAndRender();
        } catch (err) {
            console.error('Catalog fetch error:', err);
            if (productLoader) {
                productLoader.innerHTML = `
                    <p style="color: var(--error);">Unable to load catalog. Please refresh.</p>
                `;
            }
        }
    }

    // ── Filter and Render Fragrances ─────────────────────────────────
    function filterAndRender() {
        let filtered = [...allPerfumes];

        // 1. Scent Group filter (Woody, Floral, etc.)
        if (activeFilter !== 'all') {
            filtered = filtered.filter(p => p.scent_group === activeFilter);
        }

        // 2. Collection filter
        if (activeCollectionFilter !== null) {
            filtered = filtered.filter(p => p.collection_id === activeCollectionFilter);
        }

        // 3. Search keyword matching
        if (catalogSearch && catalogSearch.value.trim() !== '') {
            const query = catalogSearch.value.toLowerCase().trim();
            filtered = filtered.filter(p => 
                p.name.toLowerCase().includes(query) ||
                p.scent_group.toLowerCase().includes(query) ||
                p.top_note.toLowerCase().includes(query) ||
                p.heart_note.toLowerCase().includes(query) ||
                p.base_note.toLowerCase().includes(query)
            );
        }

        // 4. Sort logic
        if (catalogSort) {
            const sortBy = catalogSort.value;
            if (sortBy === 'price-low') {
                filtered.sort((a, b) => parseFloat(a.price_pkr) - parseFloat(b.price_pkr));
            } else if (sortBy === 'price-high') {
                filtered.sort((a, b) => parseFloat(b.price_pkr) - parseFloat(a.price_pkr));
            } else if (sortBy === 'alpha-az') {
                filtered.sort((a, b) => a.name.localeCompare(b.name));
            } else if (sortBy === 'longevity') {
                filtered.sort((a, b) => b.longevity_rating - a.longevity_rating);
            }
        }

        renderProducts(filtered);
    }

    // ── Render Product Grid ──────────────────────────────────────────
    function renderProducts(perfumes) {
        // Remove loader
        if (productLoader) productLoader.style.display = 'none';

        // Clear grid
        const existingCards = productGrid.querySelectorAll('.product-card');
        existingCards.forEach(card => card.remove());

        if (perfumes.length === 0) {
            const noMatch = document.createElement('div');
            noMatch.className = 'product-card no-products-msg';
            noMatch.style.gridColumn = '1 / -1';
            noMatch.style.textAlign = 'center';
            noMatch.style.padding = '3rem';
            noMatch.innerHTML = `<p>No fragrances match your selection.</p>`;
            productGrid.appendChild(noMatch);
            return;
        }

        // Remove no products message if any
        const msg = productGrid.querySelector('.no-products-msg');
        if (msg) msg.remove();

        perfumes.forEach((perfume, index) => {
            const card = createProductCard(perfume, index);
            productGrid.appendChild(card);
        });

        // Trigger staggered reveal animation
        requestAnimationFrame(() => {
            const cards = productGrid.querySelectorAll('.product-card');
            cards.forEach((card, i) => {
                setTimeout(() => {
                    card.classList.add('visible');
                }, i * 80);
            });
        });
    }

    function createProductCard(perfume, index) {
        const card = document.createElement('div');
        card.className = 'product-card';
        card.dataset.scentGroup = perfume.scent_group;

        card.innerHTML = `
            <div class="product-card-image">
                <img src="${escapeHtml(perfume.image_url)}"
                     alt="${escapeHtml(perfume.name)} by Scentice"
                     loading="${index < 3 ? 'eager' : 'lazy'}"
                     width="400" height="500">
                <span class="product-card-badge">${escapeHtml(perfume.scent_group)}</span>
            </div>
            <div class="product-card-body">
                <h3 class="product-card-name">${escapeHtml(perfume.name)}</h3>
                <p class="product-card-notes">
                    <span>Top:</span> ${escapeHtml(perfume.top_note)}<br>
                    <span>Heart:</span> ${escapeHtml(perfume.heart_note)}<br>
                    <span>Base:</span> ${escapeHtml(perfume.base_note)}
                </p>
                <div class="product-card-footer">
                    <span class="product-card-price">
                        Rs. ${formatPrice(perfume.price_pkr)}
                        <small> / ${escapeHtml(perfume.intensity)}</small>
                    </span>
                    <button class="view-details-btn"
                            data-id="${perfume.id}"
                            aria-label="View details of ${escapeHtml(perfume.name)}">
                        View Details
                    </button>
                </div>
            </div>
        `;

        // Click on product card opens Detail Drawer
        card.addEventListener('click', () => {
            openProductDrawer(perfume.id);
        });

        // Prevent detail trigger when clicking buttons inside card (if any were there)
        const btn = card.querySelector('.view-details-btn');
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            openProductDrawer(perfume.id);
        });

        return card;
    }

    // ── Search & Sort Event Listeners ─────────────────────────────────
    function setupSearchAndSort() {
        if (catalogSearch) {
            catalogSearch.addEventListener('input', () => {
                filterAndRender();
            });
        }
        if (catalogSort) {
            catalogSort.addEventListener('change', () => {
                filterAndRender();
            });
        }
    }

    // ── Scent Group Filters ──────────────────────────────────────────
    function setupFilters() {
        if (!filterBar) return;

        filterBar.addEventListener('click', (e) => {
            const btn = e.target.closest('.filter-btn');
            if (!btn) return;

            // Reset collection filter when clicking scent groups
            activeCollectionFilter = null;

            // Update active state
            filterBar.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            activeFilter = btn.dataset.filter;
            filterAndRender();
        });
    }

    // ── Product Detail Drawer Handling ────────────────────────────────
    function setupDrawerListeners() {
        if (productDrawerClose) {
            productDrawerClose.addEventListener('click', closeProductDrawer);
        }
        if (productDrawerBackdrop) {
            productDrawerBackdrop.addEventListener('click', closeProductDrawer);
        }
    }

    async function openProductDrawer(id) {
        if (!productDrawer) return;

        productDrawer.classList.add('active');
        document.body.classList.add('modal-open');
        productDrawerBody.innerHTML = `
            <div class="product-grid-loader">
                <div class="loader-spinner"></div>
                <p>Loading fragrance details...</p>
            </div>
        `;

        try {
            const perfume = allPerfumes.find(p => p.id === id);
            if (!perfume) throw new Error('Perfume not found in state');

            // Fetch reviews
            const reviewsRes = await fetch(`/api/perfumes/${id}/reviews`);
            const reviews = reviewsRes.ok ? await reviewsRes.json() : [];

            renderDrawerDetails(perfume, reviews);
        } catch (err) {
            console.error('Drawer details load error:', err);
            productDrawerBody.innerHTML = `
                <p style="color: var(--error); padding: 2rem; text-align: center;">Unable to load details.</p>
            `;
        }
    }

    function closeProductDrawer() {
        if (productDrawer) {
            productDrawer.classList.remove('active');
            document.body.classList.remove('modal-open');
        }
    }

    function renderDrawerDetails(perfume, reviews) {
        document.getElementById('drawer-product-name').textContent = perfume.name;
        
        // Calculate average review score
        const hasReviews = reviews.length > 0;
        const avgScore = hasReviews 
            ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
            : '0.0';

        const starMarkup = hasReviews 
            ? '★'.repeat(Math.round(avgScore)) + '☆'.repeat(5 - Math.round(avgScore))
            : '☆☆☆☆☆';

        // Suggest related products (matching scent group)
        const related = allPerfumes
            .filter(p => p.scent_group === perfume.scent_group && p.id !== perfume.id)
            .slice(0, 2);

        productDrawerBody.innerHTML = `
            <div class="drawer-product-image">
                <img src="${escapeHtml(perfume.image_url)}" alt="${escapeHtml(perfume.name)}">
            </div>
            
            <div class="drawer-product-meta">
                <span class="product-card-badge" style="display:inline-block; margin-bottom:10px;">${escapeHtml(perfume.scent_group)}</span>
                <h2>${escapeHtml(perfume.name)}</h2>
                <div class="reviews-average" style="margin: 8px 0 12px 0;">
                    <span class="stars-row">${starMarkup}</span>
                    <span style="font-size:0.9rem; color:var(--muted)">(${reviews.length} customer reviews)</span>
                </div>
                <span class="drawer-product-price">Rs. ${formatPrice(perfume.price_pkr)} <small>/ ${escapeHtml(perfume.intensity)}</small></span>
                
                <button class="btn btn-primary btn-full add-to-cart-drawer-btn" 
                        data-id="${perfume.id}" 
                        style="margin-top:20px;">
                    Add to Shopping Cart
                </button>
            </div>

            <!-- Perfume Scent Pyramid -->
            <div class="scent-pyramid-container">
                <h4 class="pyramid-header">Olfactive Pyramid</h4>
                <div class="scent-pyramid">
                    <div class="pyramid-level">
                        <span class="level-badge">Top Notes</span>
                        <div class="level-content">
                            <span class="level-label">Initial impression</span>
                            <span class="level-notes">${escapeHtml(perfume.top_note)}</span>
                        </div>
                    </div>
                    <div class="pyramid-level">
                        <span class="level-badge">Heart Notes</span>
                        <div class="level-content">
                            <span class="level-label">The core signature</span>
                            <span class="level-notes">${escapeHtml(perfume.heart_note)}</span>
                        </div>
                    </div>
                    <div class="pyramid-level">
                        <span class="level-badge">Base Notes</span>
                        <div class="level-content">
                            <span class="level-label">The lingering dry-down</span>
                            <span class="level-notes">${escapeHtml(perfume.base_note)}</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Performance Indicators -->
            <div class="perf-metrics-container">
                <h4 class="pyramid-header">Scent Performance</h4>
                
                <div class="perf-metric-row">
                    <div class="metric-label-row">
                        <span class="metric-name">Longevity (Hours)</span>
                        <span class="metric-value">${perfume.longevity_rating}/10</span>
                    </div>
                    <div class="metric-track">
                        <div class="metric-fill" style="width: ${perfume.longevity_rating * 10}%"></div>
                    </div>
                </div>

                <div class="perf-metric-row">
                    <div class="metric-label-row">
                        <span class="metric-name">Sillage / Projection</span>
                        <span class="metric-value">${perfume.sillage_rating}/10</span>
                    </div>
                    <div class="metric-track">
                        <div class="metric-fill" style="width: ${perfume.sillage_rating * 10}%"></div>
                    </div>
                </div>
            </div>

            <!-- Related Products Section -->
            ${related.length > 0 ? `
            <div class="related-products-container">
                <h4 class="pyramid-header">You May Also Like</h4>
                <div class="related-grid">
                    ${related.map(p => `
                        <div class="related-item" style="cursor:pointer; background:rgba(0,0,0,0.15); border:1px solid rgba(255,255,255,0.05); border-radius:8px; padding:10px; text-align:center;" data-id="${p.id}">
                            <img src="${escapeHtml(p.image_url)}" style="width:100%; aspect-ratio:1; object-fit:cover; border-radius:6px; margin-bottom:8px;" alt="${escapeHtml(p.name)}">
                            <h5 style="margin:0; font-size:0.95rem; color:var(--pearl);">${escapeHtml(p.name)}</h5>
                            <span style="font-size:0.85rem; color:var(--gold); display:block; margin-top:4px;">Rs. ${formatPrice(p.price_pkr)}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
            ` : ''}

            <!-- Reviews Tab -->
            <div class="reviews-section-container">
                <div class="reviews-header-block">
                    <h4 class="reviews-summary-title">Customer Feedback</h4>
                    <div class="reviews-average">
                        <span class="avg-rating-num">${avgScore}</span>
                        <span style="font-size:0.85rem; color:var(--muted)">/ 5.0</span>
                    </div>
                </div>

                <div class="reviews-list">
                    ${reviews.length === 0 ? '<p style="color:var(--muted); font-size:0.9rem;">No reviews yet. Be the first to share your thoughts!</p>' : ''}
                    ${reviews.map(r => `
                        <div class="review-card">
                            <div class="review-card-header">
                                <span class="reviewer-name">${escapeHtml(r.customer_name)}</span>
                                <span class="review-date">${formatDate(r.created_at)}</span>
                            </div>
                            <div class="review-stars">
                                ${'★'.repeat(r.rating) + '☆'.repeat(5 - r.rating)}
                            </div>
                            <p class="review-comment">${escapeHtml(r.comment)}</p>
                        </div>
                    `).join('')}
                </div>

                <!-- Submit Review Form -->
                <h4 class="write-review-title">Write a Review</h4>
                <form class="review-form" id="drawer-review-form">
                    <div class="form-group">
                        <label>Your Rating</label>
                        <div class="star-rating-input">
                            <input type="radio" id="star5" name="rating" value="5" required><label for="star5">★</label>
                            <input type="radio" id="star4" name="rating" value="4"><label for="star4">★</label>
                            <input type="radio" id="star3" name="rating" value="3"><label for="star3">★</label>
                            <input type="radio" id="star2" name="rating" value="2"><label for="star2">★</label>
                            <input type="radio" id="star1" name="rating" value="1"><label for="star1">★</label>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="review-name">Name</label>
                        <input type="text" id="review-name" class="form-input" placeholder="Enter your name" required minlength="2" maxlength="100">
                    </div>
                    <div class="form-group">
                        <label for="review-comment">Comment</label>
                        <textarea id="review-comment" class="form-textarea" placeholder="Describe your experience with this fragrance..." rows="3" required minlength="5" maxlength="1000"></textarea>
                    </div>
                    <button type="submit" class="btn btn-outline btn-sm" style="margin-top:10px; width:140px;">Submit Review</button>
                </form>
            </div>
        `;

        // Bind cart action inside drawer
        const addCartBtn = productDrawerBody.querySelector('.add-to-cart-drawer-btn');
        addCartBtn.addEventListener('click', () => {
            if (typeof Cart !== 'undefined') {
                Cart.addItem({
                    id: perfume.id,
                    name: perfume.name,
                    price: parseFloat(perfume.price_pkr),
                    image: perfume.image_url,
                    scent_group: perfume.scent_group
                });
                closeProductDrawer();
            }
        });

        // Bind related products clicks
        const relatedItems = productDrawerBody.querySelectorAll('.related-item');
        relatedItems.forEach(item => {
            item.addEventListener('click', () => {
                const rId = parseInt(item.dataset.id);
                openProductDrawer(rId);
            });
        });

        // Bind review submission form
        const reviewForm = document.getElementById('drawer-review-form');
        reviewForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const checkedRating = reviewForm.querySelector('input[name="rating"]:checked');
            if (!checkedRating) {
                if (typeof Toast !== 'undefined') Toast.show('Please select a star rating', 'error');
                return;
            }
            
            const submitBtn = reviewForm.querySelector('button[type="submit"]');
            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting...';

            const payload = {
                customer_name: document.getElementById('review-name').value,
                rating: parseInt(checkedRating.value),
                comment: document.getElementById('review-comment').value
            };

            try {
                const response = await fetch(`/api/perfumes/${perfume.id}/reviews`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) throw new Error('Submission failed');
                
                if (typeof Toast !== 'undefined') {
                    Toast.show('Review submitted successfully!', 'success');
                }

                // Refresh drawer
                openProductDrawer(perfume.id);
            } catch (err) {
                console.error(err);
                if (typeof Toast !== 'undefined') {
                    Toast.show('Failed to submit review. Try again.', 'error');
                }
                submitBtn.disabled = false;
                submitBtn.textContent = 'Submit Review';
            }
        });
    }

    // ── Navbar Scroll Behavior ───────────────────────────────────────
    function setupNavbar() {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                navbar.classList.add('scrolled');
            } else {
                navbar.classList.remove('scrolled');
            }
        }, { passive: true });
    }

    // ── Mobile Menu ──────────────────────────────────────────────────
    function setupMobileMenu() {
        if (!mobileMenuToggle) return;

        mobileMenuToggle.addEventListener('click', () => {
            mobileMenuToggle.classList.toggle('active');
            navLinks.classList.toggle('active');
        });

        // Close on link click
        navLinks.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', () => {
                mobileMenuToggle.classList.remove('active');
                navLinks.classList.remove('active');
            });
        });
    }

    // ── Scroll Animations ────────────────────────────────────────────
    function setupScrollAnimations() {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('revealed');
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.15, rootMargin: '0px 0px -50px 0px' }
        );

        document.querySelectorAll('.reveal-left, .reveal-right').forEach(el => {
            observer.observe(el);
        });
    }

    // ── Smooth Scroll for Anchor Links ───────────────────────────────
    function setupSmoothScroll() {
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', (e) => {
                const targetId = anchor.getAttribute('href');
                if (targetId === '#') return;

                const target = document.querySelector(targetId);
                if (target) {
                    e.preventDefault();
                    const navHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-height'));
                    const top = target.getBoundingClientRect().top + window.scrollY - navHeight;
                    window.scrollTo({ top, behavior: 'smooth' });
                }
            });
        });
    }

    // ── Hero Gold Particle Effect ────────────────────────────────────
    function initHeroParticles() {
        if (!heroCanvas) return;

        const ctx = heroCanvas.getContext('2d');
        let particles = [];
        let animationId;

        function resize() {
            const hero = heroCanvas.parentElement;
            heroCanvas.width = hero.offsetWidth;
            heroCanvas.height = hero.offsetHeight;
        }

        function createParticle() {
            return {
                x: Math.random() * heroCanvas.width,
                y: Math.random() * heroCanvas.height,
                size: Math.random() * 2.5 + 0.5,
                speedX: (Math.random() - 0.5) * 0.3,
                speedY: (Math.random() - 0.5) * 0.3 - 0.2,
                opacity: Math.random() * 0.6 + 0.1,
                life: Math.random() * 200 + 100
            };
        }

        function initParticles() {
            resize();
            particles = [];
            for (let i = 0; i < 60; i++) {
                particles.push(createParticle());
            }
        }

        function animate() {
            ctx.clearRect(0, 0, heroCanvas.width, heroCanvas.height);

            particles.forEach((p, i) => {
                p.x += p.speedX;
                p.y += p.speedY;
                p.life--;

                if (p.life <= 0 || p.y < -10 || p.x < -10 || p.x > heroCanvas.width + 10) {
                    particles[i] = createParticle();
                    particles[i].y = heroCanvas.height + 10;
                }

                // Gold color with varying opacity
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(212, 175, 55, ${p.opacity * (p.life / 200)})`;
                ctx.fill();
            });

            animationId = requestAnimationFrame(animate);
        }

        initParticles();
        animate();

        window.addEventListener('resize', () => {
            resize();
        });

        // Pause when not visible
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                if (!animationId) animate();
            } else {
                cancelAnimationFrame(animationId);
                animationId = null;
            }
        });
        observer.observe(heroCanvas);
    }

    // ── Utility Functions ────────────────────────────────────────────
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = String(text);
        return div.innerHTML;
    }

    function formatPrice(price) {
        return parseFloat(price).toLocaleString('en-PK');
    }

    function formatDate(isoStr) {
        if (!isoStr) return '';
        try {
            const d = new Date(isoStr);
            return d.toLocaleDateString('en-PK', { year: 'numeric', month: 'long', day: 'numeric' });
        } catch(e) {
            return isoStr;
        }
    }

    // ── Public API ───────────────────────────────────────────────────
    return {
        init,
        getAllPerfumes: () => allPerfumes,
        getCollections: () => allCollections,
        openProductDrawer,
        closeProductDrawer,
        escapeHtml,
        formatPrice,
        filterAndRender
    };
})();

// Boot on DOM ready
document.addEventListener('DOMContentLoaded', App.init);
