import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Quote } from 'lucide-react';
import { safeUrl } from '@/lib/api';
import { cn } from '@/lib/utils';

interface StoryStat {
  number: string;
  label: string;
}

interface StoryChapter {
  title: string;
  subtitle?: string;
  description: string;
  image_url?: string;
}

const FALLBACK_PARAGRAPHS = [
  'Born in the heart of Pakistan, Scentice was created with a singular vision — to craft fragrances that do not just smell extraordinary, but linger as an architectural signature.',
  'Each 50ml composition blends world-class essential oils — from Bulgarian rose harvests to aged Southeast Asian agarwood — calibrated specifically for warm South Asian climates and crisp winter evenings.',
  'Crowned with our sculpted golden orb cap, every bottle is conceived as a tactile heirloom.',
];

const FALLBACK_STATS: StoryStat[] = [
  { number: '8', label: 'Signature Scents' },
  { number: '50ml', label: 'Artisan Flacons' },
  { number: '24h+', label: 'Lasting Trail' },
];

const FALLBACK_CHAPTERS: StoryChapter[] = [
  {
    title: 'Aura Oud — The Spirit of the East',
    subtitle: 'Signature Oud Blend',
    description:
      'A rich composition of precious saffron, Damask rose absolute, and deep agarwood base notes engineered for enduring evening presence.',
    image_url: '/static/images/aura_oud_studio.png',
  },
  {
    title: 'Sassy — Luminous Floral Harmony',
    subtitle: 'Nocturnal Floral Oasis',
    description:
      'Exquisite jasmine sambac and orchard pear top notes unfold into a velvet tuberose heart, resting on Madagascar vanilla and white musk.',
    image_url: '/static/images/sassy_studio.png',
  },
  {
    title: 'Millions — Bold Spiced Reserve',
    subtitle: 'Intense Spiced Leather',
    description:
      'A commanding blend of blood mandarin, warm Ceylon cinnamon, clove, and burnished leather designed for celebratory nights.',
    image_url: '/static/images/millions_studio.png',
  },
];

export interface StorySectionProps {
  content?: Record<string, unknown>;
}

function parseParagraphs(raw: unknown): string[] {
  if (!Array.isArray(raw)) return FALLBACK_PARAGRAPHS;
  const valid = raw.filter(
    (item): item is string => typeof item === 'string' && item.trim().length > 0
  );
  return valid.length > 0 ? valid : FALLBACK_PARAGRAPHS;
}

function parseStats(raw: unknown): StoryStat[] {
  if (!Array.isArray(raw)) return FALLBACK_STATS;
  const valid = raw
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object')
    )
    .map((item) => ({
      number: typeof item.number === 'string' ? item.number : '',
      label: typeof item.label === 'string' ? item.label : '',
    }))
    .filter((stat) => stat.number && stat.label);
  return valid.length > 0 ? valid : FALLBACK_STATS;
}

function parseChapters(raw: unknown): StoryChapter[] {
  if (!Array.isArray(raw)) return FALLBACK_CHAPTERS;
  const valid = raw
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object')
    )
    .map((item) => ({
      title: typeof item.title === 'string' ? item.title : '',
      subtitle: typeof item.subtitle === 'string' ? item.subtitle : undefined,
      description: typeof item.description === 'string' ? item.description : '',
      image_url: typeof item.image_url === 'string' ? item.image_url : undefined,
    }))
    .filter((chapter) => chapter.title && chapter.description);
  return valid.length > 0 ? valid : FALLBACK_CHAPTERS;
}

