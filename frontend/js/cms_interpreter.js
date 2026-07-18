/**
 * Scentice — Frontend Dynamic CMS Interpreter & Router
 */

async function loadPageCMS(route) {
    const cmsContent = document.getElementById('cms-content');
    if (!cmsContent) return;

    // Show loading indicator
    cmsContent.innerHTML = `
        <div class="flex items-center justify-center py-40">
            <div class="w-10 h-10 border-2 border-secondary/20 border-t-secondary rounded-full animate-spin"></div>
        </div>
    `;

    try {
        const response = await fetch(`/api/layout?route=${encodeURIComponent(route)}`);
        if (!response.ok) {
            throw new Error('Page not found');
        }

        const data = await response.json();

        // 1. Update document title and SEO if available
        if (data.page) {
            document.title = `${data.page.title} | SCENTICE`;
            // Option to update meta description/keywords
            const metaDesc = document.querySelector('meta[name="description"]');
            if (metaDesc && data.page.seo_description) {
                metaDesc.setAttribute('content', data.page.seo_description);
            }
            const metaKeys = document.querySelector('meta[name="keywords"]');
            if (metaKeys && data.page.seo_keywords) {
                metaKeys.setAttribute('content', data.page.seo_keywords);
            }
        }

        // 2. Apply Design Tokens
        if (data.design_tokens) {
            for (const [key, value] of Object.entries(data.design_tokens)) {
                const cssKey = key.replace(/_/g, '-');
                document.documentElement.style.setProperty(`--${key}`, value);
                document.documentElement.style.setProperty(`--${cssKey}`, value);
            }
        }

        // 3. Clear container
        cmsContent.innerHTML = '';

        // 4. Render each component
        for (const comp of data.components) {
            const wrapper = document.createElement('div');
            wrapper.dataset.component = comp.name;
            wrapper.innerHTML = renderComponentHtml(comp.name, comp.content);
            cmsContent.appendChild(wrapper);

            // Post-rendering setup
            initializeComponentJS(comp.name, wrapper, comp.content);
        }

        // 5. Update active link state in navigation menus
        updateActiveNavLinks(route);

    } catch (err) {
        console.error('CMS load error:', err);
        cmsContent.innerHTML = `
            <div class="max-w-md mx-auto text-center py-40 px-4">
                <h2 class="font-serif text-3xl mb-4 text-error">404 - Page Not Found</h2>
                <p class="text-on-surface-variant text-sm mb-8">The luxury experience you requested does not exist or has been relocated.</p>
                <a href="/" class="btn-primary-stitch inline-block uppercase text-xs tracking-wider">Return to Boutique</a>
            </div>
        `;
    }
}

