/**
 * Scentice — Core Application
 * Handles catalog fetching, collections loading, dynamic hash-based SPA routing,
 * dedicated Product Details Page rendering with multi-photo gallery swapping,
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

    // SPA Product Page Elements
    const productPage = document.getElementById('product-page');
    const productBackBtn = document.getElementById('product-back-btn');
    const productPageMainImg = document.getElementById('product-page-main-img');
    const productPageThumbnails = document.getElementById('product-page-thumbnails');
    const productPageInfo = document.getElementById('product-page-info');

    // Homepage sections to toggle
    const homepageSections = [
        document.getElementById('hero'),
        document.getElementById('collections-section'),
        document.getElementById('collection'),
        document.getElementById('quiz-section'),
        document.getElementById('story'),
        document.getElementById('track-order'),
        document.getElementById('faq-section')
    ].filter(el => el !== null);

    // ── Init ──────────────────────────────────────────────────────────
    function init() {
        fetchCollections();
        fetchPerfumes().then(() => {
            // Run routing after perfumes are fetched so details page can resolve immediately
            handleRouting();
        });
        setupNavbar();
        setupFilters();
        setupSearchAndSort();
        setupMobileMenu();
        setupScrollAnimations();
        initHeroParticles();
        setupSmoothScroll();
        setupRoutingListeners();
    }

    // ── SPA Routing Handler ───────────────────────────────────────────
    function setupRoutingListeners() {
        window.addEventListener('hashchange', handleRouting);
        
        if (productBackBtn) {
            productBackBtn.addEventListener('click', () => {
                window.location.hash = '#collection';
            });
        }
    }

    function handleRouting() {
        const hash = window.location.hash;
        const match = hash.match(/^#product\/(\d+)$/);
        
        if (match) {
            const productId = parseInt(match[1]);
            switchToProductPage(productId);
        } else {
            switchToHomepage();
        }
    }

    function switchToHomepage() {
        if (productPage) productPage.style.display = 'none';
        homepageSections.forEach(section => {
            section.style.display = '';
        });
        
        // Re-run scroll animations trigger since elements are visible again
        setupScrollAnimations();
    }

    async function switchToProductPage(id) {
        // Hide homepage sections
        homepageSections.forEach(section => {
            section.style.display = 'none';
        });
        
        // Show product details section
        if (productPage) {
            productPage.style.display = 'block';
            window.scrollTo({ top: 0, behavior: 'instant' });
        }
        
        if (productPageInfo) {
            productPageInfo.innerHTML = `
                <div class="product-grid-loader">
                    <div class="loader-spinner"></div>
                    <p>Loading fragrance details...</p>
                </div>
            `;
        }

        try {
            // Find in loaded state or fetch if not present yet
            let perfume = allPerfumes.find(p => p.id === id);
            if (!perfume) {
                // Fetch single fallback (if catalog list didn't load yet)
                const res = await fetch(`/api/perfumes`);
                allPerfumes = res.ok ? await res.json() : [];
                perfume = allPerfumes.find(p => p.id === id);
            }
            
            if (!perfume) throw new Error('Fragrance not found');

            // Fetch reviews
            const reviewsRes = await fetch(`/api/perfumes/${id}/reviews`);
            const reviews = reviewsRes.ok ? await reviewsRes.json() : [];

            renderFullProductPage(perfume, reviews);
        } catch (err) {
            console.error('Product page load error:', err);
            if (productPageInfo) {
                productPageInfo.innerHTML = `
                    <p style="color: var(--error); padding: 2rem; text-align: center;">Unable to load fragrance details.</p>
                `;
            }
        }
    }

    function renderFullProductPage(perfume, reviews) {
        // Render Main Image
        if (productPageMainImg) {
            productPageMainImg.src = perfume.image_url;
            productPageMainImg.alt = `${perfume.name} by Scentice`;
        }

        // Render Thumbnails
        if (productPageThumbnails) {
            productPageThumbnails.innerHTML = '';
            
            // Gather all available image paths
            const images = [perfume.image_url, perfume.image_url_2, perfume.image_url_3].filter(url => url !== null && url !== '');
            
            if (images.length > 1) {
                images.forEach((url, index) => {
                    const btn = document.createElement('button');
                    btn.className = `thumbnail-btn ${index === 0 ? 'active' : ''}`;
                    btn.innerHTML = `<img src="${escapeHtml(url)}" alt="View ${index + 1}">`;
                    
                    btn.addEventListener('click', () => {
                        // Remove active from all thumbnails
                        productPageThumbnails.querySelectorAll('.thumbnail-btn').forEach(b => b.classList.remove('active'));
                        btn.classList.add('active');
                        
                        // Swap with cross-fade transition
                        if (productPageMainImg) {
                            productPageMainImg.classList.add('fade-out');
                            setTimeout(() => {
                                productPageMainImg.src = url;
                                productPageMainImg.classList.remove('fade-out');
                            }, 150);
                        }
                    });
                    
                    productPageThumbnails.appendChild(btn);
                });
                productPageThumbnails.style.display = 'flex';
            } else {
                productPageThumbnails.style.display = 'none';
            }
        }

        // Render Info Column
        const avgScore = reviews.length > 0 
            ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
            : '0.0';

        const starMarkup = reviews.length > 0 
            ? '★'.repeat(Math.round(avgScore)) + '☆'.repeat(5 - Math.round(avgScore))
            : '☆☆☆☆☆';

        // Filter related products
        const related = allPerfumes
            .filter(p => p.scent_group === perfume.scent_group && p.id !== perfume.id)
            .slice(0, 2);

        if (productPageInfo) {
            productPageInfo.innerHTML = `
                <div class="product-info-header">
                    <span class="product-card-badge" style="display:inline-block; margin-bottom:10px;">${escapeHtml(perfume.scent_group)}</span>
                    <h1 style="font-family: var(--font-heading); font-size: 2.8rem; margin: 0 0 10px 0; color: var(--pearl);">${escapeHtml(perfume.name)}</h1>
                    
                    <div class="reviews-average" style="margin: 8px 0 15px 0; display: flex; align-items: center; gap: 10px;">
                        <span class="stars-row" style="color:var(--gold); font-size:1.2rem;">${starMarkup}</span>
                        <span style="font-size:0.9rem; color:var(--muted)">(${reviews.length} customer reviews)</span>
                    </div>

                    <span class="drawer-product-price" style="font-size: 1.8rem; font-weight: 700; color: var(--gold); display: block;">
                        Rs. ${formatPrice(perfume.price_pkr)} 
                        <small style="font-size:0.9rem; font-weight:400; color:var(--muted)">/ ${escapeHtml(perfume.intensity)}</small>
                    </span>
                    
                    <button class="btn btn-primary btn-full add-to-cart-page-btn" 
                            data-id="${perfume.id}" 
                            style="margin-top:25px; border-radius:0; height:48px;">
                        Add to Shopping Cart
                    </button>
                </div>

                <!-- Olfactory Notes Pyramid -->
                <div class="scent-pyramid-container" style="background: rgba(255,255,255,0.02); border: 1px solid rgba(212,175,55,0.08); padding: var(--space-xl); border-radius: var(--border-radius-lg); margin-top:15px;">
                    <h4 class="pyramid-header" style="font-family: var(--font-heading); font-size:1.2rem; color: var(--gold); border-bottom: 1px solid rgba(212,175,55,0.1); padding-bottom: 10px; margin: 0 0 15px 0;">Olfactive Pyramid</h4>
                    <div class="scent-pyramid" style="display:flex; flex-direction:column; gap:12px;">
                        <div class="pyramid-level" style="display:flex; gap:15px; align-items:start;">
                            <span class="level-badge" style="background: rgba(212,175,55,0.1); color: var(--gold); font-size: 0.75rem; text-transform: uppercase; font-weight: 700; padding: 4px 8px; border-radius: 4px; min-width: 90px; text-align: center;">Top Notes</span>
                            <div class="level-content">
                                <span class="level-label" style="font-size:0.75rem; color:var(--muted); display:block; margin-bottom:2px;">Initial impression</span>
                                <span class="level-notes" style="color:var(--pearl); font-size:0.95rem; font-weight:500;">${escapeHtml(perfume.top_note)}</span>
                            </div>
                        </div>
                        <div class="pyramid-level" style="display:flex; gap:15px; align-items:start; border-top: 1px solid rgba(255,255,255,0.03); padding-top: 12px;">
                            <span class="level-badge" style="background: rgba(212,175,55,0.1); color: var(--gold); font-size: 0.75rem; text-transform: uppercase; font-weight: 700; padding: 4px 8px; border-radius: 4px; min-width: 90px; text-align: center;">Heart Notes</span>
                            <div class="level-content">
                                <span class="level-label" style="font-size:0.75rem; color:var(--muted); display:block; margin-bottom:2px;">The core signature</span>
                                <span class="level-notes" style="color:var(--pearl); font-size:0.95rem; font-weight:500;">${escapeHtml(perfume.heart_note)}</span>
                            </div>
                        </div>
                        <div class="pyramid-level" style="display:flex; gap:15px; align-items:start; border-top: 1px solid rgba(255,255,255,0.03); padding-top: 12px;">
                            <span class="level-badge" style="background: rgba(212,175,55,0.1); color: var(--gold); font-size: 0.75rem; text-transform: uppercase; font-weight: 700; padding: 4px 8px; border-radius: 4px; min-width: 90px; text-align: center;">Base Notes</span>
                            <div class="level-content">
                                <span class="level-label" style="font-size:0.75rem; color:var(--muted); display:block; margin-bottom:2px;">The dry-down</span>
                                <span class="level-notes" style="color:var(--pearl); font-size:0.95rem; font-weight:500;">${escapeHtml(perfume.base_note)}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Performance Metrics -->
                <div class="perf-metrics-container" style="background: rgba(255,255,255,0.02); border: 1px solid rgba(212,175,55,0.08); padding: var(--space-xl); border-radius: var(--border-radius-lg); margin-top:15px;">
                    <h4 class="pyramid-header" style="font-family: var(--font-heading); font-size:1.2rem; color: var(--gold); border-bottom: 1px solid rgba(212,175,55,0.1); padding-bottom: 10px; margin: 0 0 15px 0;">Scent Performance</h4>
                    
                    <div class="perf-metric-row" style="margin-bottom:15px;">
                        <div class="metric-label-row" style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:0.9rem;">
                            <span class="metric-name" style="color:var(--muted)">Longevity (Hours)</span>
                            <span class="metric-value" style="color:var(--pearl); font-weight:700;">${perfume.longevity_rating}/10</span>
                        </div>
                        <div class="metric-track" style="height:6px; background:rgba(255,255,255,0.05); border-radius:3px; overflow:hidden;">
                            <div class="metric-fill" style="width: ${perfume.longevity_rating * 10}%; height:100%; background:var(--gold);"></div>
                        </div>
                    </div>

                    <div class="perf-metric-row">
                        <div class="metric-label-row" style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:0.9rem;">
                            <span class="metric-name" style="color:var(--muted)">Sillage / Projection</span>
                            <span class="metric-value" style="color:var(--pearl); font-weight:700;">${perfume.sillage_rating}/10</span>
                        </div>
                        <div class="metric-track" style="height:6px; background:rgba(255,255,255,0.05); border-radius:3px; overflow:hidden;">
                            <div class="metric-fill" style="width: ${perfume.sillage_rating * 10}%; height:100%; background:var(--gold);"></div>
                        </div>
                    </div>
                </div>

                <!-- Related Products Section -->
                ${related.length > 0 ? `
                <div class="related-products-container" style="margin-top:15px;">
                    <h4 class="pyramid-header" style="font-family: var(--font-heading); font-size:1.2rem; color: var(--gold); border-bottom: 1px solid rgba(212,175,55,0.1); padding-bottom: 10px; margin: 0 0 15px 0;">You May Also Like</h4>
                    <div class="related-grid" style="display:grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                        ${related.map(p => `
                            <div class="related-item" style="cursor:pointer; background:rgba(0,0,0,0.15); border:1px solid rgba(255,255,255,0.05); border-radius:8px; padding:12px; text-align:center;" data-id="${p.id}">
                                <img src="${escapeHtml(p.image_url)}" style="width:100%; aspect-ratio:1; object-fit:cover; border-radius:6px; margin-bottom:8px;" alt="${escapeHtml(p.name)}">
                                <h5 style="margin:0; font-size:0.95rem; color:var(--pearl);">${escapeHtml(p.name)}</h5>
                                <span style="font-size:0.85rem; color:var(--gold); display:block; margin-top:4px;">Rs. ${formatPrice(p.price_pkr)}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
                ` : ''}

                <!-- Customer Reviews Section -->
                <div class="reviews-section-container" style="background: rgba(255,255,255,0.02); border: 1px solid rgba(212,175,55,0.08); padding: var(--space-xl); border-radius: var(--border-radius-lg); margin-top:15px;">
                    <div class="reviews-header-block" style="display:flex; justify-content:space-between; align-items:center; border-bottom: 1px solid rgba(212,175,55,0.1); padding-bottom:10px; margin-bottom:15px;">
                        <h4 class="reviews-summary-title" style="font-family: var(--font-heading); font-size:1.2rem; color:var(--gold); margin:0;">Customer Feedback</h4>
                        <div class="reviews-average" style="display:flex; align-items:center; gap:4px;">
                            <span class="avg-rating-num" style="font-size:1.4rem; font-weight:700; color:var(--pearl);">${avgScore}</span>
                            <span style="font-size:0.85rem; color:var(--muted)">/ 5.0</span>
                        </div>
                    </div>

                    <div class="reviews-list" style="display:flex; flex-direction:column; gap:12px; max-height:300px; overflow-y:auto; padding-right:5px;">
                        ${reviews.length === 0 ? '<p style="color:var(--muted); font-size:0.9rem; margin:0;">No reviews yet. Be the first to share your thoughts!</p>' : ''}
                        ${reviews.map(r => `
                            <div class="review-card" style="background:rgba(0,0,0,0.2); border:1px solid rgba(255,255,255,0.03); border-radius:6px; padding:12px;">
                                <div class="review-card-header" style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:6px;">
                                    <span class="reviewer-name" style="font-weight:700; color:var(--pearl);">${escapeHtml(r.customer_name)}</span>
                                    <span class="review-date" style="color:var(--muted);">${formatDate(r.created_at)}</span>
                                </div>
                                <div class="review-stars" style="color:var(--gold); font-size:0.9rem; margin-bottom:6px;">
                                    ${'★'.repeat(r.rating) + '☆'.repeat(5 - r.rating)}
                                </div>
                                <p class="review-comment" style="margin:0; font-size:0.875rem; color:var(--pearl); line-height:1.4;">${escapeHtml(r.comment)}</p>
                            </div>
                        `).join('')}
                    </div>

                    <!-- Submit Review Form -->
                    <h4 class="write-review-title" style="font-family: var(--font-heading); font-size:1.1rem; color:var(--gold); margin:20px 0 10px 0;">Write a Review</h4>
                    <form class="review-form" id="page-review-form" style="display:flex; flex-direction:column; gap:10px;">
                        <div class="form-group" style="display:flex; align-items:center; gap:15px;">
                            <label style="font-size:0.8rem; color:var(--muted); text-transform:uppercase; margin:0;">Your Rating:</label>
                            <div class="star-rating-input" style="display:flex; flex-direction:row-reverse; justify-content:flex-end;">
                                <input type="radio" id="star5" name="rating" value="5" required style="display:none;"><label for="star5" style="cursor:pointer; font-size:1.3rem; color:var(--muted); padding:0 2px;">★</label>
                                <input type="radio" id="star4" name="rating" value="4" style="display:none;"><label for="star4" style="cursor:pointer; font-size:1.3rem; color:var(--muted); padding:0 2px;">★</label>
                                <input type="radio" id="star3" name="rating" value="3" style="display:none;"><label for="star3" style="cursor:pointer; font-size:1.3rem; color:var(--muted); padding:0 2px;">★</label>
                                <input type="radio" id="star2" name="rating" value="2" style="display:none;"><label for="star2" style="cursor:pointer; font-size:1.3rem; color:var(--muted); padding:0 2px;">★</label>
                                <input type="radio" id="star1" name="rating" value="1" style="display:none;"><label for="star1" style="cursor:pointer; font-size:1.3rem; color:var(--muted); padding:0 2px;">★</label>
                            </div>
                        </div>
                        <div class="form-group" style="display:flex; gap:10px; flex-wrap:wrap;">
                            <div style="flex:1; min-width:180px;">
                                <label for="review-name" style="font-size:0.75rem; text-transform:uppercase; color:var(--muted); display:block; margin-bottom:4px;">Name</label>
                                <input type="text" id="review-name" class="form-input" placeholder="Enter name" required minlength="2" maxlength="100" style="height:36px; border-radius:0;">
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="review-comment" style="font-size:0.75rem; text-transform:uppercase; color:var(--muted); display:block; margin-bottom:4px;">Comment</label>
                            <textarea id="review-comment" class="form-textarea" placeholder="Share your experience..." rows="2" required minlength="5" maxlength="1000" style="border-radius:0;"></textarea>
                        </div>
                        <button type="submit" class="btn btn-outline btn-sm" style="width:140px; border-radius:0;">Submit Review</button>
                    </form>
                </div>
            `;

            // Bind CSS style selectors for star rating feedback
            const starsInputs = productPageInfo.querySelectorAll('.star-rating-input input');
            starsInputs.forEach(input => {
                input.addEventListener('change', () => {
                    const starsLabels = productPageInfo.querySelectorAll('.star-rating-input label');
                    let active = false;
                    // Reset all
                    starsLabels.forEach(lbl => lbl.style.color = '#555');
                    
                    // Highlight selected and lower rating stars
                    starsLabels.forEach(lbl => {
                        if (lbl.getAttribute('for') === input.id) {
                            active = true;
                        }
                        if (active) {
                            lbl.style.color = 'var(--gold)';
                        }
                    });
                });
            });

            // Bind Add to Cart
            const addToCartBtn = productPageInfo.querySelector('.add-to-cart-page-btn');
            addToCartBtn.addEventListener('click', () => {
                if (typeof Cart !== 'undefined') {
                    Cart.addItem({
                        id: perfume.id,
                        name: perfume.name,
                        price: parseFloat(perfume.price_pkr),
                        image: perfume.image_url,
                        scent_group: perfume.scent_group
                    });
                }
            });

            // Bind Related items clicks
            const relatedItems = productPageInfo.querySelectorAll('.related-item');
            relatedItems.forEach(item => {
                item.addEventListener('click', () => {
                    const rId = parseInt(item.dataset.id);
                    window.location.hash = `#product/${rId}`;
                });
            });

            // Bind Review submission
            const pageReviewForm = document.getElementById('page-review-form');
            pageReviewForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const checkedRating = pageReviewForm.querySelector('input[name="rating"]:checked');
                if (!checkedRating) {
                    if (typeof Toast !== 'undefined') Toast.show('Please select a star rating', 'error');
                    return;
                }
                
                const submitBtn = pageReviewForm.querySelector('button[type="submit"]');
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

                    // Reload page view
                    switchToProductPage(perfume.id);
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
            
            card.addEventListener('click', () => {
                activeCollectionFilter = col.id;
                
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                
                if (typeof Toast !== 'undefined') {
                    Toast.show(`Showing ${col.name}`, 'info');
                }
                
                filterAndRender();
                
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

        if (activeFilter !== 'all') {
            filtered = filtered.filter(p => p.scent_group === activeFilter);
        }

        if (activeCollectionFilter !== null) {
            filtered = filtered.filter(p => p.collection_id === activeCollectionFilter);
        }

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
        if (productLoader) productLoader.style.display = 'none';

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

        const msg = productGrid.querySelector('.no-products-msg');
        if (msg) msg.remove();

        perfumes.forEach((perfume, index) => {
            const card = createProductCard(perfume, index);
            productGrid.appendChild(card);
        });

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

        card.addEventListener('click', () => {
            window.location.hash = `#product/${perfume.id}`;
        });

        const btn = card.querySelector('.view-details-btn');
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            window.location.hash = `#product/${perfume.id}`;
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

            activeCollectionFilter = null;

            filterBar.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            activeFilter = btn.dataset.filter;
            filterAndRender();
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

        navLinks.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', () => {
                mobileMenuToggle.classList.remove('active');
                navLinks.classList.remove('active');
                
                // Clear hash if returning to homepage sections
                if (link.getAttribute('href').startsWith('#') && window.location.hash.startsWith('#product')) {
                    window.location.hash = link.getAttribute('href');
                }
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
        document.addEventListener('click', (e) => {
            const anchor = e.target.closest('a[href^="#"]');
            if (!anchor) return;
            const targetId = anchor.getAttribute('href');
            if (targetId === '#' || targetId.startsWith('#product')) return;

            // If we are currently on product details page, clear the view first
            if (window.location.hash.startsWith('#product')) {
                window.location.hash = targetId;
                return;
            }

            const target = document.querySelector(targetId);
            if (target) {
                e.preventDefault();
                const navHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-height'));
                const top = target.getBoundingClientRect().top + window.scrollY - navHeight;
                window.scrollTo({ top, behavior: 'smooth' });
            }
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
        escapeHtml,
        formatPrice,
        filterAndRender
    };
})();

// Boot on DOM ready
document.addEventListener('DOMContentLoaded', App.init);
