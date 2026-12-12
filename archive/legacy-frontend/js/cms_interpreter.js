/**
 * Scentice — Frontend Dynamic CMS Interpreter & Router
 */

/**
 * Sanitize a string for safe HTML insertion.
 * Escapes HTML special characters to prevent XSS attacks.
 */
function sanitizeForHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

/**
 * Sanitize a URL to prevent javascript: protocol injection.
 */
function sanitizeUrl(url) {
    if (!url) return '#';
    const trimmed = url.trim().toLowerCase();
    if (trimmed.startsWith('javascript:') || trimmed.startsWith('data:')) {
        return '#';
    }
    return url;
}

async function loadPageCMS(route) {
    const cmsContent = document.getElementById('cms-content');
    if (!cmsContent) return;

    // Show loading indicator
    cmsContent.innerHTML = `
        <div class="flex items-center justify-center py-40">
            <div class="w-10 h-10 border-2 border-secondary/20 border-t-secondary rounded-full animate-spin"></div>
        </div>
    `;

    // Strip hash and query parameters from route for backend mapping
    let cleanRoute = route.split('#')[0].split('?')[0];
    if (cleanRoute === '') cleanRoute = '/';

    try {
        const response = await fetch(`/api/layout?route=${encodeURIComponent(cleanRoute)}`);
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

        // 5. Scroll to hash if present
        const hash = route.includes('#') ? route.split('#')[1] : window.location.hash.substring(1);
        if (hash) {
            setTimeout(() => {
                const targetEl = document.getElementById(hash);
                if (targetEl) {
                    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }, 300); // Wait for async dynamic image/component hydration
        }

        // 6. Update active link state in navigation menus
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
                        <img class="w-full h-full object-cover object-center" src="${sanitizeUrl(content.image_url)}" alt="Scentice luxury perfume collection" loading="eager" width="1920" height="1080">
                    </div>
                    <div class="absolute top-0 left-0 w-full h-full z-[2] bg-gradient-to-b from-background/30 via-background/60 to-background"></div>
                    
                    <div class="relative z-[4] text-center px-4 max-w-4xl mx-auto flex flex-col items-center">
                        <p class="font-semibold text-[10px] tracking-[0.4em] text-secondary uppercase mb-6">${sanitizeForHtml(content.tagline || '')}</p>
                        <h1 class="font-serif text-4xl sm:text-6xl lg:text-7xl font-light text-on-background mb-8 leading-tight">
                            ${sanitizeForHtml(content.title || '').replace(/\n/g, '<br>')}
                        </h1>
                        <p class="text-on-surface-variant max-w-xl text-sm sm:text-base leading-relaxed mb-10">
                            ${sanitizeForHtml(content.subtitle || '')}
                        </p>
                        <div class="flex flex-col sm:flex-row gap-4 justify-center items-center w-full max-w-md">
                            ${content.primary_btn_label ? `<a href="${sanitizeUrl(content.primary_btn_link || '#')}" class="btn-primary-stitch w-full sm:w-auto uppercase tracking-[0.15em] text-center">${sanitizeForHtml(content.primary_btn_label)}</a>` : ''}
                            ${content.secondary_btn_label ? `<a href="${sanitizeUrl(content.secondary_btn_link || '#')}" class="btn-secondary-stitch w-full sm:w-auto uppercase tracking-[0.15em] text-center">${sanitizeForHtml(content.secondary_btn_label)}</a>` : ''}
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
                        <p class="font-semibold text-[10px] tracking-[0.3em] text-secondary uppercase mb-3">${sanitizeForHtml(content.tagline || 'THE COLLECTION')}</p>
                        <h2 class="font-serif text-3xl sm:text-5xl font-light mb-6">${sanitizeForHtml(content.title || 'Luxury Fragrances')}</h2>
                        <p class="text-on-surface-variant text-sm sm:text-base leading-relaxed">
                            ${sanitizeForHtml(content.description || '')}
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
                        ${content.link_url ? `<a href="${sanitizeUrl(content.link_url)}">` : ''}
                        <img class="w-full h-full object-cover" src="${sanitizeUrl(content.image_url)}" alt="${sanitizeForHtml(content.alt_text || 'Showcase banner')}" loading="lazy">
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
                        <h2 class="font-serif text-3xl sm:text-5xl font-light mb-6 text-on-background">${sanitizeForHtml(content.title || 'Find Your Signature Scent')}</h2>
                        <p class="text-on-surface-variant text-sm sm:text-base leading-relaxed max-w-xl mx-auto mb-10">
                            ${sanitizeForHtml(content.subtitle || '')}
                        </p>
                        <button class="btn-primary-stitch px-10 py-5 inline-flex items-center gap-3" id="start-quiz-btn">
                            <span>${sanitizeForHtml(content.button_label || 'Start the Quiz')}</span>
                            <span class="material-symbols-outlined scale-90">arrow_right_alt</span>
                        </button>
                    </div>
                </section>
            `;

        case 'STORY':
            return `
                <section class="max-w-container-max mx-auto px-4 md:px-margin-desktop py-24 md:py-32" id="story">
                    <!-- Main Story Chapter -->
                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center mb-24">
                        <div class="lg:col-span-6 reveal-left">
                            <div class="relative overflow-hidden border border-secondary/20 bg-surface-container-low p-2">
                                <img class="w-full h-auto object-cover" src="${sanitizeUrl(content.image_url) || '/static/images/gift_set.png'}" alt="Scentice gift set with branded packaging" loading="lazy" width="800" height="800">
                            </div>
                        </div>
                        
                        <div class="lg:col-span-6 flex flex-col justify-center reveal-right">
                            <p class="font-semibold text-[10px] tracking-[0.3em] text-secondary uppercase mb-3">OUR STORY</p>
                            <h2 class="font-serif text-3xl sm:text-5xl font-light mb-6">${sanitizeForHtml(content.story_title || 'Every Scent Tells A Story')}</h2>
                            
                            ${(content.paragraphs || []).map(p => `
                                <p class="text-on-surface-variant text-sm sm:text-base leading-relaxed mb-6">${sanitizeForHtml(p)}</p>
                            `).join('')}
                            
                            ${content.founder_message ? `
                                <blockquote class="border-l-2 border-secondary pl-4 italic text-on-surface-variant text-xs sm:text-sm my-6">
                                    "${sanitizeForHtml(content.founder_message)}"
                                </blockquote>
                             ` : ''}

                            ${content.stats && content.stats.length ? `
                            <div class="grid grid-cols-3 gap-6 pt-8 border-t border-outline-variant/30 mt-6">
                                ${content.stats.map(stat => `
                                <div>
                                    <span class="font-serif text-3xl md:text-4xl text-secondary block">${sanitizeForHtml(stat.number)}</span>
                                    <span class="font-semibold text-[10px] tracking-widest text-outline uppercase block mt-1">${sanitizeForHtml(stat.label)}</span>
                                </div>
                                `).join('')}
                            </div>
                            ` : ''}
                        </div>
                    </div>

                    <!-- Multi-Product Showcase Slider -->
                    ${content.items && content.items.length ? `
                    <div class="relative overflow-hidden pt-12 border-t border-outline-variant/30" id="story-slider-container">
                        <!-- Slides wrapper -->
                        <div class="flex transition-transform duration-500 ease-out" id="story-slides-track" style="transform: translateX(0%);">
                            ${content.items.map((item, idx) => `
                            <div class="w-full shrink-0 px-4 md:px-12">
                                <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
                                    <!-- Image Column -->
                                    <div class="lg:col-span-6">
                                        <div class="relative overflow-hidden border border-secondary/20 bg-surface-container-low p-2 aspect-[4/3]">
                                            <img class="w-full h-full object-cover transition-transform duration-700 hover:scale-105" src="${sanitizeUrl(item.image_url) || '/static/images/gift_set.png'}" alt="${sanitizeForHtml(item.title || 'Scentice creation')}" loading="lazy">
                                        </div>
                                    </div>
                                    <!-- Content Column -->
                                    <div class="lg:col-span-6 flex flex-col justify-center">
                                        ${item.subtitle ? `<p class="font-semibold text-[10px] tracking-[0.2em] text-secondary uppercase mb-3">${sanitizeForHtml(item.subtitle)}</p>` : ''}
                                        <h3 class="font-serif text-2xl sm:text-3xl font-light mb-4">${sanitizeForHtml(item.title)}</h3>
                                        <p class="text-on-surface-variant text-sm sm:text-base leading-relaxed mb-6">${sanitizeForHtml(item.description || '')}</p>
                                    </div>
                                </div>
                            </div>
                            `).join('')}
                        </div>

                        <!-- Navigation Arrows and Progress Dots -->
                        <div class="flex justify-between items-center mt-12 px-4 md:px-12">
                            <button id="story-prev-btn" class="flex items-center justify-center w-10 h-10 border border-secondary/30 text-secondary hover:bg-secondary hover:text-background transition-all duration-300 rounded-none bg-transparent" aria-label="Previous slide">
                                <span class="material-symbols-outlined">chevron_left</span>
                            </button>
                            
                            <!-- Slide Indicator Dots -->
                            <div class="flex items-center space-x-3" id="story-dots-container">
                                ${content.items.map((_, idx) => `
                                <button class="w-2.5 h-2.5 rounded-full border border-secondary/50 transition-all duration-300 story-dot-btn ${idx === 0 ? 'bg-secondary w-6' : 'bg-transparent'}" data-slide="${idx}" aria-label="Go to slide ${idx + 1}"></button>
                                `).join('')}
                            </div>

                            <button id="story-next-btn" class="flex items-center justify-center w-10 h-10 border border-secondary/30 text-secondary hover:bg-secondary hover:text-background transition-all duration-300 rounded-none bg-transparent" aria-label="Next slide">
                                <span class="material-symbols-outlined">chevron_right</span>
                            </button>
                        </div>
                    </div>
                    ` : ''}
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
                                        <p class="leading-relaxed">${sanitizeForHtml(content.address)}</p>
                                    </div>
                                </div>
                                ` : ''}

                                ${content.timings ? `
                                <div class="flex items-start gap-4">
                                    <span class="material-symbols-outlined text-secondary">schedule</span>
                                    <div>
                                        <h4 class="font-semibold text-on-surface uppercase text-xs tracking-wider mb-1">Boutique Timings</h4>
                                        <p>${sanitizeForHtml(content.timings)}</p>
                                    </div>
                                </div>
                                ` : ''}

                                <div class="flex items-start gap-4 pt-4 border-t border-outline-variant/30">
                                    <span class="material-symbols-outlined text-secondary">contact_support</span>
                                    <div class="space-y-3">
                                        <h4 class="font-semibold text-on-surface uppercase text-xs tracking-wider mb-1">Connect With Us</h4>
                                        ${content.phone ? `<p class="flex items-center gap-2"><strong>Phone:</strong> <a href="tel:${sanitizeUrl(content.phone)}" class="hover:text-secondary">${sanitizeForHtml(content.phone)}</a></p>` : ''}
                                        ${content.whatsapp ? `<p class="flex items-center gap-2"><strong>WhatsApp:</strong> <a href="https://wa.me/${sanitizeUrl(content.whatsapp)}" target="_blank" class="hover:text-secondary">${sanitizeForHtml(content.phone || content.whatsapp)}</a></p>` : ''}
                                        ${content.instagram ? `<p class="flex items-center gap-2"><strong>Instagram:</strong> <a href="https://instagram.com/${sanitizeUrl(content.instagram)}" target="_blank" class="hover:text-secondary">@${sanitizeForHtml(content.instagram)}</a></p>` : ''}
                                        ${content.email ? `<p class="flex items-center gap-2"><strong>Email:</strong> <a href="mailto:${sanitizeUrl(content.email)}" class="hover:text-secondary">${sanitizeForHtml(content.email)}</a></p>` : ''}
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <div class="lg:col-span-6">
                            ${content.map_embed ? `
                            <div class="w-full h-[400px] border border-secondary/20 p-2 bg-surface-container-low">
                                <iframe class="w-full h-full grayscale hover:grayscale-0 transition-all duration-500" 
                                        src="${sanitizeUrl(content.map_embed)}" 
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
                                ${sanitizeForHtml(content.shipping_title || 'Shipping')}
                            </button>
                            <button class="flex-1 py-4 text-center font-semibold text-xs tracking-wider uppercase border-b-2 border-transparent text-outline hover:text-secondary" data-target="returns">
                                ${sanitizeForHtml(content.returns_title || 'Exchange & Returns')}
                            </button>
                            <button class="flex-1 py-4 text-center font-semibold text-xs tracking-wider uppercase border-b-2 border-transparent text-outline hover:text-secondary" data-target="privacy">
                                ${sanitizeForHtml(content.privacy_title || 'Privacy')}
                            </button>
                        </div>

                        <!-- Tabs content -->
                        <div class="space-y-6 text-on-surface-variant text-sm leading-relaxed" id="policy-tab-content">
                            <div class="policy-pane active" id="pane-shipping">
                                <p>${sanitizeForHtml(content.shipping_content || '')}</p>
                            </div>
                            <div class="policy-pane hidden" id="pane-returns">
                                <p>${sanitizeForHtml(content.returns_content || '')}</p>
                            </div>
                            <div class="policy-pane hidden" id="pane-privacy">
                                <p>${sanitizeForHtml(content.privacy_content || '')}</p>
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
                            <h2 class="font-serif text-3xl sm:text-5xl font-light mb-6">${sanitizeForHtml(content.title || 'Track Your Order')}</h2>
                            <p class="text-on-surface-variant text-sm sm:text-base leading-relaxed">
                                ${sanitizeForHtml(content.subtitle || 'Enter your order reference number to check the status.')}
                            </p>
                        </div>
                        
                        <div class="max-w-lg mx-auto">
                            <form class="flex flex-col sm:flex-row gap-3 w-full" id="track-form">
                                <input type="text" id="track-ref-input" class="flex-1 bg-background text-on-background border border-outline-variant/50 focus:border-secondary px-6 py-4 uppercase text-xs tracking-wider outline-none rounded-none" placeholder="${sanitizeForHtml(content.placeholder || 'e.g. SCT-KHI-4F2A9B7C1E')}" maxlength="30" required>
                                <button type="submit" class="btn-primary-stitch sm:w-auto w-full tracking-[0.2em] uppercase">${sanitizeForHtml(content.button_label || 'Track')}</button>
                            </form>
                            <div class="mt-8 border border-secondary/20 p-6 bg-background hidden" id="track-result">
                                <!-- Populated by checkout.js -->
                            </div>
                        </div>
                    </div>
                </section>
            `;

        default:
            return `<div class="p-8 text-center text-error border border-error/20">Component ${sanitizeForHtml(name)} template not implemented.</div>`;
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
    else if (name === 'STORY') {
        initializeStorySlider(container);
    }
}

function initializeStorySlider(wrapper) {
    const track = wrapper.querySelector('#story-slides-track');
    const dots = wrapper.querySelectorAll('.story-dot-btn');
    const prevBtn = wrapper.querySelector('#story-prev-btn');
    const nextBtn = wrapper.querySelector('#story-next-btn');
    
    if (!track || dots.length === 0) return;
    
    let currentIdx = 0;
    const totalSlides = dots.length;
    
    function updateSlider(index) {
        currentIdx = index;
        // Shift slides horizontally
        track.style.transform = `translateX(-${currentIdx * 100}%)`;
        
        // Update dots styling
        dots.forEach((dot, idx) => {
            if (idx === currentIdx) {
                dot.classList.add('bg-secondary', 'w-6');
                dot.classList.remove('bg-transparent');
            } else {
                dot.classList.remove('bg-secondary', 'w-6');
                dot.classList.add('bg-transparent');
            }
        });
    }
    
    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            let nextIndex = currentIdx - 1;
            if (nextIndex < 0) nextIndex = totalSlides - 1;
            updateSlider(nextIndex);
        });
    }
    
    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            let nextIndex = currentIdx + 1;
            if (nextIndex >= totalSlides) nextIndex = 0;
            updateSlider(nextIndex);
        });
    }
    
    dots.forEach(dot => {
        dot.addEventListener('click', () => {
            const slideIdx = parseInt(dot.dataset.slide);
            updateSlider(slideIdx);
        });
    });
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
    
    // Skip external links
    if (href.startsWith('http') || href.startsWith('//')) return;
    
    // Resolve relative/absolute URL
    const url = new URL(href, window.location.origin);
    const currentUrl = new URL(window.location.href);
    
    // If it's a hash scroll on the current path
    if (url.pathname === currentUrl.pathname && url.hash) {
        e.preventDefault();
        history.pushState(null, '', href);
        const targetEl = document.getElementById(url.hash.substring(1));
        if (targetEl) {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
    }
    
    // Skip standard hash links that don't match path (e.g. raw hash links like href="#story" on non-home pages)
    if (href.startsWith('#')) {
        // If we are not on root /, redirect to homepage with hash
        if (window.location.pathname !== '/') {
            e.preventDefault();
            const targetHref = `/${href}`;
            history.pushState(null, '', targetHref);
            loadPageCMS(targetHref);
        }
        return;
    }
    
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