function renderComponentHtml(name, content) {
    switch (name) {
        case 'HERO':
            return `
                <section class="relative min-height-screen flex items-center justify-center overflow-hidden" id="hero" style="min-height: 100vh;">
                    <canvas class="absolute top-0 left-0 w-full h-full z-[3] pointer-events-none" id="hero-particles"></canvas>
                    <div class="absolute top-0 left-0 w-full h-full z-[1]">
                        <img class="w-full h-full object-cover object-center" src="${content.image_url}" alt="Scentice luxury perfume collection" loading="eager" width="1920" height="1080">
                    </div>
                    <div class="absolute top-0 left-0 w-full h-full z-[2] bg-gradient-to-b from-background/30 via-background/60 to-background"></div>
                    
                    <div class="relative z-[4] text-center px-4 max-w-4xl mx-auto flex flex-col items-center">
                        <p class="font-semibold text-[10px] tracking-[0.4em] text-secondary uppercase mb-6">${content.tagline || ''}</p>
                        <h1 class="font-serif text-4xl sm:text-6xl lg:text-7xl font-light text-on-background mb-8 leading-tight">
                            ${(content.title || '').replace(/\n/g, '<br>')}
                        </h1>
                        <p class="text-on-surface-variant max-w-xl text-sm sm:text-base leading-relaxed mb-10">
                            ${content.subtitle || ''}
                        </p>
                        <div class="flex flex-col sm:flex-row gap-4 justify-center items-center w-full max-w-md">
                            ${content.primary_btn_label ? `<a href="${content.primary_btn_link || '#'}" class="btn-primary-stitch w-full sm:w-auto uppercase tracking-[0.15em] text-center">${content.primary_btn_label}</a>` : ''}
                            ${content.secondary_btn_label ? `<a href="${content.secondary_btn_link || '#'}" class="btn-secondary-stitch w-full sm:w-auto uppercase tracking-[0.15em] text-center">${content.secondary_btn_label}</a>` : ''}
                        </div>
                    </div>
                    
                    <div class="absolute bottom-10 left-1/2 transform -translate-x-1/2 z-[4] text-center text-outline text-[10px] tracking-widest uppercase flex flex-col items-center">
                        <span>Scroll to explore</span>
                        <div class="w-[1px] h-10 bg-gradient-to-b from-secondary to-transparent mt-2 anim-scroll-pulse"></div>
                    </div>
                </section>
            `;

        case 'GRID':
            return `
                <section class="max-w-container-max mx-auto px-4 md:px-margin-desktop py-24 md:py-32" id="collection">
                    <div class="text-center mb-16 max-w-2xl mx-auto">
                        <p class="font-semibold text-[10px] tracking-[0.3em] text-secondary uppercase mb-3">${content.tagline || 'THE COLLECTION'}</p>
                        <h2 class="font-serif text-3xl sm:text-5xl font-light mb-6">${content.title || 'Luxury Fragrances'}</h2>
                        <p class="text-on-surface-variant text-sm sm:text-base leading-relaxed">
                            ${content.description || ''}
                        </p>
                    </div>

                    ${content.show_filters !== false ? `
                    <!-- Scent Group Filters -->
                    <div class="flex flex-wrap justify-center gap-3 mb-16" id="filter-bar">
                        <button class="filter-btn-stitch active" data-filter="all">All</button>
                        <button class="filter-btn-stitch" data-filter="Woody">Woody</button>
                        <button class="filter-btn-stitch" data-filter="Floral">Floral</button>
                        <button class="filter-btn-stitch" data-filter="Spicy">Spicy</button>
                        <button class="filter-btn-stitch" data-filter="Citrus">Citrus</button>
                    </div>
                    ` : ''}

                    <!-- Product Grid -->
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12" id="product-grid">
                        <div class="col-span-full text-center py-20 text-on-surface-variant" id="product-loader">
                            <div class="w-10 h-10 border-2 border-secondary/20 border-t-secondary rounded-full animate-spin mx-auto mb-4"></div>
                            <p class="font-semibold text-xs tracking-[0.1em] uppercase">Loading Fragrances...</p>
                        </div>
                    </div>
                </section>
            `;

        case 'BANNER':
            return `
                <section class="max-w-container-max mx-auto px-4 md:px-margin-desktop pb-24">
                    <div class="border border-secondary/15 overflow-hidden ${content.height_class || 'h-auto'}">
                        ${content.link_url ? `<a href="${content.link_url}">` : ''}
                        <img class="w-full h-full object-cover" src="${content.image_url}" alt="${content.alt_text || 'Showcase banner'}" loading="lazy">
                        ${content.link_url ? `</a>` : ''}
                    </div>
                </section>
            `;

        case 'QUIZ':
            return `
                <section class="relative py-28 md:py-36 overflow-hidden" id="quiz-section">
                    <div class="absolute top-0 left-0 w-full h-full z-[1]">
                        <img class="w-full h-full object-cover" src="/static/images/scent_quiz_bg.png" alt="Golden smoke background" loading="lazy" width="1024" height="1024">
                    </div>
                    <div class="absolute top-0 left-0 w-full h-full z-[2] bg-background/80"></div>
                    <div class="relative z-[3] max-w-container-max mx-auto px-4 text-center">
                        <p class="font-semibold text-[10px] tracking-[0.3em] text-secondary uppercase mb-3">DISCOVER</p>
                        <h2 class="font-serif text-3xl sm:text-5xl font-light mb-6 text-on-background">${content.title || 'Find Your Signature Scent'}</h2>
                        <p class="text-on-surface-variant text-sm sm:text-base leading-relaxed max-w-xl mx-auto mb-10">
                            ${content.subtitle || ''}
                        </p>
                        <button class="btn-primary-stitch px-10 py-5 inline-flex items-center gap-3" id="start-quiz-btn">
                            <span>${content.button_label || 'Start the Quiz'}</span>
                            <span class="material-symbols-outlined scale-90">arrow_right_alt</span>
                        </button>
                    </div>
                </section>
            `;

        case 'STORY':
            return `
                <section class="max-w-container-max mx-auto px-4 md:px-margin-desktop py-24 md:py-32" id="story">
                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
                        <div class="lg:col-span-6 reveal-left">
                            <div class="relative overflow-hidden border border-secondary/20 bg-surface-container-low p-2">
                                <img class="w-full h-auto object-cover" src="/static/images/gift_set.png" alt="Scentice gift set with branded packaging" loading="lazy" width="800" height="800">
                            </div>
                        </div>
                        
                        <div class="lg:col-span-6 flex flex-col justify-center reveal-right">
                            <p class="font-semibold text-[10px] tracking-[0.3em] text-secondary uppercase mb-3">OUR STORY</p>
                            <h2 class="font-serif text-3xl sm:text-5xl font-light mb-6">${content.story_title || 'Every Scent Tells A Story'}</h2>
                            
                            ${(content.paragraphs || []).map(p => `
                                <p class="text-on-surface-variant text-sm sm:text-base leading-relaxed mb-6">${p}</p>
                            `).join('')}
                            
                            ${content.founder_message ? `
                                <blockquote class="border-l-2 border-secondary pl-4 italic text-on-surface-variant text-xs sm:text-sm my-6">
                                    "${content.founder_message}"
                                </blockquote>
                             ` : ''}

                            ${content.stats && content.stats.length ? `
                            <div class="grid grid-cols-3 gap-6 pt-8 border-t border-outline-variant/30 mt-6">
                                ${content.stats.map(stat => `
                                <div>
                                    <span class="font-serif text-3xl md:text-4xl text-secondary block">${stat.number}</span>
                                    <span class="font-semibold text-[10px] tracking-widest text-outline uppercase block mt-1">${stat.label}</span>
                                </div>
                                `).join('')}
                            </div>
                            ` : ''}
                        </div>
                    </div>
                </section>
            `;

        case 'CONTACT':
            return `
                <section class="max-w-container-max mx-auto px-4 md:px-margin-desktop py-24 md:py-32" id="contact">
                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
                        <div class="lg:col-span-6 flex flex-col justify-center">
                            <p class="font-semibold text-[10px] tracking-[0.3em] text-secondary uppercase mb-3">CONTACT US</p>
                            <h2 class="font-serif text-3xl sm:text-5xl font-light mb-8">Get In Touch</h2>
                            
                            <div class="space-y-6 text-on-surface-variant text-sm">
                                ${content.address ? `
                                <div class="flex items-start gap-4">
                                    <span class="material-symbols-outlined text-secondary">location_on</span>
                                    <div>
                                        <h4 class="font-semibold text-on-surface uppercase text-xs tracking-wider mb-1">Our Boutique</h4>
                                        <p class="leading-relaxed">${content.address}</p>
                                    </div>
                                </div>
                                ` : ''}

                                ${content.timings ? `
                                <div class="flex items-start gap-4">
                                    <span class="material-symbols-outlined text-secondary">schedule</span>
                                    <div>
                                        <h4 class="font-semibold text-on-surface uppercase text-xs tracking-wider mb-1">Boutique Timings</h4>
                                        <p>${content.timings}</p>
                                    </div>
                                </div>
                                ` : ''}

                                <div class="flex items-start gap-4 pt-4 border-t border-outline-variant/30">
                                    <span class="material-symbols-outlined text-secondary">contact_support</span>
                                    <div class="space-y-3">
                                        <h4 class="font-semibold text-on-surface uppercase text-xs tracking-wider mb-1">Connect With Us</h4>
                                        ${content.phone ? `<p class="flex items-center gap-2"><strong>Phone:</strong> <a href="tel:${content.phone}" class="hover:text-secondary">${content.phone}</a></p>` : ''}
                                        ${content.whatsapp ? `<p class="flex items-center gap-2"><strong>WhatsApp:</strong> <a href="https://wa.me/${content.whatsapp}" target="_blank" class="hover:text-secondary">${content.phone || content.whatsapp}</a></p>` : ''}
                                        ${content.instagram ? `<p class="flex items-center gap-2"><strong>Instagram:</strong> <a href="https://instagram.com/${content.instagram}" target="_blank" class="hover:text-secondary">@${content.instagram}</a></p>` : ''}
                                        ${content.email ? `<p class="flex items-center gap-2"><strong>Email:</strong> <a href="mailto:${content.email}" class="hover:text-secondary">${content.email}</a></p>` : ''}
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <div class="lg:col-span-6">
                            ${content.map_embed ? `
                            <div class="w-full h-[400px] border border-secondary/20 p-2 bg-surface-container-low">
                                <iframe class="w-full h-full grayscale hover:grayscale-0 transition-all duration-500" 
                                        src="${content.map_embed}" 
                                        style="border:0;" allowfullscreen="" loading="lazy"></iframe>
                            </div>
                            ` : ''}
                        </div>
                    </div>
                </section>
            `;

        case 'POLICIES':
            return `
                <section class="max-w-container-max mx-auto px-4 md:px-margin-desktop py-24 md:py-32" id="policies">
                    <div class="text-center mb-16 max-w-2xl mx-auto">
                        <p class="font-semibold text-[10px] tracking-[0.3em] text-secondary uppercase mb-3">POLICIES</p>
                        <h2 class="font-serif text-3xl sm:text-5xl font-light mb-6">Terms & Policies</h2>
                    </div>

                    <div class="max-w-3xl mx-auto">
                        <!-- Tabs header -->
                        <div class="flex border-b border-outline-variant/30 mb-8" id="policy-tabs">
                            <button class="flex-1 py-4 text-center font-semibold text-xs tracking-wider uppercase border-b-2 border-secondary text-secondary" data-target="shipping">
                                ${content.shipping_title || 'Shipping'}
                            </button>
                            <button class="flex-1 py-4 text-center font-semibold text-xs tracking-wider uppercase border-b-2 border-transparent text-outline hover:text-secondary" data-target="returns">
                                ${content.returns_title || 'Exchange & Returns'}
                            </button>
                            <button class="flex-1 py-4 text-center font-semibold text-xs tracking-wider uppercase border-b-2 border-transparent text-outline hover:text-secondary" data-target="privacy">
                                ${content.privacy_title || 'Privacy'}
                            </button>
                        </div>

                        <!-- Tabs content -->
                        <div class="space-y-6 text-on-surface-variant text-sm leading-relaxed" id="policy-tab-content">
                            <div class="policy-pane active" id="pane-shipping">
                                <p>${content.shipping_content || ''}</p>
                            </div>
                            <div class="policy-pane hidden" id="pane-returns">
                                <p>${content.returns_content || ''}</p>
                            </div>
                            <div class="policy-pane hidden" id="pane-privacy">
                                <p>${content.privacy_content || ''}</p>
                            </div>
                        </div>
                    </div>
                </section>
            `;

        case 'TRACK_ORDER':
            return `
                <section class="bg-surface-container-low py-24 md:py-32" id="track-order">
                    <div class="max-w-container-max mx-auto px-4 md:px-margin-desktop">
                        <div class="text-center mb-16 max-w-2xl mx-auto">
                            <p class="font-semibold text-[10px] tracking-[0.3em] text-secondary uppercase mb-3">ORDER STATUS</p>
                            <h2 class="font-serif text-3xl sm:text-5xl font-light mb-6">${content.title || 'Track Your Order'}</h2>
                            <p class="text-on-surface-variant text-sm sm:text-base leading-relaxed">
                                ${content.subtitle || 'Enter your order reference number to check the status.'}
                            </p>
                        </div>
                        
                        <div class="max-w-lg mx-auto">
                            <form class="flex flex-col sm:flex-row gap-3 w-full" id="track-form">
                                <input type="text" id="track-ref-input" class="flex-1 bg-background text-on-background border border-outline-variant/50 focus:border-secondary px-6 py-4 uppercase text-xs tracking-wider outline-none rounded-none" placeholder="${content.placeholder || 'e.g. SCT-KHI-4F2A9B7C1E'}" maxlength="30" required>
                                <button type="submit" class="btn-primary-stitch sm:w-auto w-full tracking-[0.2em] uppercase">${content.button_label || 'Track'}</button>
                            </form>
                            <div class="mt-8 border border-secondary/20 p-6 bg-background hidden" id="track-result">
                                <!-- Populated by checkout.js -->
                            </div>
                        </div>
                    </div>
                </section>
            `;

        default:
            return `<div class="p-8 text-center text-error border border-error/20">Component ${name} template not implemented.</div>`;
    }
}

