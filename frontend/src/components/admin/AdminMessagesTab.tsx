import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Mail,
  MailOpen,
  RefreshCw,
  Search,
  Trash2,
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
  adminDeleteMessage,
  adminListMessages,
  adminMarkMessageRead,
} from '@/lib/api';
import { cn, formatOrderDate } from '@/lib/utils';
import type { ContactMessageResponse } from '@/types/api';

export interface AdminMessagesTabProps {
  onSessionExpired: () => void;
}

const READ_FILTER_OPTIONS = [
  { id: 'ALL', label: 'All' },
  { id: 'UNREAD', label: 'Unread' },
  { id: 'READ', label: 'Read' },
] as const;

type ReadFilter = (typeof READ_FILTER_OPTIONS)[number]['id'];

const REASON_OPTIONS = [
  'Order Inquiry',
  'Bulk / Gift Order',
  'Fragrance Recommendation',
  'Return / Exchange',
  'Other',
] as const;

export function AdminMessagesTab({ onSessionExpired }: AdminMessagesTabProps) {
  const toast = useToast();
  const [messages, setMessages] = useState<ContactMessageResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [readFilter, setReadFilter] = useState<ReadFilter>('ALL');
  const [reasonFilter, setReasonFilter] = useState<string>('ALL');
  const [busyMessageId, setBusyMessageId] = useState<number | null>(null);

  const [deleteTarget, setDeleteTarget] =
    useState<ContactMessageResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadMessages = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await adminListMessages();
      setMessages(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load customer inquiries.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const unreadCount = useMemo(
    () => messages.filter((msg) => !msg.is_read).length,
    [messages]
  );

  const filteredMessages = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return messages.filter((msg) => {
      if (readFilter === 'UNREAD' && msg.is_read) return false;
      if (readFilter === 'READ' && !msg.is_read) return false;
      if (reasonFilter !== 'ALL' && msg.reason !== reasonFilter) return false;
      if (!query) return true;
      return (
        msg.name.toLowerCase().includes(query) ||
        msg.contact_info.toLowerCase().includes(query) ||
        msg.reason.toLowerCase().includes(query) ||
        msg.message.toLowerCase().includes(query)
      );
    });
  }, [messages, searchQuery, readFilter, reasonFilter]);

  const handleToggleRead = async (msg: ContactMessageResponse) => {
    const nextIsRead = !msg.is_read;
    setBusyMessageId(msg.id);
    try {
      const updated = await adminMarkMessageRead(msg.id, nextIsRead);
      setMessages((prev) =>
        prev.map((item) => (item.id === msg.id ? updated : item))
      );
      toast.success(
        nextIsRead
          ? `Marked inquiry from ${msg.name} as read.`
          : `Marked inquiry from ${msg.name} as unread.`
      );
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to update message status.'
      );
    } finally {
      setBusyMessageId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await adminDeleteMessage(deleteTarget.id);
      setMessages((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast.success(`Deleted message from ${deleteTarget.name}.`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        setDeleteTarget(null);
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to delete message.'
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
          <p className="eyebrow-label text-gold-ink">Concierge Inbox</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h2 className="font-serif text-3xl font-normal tracking-tight text-ivory-ink">
              Customer Messages
            </h2>
            {!isLoading ? (
              <Badge variant={unreadCount > 0 ? 'warning' : 'secondary'}>
                {unreadCount} Unread
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-ivory-muted">
            Review inquiries submitted through the Contact Us page, mark them as
            read, or remove resolved entries.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadMessages()}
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
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_230px]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ivory-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by sender name, phone/email, or message..."
              aria-label="Search customer messages"
              className="border-ivory-border bg-ivory-bg pl-9 text-ivory-ink placeholder:text-ivory-muted/70"
            />
          </div>

          <Select value={reasonFilter} onValueChange={setReasonFilter}>
            <SelectTrigger
              aria-label="Filter by reason"
              className="border-ivory-border bg-ivory-bg text-ivory-ink"
            >
              <SelectValue placeholder="All Reasons" />
            </SelectTrigger>
            <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
              <SelectItem value="ALL">All Reasons ({messages.length})</SelectItem>
              {REASON_OPTIONS.map((reason) => (
                <SelectItem key={reason} value={reason}>
                  {reason}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div
          role="group"
          aria-label="Filter by read status"
          className="flex flex-wrap items-center gap-2 border-t border-ivory-border pt-3"
        >
          {READ_FILTER_OPTIONS.map((opt) => {
            const active = readFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setReadFilter(opt.id)}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors',
                  active
                    ? 'border-ivory-ink bg-ivory-ink text-ivory-bg'
                    : 'border-ivory-border bg-ivory-bg text-ivory-ink hover:border-gold-accent hover:text-gold-ink'
                )}
              >
                {opt.label}
                {opt.id === 'UNREAD' && unreadCount > 0 ? ` (${unreadCount})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-[#B91C1C]/30 bg-red-50/70 p-4 text-sm text-[#B91C1C]"
        >
          {error}
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-3" aria-label="Loading messages">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-ivory-border bg-ivory-elevated"
            />
          ))}
        </div>
      ) : filteredMessages.length === 0 ? (
        <div className="rounded-2xl border border-ivory-border bg-ivory-elevated p-10 text-center">
          <Mail
            className="mx-auto h-7 w-7 text-gold-ink/70"
            aria-hidden="true"
          />
          <p className="mt-3 font-serif text-xl text-ivory-ink">
            No Messages Found
          </p>
          <p className="mt-1 text-xs text-ivory-muted">
            {messages.length === 0
              ? 'Customer inquiries submitted on the Contact Us page will appear here.'
              : 'Adjust your search or status filter to view other inquiries.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-ivory-muted">
            Showing <strong className="text-ivory-ink">{filteredMessages.length}</strong>{' '}
            of {messages.length} inquiries
          </p>

          {filteredMessages.map((msg) => {
            const isBusy = busyMessageId === msg.id;
            return (
              <article
                key={msg.id}
                className={cn(
                  'rounded-2xl border bg-ivory-elevated p-5 transition-colors',
                  msg.is_read
                    ? 'border-ivory-border'
                    : 'border-gold-accent/70 bg-ivory-surface/60'
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ivory-ink">
                        {msg.name}
                      </span>
                      <Badge variant={msg.is_read ? 'secondary' : 'warning'}>
                        {msg.is_read ? 'Read' : 'Unread'}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="border-gold-accent/45 text-gold-ink"
                      >
                        {msg.reason}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-ivory-muted break-all">
                      {msg.contact_info} &middot; {formatOrderDate(msg.created_at)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleToggleRead(msg)}
                      className="h-8 border-ivory-border bg-ivory-bg px-3 text-[11px] text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
                    >
                      {msg.is_read ? (
                        <>
                          <MailOpen className="h-3 w-3" aria-hidden="true" />
                          <span>Mark Unread</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3 w-3 text-[#15803D]" aria-hidden="true" />
                          <span>Mark as Read</span>
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Delete message from ${msg.name}`}
                      onClick={() => setDeleteTarget(msg)}
                      className="h-8 w-8 border-ivory-border bg-ivory-bg text-[#B91C1C] hover:border-[#B91C1C] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <p className="mt-3 whitespace-pre-line break-words border-t border-ivory-border/70 pt-3 text-sm leading-relaxed text-ivory-ink">
                  {msg.message}
                </p>
              </article>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeleteTarget(null);
        }}
      >
        <DialogContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
          <DialogHeader>
            <DialogTitle>Delete Customer Inquiry</DialogTitle>
            <DialogDescription className="text-ivory-muted">
              This permanently deletes the message from the concierge inbox.
            </DialogDescription>
          </DialogHeader>
          {deleteTarget ? (
            <div className="space-y-1.5 rounded-xl border border-ivory-border bg-ivory-surface p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ivory-ink">
                  {deleteTarget.name}
                </span>
                <span className="text-gold-ink">{deleteTarget.reason}</span>
              </div>
              <p className="font-mono text-[11px] text-ivory-muted">
                {deleteTarget.contact_info}
              </p>
              <p className="line-clamp-3 break-words text-ivory-muted">
                {deleteTarget.message}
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
