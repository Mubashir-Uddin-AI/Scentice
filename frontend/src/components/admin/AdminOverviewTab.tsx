import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Layers,
  Mail,
  MessageSquare,
  Package,
  RefreshCw,
  ShoppingCart,
  Tag,
  TrendingUp,
  FileEdit,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiError, adminDashboard } from '@/lib/api';
import { cn, formatPKR } from '@/lib/utils';
import type { AdminDashboardResponse } from '@/types/api';

export type AdminModuleTab =
  | 'overview'
  | 'orders'
  | 'inventory'
  | 'collections'
  | 'coupons'
  | 'reviews'
  | 'messages'
  | 'cms';

export interface AdminOverviewTabProps {
  onNavigateTab: (tab: AdminModuleTab) => void;
  onSessionExpired: () => void;
}

export function AdminOverviewTab({
  onNavigateTab,
  onSessionExpired,
}: AdminOverviewTabProps) {
  const [stats, setStats] = useState<AdminDashboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await adminDashboard();
      setStats(data);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load dashboard analytics right now.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const pendingCount = stats?.pending_verifications ?? 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ivory-border pb-5">
        <div>
          <p className="eyebrow-label text-gold-ink">Atelier Telemetry</p>
          <h2 className="mt-1 font-serif text-3xl font-normal tracking-tight text-ivory-ink">
            Studio Overview
          </h2>
          <p className="mt-1 text-sm text-ivory-muted">
            Live revenue from delivered orders, fulfillment queue, and catalog posture.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadDashboard()}
          disabled={isLoading}
          className="border-ivory-border bg-ivory-elevated text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')}
            aria-hidden="true"
          />
          <span>{isLoading ? 'Refreshing...' : 'Refresh'}</span>
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#B91C1C]/30 bg-red-50/70 p-4 text-sm text-[#B91C1C]"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadDashboard()}
            className="border-[#B91C1C]/40 bg-white text-[#B91C1C] hover:bg-red-50"
          >
            Retry
          </Button>
        </div>
      ) : null}

      {/* 4 KPI Cards */}
      {isLoading && !stats ? (
        <div
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          aria-label="Loading dashboard metrics"
        >
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="animate-pulse rounded-2xl border border-ivory-border bg-ivory-elevated p-5"
            >
              <div className="h-3 w-28 bg-ivory-surface" />
              <div className="mt-4 h-8 w-32 bg-ivory-surface" />
              <div className="mt-3 h-3 w-40 bg-ivory-surface" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* KPI 1: Total Revenue */}
          <article className="rounded-2xl border border-ivory-border bg-ivory-elevated p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow-label text-ivory-muted">Total Revenue</p>
              <TrendingUp className="h-4 w-4 text-gold-ink" aria-hidden="true" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-ivory-ink">
              {formatPKR(stats?.total_sales_pkr ?? 0)}
            </p>
            <p className="mt-2 text-xs text-ivory-muted">
              Completed &amp; delivered order volume
            </p>
          </article>

          {/* KPI 2: Total Orders */}
          <article className="rounded-2xl border border-ivory-border bg-ivory-elevated p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow-label text-ivory-muted">Total Orders</p>
              <ShoppingCart className="h-4 w-4 text-gold-ink" aria-hidden="true" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-ivory-ink">
              {stats?.orders_count ?? 0}
            </p>
            <p className="mt-2 text-xs text-ivory-muted">
              Nationwide COD &amp; Online WhatsApp orders
            </p>
          </article>

          {/* KPI 3: Pending Payment Verify */}
          <article
            className={cn(
              'rounded-2xl border p-5',
              pendingCount > 0
                ? 'border-gold-accent/70 bg-ivory-elevated'
                : 'border-ivory-border bg-ivory-elevated'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow-label text-ivory-muted">
                Pending Payment Verify
              </p>
              <Clock
                className={cn(
                  'h-4 w-4',
                  pendingCount > 0 ? 'text-[#B45309]' : 'text-gold-ink'
                )}
                aria-hidden="true"
              />
            </div>
            <p
              className={cn(
                'mt-3 font-mono text-2xl font-semibold tracking-tight',
                pendingCount > 0 ? 'text-[#B45309]' : 'text-ivory-ink'
              )}
            >
              {pendingCount}
            </p>
            <p className="mt-2 text-xs text-ivory-muted">
              {pendingCount > 0
                ? 'Orders awaiting payment or voice confirmation'
                : 'All incoming orders verified'}
            </p>
          </article>

          {/* KPI 4: Catalog & Collections */}
          <article className="rounded-2xl border border-ivory-border bg-ivory-elevated p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow-label text-ivory-muted">
                Catalog &amp; Collections
              </p>
              <Package className="h-4 w-4 text-gold-ink" aria-hidden="true" />
            </div>
            <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-ivory-ink">
              {stats?.perfumes_count ?? 0}{' '}
              <span className="text-sm font-normal text-ivory-muted">
                / {stats?.collections_count ?? 0}
              </span>
            </p>
            <p className="mt-2 text-xs text-ivory-muted">
              {stats?.perfumes_count ?? 0} active perfumes across{' '}
              {stats?.collections_count ?? 0} collections
            </p>
          </article>
        </div>
      )}

      {/* Primary Quick Jump Actions */}
      <section aria-labelledby="quick-actions-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3
            id="quick-actions-heading"
            className="font-serif text-xl font-normal text-ivory-ink"
          >
            Studio Workflows
          </h3>
          <span className="text-[11px] uppercase tracking-[0.16em] text-ivory-muted">
            Direct Module Shortcuts
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => onNavigateTab('orders')}
            className="group flex items-start justify-between gap-4 rounded-2xl border border-ivory-border bg-ivory-elevated p-5 text-left transition-colors hover:border-gold-accent"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <ShoppingCart
                  className="h-4 w-4 text-gold-ink"
                  aria-hidden="true"
                />
                <span className="eyebrow-label text-gold-ink">
                  Order Fulfillment
                </span>
              </div>
              <p className="mt-2 font-serif text-xl text-ivory-ink group-hover:text-gold-ink">
                Manage Orders &amp; Payment Verification
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ivory-muted">
                Inspect decrypted delivery addresses, order details,
                and advance fulfillment statuses.
              </p>
            </div>
            <ArrowRight
              className="mt-1 h-4 w-4 shrink-0 text-ivory-muted transition-transform group-hover:translate-x-1 group-hover:text-gold-ink"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('inventory')}
            className="group flex items-start justify-between gap-4 rounded-2xl border border-ivory-border bg-ivory-elevated p-5 text-left transition-colors hover:border-gold-accent"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-gold-ink" aria-hidden="true" />
                <span className="eyebrow-label text-gold-ink">
                  Catalog Studio
                </span>
              </div>
              <p className="mt-2 font-serif text-xl text-ivory-ink group-hover:text-gold-ink">
                Update Perfumes, Pricing &amp; Stock
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ivory-muted">
                Edit PKR pricing, olfactory pyramids, longevity/sillage meters,
                and bottle inventory levels.
              </p>
            </div>
            <ArrowRight
              className="mt-1 h-4 w-4 shrink-0 text-ivory-muted transition-transform group-hover:translate-x-1 group-hover:text-gold-ink"
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Secondary Shortcuts */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => onNavigateTab('collections')}
            className="flex items-center justify-between rounded-xl border border-ivory-border bg-ivory-surface px-4 py-3 text-left transition-colors hover:border-gold-accent hover:bg-ivory-elevated"
          >
            <span className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-ivory-ink">
              <Layers className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
              Collections
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-ivory-muted" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('coupons')}
            className="flex items-center justify-between rounded-xl border border-ivory-border bg-ivory-surface px-4 py-3 text-left transition-colors hover:border-gold-accent hover:bg-ivory-elevated"
          >
            <span className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-ivory-ink">
              <Tag className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
              Coupons
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-ivory-muted" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('reviews')}
            className="flex items-center justify-between rounded-xl border border-ivory-border bg-ivory-surface px-4 py-3 text-left transition-colors hover:border-gold-accent hover:bg-ivory-elevated"
          >
            <span className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-ivory-ink">
              <MessageSquare
                className="h-3.5 w-3.5 text-gold-ink"
                aria-hidden="true"
              />
              Moderation
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-ivory-muted" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('messages')}
            className="flex items-center justify-between rounded-xl border border-ivory-border bg-ivory-surface px-4 py-3 text-left transition-colors hover:border-gold-accent hover:bg-ivory-elevated"
          >
            <span className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-ivory-ink">
              <Mail className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
              Messages
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-ivory-muted" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('cms')}
            className="flex items-center justify-between rounded-xl border border-ivory-border bg-ivory-surface px-4 py-3 text-left transition-colors hover:border-gold-accent hover:bg-ivory-elevated"
          >
            <span className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-ivory-ink">
              <FileEdit
                className="h-3.5 w-3.5 text-gold-ink"
                aria-hidden="true"
              />
              CMS &amp; Pages
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-ivory-muted" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
