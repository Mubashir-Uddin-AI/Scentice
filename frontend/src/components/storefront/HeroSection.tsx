import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { safeUrl } from '@/lib/api';

export interface HeroSectionProps {
  content?: Record<string, unknown>;
}

function readString(
  source: Record<string, unknown> | undefined,
  key: string,
  fallback: string
): string {
  const val = source?.[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

function normalizeHeroHref(rawHref: string, fallback: string): string {
  const cleaned = safeUrl(rawHref, { allowHash: true, fallback }) || fallback;
  if (cleaned === '#collection' || cleaned === '/#collection') {
    return '/collections';
  }
  if (cleaned === '#quiz-section' || cleaned === '/#quiz-section') {
    return '/quiz';
  }
  return cleaned;
}

const PARTICLE_POSITIONS = [
  'left-[12%] top-[24%] h-1 w-1 opacity-45',
  'left-[28%] top-[68%] h-1.5 w-1.5 opacity-30',
  'left-[54%] top-[18%] h-1 w-1 opacity-40',
  'left-[76%] top-[32%] h-1.5 w-1.5 opacity-35',
  'left-[84%] top-[72%] h-1 w-1 opacity-45',
  'left-[41%] top-[78%] h-1 w-1 opacity-30',
] as const;

export function HeroSection({ content }: HeroSectionProps) {
  const tagline = readString(content, 'tagline', 'Every Scent Tells A Story');
  const title = readString(content, 'title', 'Discover Your\nSignature Scent');
  const subtitle = readString(
    content,
    'subtitle',
    "Hand-crafted luxury fragrances from Pakistan's finest perfume house. Engineered with rare botanicals and noble woods for an unforgettable impression."
  );
  const imageUrl =
    safeUrl(readString(content, 'image_url', '/static/images/hero_banner.png'), {
      fallback: '/static/images/hero_banner.png',
    }) || '/static/images/hero_banner.png';
  const showParticles = content?.show_particles !== false;
  const primaryLabel = readString(
    content,
    'primary_btn_label',
    'Explore Collection'
  );
  const primaryLink = normalizeHeroHref(
    readString(content, 'primary_btn_link', '/collections'),
    '/collections'
  );
  const secondaryLabel = readString(
    content,
    'secondary_btn_label',
    'Take Scent Quiz'
  );
  const secondaryLink = normalizeHeroHref(
    readString(content, 'secondary_btn_link', '/quiz'),
    '/quiz'
  );

  const titleLines = title.split('\n').filter((line) => line.trim().length > 0);

  return (
    <section
      aria-label="Scentice Signature Showcase"
      className="relative flex min-h-[76vh] items-end overflow-hidden border-b border-white/15 bg-obsidian-bg lg:min-h-[84vh] lg:items-center"
    >
      {/* Full-bleed atmospheric backdrop */}
      <img
        src={imageUrl}
        alt="Scentice signature luxury fragrance flacons"
        className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
      />

      {/* Multi-stop Obsidian scrim for accessible contrast */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-obsidian-bg via-obsidian-bg/65 to-obsidian-bg/35"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-obsidian-bg/95 via-obsidian-bg/70 to-transparent"
      />

      {/* Subtle gold architectural particles */}
      {showParticles ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {PARTICLE_POSITIONS.map((classes, idx) => (
            <span
              key={idx}
              className={`absolute rounded-full bg-gold-primary blur-[0.5px] ${classes}`}
            />
          ))}
        </div>
      ) : null}

      <div className="relative z-10 mx-auto w-full max-w-container px-5 pb-14 pt-20 md:px-8 md:pb-20 lg:px-20 lg:py-24">
        <div className="max-w-2xl">
          <div className="mb-5 flex items-center gap-3">
            <span className="h-[1px] w-8 bg-gold-primary" aria-hidden="true" />
            <p className="eyebrow-label text-gold-primary">{tagline}</p>
          </div>

          <h1 className="hero-display text-obsidian-text">
            {titleLines.map((line, index) => (
              <span key={index} className="block">
                {line}
              </span>
            ))}
          </h1>

          <p className="mt-6 max-w-xl text-sm leading-relaxed text-obsidian-muted sm:text-base sm:leading-relaxed">
            {subtitle}
          </p>

          {/* Dual Editorial CTAs */}
          <div className="mt-9 flex flex-col gap-3.5 sm:flex-row sm:items-center">
            <Link
              to={primaryLink}
              className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-gold-primary px-8 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-bg transition-colors duration-300 hover:bg-gold-hover"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              to={secondaryLink}
              className="inline-flex items-center justify-center gap-2.5 rounded-xl border border-white/25 bg-obsidian-surface/75 px-8 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-text backdrop-blur-sm transition-colors duration-300 hover:border-gold-primary hover:text-gold-primary"
            >
              <Sparkles className="h-3.5 w-3.5 text-gold-primary" aria-hidden="true" />
              <span>{secondaryLabel}</span>
            </Link>
          </div>

          {/* Architectural Craft Metadata Strip */}
          <div className="mt-12 grid max-w-lg grid-cols-3 gap-4 border-t border-white/15 pt-6">
            <div>
              <p className="font-mono text-xs font-semibold text-gold-primary">50 ML</p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-obsidian-muted">
                Artisan Flacons
              </p>
            </div>
            <div>
              <p className="font-mono text-xs font-semibold text-gold-primary">EDP / EXTRAIT</p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-obsidian-muted">
                High Oil Grade
              </p>
            </div>
            <div>
              <p className="font-mono text-xs font-semibold text-gold-primary">PAKISTAN</p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-obsidian-muted">
                COD &amp; WhatsApp Pay
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
