import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export interface FormatPKROptions {
  prefix?: string;
  showDecimals?: boolean;
}

export function formatPKR(
  amount: number | string | null | undefined,
  options: FormatPKROptions = {}
): string {
  const { prefix = 'PKR', showDecimals = false } = options;
  const numeric = typeof amount === 'string' ? Number(amount) : amount;
  const safeValue = typeof numeric === 'number' && Number.isFinite(numeric) ? numeric : 0;

  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safeValue);

  return prefix ? `${prefix} ${formatted}` : formatted;
}

export function formatOrderDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-PK', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}
