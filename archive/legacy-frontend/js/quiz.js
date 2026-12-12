/**
 * Scentice — Scent Finder Quiz (Stitch Style)
 * 3-step animated modal with client-side matching algorithm.
 * Recommends the best perfume based on user preferences.
 */

const Quiz = (() => {
    // State
    let currentStep = 1;
    let answers = { occasion: null, notes: null, intensity: null };

    // DOM
    let startBtn = null;
    let modal = null;
    let modalBackdrop = null;
    let closeBtn = null;
    let progressBar = null;
    let stepLabel = null;
    let resultCard = null;
    let listenersBound = false;

    // ── Matching Rules ───────────────────────────────────────────────
    const matchingRules = {
        occasion: {
            evening: { scent_groups: ['Woody', 'Spicy'], weight: 3 },
            office:  { scent_groups: ['Woody', 'Citrus'], weight: 3 },
            casual:  { scent_groups: ['Citrus', 'Floral'], weight: 3 }
        },
        notes: {
            earthy: { scent_groups: ['Woody', 'Spicy'], weight: 5 },
            floral: { scent_groups: ['Floral'], weight: 5 },
            fresh:  { scent_groups: ['Citrus'], weight: 5 }
        },
        intensity: {
            beast:    { intensities: ['Extrait de Parfum', 'Eau de Parfum'], preference: 'strong', weight: 2 },
            moderate: { intensities: ['Eau de Parfum'], preference: 'light', weight: 2 }
        }
    };

    // ── Init ──────────────────────────────────────────────────────────
    function init() {
        startBtn = document.getElementById('start-quiz-btn');
        modal = document.getElementById('quiz-modal');
        modalBackdrop = document.getElementById('quiz-modal-backdrop');
        closeBtn = document.getElementById('quiz-close');
        progressBar = document.getElementById('quiz-progress-bar');
        stepLabel = document.getElementById('quiz-step-label');
        resultCard = document.getElementById('quiz-result-card');

        if (!listenersBound) {
            closeBtn?.addEventListener('click', close);
            modalBackdrop?.addEventListener('click', close);

            // Option click handlers
            document.querySelectorAll('.quiz-option-stitch').forEach(option => {
                option.addEventListener('click', handleOptionClick);
            });

            // Keyboard: Escape to close
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
                    close();
                }
            });
            listenersBound = true;
        }

        if (startBtn) {
            startBtn.removeEventListener('click', open);
            startBtn.addEventListener('click', open);
        }
    }

    // ── Open / Close ─────────────────────────────────────────────────
    function open() {
        resetQuiz();
        if (modal) {
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }
        document.body.classList.add('modal-open');
    }

    function close() {
        if (modal) {
            modal.classList.remove('flex');
            modal.classList.add('hidden');
        }
        document.body.classList.remove('modal-open');
    }

    function resetQuiz() {
        currentStep = 1;
        answers = { occasion: null, notes: null, intensity: null };
        updateUI();

        // Deselect all options
        document.querySelectorAll('.quiz-option-stitch').forEach(opt => {
            opt.classList.remove('bg-secondary/10', 'border-secondary');
            opt.classList.add('bg-surface-container-low', 'border-secondary/20');
        });
    }

    // ── Handle Option Click ──────────────────────────────────────────
    function handleOptionClick(e) {
        const option = e.currentTarget;
        const value = option.dataset.value;

        if (currentStep === 1) {
            answers.occasion = value;
        } else if (currentStep === 2) {
            answers.notes = value;
        } else if (currentStep === 3) {
            answers.intensity = value;
        }

        // Visual feedback: highlight selected
        const siblings = option.parentElement.querySelectorAll('.quiz-option-stitch');
        siblings.forEach(s => {
            s.classList.remove('bg-secondary/10', 'border-secondary');
            s.classList.add('bg-surface-container-low', 'border-secondary/20');
        });
        option.classList.remove('bg-surface-container-low', 'border-secondary/20');
        option.classList.add('bg-secondary/10', 'border-secondary');

        // Advance after a brief delay for UX
        setTimeout(() => {
            if (currentStep < 3) {
                currentStep++;
                updateUI();
            } else {
                showResult();
            }
        }, 400);
    }

    // ── Update UI ────────────────────────────────────────────────────
    function updateUI() {
        // Update progress bar
        const progress = currentStep <= 3 ? (currentStep / 3) * 100 : 100;
        if (progressBar) progressBar.style.width = `${progress}%`;
        if (stepLabel) stepLabel.textContent = currentStep <= 3 ? `Step ${currentStep} of 3` : 'Your Match';

        // Show/hide steps
        for (let i = 1; i <= 3; i++) {
            const step = document.getElementById(`quiz-step-${i}`);
            if (step) {
                step.classList.toggle('active', i === currentStep);
                step.classList.toggle('hidden', i !== currentStep);
            }
        }

        const result = document.getElementById('quiz-result');
        if (result) {
            result.classList.toggle('active', currentStep > 3);
            result.classList.toggle('hidden', currentStep <= 3);
        }
    }

    // ── Show Result ──────────────────────────────────────────────────
    function showResult() {
        currentStep = 4;
        updateUI();

        const perfumes = App.getAllPerfumes();
        if (perfumes.length === 0) {
            if (resultCard) {
                resultCard.innerHTML = `<p class="text-xs text-on-surface-variant font-semibold uppercase tracking-wider">Unable to find a match. Please try again.</p>`;
            }
            return;
        }

        const match = findBestMatch(perfumes);
        renderResultCard(match);
    }

    // ── Matching Algorithm ───────────────────────────────────────────
    function findBestMatch(perfumes) {
        const scores = perfumes.map(perfume => {
            let score = 0;

            // Score by occasion
            if (answers.occasion && matchingRules.occasion[answers.occasion]) {
                const rule = matchingRules.occasion[answers.occasion];
                if (rule.scent_groups.includes(perfume.scent_group)) {
                    score += rule.weight;
                }
            }

            // Score by note preference (highest weight)
            if (answers.notes && matchingRules.notes[answers.notes]) {
                const rule = matchingRules.notes[answers.notes];
                if (rule.scent_groups.includes(perfume.scent_group)) {
                    score += rule.weight;
                }
            }

            // Score by intensity
            if (answers.intensity && matchingRules.intensity[answers.intensity]) {
                const rule = matchingRules.intensity[answers.intensity];
                if (rule.intensities.includes(perfume.intensity)) {
                    score += rule.weight;
                }
                // Bonus for "beast mode" matching Extrait
                if (answers.intensity === 'beast' && perfume.intensity === 'Extrait de Parfum') {
                    score += 3;
                }
            }

            return { perfume, score };
        });

        // Sort by score descending, then by price descending as tiebreaker
        scores.sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return b.perfume.price_pkr - a.perfume.price_pkr;
        });

        return scores[0].perfume;
    }

    // ── Render Result Card ───────────────────────────────────────────
    function renderResultCard(perfume) {
        if (!resultCard) return;
        
        resultCard.innerHTML = `
            <!-- Recommended Image -->
            <div class="w-44 h-56 overflow-hidden luxury-border mx-auto mb-6 bg-surface-container-low cursor-pointer hover:opacity-80 transition-opacity duration-300" id="quiz-recommend-img-link">
                <img src="${App.escapeHtml(perfume.image_url)}"
                     alt="${App.escapeHtml(perfume.name)}"
                     class="w-full h-full object-cover" loading="lazy">
            </div>
            
            <h4 class="font-serif text-2xl text-on-surface mb-1 cursor-pointer hover:text-secondary duration-300" id="quiz-recommend-title-link">${App.escapeHtml(perfume.name)}</h4>
            <p class="text-[9px] font-semibold tracking-widest text-secondary uppercase mb-4">${App.escapeHtml(perfume.scent_group)} · ${App.escapeHtml(perfume.intensity)}</p>
            
            <!-- Scent detail rows -->
            <div class="max-w-[280px] mx-auto text-left space-y-2 border-t border-outline-variant/30 pt-4 mb-6">
                <div class="flex justify-between text-[10px] tracking-wide">
                    <span class="text-secondary font-semibold uppercase">Top Note</span>
                    <span class="text-on-surface-variant text-right truncate max-w-[170px]" title="${App.escapeHtml(perfume.top_note)}">${App.escapeHtml(perfume.top_note)}</span>
                </div>
                <div class="flex justify-between text-[10px] tracking-wide">
                    <span class="text-secondary font-semibold uppercase">Heart Note</span>
                    <span class="text-on-surface-variant text-right truncate max-w-[170px]" title="${App.escapeHtml(perfume.heart_note)}">${App.escapeHtml(perfume.heart_note)}</span>
                </div>
                <div class="flex justify-between text-[10px] tracking-wide">
                    <span class="text-secondary font-semibold uppercase">Base Note</span>
                    <span class="text-on-surface-variant text-right truncate max-w-[170px]" title="${App.escapeHtml(perfume.base_note)}">${App.escapeHtml(perfume.base_note)}</span>
                </div>
            </div>
            
            <p class="font-serif text-xl text-secondary mb-6">Rs. ${App.formatPrice(perfume.price_pkr)}</p>
            
            <div class="flex flex-col gap-3">
                <button class="btn-primary-stitch w-full py-4 text-[10px] tracking-[0.2em] font-semibold" id="quiz-add-to-cart"
                        data-id="${perfume.id}"
                        data-name="${App.escapeHtml(perfume.name)}"
                        data-price="${perfume.price_pkr}"
                        data-image="${App.escapeHtml(perfume.image_url)}"
                        data-scent="${App.escapeHtml(perfume.scent_group)}">
                    Add to Bag
                </button>
                <button class="btn-secondary-stitch w-full py-4 text-[10px] tracking-[0.2em] font-semibold" id="quiz-retry">
                    Try Again
                </button>
            </div>
        `;

        // Link to details page from quiz recommendation
        const imgLink = resultCard.querySelector('#quiz-recommend-img-link');
        const titleLink = resultCard.querySelector('#quiz-recommend-title-link');
        const goToDetail = () => {
            Quiz.close();
            window.location.href = `/product?id=${perfume.id}`;
        };
        imgLink?.addEventListener('click', goToDetail);
        titleLink?.addEventListener('click', goToDetail);

        // Add to cart from quiz result
        const addBtn = resultCard.querySelector('#quiz-add-to-cart');
        addBtn.addEventListener('click', () => {
            const { id, name, price, image, scent } = addBtn.dataset;
            Cart.addItem({
                id: parseInt(id),
                name,
                price: parseFloat(price),
                image,
                scent_group: scent
            });
            close();
        });

        // Retry
        const retryBtn = resultCard.querySelector('#quiz-retry');
        retryBtn.addEventListener('click', () => {
            resetQuiz();
        });
    }

    // ── Public API ───────────────────────────────────────────────────
    return { init, open, close };
})();

// Boot on DOM ready
document.addEventListener('DOMContentLoaded', Quiz.init);
