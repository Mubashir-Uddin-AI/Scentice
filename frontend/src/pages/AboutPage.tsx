import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Quote, Sparkles } from 'lucide-react';
import { fetchLayout, fetchPageContent, safeUrl } from '@/lib/api';
import type { AboutPageContent } from '@/types/api';

interface AboutShowcaseItem {
  title: string;
  subtitle?: string;
  description: string;
  image_url?: string;
}

interface ResolvedAboutData extends AboutPageContent {
  items: AboutShowcaseItem[];
}

const DEFAULT_ABOUT_DATA: ResolvedAboutData = {
  story_title: 'Every Scent Tells A Story',
  paragraphs: [
    'Born in the heart of Pakistan, Scentice was created with a singular vision — to craft fragrances that do not simply linger in the air, but establish an unmistakable personal signature.',
    'Each 50ml flacon blends rare botanical absolutes — from Bulgarian rose harvests to aged Southeast Asian agarwood — calibrated for South Asian warmth and crisp evening projection.',
    'Crowned with our sculpted golden orb cap, every bottle is conceived as a tactile architectural heirloom designed to elevate both your vanity and your presence.',
  ],
  stats: [
    { number: '8', label: 'Signature Scents' },
    { number: '50ml', label: 'Glass Flacons' },
    { number: '24h+', label: 'Lasting Trail' },
  ],
  founder_message:
    "Scentice is more than a luxury; it is an olfactive memoir of Pakistan's heritage combined with modern perfumery craft.",
  items: [
    {
      title: 'Aura Oud — The Spirit of the East',
      subtitle: 'Signature Oud Blend',
      description:
        'A deep composition of precious saffron, Damask rose absolute, and smoked agarwood engineered for commanding evening longevity.',
      image_url: '/static/images/aura_oud_studio.png',
    },
    {
      title: 'Sassy — Luminous Floral Harmony',
      subtitle: 'Nocturnal Floral Oasis',
      description:
        'Jasmine sambac and orchard pear open into velvet tuberose before settling onto Madagascar vanilla and white skin musk.',
      image_url: '/static/images/sassy_studio.png',
    },
    {
      title: 'Millions — Bold Spiced Reserve',
      subtitle: 'Intense Woody Spicy',
      description:
        'Sun-ripened blood mandarin, warm Ceylon cinnamon, clove, and supple burnished leather tailored for festive nights.',
      image_url: '/static/images/millions_studio.png',
    },
  ],
};

function parseStringArray(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return fallback;
  const cleaned = raw.filter(
    (entry): entry is string => typeof entry === 'string' && entry.trim().length > 0
  );
  return cleaned.length > 0 ? cleaned : fallback;
}

function parseStatsArray(
  raw: unknown,
  fallback: Array<{ number: string; label: string }>
): Array<{ number: string; label: string }> {
  if (!Array.isArray(raw)) return fallback;
  const cleaned = raw
    .filter((entry): entry is Record<string, unknown> =>
      Boolean(entry && typeof entry === 'object')
    )
    .map((entry) => ({
      number: typeof entry.number === 'string' ? entry.number.trim() : '',
      label: typeof entry.label === 'string' ? entry.label.trim() : '',
    }))
    .filter((stat) => stat.number.length > 0 && stat.label.length > 0);
  return cleaned.length > 0 ? cleaned : fallback;
}

