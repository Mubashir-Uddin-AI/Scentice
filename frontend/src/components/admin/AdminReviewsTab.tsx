import { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageSquare, RefreshCw, Search, Star, Trash2 } from 'lucide-react';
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
  adminDeleteReview,
  adminListPerfumes,
  fetchPerfumeReviews,
} from '@/lib/api';
import { cn, formatOrderDate } from '@/lib/utils';
import type { AdminPerfumeResponse, ReviewResponse } from '@/types/api';

export interface AdminReviewsTabProps {
  onSessionExpired: () => void;
}

interface AggregatedReview extends ReviewResponse {
  perfumeName: string;
  scentGroup: string;
}

export function AdminReviewsTab({ onSessionExpired }: AdminReviewsTabProps) {
  const toast = useToast();
  const [perfumes, setPerfumes] = useState<AdminPerfumeResponse[]>([]);
  const [reviews, setReviews] = useState<AggregatedReview[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [perfumeFilter, setPerfumeFilter] = useState<string>('ALL');
  const [ratingFilter, setRatingFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<AggregatedReview | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const loadAllReviews = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const catalog = await adminListPerfumes();
      const perfumeList = Array.isArray(catalog) ? catalog : [];
      setPerfumes(perfumeList);

      const settled = await Promise.allSettled(
        perfumeList.map(async (perfume) => {
          const rows = await fetchPerfumeReviews(perfume.id);
          return (Array.isArray(rows) ? rows : []).map<AggregatedReview>(
            (review) => ({
              ...review,
              perfumeName: perfume.name,
              scentGroup: perfume.scent_group,
            })
          );
        })
      );

      const aggregated: AggregatedReview[] = [];
      let failedBatches = 0;
      for (const result of settled) {
        if (result.status === 'fulfilled') {
          aggregated.push(...result.value);
        } else {
          failedBatches += 1;
        }
      }

      aggregated.sort((a, b) => {
        const timeA = Date.parse(a.created_at) || 0;
        const timeB = Date.parse(b.created_at) || 0;
        if (timeB !== timeA) return timeB - timeA;
        return b.id - a.id;
      });

      setReviews(aggregated);
      if (failedBatches > 0) {
        setError(
          `Loaded reviews with ${failedBatches} partial perfume lookup error(s).`
        );
      }
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Unable to load customer reviews.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void loadAllReviews();
  }, [loadAllReviews]);

  const filteredReviews = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return reviews.filter((review) => {
      if (
        perfumeFilter !== 'ALL' &&
        String(review.perfume_id) !== perfumeFilter
      ) {
        return false;
      }
      if (
        ratingFilter !== 'ALL' &&
        String(review.rating) !== ratingFilter
      ) {
        return false;
      }
      if (!query) return true;
      return (
        review.customer_name.toLowerCase().includes(query) ||
        review.comment.toLowerCase().includes(query) ||
        review.perfumeName.toLowerCase().includes(query)
      );
    });
  }, [reviews, perfumeFilter, ratingFilter, searchQuery]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await adminDeleteReview(deleteTarget.id);
      setReviews((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast.success(
        `Removed review by ${deleteTarget.customer_name} on ${deleteTarget.perfumeName}.`
      );
      setDeleteTarget(null);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        setDeleteTarget(null);
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to delete review.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ivory-border pb-5">
        <div>
          <p className="eyebrow-label text-gold-ink">Patron Impressions</p>
          <h2 className="mt-1 font-serif text-3xl font-normal tracking-tight text-ivory-ink">
            Review Moderation
          </h2>
          <p className="mt-1 text-sm text-ivory-muted">
            Inspect verified customer ratings across all fragrances and remove
            spam or off-topic submissions.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadAllReviews()}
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

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 border border-ivory-border bg-ivory-elevated p-4 md:grid-cols-[1fr_210px_170px]">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ivory-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customer name or review text..."
            aria-label="Search reviews"
            className="border-ivory-border bg-ivory-bg pl-9 text-ivory-ink placeholder:text-ivory-muted/70"
          />
        </div>

        <Select value={perfumeFilter} onValueChange={setPerfumeFilter}>
          <SelectTrigger
            aria-label="Filter by perfume"
            className="border-ivory-border bg-ivory-bg text-ivory-ink"
          >
            <SelectValue placeholder="All Perfumes" />
          </SelectTrigger>
          <SelectContent className="surface-ivory max-h-64 border-ivory-border bg-ivory-elevated text-ivory-ink">
            <SelectItem value="ALL">All Perfumes ({reviews.length})</SelectItem>
            {perfumes.map((perfume) => (
              <SelectItem key={perfume.id} value={String(perfume.id)}>
                {perfume.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={ratingFilter} onValueChange={setRatingFilter}>
          <SelectTrigger
            aria-label="Filter by star rating"
            className="border-ivory-border bg-ivory-bg text-ivory-ink"
          >
            <SelectValue placeholder="All Ratings" />
          </SelectTrigger>
          <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
            <SelectItem value="ALL">All Ratings</SelectItem>
            {[5, 4, 3, 2, 1].map((stars) => (
              <SelectItem key={stars} value={String(stars)}>
                {stars} {stars === 1 ? 'Star' : 'Stars'}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <div
          role="alert"
          className="border border-[#B91C1C]/30 bg-red-50/70 p-4 text-sm text-[#B91C1C]"
        >
          {error}
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-3" aria-label="Loading reviews">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse border border-ivory-border bg-ivory-elevated"
            />
          ))}
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="border border-ivory-border bg-ivory-elevated p-10 text-center">
          <MessageSquare
            className="mx-auto h-7 w-7 text-gold-ink/70"
            aria-hidden="true"
          />
          <p className="mt-3 font-serif text-xl text-ivory-ink">
            No Reviews Match Current Filters
          </p>
          <p className="mt-1 text-xs text-ivory-muted">
            {reviews.length === 0
              ? 'No customer reviews have been published yet.'
              : 'Reset your perfume or star-rating filter to inspect other reviews.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-ivory-muted">
            Showing{' '}
            <strong className="text-ivory-ink">{filteredReviews.length}</strong>{' '}
            of {reviews.length} aggregated reviews
          </p>

          {filteredReviews.map((review) => (
            <article
              key={review.id}
              className="border border-ivory-border bg-ivory-elevated p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-ivory-ink">
                      {review.customer_name}
                    </span>
                    <Badge
                      variant="outline"
                      className="border-gold-accent/45 text-gold-ink"
                    >
                      {review.perfumeName}
                    </Badge>
                    <span className="text-[11px] uppercase tracking-[0.14em] text-ivory-muted">
                      {review.scentGroup}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div
                      className="flex items-center gap-0.5"
                      aria-label={`Rated ${review.rating} out of 5`}
                    >
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={cn(
                            'h-3.5 w-3.5',
                            idx < review.rating
                              ? 'fill-gold-accent text-gold-accent'
                              : 'text-ivory-border'
                          )}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[11px] text-ivory-muted">
                      {review.rating}/5 &middot;{' '}
                      {formatOrderDate(review.created_at)}
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDeleteTarget(review)}
                  className="h-8 border-ivory-border bg-ivory-bg px-3 text-[11px] text-[#B91C1C] hover:border-[#B91C1C] hover:bg-red-50"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Remove</span>
                </Button>
              </div>

              <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-ivory-muted">
                {review.comment}
              </p>
            </article>
          ))}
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
            <DialogTitle>Remove Customer Review</DialogTitle>
            <DialogDescription className="text-ivory-muted">
              This permanently removes the review from the storefront product
              page and recalculates the fragrance rating.
            </DialogDescription>
          </DialogHeader>
          {deleteTarget ? (
            <div className="border border-ivory-border bg-ivory-surface p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ivory-ink">
                  {deleteTarget.customer_name}
                </span>
                <span className="font-mono text-gold-ink">
                  {deleteTarget.rating}/5 &middot; {deleteTarget.perfumeName}
                </span>
              </div>
              <p className="text-ivory-muted line-clamp-3 break-words">
                {deleteTarget.comment}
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
              {isDeleting ? 'Removing...' : 'Confirm Remove'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
