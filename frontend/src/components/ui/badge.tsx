import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors focus:outline-none focus:ring-1 focus:ring-ring',
  {
    variants: {
      variant: {
        default: 'border-gold-primary/40 bg-obsidian-bg/85 text-gold-primary',
        gold: 'border-gold-primary bg-gold-primary text-obsidian-bg',
        secondary: 'border-border bg-secondary text-secondary-foreground',
        outline: 'border-border bg-transparent text-foreground',
        success:
          'border-emerald-500/40 bg-emerald-500/10 text-status-success',
        warning:
          'border-amber-500/40 bg-amber-500/10 text-status-warning',
        destructive:
          'border-red-500/40 bg-red-500/10 text-status-error',
        info: 'border-blue-500/40 bg-blue-500/10 text-status-info',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
