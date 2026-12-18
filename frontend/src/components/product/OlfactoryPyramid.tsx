import { cn } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

export interface OlfactoryPyramidProps {
  perfume: PerfumeResponse;
  className?: string;
}

interface PyramidTier {
  index: string;
  label: string;
  timing: string;
  notes: string[];
  rawNotes: string;
  accentWidthClass: string;
}

function splitNotes(raw: string): string[] {
  const parts = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [raw.trim()].filter(Boolean);
}

export function OlfactoryPyramid({ perfume, className }: OlfactoryPyramidProps) {
  const tiers: PyramidTier[] = [
    {
      index: '01',
      label: 'Top Notes',
      timing: 'First Impression · 0–30 Mins',
      notes: splitNotes(perfume.top_note),
      rawNotes: perfume.top_note,
      accentWidthClass: 'w-1/3',
    },
    {
      index: '02',
      label: 'Heart Notes',
      timing: 'Signature Core · 30 Mins–4 Hrs',
      notes: splitNotes(perfume.heart_note),
      rawNotes: perfume.heart_note,
      accentWidthClass: 'w-2/3',
    },
    {
      index: '03',
      label: 'Base Notes',
      timing: 'Dry-Down & Trail · 4–12+ Hrs',
      notes: splitNotes(perfume.base_note),
      rawNotes: perfume.base_note,
      accentWidthClass: 'w-full',
    },
  ];

  return (
    <section
      aria-labelledby="olfactory-pyramid-heading"
      className={cn(
        'overflow-hidden rounded-2xl border border-ivory-border bg-ivory-elevated p-6 sm:p-8',
        className
      )}
    >
      <div className="border-b border-ivory-border pb-4">
        <p className="eyebrow-label text-gold-ink">Olfactory Architecture</p>
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="olfactory-pyramid-heading"
            className="font-serif text-2xl font-normal tracking-tight text-ivory-ink sm:text-3xl"
          >
            The Scent Pyramid
          </h2>
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-ivory-muted">
            Three-Stage Evolution
          </span>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {tiers.map((tier, idx) => (
          <div
            key={tier.index}
            className="relative rounded-xl border border-ivory-border bg-ivory-surface/75 p-4 sm:p-5"
          >
            {/* Stepped architectural proportion bar representing pyramid tier width */}
            <div
              aria-hidden="true"
              className="mb-3 h-[2px] w-full overflow-hidden rounded-full bg-ivory-border"
            >
              <div
                className={cn(
                  'h-full transition-all',
                  tier.accentWidthClass,
                  idx === 0
                    ? 'bg-gold-accent'
                    : idx === 1
                    ? 'bg-gold-ink/85'
                    : 'bg-ivory-ink'
                )}
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-[180px]">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.12em] text-gold-ink">
                    {tier.index}
                  </span>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-ivory-ink">
                    {tier.label}
                  </h3>
                </div>
                <p className="mt-1 text-xs text-ivory-muted">{tier.timing}</p>
              </div>

              <div
                className="flex flex-wrap gap-2 sm:justify-end"
                aria-label={`${tier.label}: ${tier.rawNotes}`}
              >
                {tier.notes.map((note) => (
                  <span
                    key={`${tier.index}-${note}`}
                    className="rounded-full border border-ivory-border bg-ivory-elevated px-3 py-1 text-xs font-medium text-ivory-ink"
                  >
                    {note}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
