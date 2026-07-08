/**
 * Scentice — Core Application
 * Handles catalog fetching, product grid rendering, scroll animations,
 * hero gold particle effects, navbar behavior, and scent group filtering.
 */

const App = (() => {
    // State
    let allPerfumes = [];
    let activeFilter = 'all';

    // DOM Elements
    const productGrid = document.getElementById('product-grid');
    const productLoader = document.getElementById('product-loader');
    const filterBar = document.getElementById('filter-bar');
    const navbar = document.getElementById('navbar');
    const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
    const navLinks = document.getElementById('nav-links');
    const heroCanvas = document.getElementById('hero-particles');

    // ── Init ──────────────────────────────────────────────────────────
    function init() {
        fetchPerfumes();
        setupNavbar();
        setupFilters();
        setupMobileMenu();
        setupScrollAnimations();
        initHeroParticles();
        setupSmoothScroll();
    }

    // ── Fetch Perfume Catalog ────────────────────────────────────────
    async function fetchPerfumes() {
        try {
            const response = await fetch('/api/perfumes');
            if (!response.ok) throw new Error('Failed to fetch catalog');

            allPerfumes = await response.json();
            renderProducts(allPerfumes);
        } catch (err) {
            console.error('Catalog fetch error:', err);
            productLoader.innerHTML = `
                <p style="color: var(--error);">Unable to load catalog. Please refresh.</p>
            `;
        }
    }

    // ── Render Product Grid ──────────────────────────────────────────
    function renderProducts(perfumes) {
        // Remove loader
        if (productLoader) productLoader.remove();

        // Clear grid (keep only non-card children)
        const existingCards = productGrid.querySelectorAll('.product-card');
        existingCards.forEach(card => card.remove());

        if (perfumes.length === 0) {
            productGrid.innerHTML = `
                <div class="product-grid-loader">
                    <p>No fragrances match your selection.</p>
                </div>
            `;
            return;
        }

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
                }, i * 100);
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
                    <button class="add-to-cart-btn"
                            data-id="${perfume.id}"
                            data-name="${escapeHtml(perfume.name)}"
                            data-price="${perfume.price_pkr}"
                            data-image="${escapeHtml(perfume.image_url)}"
                            data-scent="${escapeHtml(perfume.scent_group)}"
                            aria-label="Add ${escapeHtml(perfume.name)} to cart">
                        Add to Cart
                    </button>
                </div>
            </div>
        `;

        // Add to cart click handler
        const addBtn = card.querySelector('.add-to-cart-btn');
        addBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const { id, name, price, image, scent } = addBtn.dataset;
            if (typeof Cart !== 'undefined') {
                Cart.addItem({
                    id: parseInt(id),
                    name,
                    price: parseFloat(price),
                    image,
                    scent_group: scent
                });
            }
        });

        return card;
    }

    // ── Scent Group Filters ──────────────────────────────────────────
    function setupFilters() {
        if (!filterBar) return;

        filterBar.addEventListener('click', (e) => {
            const btn = e.target.closest('.filter-btn');
            if (!btn) return;

            // Update active state
            filterBar.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            activeFilter = btn.dataset.filter;

            if (activeFilter === 'all') {
                renderProducts(allPerfumes);
            } else {
                const filtered = allPerfumes.filter(p => p.scent_group === activeFilter);
                renderProducts(filtered);
            }
        });
    }

    // ── Navbar Scroll Behavior ───────────────────────────────────────
    function setupNavbar() {
        let lastScroll = 0;

        window.addEventListener('scroll', () => {
            const currentScroll = window.scrollY;

            if (currentScroll > 50) {
                navbar.classList.add('scrolled');
            } else {
                navbar.classList.remove('scrolled');
            }

            lastScroll = currentScroll;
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

        function init() {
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

        init();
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

    // ── Public API ───────────────────────────────────────────────────
    return {
        init,
        getAllPerfumes: () => allPerfumes,
        escapeHtml,
        formatPrice
    };
})();

// Boot on DOM ready
document.addEventListener('DOMContentLoaded', App.init);
