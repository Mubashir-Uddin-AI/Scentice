import { Link } from 'react-router-dom';
import { ArrowRight, Compass } from 'lucide-react';

export interface QuizBannerSectionProps {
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

const QUIZ_PILLARS = [
  { step: '01', label: 'Occasion' },
  { step: '02', label: 'Olfactory Mood' },
  { step: '03', label: 'Pakistani Climate' },
  { step: '04', label: 'Sillage & Grade' },
] as const;

export function QuizBannerSection({ content }: QuizBannerSectionProps) {
  const title = readString(content, 'title', 'Find Your Signature Scent');
  const subtitle = readString(
    content,
    'subtitle',
    'Answer four calibrated questions on occasion, mood, Pakistani climate, and projection to unlock your bespoke match in under 30 seconds.'
  );
  const buttonLabel = readString(content, 'button_label', 'Start Scent Diagnostic');

  return (
    <section
      id="quiz-section"
      aria-labelledby="quiz-banner-heading"
      className="relative overflow-hidden border-b border-white/15 bg-obsidian-bg py-20 lg:py-24"
    >
      {/* Background atmospheric photography */}
      <img
        src="/static/images/scent_quiz_bg.png"
        alt="Scentice Olfactory Diagnostic Atelier"
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover opacity-45"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-obsidian-bg/95 via-obsidian-bg/85 to-obsidian-bg/75"
      />

      <div className="relative z-10 mx-auto max-w-container px-5 md:px-8 lg:px-20">
        <div className="overflow-hidden rounded-2xl border border-gold-primary/30 bg-obsidian-surface/80 p-8 backdrop-blur-md sm:p-12 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 lg:p-14">
          <div className="lg:col-span-7">
            <p className="eyebrow-label flex items-center gap-2 text-gold-primary">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Olfactory Consultation</span>
            </p>
            <h2
              id="quiz-banner-heading"
              className="section-heading mt-3 text-obsidian-text"
            >
              {title}
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-obsidian-muted sm:text-base">
              {subtitle}
            </p>

            <div className="mt-8">
              <Link
                to="/quiz"
                className="inline-flex items-center gap-3 rounded-xl bg-gold-primary px-8 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-bg transition-colors hover:bg-gold-hover"
              >
                <span>{buttonLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-3 lg:col-span-5 lg:mt-0">
            {QUIZ_PILLARS.map((pillar) => (
              <div
                key={pillar.step}
                className="rounded-xl border border-white/15 bg-obsidian-bg/85 p-4"
              >
                <span className="font-mono text-xs font-semibold text-gold-primary">
                  {pillar.step}
                </span>
                <p className="mt-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-obsidian-text">
                  {pillar.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