function parseShowcaseItems(
  raw: unknown,
  fallback: AboutShowcaseItem[]
): AboutShowcaseItem[] {
  if (!Array.isArray(raw)) return fallback;
  const cleaned = raw
    .filter((entry): entry is Record<string, unknown> =>
      Boolean(entry && typeof entry === 'object')
    )
    .map((entry) => ({
      title: typeof entry.title === 'string' ? entry.title.trim() : '',
      subtitle:
        typeof entry.subtitle === 'string' && entry.subtitle.trim()
          ? entry.subtitle.trim()
          : undefined,
      description:
        typeof entry.description === 'string' ? entry.description.trim() : '',
      image_url:
        typeof entry.image_url === 'string' && entry.image_url.trim()
          ? entry.image_url.trim()
          : undefined,
    }))
    .filter((item) => item.title.length > 0 && item.description.length > 0);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function AboutPage() {
  const [aboutData, setAboutData] = useState<ResolvedAboutData>(DEFAULT_ABOUT_DATA);

  useEffect(() => {
    document.title = 'Our Story | SCENTICE';
    let active = true;

    async function hydrateAbout() {
      try {
        const layout = await fetchLayout('/about');
        if (!active) return;

        const storyComp = layout.components?.find(
          (comp) => comp.name.toUpperCase() === 'STORY'
        );
        if (storyComp?.content) {
          const content = storyComp.content;
          setAboutData({
            story_title:
              typeof content.story_title === 'string' && content.story_title.trim()
                ? content.story_title.trim()
                : DEFAULT_ABOUT_DATA.story_title,
            paragraphs: parseStringArray(
              content.paragraphs,
              DEFAULT_ABOUT_DATA.paragraphs
            ),
            stats: parseStatsArray(content.stats, DEFAULT_ABOUT_DATA.stats),
            founder_message:
              typeof content.founder_message === 'string' &&
              content.founder_message.trim()
                ? content.founder_message.trim()
                : DEFAULT_ABOUT_DATA.founder_message,
            items: parseShowcaseItems(content.items, DEFAULT_ABOUT_DATA.items),
          });
          return;
        }
      } catch {
        // Fallback to /api/pages/about
      }

      try {
        const page = await fetchPageContent('about');
        if (!active || !page?.content_json) return;

        const parsed: unknown = JSON.parse(page.content_json);
        if (parsed && typeof parsed === 'object') {
          const record = parsed as Record<string, unknown>;
          setAboutData((prev) => ({
            story_title:
              typeof record.story_title === 'string' && record.story_title.trim()
                ? record.story_title.trim()
                : prev.story_title,
            paragraphs: parseStringArray(record.paragraphs, prev.paragraphs),
            stats: parseStatsArray(record.stats, prev.stats),
            founder_message:
              typeof record.founder_message === 'string' &&
              record.founder_message.trim()
                ? record.founder_message.trim()
                : prev.founder_message,
            items: parseShowcaseItems(record.items, prev.items),
          }));
        }
      } catch {
        // Retain clean Scentice defaults
      }
    }

    void hydrateAbout();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="surface-obsidian min-h-screen bg-obsidian-bg text-obsidian-text">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden border-b border-white/15 bg-obsidian-bg py-20 lg:py-28">
        <img
          src="/static/images/expanded_hero_banner.png"
          alt="Scentice luxury fragrance house heritage"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-obsidian-bg via-obsidian-bg/80 to-obsidian-bg/55"
        />

        <div className="relative z-10 mx-auto max-w-container px-5 md:px-8 lg:px-20">
          <div className="max-w-3xl">
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1px] w-8 bg-gold-primary" aria-hidden="true" />
              <p className="eyebrow-label text-gold-primary">
                The House of Scentice
              </p>
            </div>
            <h1 className="hero-display text-obsidian-text">
              {aboutData.story_title}
            </h1>
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-obsidian-muted sm:text-base">
              Architectural Pakistani perfumery blending rare woods, luminous
              florals, and resinous spices in signature 50ml glass flacons.
            </p>
          </div>
        </div>
      </section>

      {/* Brand Manifesto & KPI Stats Triad */}
      <section className="border-b border-white/10 bg-obsidian-surface py-16 lg:py-24">
        <div className="mx-auto max-w-container px-5 md:px-8 lg:px-20">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-16">
            <div className="space-y-6 lg:col-span-7">
              <p className="eyebrow-label text-gold-primary">Our Craftsmanship</p>
              {aboutData.paragraphs.map((paragraph, index) => (
                <p
                  key={index}
                  className="text-sm leading-relaxed text-obsidian-muted sm:text-base sm:leading-loose"
                >
                  {paragraph}
                </p>
              ))}
            </div>

            <div className="space-y-6 lg:col-span-5">
              {/* KPI Triad */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-1">
                {aboutData.stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="flex items-baseline justify-between rounded-2xl border border-white/15 bg-obsidian-card px-6 py-5"
                  >
                    <span className="font-serif text-4xl font-normal text-gold-primary">
                      {stat.number}
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-text">
                      {stat.label}
                    </span>
                  </div>
                ))}
              </div>

              {/* Founder Quote Block */}
              <blockquote className="rounded-2xl border border-gold-primary/30 bg-obsidian-card p-6 sm:p-8">
                <Quote
                  className="mb-3 h-5 w-5 text-gold-primary"
                  aria-hidden="true"
                />
                <p className="font-serif text-xl italic leading-relaxed text-obsidian-text">
                  &ldquo;{aboutData.founder_message}&rdquo;
                </p>
                <footer className="mt-4 border-t border-white/10 pt-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-primary">
                  Founder&rsquo;s Note &mdash; Scentice Atelier
                </footer>
              </blockquote>
            </div>
          </div>
        </div>
      </section>

      {/* House Signature Showcase Items Grid */}
      <section className="border-b border-white/10 bg-obsidian-bg py-16 lg:py-24">
        <div className="mx-auto max-w-container px-5 md:px-8 lg:px-20">
          <div className="max-w-2xl">
            <p className="eyebrow-label flex items-center gap-2 text-gold-primary">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Olfactory Chapters</span>
            </p>
            <h2 className="section-heading mt-3 text-obsidian-text">
              Pillars of the House
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-obsidian-muted sm:text-base">
              Three foundational accords capturing our balance of deep eastern oud,
              radiant florals, and bold evening spice.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {aboutData.items.map((item) => {
              const imgUrl =
                safeUrl(item.image_url, {
                  fallback: '/static/images/packaging_stack.png',
                }) || '/static/images/packaging_stack.png';

              return (
                <article
                  key={item.title}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-obsidian-card transition-colors duration-300 hover:border-gold-primary/50"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden border-b border-white/10 bg-obsidian-surface">
                    <img
                      src={imgUrl}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      {item.subtitle ? (
                        <p className="eyebrow-label text-gold-primary">
                          {item.subtitle}
                        </p>
                      ) : null}
                      <h3 className="mt-2 font-serif text-2xl font-normal text-obsidian-text">
                        {item.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-obsidian-muted">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Dual CTAs */}
          <div className="mt-14 flex flex-col items-center justify-center gap-4 border-t border-white/10 pt-12 sm:flex-row">
            <Link
              to="/collections"
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg bg-gold-primary px-8 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-bg transition-colors hover:bg-gold-hover sm:w-auto"
            >
              <span>Explore Full Collection</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/quiz"
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-white/25 bg-obsidian-surface px-8 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary sm:w-auto"
            >
              <Compass className="h-4 w-4 text-gold-primary" aria-hidden="true" />
              <span>Take the Scent Quiz</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export default AboutPage;
