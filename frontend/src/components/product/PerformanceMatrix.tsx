import { Calendar, Clock, Compass, Wind } from 'lucide-react';
import {
  getLongevityDescriptor,
  getPerfumeMetadata,
  getSillageDescriptor,
} from '@/lib/metadata';
import { cn } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

export interface PerformanceMatrixProps {
  perfume: PerfumeResponse;
  className?: string;
}

function clampScale(value: number): number {
  if (!Number.isFinite(value)) return 8;
  return Math.max(1, Math.min(10, Math.round(value)));
}

interface MetricBarProps {
  label: string;
  score: number;
  descriptor: string;
  icon: React.ReactNode;
}

function MetricBar({ label, score, descriptor, icon }: MetricBarProps) {
  const percent = (score / 10) * 100;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-gold-ink">{icon}</span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink">
            {label}
          </span>
        </div>
        <div className="flex items-center gap-2 text-right">
          <span className="text-xs font-medium text-ivory-muted">{descriptor}</span>
          <span className="font-mono text-xs font-semibold text-ivory-ink">
            {score}/10
          </span>
        </div>
      </div>

      {/* 1-10 Visual Progress Bar with subtle 10-segment tick overlay */}
      <div
        role="progressbar"
        aria-label={`${label}: ${score} out of 10 (${descriptor})`}
        aria-valuemin={1}
        aria-valuemax={10}
        aria-valuenow={score}
        className="relative h-2 w-full overflow-hidden rounded-full bg-ivory-border"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-gold-ink to-gold-accent transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function PerformanceMatrix({ perfume, className }: PerformanceMatrixProps) {
  const longevityScore = clampScale(perfume.longevity_rating);
  const sillageScore = clampScale(perfume.sillage_rating);
  const longevityDescriptor = getLongevityDescriptor(longevityScore);
  const sillageDescriptor = getSillageDescriptor(sillageScore);
  const metadata = getPerfumeMetadata(perfume);

  return (
    <section
      aria-labelledby="performance-matrix-heading"
      className={cn(
        'overflow-hidden rounded-2xl border border-ivory-border bg-ivory-surface p-5 sm:p-6',
        className
      )}
    >
      <div className="flex items-baseline justify-between gap-2 border-b border-ivory-border pb-3">
        <h2
          id="performance-matrix-heading"
          className="eyebrow-label text-gold-ink"
        >
          Performance Matrix
        </h2>
        <span className="text-[11px] uppercase tracking-[0.14em] text-ivory-muted">
          Wear Profile
        </span>
      </div>

      <div className="mt-4 space-y-4">
        <MetricBar
          label="Longevity"
          score={longevityScore}
          descriptor={longevityDescriptor}
          icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}
        />

        <MetricBar
          label="Sillage"
          score={sillageScore}
          descriptor={sillageDescriptor}
          icon={<Wind className="h-3.5 w-3.5" aria-hidden="true" />}
        />
      </div>

      {/* Season & Occasion Cards */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-ivory-border bg-ivory-elevated p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
            <Calendar className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
            <span>Ideal Season</span>
          </div>
          <p className="mt-1.5 text-sm font-medium text-ivory-ink">
            {metadata.season}
          </p>
        </div>

        <div className="rounded-xl border border-ivory-border bg-ivory-elevated p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
            <Compass className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
            <span>Occasion</span>
          </div>
          <p className="mt-1.5 text-sm font-medium text-ivory-ink">
            {metadata.occasion}
          </p>
        </div>
      </div>
    </section>
  );
}
