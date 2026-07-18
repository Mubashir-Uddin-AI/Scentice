/**
 * Scentice — Core Application (Stitch Style)
 * Handles catalog fetching, product grid rendering, scroll animations,
 * hero gold particle effects, navbar behavior, and scent group filtering.
 */

const App = (() => {
    // State
    let allPerfumes = [];
    let activeFilter = 'all';

    // DOM Elements
    let productGrid = null;
    let productLoader = null;
    let filterBar = null;
    let navbar = null;
    let mobileMenuToggle = null;
    let mobileNavMenu = null;
    let heroCanvas = null;
    let initializedStatic = false;

    // ── Init ──────────────────────────────────────────────────────────
    function init() {
        productGrid = document.getElementById('product-grid');
        productLoader = document.getElementById('product-loader');
        filterBar = document.getElementById('filter-bar');
        navbar = document.getElementById('navbar');
        mobileMenuToggle = document.getElementById('mobile-menu-toggle');
        mobileNavMenu = document.getElementById('mobile-nav-menu');
        heroCanvas = document.getElementById('hero-particles');

        if (!initializedStatic) {
            setupNavbar();
            setupMobileMenu();
            setupScrollAnimations();
            setupSmoothScroll();
            initializedStatic = true;
        }

        if (!productGrid) {
            return;
        }

        fetchPerfumes();
        setupFilters();
        initHeroParticles();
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
            if (productLoader) {
                productLoader.innerHTML = `
                    <p class="text-error font-semibold text-xs tracking-[0.1em] uppercase">Unable to load catalog. Please refresh.</p>
                `;
            }
        }
    }

    // ── Render Product Grid ──────────────────────────────────────────
    function renderProducts(perfumes) {
        // Remove loader
        if (productLoader) productLoader.style.display = 'none';

        // Clear grid (keep only non-card children)
        const existingCards = productGrid.querySelectorAll('.product-card');
        existingCards.forEach(card => card.remove());

        if (perfumes.length === 0) {
            const emptyState = document.createElement('div');
            emptyState.className = 'product-card col-span-full text-center py-20 text-on-surface-variant';
            emptyState.innerHTML = `<p class="font-semibold text-xs tracking-[0.1em] uppercase">No fragrances match your selection.</p>`;
            productGrid.appendChild(emptyState);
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
                    card.classList.add('opacity-100', 'translate-y-0');
                    card.classList.remove('opacity-0', 'translate-y-10');
                }, i * 80);
            });
        });
    }

    function createProductCard(perfume, index) {
        const card = document.createElement('div');
        // Match Stitch card: group, luxury-border, bg-surface-container-lowest, p-6
        card.className = 'product-card group luxury-border bg-surface-container-lowest p-6 transition-all duration-500 hover:border-secondary flex flex-col justify-between opacity-0 translate-y-10';
        card.dataset.scentGroup = perfume.scent_group;

        card.innerHTML = `
            <div>
                <!-- Image Container with Stitch border -->
                <div class="aspect-[4/5] overflow-hidden mb-6 luxury-border relative bg-surface-container-low">
                    <img class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" 
                         src="${escapeHtml(perfume.image_url)}"
                         alt="${escapeHtml(perfume.name)} by Scentice"
                         loading="${index < 3 ? 'eager' : 'lazy'}"
                         width="400" height="500">
                    <span class="absolute top-4 left-4 bg-background/80 border border-secondary/30 text-secondary text-[8px] font-semibold tracking-widest uppercase px-3 py-1.5">${escapeHtml(perfume.scent_group)}</span>
                </div>
                
                <!-- Title & Price -->
                <h3 class="font-serif text-2xl text-on-surface text-center mb-1 group-hover:text-secondary duration-300">${escapeHtml(perfume.name)}</h3>
                <p class="font-semibold text-xs tracking-widest text-outline text-center uppercase mb-4">${escapeHtml(perfume.intensity)}</p>
                
                <p class="font-semibold text-xs tracking-widest text-secondary text-center uppercase mb-6">
                    PKR ${formatPrice(perfume.price_pkr)}
                </p>

                <!-- Scent Profile Detail -->
                <div class="border-t border-outline-variant/30 pt-4 mb-6 space-y-2">
                    <div class="flex justify-between text-[10px] tracking-wide">
                        <span class="text-secondary font-semibold uppercase">Top Note</span>
                        <span class="text-on-surface-variant text-right max-w-[150px] truncate" title="${escapeHtml(perfume.top_note)}">${escapeHtml(perfume.top_note)}</span>
                    </div>
                    <div class="flex justify-between text-[10px] tracking-wide">
                        <span class="text-secondary font-semibold uppercase">Heart Note</span>
                        <span class="text-on-surface-variant text-right max-w-[150px] truncate" title="${escapeHtml(perfume.heart_note)}">${escapeHtml(perfume.heart_note)}</span>
                    </div>
                    <div class="flex justify-between text-[10px] tracking-wide">
                        <span class="text-secondary font-semibold uppercase">Base Note</span>
                        <span class="text-on-surface-variant text-right max-w-[150px] truncate" title="${escapeHtml(perfume.base_note)}">${escapeHtml(perfume.base_note)}</span>
                    </div>
                </div>
            </div>

            <!-- Solid Gold action button -->
            <button class="add-to-cart-btn btn-primary-stitch w-full uppercase py-4 text-[10px] tracking-[0.2em] font-semibold"
                    data-id="${perfume.id}"
                    data-name="${escapeHtml(perfume.name)}"
                    data-price="${perfume.price_pkr}"
                    data-image="${escapeHtml(perfume.image_url)}"
                    data-scent="${escapeHtml(perfume.scent_group)}"
                    aria-label="Add ${escapeHtml(perfume.name)} to shopping bag">
                Add to Bag
            </button>
        `;

        // Card click handler for details redirection
        card.style.cursor = 'pointer';
        card.addEventListener('click', () => {
            window.location.href = `/product?id=${perfume.id}`;
        });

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
            const btn = e.target.closest('.filter-btn-stitch');
            if (!btn) return;

            // Update active state
            filterBar.querySelectorAll('.filter-btn-stitch').forEach(b => b.classList.remove('active'));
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
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                navbar.classList.add('navbar-scrolled');
                navbar.classList.remove('bg-transparent');
            } else {
                navbar.classList.remove('navbar-scrolled');
            }
        }, { passive: true });
    }

    // ── Mobile Menu ──────────────────────────────────────────────────
    function setupMobileMenu() {
        if (!mobileMenuToggle) return;

        mobileMenuToggle.addEventListener('click', () => {
            const spans = mobileMenuToggle.querySelectorAll('span');
            mobileMenuToggle.classList.toggle('active');
            mobileNavMenu.classList.toggle('hidden');
            
            // Animate hamburger to close X
            if (mobileMenuToggle.classList.contains('active')) {
                spans[0].style.transform = 'translateY(8px) rotate(45deg)';
                spans[1].style.opacity = '0';
                spans[2].style.transform = 'translateY(-8px) rotate(-45deg)';
            } else {
                spans[0].style.transform = 'none';
                spans[1].style.opacity = '1';
                spans[2].style.transform = 'none';
            }
        });

        // Close on link click
        mobileNavMenu.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                const spans = mobileMenuToggle.querySelectorAll('span');
                mobileMenuToggle.classList.remove('active');
                mobileNavMenu.classList.add('hidden');
                spans[0].style.transform = 'none';
                spans[1].style.opacity = '1';
                spans[2].style.transform = 'none';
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
                    const navHeight = 80;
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
                size: Math.random() * 2 + 0.5,
                speedX: (Math.random() - 0.5) * 0.2,
                speedY: (Math.random() - 0.5) * 0.2 - 0.15,
                opacity: Math.random() * 0.5 + 0.1,
                life: Math.random() * 200 + 100
            };
        }

        function init() {
            resize();
            particles = [];
            for (let i = 0; i < 50; i++) {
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
