/**
 * Scentice — Pages Application
 * Handles dynamic content retrieval and rendering for About, Contact, and Policies sections.
 * Manages policies modal and tab switching.
 */

const PagesApp = (() => {
    // State
    let policiesContent = null;

    // DOM Elements
    const policiesModal = document.getElementById('policies-modal');
    const policiesClose = document.getElementById('policies-close');
    const policyTabs = document.querySelectorAll('.policy-tab');
    const tabPanels = document.querySelectorAll('.tab-panel');
    const policiesBackdrop = document.getElementById('policies-backdrop');

    // Dynamic story/about elements
    const storyDisplayTitle = document.getElementById('story-display-title');
    const storyParagraphs = document.getElementById('story-paragraphs');
    const storyStatsGrid = document.getElementById('story-stats-grid');

    // ── Init ──────────────────────────────────────────────────────────
    function init() {
        fetchAboutPage();
        fetchContactPage();
        fetchPoliciesPage();
        setupPoliciesListeners();
        setupFaqListeners();
    }

    // ── Fetch About Page Content ──────────────────────────────────────
    async function fetchAboutPage() {
        try {
            const response = await fetch('/api/pages/about');
            if (!response.ok) throw new Error('Failed to fetch about content');
            const data = await response.json();
            
            const content = JSON.parse(data.content_json);
            renderAboutPage(data.title, content);
        } catch (err) {
            console.error('About page fetch error:', err);
        }
    }

    function renderAboutPage(title, content) {
        if (storyDisplayTitle) {
            // Split title by words to add line break for typography if needed
            storyDisplayTitle.innerHTML = title.split(' ').join('<br>');
        }
        
        if (storyParagraphs && content.paragraphs) {
            storyParagraphs.innerHTML = content.paragraphs
                .map(para => `<p class="story-paragraph">${escapeHtml(para)}</p>`)
                .join('');
        }
        
        if (storyStatsGrid && content.stats) {
            storyStatsGrid.innerHTML = content.stats
                .map(stat => `
                    <div class="stat">
                        <span class="stat-number">${escapeHtml(stat.number)}</span>
                        <span class="stat-label">${escapeHtml(stat.label)}</span>
                    </div>
                `).join('');
                
            if (content.founder_message) {
                const quoteDiv = document.createElement('div');
                quoteDiv.className = 'story-quote';
                quoteDiv.style.marginTop = '2rem';
                quoteDiv.style.borderLeft = '2px solid var(--gold)';
                quoteDiv.style.paddingLeft = '1.5rem';
                quoteDiv.style.fontStyle = 'italic';
                quoteDiv.style.color = 'var(--muted)';
                quoteDiv.innerHTML = `"${escapeHtml(content.founder_message)}"`;
                storyParagraphs.appendChild(quoteDiv);
            }
        }
    }

    // ── Fetch Contact Page Content ────────────────────────────────────
    async function fetchContactPage() {
        try {
            const response = await fetch('/api/pages/contact');
            if (!response.ok) throw new Error('Failed to fetch contact content');
            const data = await response.json();
            
            const content = JSON.parse(data.content_json);
            renderContactPage(content);
        } catch (err) {
            console.error('Contact page fetch error:', err);
        }
    }

    function renderContactPage(content) {
        // Find contact link in footer
        const footerGrid = document.querySelector('.footer-grid');
        if (!footerGrid) return;
        
        // Find contact column
        const footerLinks = footerGrid.querySelectorAll('.footer-links');
        
        // Populate footer details with dynamic content
        // We will update the contacts listing if they exist
        const phoneLink = footerGrid.querySelector('a[href^="tel:"]');
        const waLink = footerGrid.querySelector('a[href^="https://wa.me"]');
        const instaLink = footerGrid.querySelector('a[href^="https://instagram"]');
        
        if (phoneLink && content.phone) {
            phoneLink.href = `tel:${content.phone.replace(/[^0-9]/g, '')}`;
            phoneLink.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/></svg>
                Call: ${escapeHtml(content.phone)}
            `;
        }
        
        if (waLink && content.whatsapp) {
            waLink.href = `https://wa.me/${content.whatsapp}`;
            waLink.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                WhatsApp: ${escapeHtml(content.phone)}
            `;
            // Also update the floating button wa url if we want to
            const floatWa = document.querySelector('.whatsapp-float');
            if (floatWa) {
                floatWa.href = `https://wa.me/${content.whatsapp}?text=Hi%20Scentice%2C%20I%27d%20like%20to%20inquire%20about%20your%20luxury%20perfumes.`;
            }
        }
        
        if (instaLink && content.instagram) {
            instaLink.href = `https://instagram.com/${content.instagram}`;
            instaLink.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
                @${escapeHtml(content.instagram)}
            `;
        }
    }

    // ── Fetch Policies Page Content ───────────────────────────────────
    async function fetchPoliciesPage() {
        try {
            const response = await fetch('/api/pages/policies');
            if (!response.ok) throw new Error('Failed to fetch policies content');
            const data = await response.json();
            
            policiesContent = JSON.parse(data.content_json);
            renderPoliciesModal();
        } catch (err) {
            console.error('Policies fetch error:', err);
        }
    }

    function renderPoliciesModal() {
        if (!policiesContent) return;
        
        // Shipping
        const shipTitle = document.getElementById('shipping-title');
        const shipContent = document.getElementById('shipping-content');
        if (policiesContent.shipping) {
            if (shipTitle) shipTitle.textContent = policiesContent.shipping.title;
            if (shipContent) shipContent.textContent = policiesContent.shipping.content;
        }
        
        // Returns
        const retTitle = document.getElementById('returns-title');
        const retContent = document.getElementById('returns-content');
        if (policiesContent.returns) {
            if (retTitle) retTitle.textContent = policiesContent.returns.title;
            if (retContent) retContent.textContent = policiesContent.returns.content;
        }
        
        // Privacy
        const privTitle = document.getElementById('privacy-title');
        const privContent = document.getElementById('privacy-content');
        if (policiesContent.privacy) {
            if (privTitle) privTitle.textContent = policiesContent.privacy.title;
            if (privContent) privContent.textContent = policiesContent.privacy.content;
        }
    }

    // ── Policies Modal Listeners ─────────────────────────────────────
    function setupPoliciesListeners() {
        // Policy links in footer or other trigger classes
        document.addEventListener('click', (e) => {
            const trigger = e.target.closest('.policy-trigger');
            if (trigger) {
                e.preventDefault();
                const targetTab = trigger.dataset.tab;
                openPoliciesModal(targetTab);
            }
        });

        if (policiesClose) {
            policiesClose.addEventListener('click', closePoliciesModal);
        }

        if (policiesBackdrop) {
            policiesBackdrop.addEventListener('click', closePoliciesModal);
        }

        // Tab buttons inside policies modal
        policyTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetTab = tab.dataset.tab;
                switchTab(targetTab);
            });
        });
    }

    function openPoliciesModal(tabName) {
        if (policiesModal) {
            policiesModal.classList.add('active');
            document.body.classList.add('modal-open');
            if (tabName) {
                switchTab(tabName);
            }
        }
    }

    function closePoliciesModal() {
        if (policiesModal) {
            policiesModal.classList.remove('active');
            document.body.classList.remove('modal-open');
        }
    }

    function switchTab(tabId) {
        policyTabs.forEach(tab => {
            if (tab.dataset.tab === tabId) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });

        tabPanels.forEach(panel => {
            if (panel.id === tabId) {
                panel.classList.add('active');
            } else {
                panel.classList.remove('active');
            }
        });
    }

    // ── FAQ Accordion Listeners ──────────────────────────────────────
    function setupFaqListeners() {
        const faqQuestions = document.querySelectorAll('.faq-question');
        faqQuestions.forEach(btn => {
            btn.addEventListener('click', () => {
                const item = btn.parentElement;
                const isActive = item.classList.contains('active');
                
                // Close all other FAQ items
                document.querySelectorAll('.faq-item').forEach(el => {
                    el.classList.remove('active');
                    const ans = el.querySelector('.faq-answer');
                    if (ans) ans.style.maxHeight = null;
                });
                
                if (!isActive) {
                    item.classList.add('active');
                    const answer = item.querySelector('.faq-answer');
                    if (answer) {
                        answer.style.maxHeight = answer.scrollHeight + 'px';
                    }
                }
            });
        });
    }

    // ── Helpers ──────────────────────────────────────────────────────
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = String(text);
        return div.innerHTML;
    }

    // ── Public API ───────────────────────────────────────────────────
    return {
        init,
        openPoliciesModal,
        closePoliciesModal
    };
})();

// Boot on DOM ready
document.addEventListener('DOMContentLoaded', PagesApp.init);
