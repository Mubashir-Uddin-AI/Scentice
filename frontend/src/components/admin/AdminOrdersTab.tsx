import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Eye,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useToast } from '@/components/common/ToastViewport';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ApiError,
  adminDeleteOrder,
  adminListOrders,
  adminUpdateOrderStatus,
} from '@/lib/api';
import { cn, formatOrderDate, formatPKR, parseOrderTimestamp } from '@/lib/utils';
import type { AdminOrderResponse, OrderStatus } from '@/types/api';

export interface AdminOrdersTabProps {
  onSessionExpired: () => void;
}

const ORDER_STATUSES: ReadonlyArray<OrderStatus> = [
  'Pending_Verify',
  'Verified',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const STATUS_LABELS: Record<OrderStatus, string> = {
  Pending_Verify: 'Pending Verify',
  Verified: 'Verified',
  Shipped: 'Shipped',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
};

type DateFilterPreset = 'ALL' | 'TODAY' | 'YESTERDAY' | 'LAST_7_DAYS' | 'CUSTOM';

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatReadableDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function parseDateInputLocal(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, month, day);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getPaymentMethodBadge(method: string) {
  if (method === 'WHATSAPP_ONLINE') {
    return (
      <Badge
        variant="outline"
        className="border-[#15803D]/35 bg-emerald-50 text-[#15803D]"
      >
        Online (WhatsApp)
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-ivory-border bg-ivory-surface text-ivory-ink"
    >
      {method}
    </Badge>
  );
}

function getStatusBadgeVariant(
  status: string
): 'warning' | 'success' | 'info' | 'destructive' | 'secondary' {
  switch (status) {
    case 'Pending_Verify':
      return 'warning';
    case 'Verified':
    case 'Delivered':
      return 'success';
    case 'Shipped':
      return 'info';
    case 'Cancelled':
      return 'destructive';
    default:
      return 'secondary';
  }
}

export function AdminOrdersTab({ onSessionExpired }: AdminOrdersTabProps) {
  const toast = useToast();
  const [orders, setOrders] = useState<AdminOrderResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('ALL');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);

  const [detailOrder, setDetailOrder] = useState<AdminOrderResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminOrderResponse | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await adminListOrders(1, 200);
      setOrders(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Unable to fetch orders list.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const now = new Date();
    const todayKey = toLocalDateKey(now);

    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yesterdayKey = toLocalDateKey(yesterday);

    const sevenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    return orders.filter((order) => {
      if (statusFilter !== 'ALL' && order.status !== statusFilter) {
        return false;
      }

      if (datePreset !== 'ALL') {
        const orderDate = parseOrderTimestamp(order.created_at);
        if (!orderDate) return false;
        const orderKey = toLocalDateKey(orderDate);

        if (datePreset === 'TODAY' && orderKey !== todayKey) {
          return false;
        }
        if (datePreset === 'YESTERDAY' && orderKey !== yesterdayKey) {
          return false;
        }
        if (
          datePreset === 'LAST_7_DAYS' &&
          (orderDate.getTime() < sevenDaysAgo.getTime() ||
            orderDate.getTime() > todayEnd.getTime())
        ) {
          return false;
        }
        if (datePreset === 'CUSTOM' && selectedDate && orderKey !== selectedDate) {
          return false;
        }
      }

      if (!query) return true;
      return (
        order.order_ref.toLowerCase().includes(query) ||
        order.customer_name.toLowerCase().includes(query) ||
        order.phone.toLowerCase().includes(query) ||
        order.city.toLowerCase().includes(query) ||
        order.payment_method.toLowerCase().includes(query) ||
        (order.payment_txid ?? '').toLowerCase().includes(query)
      );
    });
  }, [orders, statusFilter, searchQuery, datePreset, selectedDate]);

  const filteredRevenue = useMemo(
    () =>
      filteredOrders.reduce(
        (sum, order) => sum + Number(order.total_payable || 0),
        0
      ),
    [filteredOrders]
  );

  const activeDateSummaryLabel = useMemo(() => {
    const countLabel = `${filteredOrders.length} ${filteredOrders.length === 1 ? 'order' : 'orders'}`;
    if (datePreset === 'TODAY') {
      return `Showing ${countLabel} on ${formatReadableDate(new Date())} (Today)`;
    }
    if (datePreset === 'YESTERDAY') {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      return `Showing ${countLabel} on ${formatReadableDate(y)} (Yesterday)`;
    }
    if (datePreset === 'LAST_7_DAYS') {
      return `Showing ${countLabel} in the last 7 days`;
    }
    if (datePreset === 'CUSTOM' && selectedDate) {
      const parsed = parseDateInputLocal(selectedDate);
      return `Showing ${countLabel} on ${parsed ? formatReadableDate(parsed) : selectedDate}`;
    }
    return `Showing ${countLabel} of ${orders.length}`;
  }, [filteredOrders.length, orders.length, datePreset, selectedDate]);

  const handleStatusChange = async (orderId: number, nextStatus: OrderStatus) => {
    setUpdatingOrderId(orderId);
    try {
      await adminUpdateOrderStatus(orderId, { status: nextStatus });
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId ? { ...order, status: nextStatus } : order
        )
      );
      setDetailOrder((prev) =>
        prev && prev.id === orderId ? { ...prev, status: nextStatus } : prev
      );
      toast.success(`Order updated to ${STATUS_LABELS[nextStatus]}.`);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to update order status.'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await adminDeleteOrder(deleteTarget.id);
      setOrders((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      if (detailOrder?.id === deleteTarget.id) {
        setDetailOrder(null);
      }
      toast.success(`Order ${deleteTarget.order_ref} removed.`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        setDeleteTarget(null);
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to delete order.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ivory-border pb-5">
        <div>
          <p className="eyebrow-label text-gold-ink">Decrypted Fulfillment Log</p>
          <h2 className="mt-1 font-serif text-3xl font-normal tracking-tight text-ivory-ink">
            Orders Manager
          </h2>
          <p className="mt-1 text-sm text-ivory-muted">
            Verify wallet transaction IDs, inspect decrypted delivery PII, and
            update dispatch stages.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadOrders()}
          disabled={isLoading}
          className="border-ivory-border bg-ivory-elevated text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-3 rounded-2xl border border-ivory-border bg-ivory-elevated p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ivory-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by order ref (SCT-KHI-...), phone, name, city, or payment..."
              aria-label="Search orders"
              className="border-ivory-border bg-ivory-bg pl-9 text-ivory-ink placeholder:text-ivory-muted/70"
            />
          </div>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger
              aria-label="Filter by order status"
              className="border-ivory-border bg-ivory-bg text-ivory-ink"
            >
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
              <SelectItem value="ALL">All Statuses ({orders.length})</SelectItem>
              {ORDER_STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {STATUS_LABELS[st]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Date Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ivory-border pt-3">
          <div
            role="group"
            aria-label="Quick date filters"
            className="flex flex-wrap items-center gap-2"
          >
            {(
              [
                { id: 'ALL', label: 'All Dates' },
                { id: 'TODAY', label: 'Today' },
                { id: 'YESTERDAY', label: 'Yesterday' },
                { id: 'LAST_7_DAYS', label: 'Last 7 Days' },
              ] as const
            ).map((preset) => {
              const active = datePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setDatePreset(preset.id);
                    setSelectedDate('');
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors',
                    active
                      ? 'border-ivory-ink bg-ivory-ink text-ivory-bg'
                      : 'border-ivory-border bg-ivory-bg text-ivory-ink hover:border-gold-accent hover:text-gold-ink'
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="orders-date-picker"
              className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory-muted"
            >
              <CalendarDays className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
              <span className="hidden sm:inline">Exact Date</span>
            </label>
            <input
              id="orders-date-picker"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                const nextDate = e.target.value;
                setSelectedDate(nextDate);
                setDatePreset(nextDate ? 'CUSTOM' : 'ALL');
              }}
              aria-label="Filter orders by specific date"
              className="h-9 rounded-lg border border-ivory-border bg-ivory-bg px-2.5 font-mono text-xs text-ivory-ink focus:border-gold-accent focus:outline-none focus:ring-1 focus:ring-gold-accent"
            />
            {selectedDate ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedDate('');
                  setDatePreset('ALL');
                }}
                aria-label="Clear selected date"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-ivory-border bg-ivory-bg text-ivory-muted transition-colors hover:border-ivory-ink hover:text-ivory-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Live Summary Badge */}
      {!isLoading ? (
        <div
          aria-live="polite"
          className="inline-flex flex-wrap items-center gap-2 rounded-full border border-gold-accent/40 bg-ivory-surface px-4 py-2 text-xs text-ivory-ink"
        >
          <span className="font-medium">{activeDateSummaryLabel}</span>
          <span aria-hidden="true" className="text-gold-ink">
            &bull;
          </span>
          <span className="font-mono font-semibold tabular-nums text-gold-ink">
            {formatPKR(filteredRevenue)}
          </span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-[#B91C1C]/30 bg-red-50/70 p-4 text-sm text-[#B91C1C]"
        >
          {error}
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-3" aria-label="Loading orders">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-2xl border border-ivory-border bg-ivory-elevated"
            />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-ivory-border bg-ivory-elevated p-10 text-center">
          <p className="font-serif text-xl text-ivory-ink">No Matching Orders</p>
          <p className="mt-1 text-xs text-ivory-muted">
            {orders.length === 0
              ? 'No customer orders have been recorded yet.'
              : 'Adjust your status filter or search query to inspect other orders.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-ivory-border bg-ivory-elevated lg:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-ivory-border bg-ivory-surface text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                  <th className="px-4 py-3">Order &amp; Date</th>
                  <th className="px-4 py-3">Customer &amp; Delivery PII</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Payment &amp; Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-border">
                {filteredOrders.map((order) => {
                  const isBusy = updatingOrderId === order.id;
                  return (
                    <tr key={order.id} className="align-top hover:bg-ivory-bg/60">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-ivory-ink">
                          {order.order_ref}
                        </p>
                        <p className="mt-1 text-[11px] text-ivory-muted">
                          {formatOrderDate(order.created_at)}
                        </p>
                      </td>

                      <td className="max-w-[240px] px-4 py-3.5">
                        <p className="font-semibold text-ivory-ink">
                          {order.customer_name}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-gold-ink">
                          {order.phone}
                        </p>
                        <p className="mt-1 break-words text-[11px] leading-relaxed text-ivory-muted">
                          {order.address}, {order.city}, {order.province}
                        </p>
                      </td>

                      <td className="max-w-[210px] px-4 py-3.5">
                        <ul className="space-y-1">
                          {order.items.map((item, idx) => (
                            <li
                              key={`${order.id}-${item.perfume_id}-${idx}`}
                              className="text-[11px] text-ivory-ink"
                            >
                              <span className="font-medium">
                                {item.perfume_name}
                              </span>{' '}
                              <span className="font-mono text-ivory-muted">
                                &times;{item.qty}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-ivory-ink">
                          {formatPKR(order.total_payable)}
                        </p>
                        <div className="mt-1.5">
                          {getPaymentMethodBadge(order.payment_method)}
                        </div>
                        {order.payment_txid ? (
                          <p className="mt-1 font-mono text-[10px] text-gold-ink">
                            TxID: {order.payment_txid}
                          </p>
                        ) : null}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="space-y-2">
                          <Badge variant={getStatusBadgeVariant(order.status)}>
                            {STATUS_LABELS[order.status as OrderStatus] ??
                              order.status}
                          </Badge>
                          <Select
                            value={order.status}
                            disabled={isBusy}
                            onValueChange={(val) =>
                              void handleStatusChange(order.id, val as OrderStatus)
                            }
                          >
                            <SelectTrigger
                              aria-label={`Update status for ${order.order_ref}`}
                              className="h-8 w-[145px] border-ivory-border bg-ivory-bg px-2.5 text-[11px] text-ivory-ink"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
                              {ORDER_STATUSES.map((st) => (
                                <SelectItem key={st} value={st}>
                                  {STATUS_LABELS[st]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Inspect order ${order.order_ref}`}
                            onClick={() => setDetailOrder(order)}
                            className="h-8 w-8 border-ivory-border bg-ivory-bg text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Delete order ${order.order_ref}`}
                            onClick={() => setDeleteTarget(order)}
                            className="h-8 w-8 border-ivory-border bg-ivory-bg text-[#B91C1C] hover:border-[#B91C1C] hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List (< lg, zero horizontal overflow) */}
          <div className="space-y-4 lg:hidden">
            {filteredOrders.map((order) => {
              const isBusy = updatingOrderId === order.id;
              return (
                <article
                  key={order.id}
                  className="border border-ivory-border bg-ivory-elevated p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-ivory-border pb-3">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-ivory-ink break-all">
                        {order.order_ref}
                      </p>
                      <p className="mt-0.5 text-[11px] text-ivory-muted">
                        {formatOrderDate(order.created_at)}
                      </p>
                    </div>
                    <Badge variant={getStatusBadgeVariant(order.status)}>
                      {STATUS_LABELS[order.status as OrderStatus] ?? order.status}
                    </Badge>
                  </div>

                  {/* Decrypted PII */}
                  <div className="space-y-1.5 text-xs">
                    <p className="font-semibold text-ivory-ink">
                      {order.customer_name}
                    </p>
                    <p className="flex items-center gap-1.5 font-mono text-gold-ink">
                      <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{order.phone}</span>
                    </p>
                    <p className="flex items-start gap-1.5 text-ivory-muted break-words">
                      <MapPin
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-ink"
                        aria-hidden="true"
                      />
                      <span>
                        {order.address}, {order.city}, {order.province}
                      </span>
                    </p>
                  </div>

                  {/* Items */}
                  <div className="border-t border-ivory-border pt-2.5">
                    <p className="eyebrow-label text-ivory-muted">Ordered Items</p>
                    <ul className="mt-1.5 space-y-1 text-xs">
                      {order.items.map((item, idx) => (
                        <li
                          key={`${order.id}-mob-${item.perfume_id}-${idx}`}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="min-w-0 truncate text-ivory-ink">
                            {item.perfume_name} &times; {item.qty}
                          </span>
                          <span className="shrink-0 font-mono text-ivory-muted">
                            {formatPKR(item.unit_price * item.qty)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Payment & Total */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ivory-border pt-2.5 text-xs">
                    <div>
                      {getPaymentMethodBadge(order.payment_method)}
                      {order.payment_txid ? (
                        <p className="mt-1 font-mono text-[11px] text-gold-ink break-all">
                          TxID: {order.payment_txid}
                        </p>
                      ) : null}
                    </div>
                    <p className="font-mono text-sm font-semibold text-ivory-ink">
                      {formatPKR(order.total_payable)}
                    </p>
                  </div>

                  {/* Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ivory-border pt-3">
                    <div className="min-w-[160px] flex-1">
                      <Select
                        value={order.status}
                        disabled={isBusy}
                        onValueChange={(val) =>
                          void handleStatusChange(order.id, val as OrderStatus)
                        }
                      >
                        <SelectTrigger
                          aria-label={`Update status for ${order.order_ref}`}
                          className="h-9 border-ivory-border bg-ivory-bg text-xs text-ivory-ink"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
                          {ORDER_STATUSES.map((st) => (
                            <SelectItem key={st} value={st}>
                              {STATUS_LABELS[st]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDetailOrder(order)}
                        className="h-9 border-ivory-border bg-ivory-bg px-3 text-ivory-ink"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Details</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={`Delete order ${order.order_ref}`}
                        onClick={() => setDeleteTarget(order)}
                        className="h-9 w-9 border-ivory-border bg-ivory-bg text-[#B91C1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Order Detail Sheet / Dialog */}
      <Dialog
        open={Boolean(detailOrder)}
        onOpenChange={(open) => {
          if (!open) setDetailOrder(null);
        }}
      >
        <DialogContent className="surface-ivory max-h-[90vh] max-w-xl overflow-y-auto border-ivory-border bg-ivory-elevated text-ivory-ink">
          <DialogHeader>
            <DialogTitle className="font-mono text-xl">
              {detailOrder?.order_ref}
            </DialogTitle>
            <DialogDescription className="text-ivory-muted">
              Full decrypted recipient record &amp; itemized breakdown
            </DialogDescription>
          </DialogHeader>

          {detailOrder ? (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-y border-ivory-border py-3">
                <Badge variant={getStatusBadgeVariant(detailOrder.status)}>
                  {STATUS_LABELS[detailOrder.status as OrderStatus] ??
                    detailOrder.status}
                </Badge>
                <span className="text-xs text-ivory-muted">
                  Placed {formatOrderDate(detailOrder.created_at)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 border border-ivory-border bg-ivory-surface p-4 sm:grid-cols-2">
                <div>
                  <p className="eyebrow-label text-ivory-muted">Customer</p>
                  <p className="mt-1 font-medium text-ivory-ink">
                    {detailOrder.customer_name}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-gold-ink">
                    {detailOrder.phone}
                  </p>
                </div>
                <div>
                  <p className="eyebrow-label text-ivory-muted">Payment</p>
                  <div className="mt-1.5">
                    {getPaymentMethodBadge(detailOrder.payment_method)}
                  </div>
                  <p className="mt-1 font-mono text-xs text-ivory-muted break-all">
                    {detailOrder.payment_txid
                      ? `TxID: ${detailOrder.payment_txid}`
                      : detailOrder.payment_method === 'WHATSAPP_ONLINE'
                        ? 'Verify screenshot on WhatsApp'
                        : 'Cash on Delivery'}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="eyebrow-label text-ivory-muted">
                    Delivery Address
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-ivory-ink break-words">
                    {detailOrder.address}, {detailOrder.city},{' '}
                    {detailOrder.province}
                  </p>
                </div>
              </div>

              <div className="border border-ivory-border">
                <div className="border-b border-ivory-border bg-ivory-surface px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                  Line Items
                </div>
                <ul className="divide-y divide-ivory-border">
                  {detailOrder.items.map((item, idx) => (
                    <li
                      key={`${detailOrder.id}-det-${item.perfume_id}-${idx}`}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-medium text-ivory-ink">
                          {item.perfume_name}
                        </p>
                        <p className="font-mono text-[11px] text-ivory-muted">
                          {item.qty} &times; {formatPKR(item.unit_price)}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-ivory-ink">
                        {formatPKR(item.qty * item.unit_price)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center justify-between border-t border-ivory-border bg-ivory-surface px-4 py-3 text-sm font-semibold">
                  <span>Total Payable</span>
                  <span className="font-mono text-gold-ink">
                    {formatPKR(detailOrder.total_payable)}
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDetailOrder(null)}
              className="border-ivory-border bg-ivory-surface text-ivory-ink"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeleteTarget(null);
        }}
      >
        <DialogContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
          <DialogHeader>
            <DialogTitle>Delete Order Record</DialogTitle>
            <DialogDescription className="text-ivory-muted">
              This action permanently deletes the order and its line items from
              the database.
            </DialogDescription>
          </DialogHeader>
          {deleteTarget ? (
            <div className="border border-ivory-border bg-ivory-surface p-3.5 text-xs">
              <p className="font-mono font-semibold text-ivory-ink">
                {deleteTarget.order_ref}
              </p>
              <p className="mt-1 text-ivory-muted">
                {deleteTarget.customer_name} &middot;{' '}
                {formatPKR(deleteTarget.total_payable)}
              </p>
            </div>
          ) : null}
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => setDeleteTarget(null)}
              className="border-ivory-border bg-ivory-surface text-ivory-ink"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
              className="bg-[#B91C1C] text-white hover:bg-[#991B1B]"
            >
              {isDeleting ? 'Deleting...' : 'Confirm Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