export function StorySection({ content }: StorySectionProps) {
  const [chapterIndex, setChapterIndex] = useState(0);

  const storyTitle =
    typeof content?.story_title === 'string' && content.story_title.trim()
      ? content.story_title.trim()
      : 'Every Scent Tells A Story';
  const paragraphs = parseParagraphs(content?.paragraphs);
  const stats = parseStats(content?.stats);
  const founderMessage =
    typeof content?.founder_message === 'string' && content.founder_message.trim()
      ? content.founder_message.trim()
      : "Scentice is more than a luxury; it is an olfactive memoir of Pakistan's heritage combined with modern craftsmanship.";
  const chapters = parseChapters(content?.items);

  const safeIndex = chapterIndex % chapters.length;
  const activeChapter = chapters[safeIndex];
  const chapterImage =
    safeUrl(activeChapter.image_url, {
      fallback: '/static/images/packaging_stack.png',
    }) || '/static/images/packaging_stack.png';

  const handlePrev = () => {
    setChapterIndex((prev) => (prev - 1 + chapters.length) % chapters.length);
  };

  const handleNext = () => {
    setChapterIndex((prev) => (prev + 1) % chapters.length);
  };

  return (
    <section
      id="story"
      aria-labelledby="story-section-heading"
      className="border-b border-white/10 bg-obsidian-surface py-20 lg:py-24"
    >
      <div className="mx-auto max-w-container px-5 md:px-8 lg:px-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
          {/* Left Narrative & Stats */}
          <div className="lg:col-span-6">
            <p className="eyebrow-label text-gold-primary">The House of Scentice</p>
            <h2
              id="story-section-heading"
              className="section-heading mt-3 text-obsidian-text"
            >
              {storyTitle}
            </h2>

            <div className="mt-6 space-y-4 text-sm leading-relaxed text-obsidian-muted sm:text-base">
              {paragraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            {/* Brand Metrics */}
            <div className="mt-8 grid grid-cols-3 gap-4 border-y border-white/15 py-6">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <p className="font-serif text-3xl font-normal text-gold-primary sm:text-4xl">
                    {stat.number}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-obsidian-muted">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>

            {/* Founder Quote */}
            <blockquote className="mt-8 border-l-2 border-gold-primary pl-5">
              <Quote
                className="mb-2 h-4 w-4 text-gold-primary/70"
                aria-hidden="true"
              />
              <p className="font-serif text-lg italic leading-relaxed text-obsidian-text sm:text-xl">
                &ldquo;{founderMessage}&rdquo;
              </p>
              <footer className="mt-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-primary">
                Founder&rsquo;s Note &mdash; Scentice Atelier
              </footer>
            </blockquote>

            <div className="mt-8">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-primary transition-colors hover:text-gold-hover"
              >
                <span>Read Full House Manifesto</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Right Interactive Chapter Slider */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-obsidian-card">
              <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-white/10 bg-obsidian-bg">
                <img
                  src={chapterImage}
                  alt={activeChapter.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-all duration-500"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-obsidian-bg/85 via-transparent to-transparent"
                />
                <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between">
                  <span className="rounded-full border border-gold-primary/40 bg-obsidian-bg/90 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-primary">
                    Chapter {String(safeIndex + 1).padStart(2, '0')} /{' '}
                    {String(chapters.length).padStart(2, '0')}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Previous story chapter"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-obsidian-bg/90 text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Next story chapter"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-obsidian-bg/90 text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-6 sm:p-8">
                {activeChapter.subtitle ? (
                  <p className="eyebrow-label text-gold-primary">
                    {activeChapter.subtitle}
                  </p>
                ) : null}
                <h3 className="mt-2 font-serif text-2xl font-normal text-obsidian-text sm:text-3xl">
                  {activeChapter.title}
                </h3>
                <p className="mt-3 min-h-[4.5rem] text-sm leading-relaxed text-obsidian-muted">
                  {activeChapter.description}
                </p>

                {/* Architectural Progress Bars */}
                <div
                  className="mt-6 flex items-center gap-2"
                  role="tablist"
                  aria-label="Story chapters"
                >
                  {chapters.map((chapter, idx) => (
                    <button
                      key={chapter.title}
                      type="button"
                      role="tab"
                      aria-selected={idx === safeIndex}
                      aria-label={`View chapter ${idx + 1}: ${chapter.title}`}
                      onClick={() => setChapterIndex(idx)}
                      className={cn(
                        'h-1.5 flex-1 rounded-full transition-colors',
                        idx === safeIndex
                          ? 'bg-gold-primary'
                          : 'bg-white/15 hover:bg-white/30'
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
