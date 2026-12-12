/**
 * Scentice — Dynamic Product Detail Controller
 * Handles URL parsing, catalog lookup, dynamic content population,
 * sensory note grid, performance matrices, and paginated customer reviews.
 */

const ProductDetailApp = (() => {
    // Static Sensory Metadata Map
    const PRODUCT_METADATA = {
        1: {
            impression: "Inspired by Tom Ford Oud Wood",
            description: "Aura Oud is an exploration of rare agarwood, exotic spices, and dark obsidian woods. The fragrance opens with a rich, aromatic burst of golden saffron and cardamoms, developing into a warm heart of rose absolute before settling into a deep, majestic base of smoky oud, amber, and creamy sandalwood. Crafted for the bold, it projects an aura of timeless luxury.",
            season: "Winter Warm",
            season_icon: "ac_unit",
            occasion: "Evening Gala",
            occasion_icon: "local_activity"
        },
        2: {
            impression: "Inspired by Paco Rabanne 1 Million",
            description: "A thrilling composition that strikes like gold. Opening with fresh blood mandarin and peppermint, Millioms transitions into a warm heart of cinnamon and clove. The dry-down reveals a powerful signature of rough-hewn leather, ambergris, and cashmeran, leaving a bold, unforgettable sillage.",
            season: "Autumn / Winter",
            season_icon: "thermostat",
            occasion: "Date Night",
            occasion_icon: "favorite"
        },
        3: {
            impression: "Inspired by Armani My Way",
            description: "Sassy is a luminous floral bouquet designed for the modern, curious woman. A bright opening of pear and bergamot leads to an enchanting heart of jasmine sambac and rich tuberose. The base settles into sweet vanilla, white musk, and soft cedarwood, creating a trail that is elegant and irresistible.",
            season: "Spring / Summer",
            season_icon: "light_mode",
            occasion: "Daily Wear",
            occasion_icon: "wb_sunny"
        },
        4: {
            impression: "Inspired by Gucci Flora",
            description: "An opulent, feminine garden captured in glass. Flora opens with citrus top notes and Bulgarian rose, evolving into a sweet heart of jasmine and fresh lily of the valley. A base of warm musk, patchouli, and balsamic benzoin gives it a rich, long-lasting depth.",
            season: "Spring / Summer",
            season_icon: "local_florist",
            occasion: "Garden Parties",
            occasion_icon: "filter_vintage"
        },
        5: {
            impression: "Inspired by Bleu de Chanel",
            description: "A tribute to freedom and the thrill of the journey. Opening with zesty lemon, bergamot, and fresh black pepper, Destination evolves into a refined heart of cardamom and geranium. The final trail is anchored by smoky vetiver, tonka bean, and warm driftwood.",
            season: "All Year Round",
            season_icon: "calendar_today",
            occasion: "Professional",
            occasion_icon: "work"
        },
        6: {
            impression: "Inspired by Creed Aventus",
            description: "Signature is a masculine masterpiece celebrating strength, vision, and success. A vibrant opening of green apple, mint, and juniper berries transitions into a robust heart of cedarwood and oakmoss. The base leaves a legendary trace of sandalwood, vetiver, and white amber.",
            season: "All Year Round",
            season_icon: "calendar_today",
            occasion: "Corporate Wear",
            occasion_icon: "business_center"
        },
        7: {
            impression: "Inspired by MFK Baccarat Rouge 540 Extrait",
            description: "An intense, poetic fragrance of royal proportions. Twin Gold combines the warmth of gold saffron and elemi resin with a dramatic heart of pure oud and damask rose. The base of amber resin, labdanum, and crystal musks creates a highly concentrated, magnetic projection.",
            season: "Winter Warm",
            season_icon: "ac_unit",
            occasion: "Special Events",
            occasion_icon: "celebration"
        },
        8: {
            impression: "Inspired by Louis Vuitton Imagination",
            description: "An exceptionally fresh, aquatic-citrus scent that sparks the spirit of travel. Fresh lime, sea salt, and grapefruit create a sparkling opening, softened by lavender and a modern aquatic accord. The dry-down reveals precious ambergris, cedar, and blue musk.",
            season: "Summer Fresh",
            season_icon: "water",
            occasion: "Casual Outings",
            occasion_icon: "explore"
        }
    };

    // State
    let currentProductId = null;
    let currentProduct = null;
    let selectedSize = "50ml";
    let allReviews = [];
    let showAllReviews = false;

    // DOM
    const mainImg = document.getElementById("main-product-image");
    const thumb1 = document.getElementById("thumb-img-1");
    const thumb2 = document.getElementById("thumb-img-2");
    const thumb3 = document.getElementById("thumb-img-3");
    const badgeScentGroup = document.getElementById("badge-scent-group");
    const breadcrumbActive = document.getElementById("breadcrumb-active");
    const productTitle = document.getElementById("product-title");
    const productImpression = document.getElementById("product-impression");
    const productPrice = document.getElementById("product-price");
    const longDescription = document.getElementById("product-long-description");
    const noteTop = document.getElementById("note-top-label");
    const noteHeart = document.getElementById("note-heart-label");
    const noteBase = document.getElementById("note-base-label");
    
    // Performance DOM
    const longevityLabel = document.getElementById("longevity-matrix-label");
    const longevityDot = document.getElementById("longevity-dot");
    const sillageLabel = document.getElementById("sillage-matrix-label");
    const sillageDot = document.getElementById("sillage-dot");

    // Vibe DOM
    const seasonIcon = document.getElementById("season-icon");
    const seasonValue = document.getElementById("season-value");
    const occasionIcon = document.getElementById("occasion-icon");
    const occasionValue = document.getElementById("occasion-value");

    // Actions & Listeners
    const btnAddToBag = document.getElementById("btn-add-to-bag");
    const sizeButtons = document.querySelectorAll("#size-selector-group button");
    const reviewForm = document.getElementById("submit-review-form");
    const btnSeeMoreReviews = document.getElementById("btn-see-more-reviews");
    const seeMoreReviewsBlock = document.getElementById("see-more-reviews-block");
    const reviewsListContainer = document.getElementById("reviews-list-container");
    const overallRatingLabel = document.getElementById("overall-rating-label");

    // ── Init ──────────────────────────────────────────────────────────
    function init() {
        parseProductId();
        if (!currentProductId) {
            window.location.href = "/";
            return;
        }
        fetchProductDetails();
        setupEventListeners();
    }

    // ── Parse URL Parameter ──────────────────────────────────────────
    function parseProductId() {
        const params = new URLSearchParams(window.location.search);
        currentProductId = parseInt(params.get("id"), 10);
    }

    // ── Fetch Product Details & Reviews ──────────────────────────────
    async function fetchProductDetails() {
        try {
            // Fetch catalog to find the exact perfume
            const res = await fetch("/api/perfumes");
            if (!res.ok) throw new Error("Catalog fetch failed");
            const catalog = await res.json();
            
            currentProduct = catalog.find(p => p.id === currentProductId);
            if (!currentProduct) {
                window.location.href = "/";
                return;
            }

            // Fetch reviews
            const reviewsRes = await fetch(`/api/perfumes/${currentProductId}/reviews`);
            if (reviewsRes.ok) {
                allReviews = await reviewsRes.json();
            }

            renderProductDetails();
            renderReviews();
            // Inject JSON-LD structured data for SEO
            injectStructuredData();
            fetchRelatedProducts();
        } catch (err) {
            console.error("Error loading product:", err);
            if (typeof Toast !== 'undefined') Toast.show("Failed to load fragrance details", "error");
        }
    }

    // ── Render Product Details ───────────────────────────────────────
    function renderProductDetails() {
        if (!currentProduct) return;

        // Gallery & Images
        mainImg.src = currentProduct.image_url;
        mainImg.alt = `${currentProduct.name} by Scentice`;
        thumb1.src = currentProduct.image_url;
        // Fallback secondary/tertiary images or default
        thumb2.src = currentProduct.image_url_2 || "/static/images/warm_luxury_trio.png";
        thumb3.src = currentProduct.image_url_3 || "/static/images/gift_set.png";

        badgeScentGroup.textContent = currentProduct.scent_group;
        breadcrumbActive.textContent = currentProduct.name;
        productTitle.textContent = currentProduct.name;

        // Recalculate static metadata mapping details
        const meta = PRODUCT_METADATA[currentProduct.id] || {
            impression: `Our Premium Impression`,
            description: `A unique olfactory composition in ${currentProduct.scent_group} group, featuring top notes of ${currentProduct.top_note}, heart notes of ${currentProduct.heart_note}, and base notes of ${currentProduct.base_note}.`,
            season: "All Year",
            season_icon: "calendar_today",
            occasion: "Daily Wear",
            occasion_icon: "wb_sunny"
        };

        productImpression.textContent = meta.impression;
        longDescription.textContent = meta.description;

        // Pricing
        productPrice.textContent = `Rs. ${Number(currentProduct.price_pkr).toLocaleString()} PKR`;

        // Notes
        noteTop.textContent = currentProduct.top_note.split(",")[0];
        noteHeart.textContent = currentProduct.heart_note.split(",")[0];
        noteBase.textContent = currentProduct.base_note.split(",")[0];

        // Longevity / Sillage matrix tracks
        const longevity = currentProduct.longevity_rating || 8;
        const sillage = currentProduct.sillage_rating || 8;

        longevityLabel.textContent = `${getLongevityText(longevity)} (${longevity}/10)`;
        longevityDot.style.left = `${longevity * 10}%`;

        sillageLabel.textContent = `${getSillageText(sillage)} (${sillage}/10)`;
        sillageDot.style.left = `${sillage * 10}%`;

        // Vibe mapping
        seasonIcon.textContent = meta.season_icon;
        seasonValue.textContent = meta.season;
        occasionIcon.textContent = meta.occasion_icon;
        occasionValue.textContent = meta.occasion;
    }

    // ── Helper Ratings Text ──────────────────────────────────────────
    function getLongevityText(rating) {
        if (rating >= 9) return "Beast Mode (12h+)";
        if (rating >= 7) return "Long Lasting (8-12h)";
        if (rating >= 5) return "Moderate (4-8h)";
        return "Intimate (2-4h)";
    }

    function getSillageText(rating) {
        if (rating >= 9) return "Heavy Projection";
        if (rating >= 7) return "Strong Sillage";
        if (rating >= 5) return "Moderate Trail";
        return "Soft / Intimate";
    }

    // ── Render Customer Reviews ──────────────────────────────────────
    function renderReviews() {
        reviewsListContainer.innerHTML = "";

        if (allReviews.length === 0) {
            reviewsListContainer.innerHTML = `
                <p class="text-xs text-on-surface-variant/70 italic text-center py-4">No reviews yet. Be the first to share your impression!</p>
            `;
            seeMoreReviewsBlock.classList.add("hidden");
            overallRatingLabel.textContent = "New";
            const starsEl = document.getElementById("product-rating-stars");
            const textEl = document.getElementById("product-rating-text");
            if (starsEl) starsEl.textContent = "☆☆☆☆☆";
            if (textEl) textEl.textContent = "New Fragrance";
            return;
        }

        // Compute average stars
        const avg = allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length;
        overallRatingLabel.textContent = `${avg.toFixed(1)}/5 (${allReviews.length} Reviews)`;

        const starsEl = document.getElementById("product-rating-stars");
        const textEl = document.getElementById("product-rating-text");
        if (starsEl && textEl) {
            const fullStars = Math.round(avg);
            starsEl.textContent = "★".repeat(fullStars) + "☆".repeat(5 - fullStars);
            textEl.textContent = `${avg.toFixed(1)} (${allReviews.length} Reviews)`;
        }

        // Sorted latest first
        const sortedReviews = [...allReviews].sort((a, b) => b.id - a.id);
        const reviewsToShow = showAllReviews ? sortedReviews : sortedReviews.slice(0, 5);

        reviewsToShow.forEach(rev => {
            const row = document.createElement("div");
            row.className = "pt-4 first:pt-0";
            row.innerHTML = `
                <div class="flex justify-between items-start">
                    <div>
                        <h5 class="text-xs font-semibold text-on-surface">${escapeHtml(rev.customer_name)}</h5>
                        <div class="text-[10px] text-secondary mt-1">${"★".repeat(rev.rating)}${"☆".repeat(5 - rev.rating)}</div>
                    </div>
                    <span class="text-[9px] text-outline">${formatDate(rev.created_at)}</span>
                </div>
                <p class="text-xs text-on-surface-variant/90 mt-2 italic leading-relaxed font-sans">
                    "${escapeHtml(rev.comment)}"
                </p>
            `;
            reviewsListContainer.appendChild(row);
        });

        // See More Button toggle
        if (allReviews.length > 5) {
            seeMoreReviewsBlock.classList.remove("hidden");
            btnSeeMoreReviews.textContent = showAllReviews ? "See Less Reviews" : "See More Reviews";
        } else {
            seeMoreReviewsBlock.classList.add("hidden");
        }
    }

    // ── Setup Event Listeners ────────────────────────────────────────
    function setupEventListeners() {
        // Thumbnail Switches
        const thumbButtons = document.querySelectorAll("#thumbnails-grid button");
        thumbButtons.forEach(btn => {
            btn.addEventListener("click", () => {
                thumbButtons.forEach(b => b.classList.remove("active-thumbnail", "border-secondary"));
                thumbButtons.forEach(b => b.classList.add("border-secondary/10"));
                btn.classList.add("active-thumbnail", "border-secondary");
                btn.classList.remove("border-secondary/10");
                
                const img = btn.querySelector("img");
                if (img && mainImg) mainImg.src = img.src;
            });
        });

        // Size Pill Selectors
        sizeButtons.forEach(btn => {
            btn.addEventListener("click", () => {
                sizeButtons.forEach(b => {
                    b.classList.remove("bg-secondary/10", "border-secondary");
                    b.classList.add("border-outline-variant/50");
                });
                btn.classList.add("bg-secondary/10", "border-secondary");
                btn.classList.remove("border-outline-variant/50");
                
                selectedSize = btn.dataset.size;
            });
        });

        // Add To Bag CTA
        btnAddToBag?.addEventListener("click", () => {
            if (!currentProduct) return;
            
            // Build item representation matching Cart payload expectations
            const item = {
                id: currentProduct.id,
                name: `${currentProduct.name} (${selectedSize.toUpperCase()})`,
                price_pkr: Number(currentProduct.price_pkr),
                image_url: currentProduct.image_url,
                qty: 1
            };

            if (typeof Cart !== "undefined") {
                Cart.addItem(item);
                Cart.open();
            }
        });

        // See More Reviews toggle
        btnSeeMoreReviews?.addEventListener("click", () => {
            showAllReviews = !showAllReviews;
            renderReviews();
        });

        // Submit Review Form
        reviewForm?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const nameInput = document.getElementById("review-name").value;
            const ratingInput = parseInt(document.getElementById("review-rating").value, 10);
            const commentInput = document.getElementById("review-comment").value;

            try {
                const res = await fetch(`/api/perfumes/${currentProductId}/reviews`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        customer_name: nameInput,
                        rating: ratingInput,
                        comment: commentInput
                    })
                });

                if (!res.ok) throw new Error("Submission failed");
                const newReview = await res.json();

                // Append review locally
                allReviews.unshift(newReview);
                renderReviews();
                reviewForm.reset();

                if (typeof Toast !== "undefined") Toast.show("Review submitted successfully!", "success");
            } catch (err) {
                console.error("Submit review error:", err);
                if (typeof Toast !== "undefined") Toast.show("Failed to post review", "error");
            }
        });
    }

    // ── Related Products ─────────────────────────────────────────────
    async function fetchRelatedProducts() {
        const grid = document.getElementById('related-products-grid');
        if (!grid) return;
        
        try {
            const res = await fetch(`/api/perfumes/${currentProductId}/related`);
            if (!res.ok) return;
            const related = await res.json();
            
            if (related.length === 0) {
                grid.closest('section')?.remove();
                return;
            }
            
            grid.innerHTML = related.map((p, i) => `
                <a href="/product?id=${p.id}" class="premium-product-card flex flex-col opacity-0 translate-y-6" style="animation: fadeUp 0.6s ${i * 0.1}s forwards">
                    <div class="aspect-[4/5] overflow-hidden mb-4 luxury-border bg-surface-container-low">
                        <img class="w-full h-full object-cover transition-transform duration-700 hover:scale-105" 
                             src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" loading="lazy">
                    </div>
                    <h4 class="font-serif text-lg text-on-surface text-center mb-1">${escapeHtml(p.name)}</h4>
                    <p class="text-[10px] text-outline uppercase tracking-wider text-center mb-2">${escapeHtml(p.scent_group)}</p>
                    <p class="text-xs text-secondary font-semibold tracking-wider text-center">PKR ${Number(p.price_pkr).toLocaleString('en-PK')}</p>
                </a>
            `).join('');
        } catch (err) {
            console.error('Related products error:', err);
        }
    }

    // ── SEO Structured Data ──────────────────────────────────────────
    async function injectStructuredData() {
        // Dynamically update page title, OG tags, and canonical for this product
        updateMetaTags();

        try {
            const res = await fetch(`/api/perfumes/${currentProductId}/schema`);
            if (!res.ok) return;
            const schema = await res.json();
            
            const script = document.createElement('script');
            script.type = 'application/ld+json';
            script.textContent = JSON.stringify(schema);
            document.head.appendChild(script);
        } catch (err) {
            // Silent fail — SEO enhancement is non-critical
        }
    }

    function updateMetaTags() {
        if (!currentProduct) return;
        const name = currentProduct.name;
        const desc = `${name} by Scentice — ${currentProduct.scent_group} fragrance. Rs. ${parseFloat(currentProduct.price_pkr).toLocaleString('en-PK')}. Shop premium Pakistani perfumes.`;
        const url = `https://scentice.pk/product?id=${currentProductId}`;
        const img = currentProduct.image_url;

        // Page title
        document.title = `${name} | SCENTICE — Premium Perfumes Pakistan`;

        // Meta description
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) metaDesc.setAttribute('content', desc);

        // Open Graph
        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute('content', `${name} — Scentice`);
        const ogDesc = document.querySelector('meta[property="og:description"]');
        if (ogDesc) ogDesc.setAttribute('content', desc);
        const ogUrl = document.querySelector('meta[property="og:url"]');
        if (ogUrl) ogUrl.setAttribute('content', url);
        if (img) {
            let ogImg = document.querySelector('meta[property="og:image"]');
            if (!ogImg) { ogImg = document.createElement('meta'); ogImg.setAttribute('property', 'og:image'); document.head.appendChild(ogImg); }
            ogImg.setAttribute('content', img);
        }

        // Twitter
        const twTitle = document.querySelector('meta[name="twitter:title"]');
        if (twTitle) twTitle.setAttribute('content', `${name} — Scentice`);
        const twDesc = document.querySelector('meta[name="twitter:description"]');
        if (twDesc) twDesc.setAttribute('content', desc);

        // Canonical
        const canonical = document.querySelector('link[rel="canonical"]');
        if (canonical) canonical.setAttribute('href', url);
    }

    // ── Helper Formats ───────────────────────────────────────────────
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement("div");
        div.textContent = String(text);
        return div.innerHTML;
    }

    function formatDate(dateStr) {
        if (!dateStr) return "";
        try {
            const date = new Date(dateStr);
            return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        } catch(e) {
            return "";
        }
    }

    return {
        init
    };
})();

// Boot detail controller
document.addEventListener("DOMContentLoaded", ProductDetailApp.init);
