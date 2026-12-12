import { Check } from 'lucide-react';
import type { QuizOption } from '@/lib/quizEngine';
import { cn } from '@/lib/utils';

export interface QuizOptionCardProps {
  option: QuizOption;
  index: number;
  selected: boolean;
  onSelect: (value: string) => void;
}

export function QuizOptionCard({
  option,
  index,
  selected,
  onSelect,
}: QuizOptionCardProps) {
  const indexLabel = String(index + 1).padStart(2, '0');

  return (
    <button
      type="button"
      onClick={() => onSelect(option.value)}
      aria-pressed={selected}
      className={cn(
        'group relative flex h-full w-full flex-col justify-between rounded-none border p-5 text-left transition-all duration-300 sm:p-6',
        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-primary',
        selected
          ? 'border-gold-primary bg-gold-primary/[0.08] shadow-[0_0_0_1px_rgba(212,175,55,0.35)]'
          : 'border-white/15 bg-obsidian-card hover:border-gold-primary/60 hover:bg-obsidian-surface'
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                'font-mono text-[11px] tracking-[0.14em]',
                selected ? 'text-gold-primary' : 'text-obsidian-muted group-hover:text-gold-primary/80'
              )}
            >
              {indexLabel}
            </span>
            <span className="h-px w-4 bg-white/15" aria-hidden="true" />
            <span
              className={cn(
                'text-[10px] font-semibold uppercase tracking-[0.22em]',
                selected ? 'text-gold-primary' : 'text-obsidian-muted'
              )}
            >
              {option.eyebrow}
            </span>
          </div>

          <span
            aria-hidden="true"
            className={cn(
              'flex h-5 w-5 shrink-0 items-center justify-center rounded-none border transition-colors duration-300',
              selected
                ? 'border-gold-primary bg-gold-primary text-obsidian-bg'
                : 'border-white/25 bg-transparent text-transparent group-hover:border-gold-primary/60'
            )}
          >
            <Check className="h-3 w-3 stroke-[2.5]" />
          </span>
        </div>

        <h3
          className={cn(
            'mt-4 font-serif text-xl font-normal tracking-tight transition-colors duration-300 sm:text-2xl',
            selected
              ? 'text-gold-primary'
              : 'text-obsidian-text group-hover:text-gold-primary'
          )}
        >
          {option.title}
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-obsidian-muted sm:text-sm">
          {option.subtitle}
        </p>
      </div>

      <div className="mt-5 border-t border-white/10 pt-3.5">
        <p className="text-[11px] tracking-wide text-obsidian-muted/90">
          {option.noteHint}
        </p>
      </div>
    </button>
  );
}

export default QuizOptionCard;