function initializeComponentJS(name, container, content) {
    if (name === 'GRID') {
        if (typeof App !== 'undefined') {
            App.init();
        }
    }
    else if (name === 'TRACK_ORDER') {
        if (typeof Checkout !== 'undefined') {
            Checkout.init();
        }
    }
    else if (name === 'QUIZ') {
        if (typeof Quiz !== 'undefined') {
            Quiz.init();
        }
    }
    else if (name === 'POLICIES') {
        const policyTabs = container.querySelectorAll('#policy-tabs button');
        policyTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                policyTabs.forEach(t => {
                    t.classList.remove('border-secondary', 'text-secondary');
                    t.classList.add('border-transparent', 'text-outline');
                });
                tab.classList.add('border-secondary', 'text-secondary');
                tab.classList.remove('border-transparent', 'text-outline');
                
                const target = tab.dataset.target;
                container.querySelectorAll('#policy-tab-content .policy-pane').forEach(pane => {
                    pane.classList.add('hidden');
                });
                container.querySelector(`#pane-${target}`).classList.remove('hidden');
            });
        });
    }
}

function updateActiveNavLinks(route) {
    // Header navigation
    const headerLinks = document.querySelectorAll('header nav a, #mobile-nav-menu nav a');
    headerLinks.forEach(link => {
        const href = link.getAttribute('href');
        if (href === route) {
            link.classList.add('text-secondary');
            link.classList.remove('text-on-surface-variant');
        } else {
            link.classList.remove('text-secondary');
            link.classList.add('text-on-surface-variant');
        }
    });
}

// Client-side Router Link Interceptor
document.addEventListener('click', (e) => {
    const anchor = e.target.closest('a');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href) return;
    
    // Skip external and hash links
    if (href.startsWith('http') || href.startsWith('//') || href.startsWith('#')) return;
    
    // Route internally
    e.preventDefault();
    history.pushState(null, '', href);
    loadPageCMS(href);
});

window.addEventListener('popstate', () => {
    loadPageCMS(window.location.pathname);
});

// Initial boot
document.addEventListener('DOMContentLoaded', () => {
    loadPageCMS(window.location.pathname);
});
