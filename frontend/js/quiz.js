/**
 * Scentice — Scent Finder Quiz
 * 3-step animated modal with client-side matching algorithm.
 * Recommends the best perfume based on user preferences.
 */

const Quiz = (() => {
    // State
    let currentStep = 1;
    let answers = { occasion: null, notes: null, intensity: null };

    // DOM
    const startBtn = document.getElementById('start-quiz-btn');
    const modal = document.getElementById('quiz-modal');
    const modalBackdrop = document.getElementById('quiz-modal-backdrop');
    const closeBtn = document.getElementById('quiz-close');
    const progressBar = document.getElementById('quiz-progress-bar');
    const stepLabel = document.getElementById('quiz-step-label');
    const resultCard = document.getElementById('quiz-result-card');

    // ── Matching Rules ───────────────────────────────────────────────
    // Maps quiz answers to perfume attributes for scoring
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
        startBtn?.addEventListener('click', open);
        closeBtn?.addEventListener('click', close);
        modalBackdrop?.addEventListener('click', close);

        // Option click handlers
        document.querySelectorAll('.quiz-option').forEach(option => {
            option.addEventListener('click', handleOptionClick);
        });

        // Keyboard: Escape to close
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal?.classList.contains('active')) {
                close();
            }
        });
    }

    // ── Open / Close ─────────────────────────────────────────────────
    function open() {
        resetQuiz();
        modal?.classList.add('active');
        document.body.classList.add('modal-open');
    }

    function close() {
        modal?.classList.remove('active');
        document.body.classList.remove('modal-open');
    }

    function resetQuiz() {
        currentStep = 1;
        answers = { occasion: null, notes: null, intensity: null };
        updateUI();

        // Deselect all options
        document.querySelectorAll('.quiz-option').forEach(opt => {
            opt.style.borderColor = '';
            opt.style.background = '';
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
        const siblings = option.parentElement.querySelectorAll('.quiz-option');
        siblings.forEach(s => {
            s.style.borderColor = 'rgba(212, 175, 55, 0.1)';
            s.style.background = 'rgba(255, 255, 255, 0.03)';
        });
        option.style.borderColor = 'rgba(212, 175, 55, 0.6)';
        option.style.background = 'rgba(212, 175, 55, 0.1)';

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
        progressBar.style.width = `${progress}%`;
        stepLabel.textContent = currentStep <= 3 ? `Step ${currentStep} of 3` : 'Your Match';

        // Show/hide steps
        for (let i = 1; i <= 3; i++) {
            const step = document.getElementById(`quiz-step-${i}`);
            if (step) {
                step.classList.toggle('active', i === currentStep);
            }
        }

        const result = document.getElementById('quiz-result');
        if (result) {
            result.classList.toggle('active', currentStep > 3);
        }
    }

    // ── Show Result ──────────────────────────────────────────────────
    function showResult() {
        currentStep = 4;
        updateUI();

        const perfumes = App.getAllPerfumes();
        if (perfumes.length === 0) {
            resultCard.innerHTML = `<p>Unable to find a match. Please try again.</p>`;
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
        resultCard.innerHTML = `
            <img src="${App.escapeHtml(perfume.image_url)}"
                 alt="${App.escapeHtml(perfume.name)}"
                 width="200" height="250" loading="lazy">
            <h4 class="quiz-result-name">${App.escapeHtml(perfume.name)}</h4>
            <p class="quiz-result-group">${App.escapeHtml(perfume.scent_group)} · ${App.escapeHtml(perfume.intensity)}</p>
            <p class="quiz-result-notes">
                <strong>Top:</strong> ${App.escapeHtml(perfume.top_note)}<br>
                <strong>Heart:</strong> ${App.escapeHtml(perfume.heart_note)}<br>
                <strong>Base:</strong> ${App.escapeHtml(perfume.base_note)}
            </p>
            <p class="quiz-result-price">Rs. ${App.formatPrice(perfume.price_pkr)}</p>
            <button class="btn btn-primary" id="quiz-add-to-cart"
                    data-id="${perfume.id}"
                    data-name="${App.escapeHtml(perfume.name)}"
                    data-price="${perfume.price_pkr}"
                    data-image="${App.escapeHtml(perfume.image_url)}"
                    data-scent="${App.escapeHtml(perfume.scent_group)}">
                Add to Cart
            </button>
            <button class="btn btn-outline btn-sm" id="quiz-retry" style="margin-top: 12px;">
                Try Again
            </button>
        `;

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
