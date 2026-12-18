import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, Search, Sparkles, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ApiError, safeUrl, searchPerfumes } from '@/lib/api';
import { formatPKR } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

const DISCOVERY_KEYWORDS = [
  'Oud',
  'Saffron',
  'Rose',
  'Citrus',
  'Vanilla',
  'Extrait',
] as const;

export interface SearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SearchModal({ open, onOpenChange }: SearchModalProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PerfumeResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    if (open) {
      const focusTimer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(focusTimer);
    } else {
      setQuery('');
      setResults([]);
      setError(null);
      setHasSearched(false);
    }
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length === 0) {
      setResults([]);
      setError(null);
      setLoading(false);
      setHasSearched(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const debounceTimer = window.setTimeout(async () => {
      try {
        const data = await searchPerfumes(trimmed);
        if (!cancelled) {
          setResults(data);
          setHasSearched(true);
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof ApiError
              ? err.message
              : 'Unable to search fragrances right now. Please try again.';
          setError(message);
          setResults([]);
          setHasSearched(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(debounceTimer);
    };
  }, [query, open]);

  const handleSelectPerfume = (perfumeId: number) => {
    onOpenChange(false);
    navigate(`/product/${perfumeId}`);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (results.length === 1) {
      handleSelectPerfume(results[0].id);
      return;
    }
    if (trimmed) {
      onOpenChange(false);
      navigate(`/collections?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const trimmedQuery = query.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="z-60 max-w-2xl border border-gold-primary/25 bg-obsidian-surface p-0 text-obsidian-text shadow-2xl">
        <DialogHeader className="border-b border-white/10 px-6 pb-4 pt-6 text-left">
          <p className="eyebrow-label text-gold-primary">Olfactory Search</p>
          <DialogTitle className="font-serif text-2xl font-normal text-obsidian-text sm:text-3xl">
            Explore the Archive
          </DialogTitle>
          <DialogDescription className="text-xs text-obsidian-muted">
            Search by fragrance name, note pyramid, scent family, or concentration.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="border-b border-white/10 px-6 py-4">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-gold-primary"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="search"
              maxLength={100}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search Aura Oud, saffron, rose, citrus..."
              aria-label="Search fragrances"
              className="h-12 w-full rounded-lg border border-white/15 bg-obsidian-bg pl-10 pr-10 text-sm text-obsidian-text placeholder:text-obsidian-muted focus:border-gold-primary focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search query"
                className="absolute right-3 p-1 text-obsidian-muted transition-colors hover:text-obsidian-text"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </form>

        <div className="max-h-[55vh] overflow-y-auto px-6 py-5">
          {!trimmedQuery ? (
            <div className="space-y-5">
              <div>
                <p className="eyebrow-label mb-3 text-obsidian-muted">
                  Popular Notes &amp; Accords
                </p>
                <div className="flex flex-wrap gap-2">
                  {DISCOVERY_KEYWORDS.map((keyword) => (
                    <button
                      key={keyword}
                      type="button"
                      onClick={() => setQuery(keyword)}
                      className="rounded-full border border-white/15 bg-obsidian-card px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary"
                    >
                      {keyword}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
                <Link
                  to="/collections"
                  onClick={() => onOpenChange(false)}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-obsidian-card p-4 transition-colors hover:border-gold-primary/50"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-text">
                      Full Catalog
                    </p>
                    <p className="mt-1 text-xs text-obsidian-muted">
                      Filter by scent family &amp; longevity
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-gold-primary" aria-hidden="true" />
                </Link>

                <Link
                  to="/quiz"
                  onClick={() => onOpenChange(false)}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-obsidian-card p-4 transition-colors hover:border-gold-primary/50"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-text">
                      Scent Finder Quiz
                    </p>
                    <p className="mt-1 text-xs text-obsidian-muted">
                      Personalized 4-step ritual
                    </p>
                  </div>
                  <Sparkles className="h-4 w-4 text-gold-primary" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Loader2
                className="mb-3 h-6 w-6 animate-spin text-gold-primary"
                aria-hidden="true"
              />
              <p className="text-xs uppercase tracking-[0.2em] text-obsidian-muted">
                Searching Fragrance Vault...
              </p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-center">
              <p className="text-sm text-red-300">{error}</p>
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="eyebrow-label text-obsidian-muted">
                  {results.length} {results.length === 1 ? 'Creation' : 'Creations'} Found
                </p>
                <Link
                  to={`/collections?q=${encodeURIComponent(trimmedQuery)}`}
                  onClick={() => onOpenChange(false)}
                  className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-primary hover:underline"
                >
                  View in Catalog
                </Link>
              </div>

              <ul className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-obsidian-card">
                {results.map((perfume) => {
                  const thumb =
                    safeUrl(perfume.image_url, {
                      fallback: '/static/images/aura_oud.png',
                    }) || '/static/images/aura_oud.png';
                  const isOutOfStock = perfume.stock_quantity <= 0;

                  return (
                    <li key={perfume.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectPerfume(perfume.id)}
                        className="group flex w-full items-center gap-4 p-3.5 text-left transition-colors hover:bg-obsidian-surface"
                      >
                        <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-obsidian-bg">
                          <img
                            src={thumb}
                            alt={perfume.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-serif text-lg text-obsidian-text transition-colors group-hover:text-gold-primary">
                              {perfume.name}
                            </span>
                            <span className="rounded-full border border-gold-primary/35 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-gold-primary">
                              {perfume.scent_group}
                            </span>
                            {isOutOfStock ? (
                              <span className="text-[10px] uppercase tracking-[0.14em] text-red-400">
                                Sold Out
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-obsidian-muted">
                            {perfume.intensity} • {perfume.top_note} • {perfume.base_note}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="font-mono text-xs font-medium text-obsidian-text">
                            {formatPKR(perfume.price_pkr)}
                          </span>
                          <ArrowRight
                            className="ml-auto mt-1 h-3.5 w-3.5 text-obsidian-muted transition-colors group-hover:text-gold-primary"
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : hasSearched ? (
            <div className="rounded-2xl border border-white/10 bg-obsidian-card p-8 text-center">
              <p className="font-serif text-xl text-obsidian-text">
                No Creations Matched &ldquo;{trimmedQuery}&rdquo;
              </p>
              <p className="mt-2 text-xs text-obsidian-muted">
                Try searching by a broader scent note like Oud, Saffron, Rose, or Citrus.
              </p>
              <Link
                to="/collections"
                onClick={() => onOpenChange(false)}
                className="mt-5 inline-flex items-center gap-2 rounded-lg border border-gold-primary px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-primary transition-colors hover:bg-gold-primary hover:text-obsidian-bg"
              >
                <span>Browse All Fragrances</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
