import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { MAX_CART_BOTTLES, useCart } from '@/context/CartContext';
import { fetchPerfumes, safeUrl } from '@/lib/api';
import { cn, formatPKR } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

export function CartDrawerPreview() {
  const navigate = useNavigate();
  const {
    items,
    totalBottles,
    subtotal,
    shippingFee,
    total,
    freeShippingThreshold,
    remainingForFreeShipping,
    freeShippingProgress,
    qualifiesForFreeShipping,
    isDrawerOpen,
    closeDrawer,
    addItem,
    updateQty,
    removeItem,
  } = useCart();

  const [catalog, setCatalog] = useState<PerfumeResponse[]>([]);

  useEffect(() => {
    if (!isDrawerOpen || catalog.length > 0) return;
    let active = true;
    fetchPerfumes({ limit: 12 })
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch(() => {
        // Cross-sell rail degrades gracefully when offline
      });

    return () => {
      active = false;
    };
  }, [isDrawerOpen, catalog.length]);

  const crossSellSuggestions = useMemo(() => {
    const inBagIds = new Set(items.map((item) => item.id));
    return catalog
      .filter((perfume) => perfume.stock_quantity > 0 && !inBagIds.has(perfume.id))
      .slice(0, 3);
  }, [catalog, items]);

  const handleCheckoutNavigate = () => {
    closeDrawer();
    navigate('/checkout');
  };

  const handleQuickPair = (perfume: PerfumeResponse) => {
    addItem(
      {
        id: perfume.id,
        name: perfume.name,
        price: perfume.price_pkr,
        image: perfume.image_url,
        scent_group: perfume.scent_group,
        intensity: perfume.intensity,
        stock_quantity: perfume.stock_quantity,
      },
      1,
      false
    );
  };

  return (
    <Sheet open={isDrawerOpen} onOpenChange={(open) => (!open ? closeDrawer() : undefined)}>
      <SheetContent
        side="right"
        className="flex h-full w-full max-w-md flex-col border-l border-gold-primary/25 bg-obsidian-surface p-0 text-obsidian-text md:max-w-[660px]"
      >
        <div className="flex h-full min-h-0 flex-1 flex-col md:flex-row">
          {/* Desktop Left Vertical Cross-Sell Rail (Initio-inspired dual pane) */}
          <aside className="hidden w-[220px] shrink-0 flex-col border-r border-white/10 bg-obsidian-bg/85 md:flex">
            <div className="border-b border-white/10 px-4 py-5">
              <p className="eyebrow-label text-gold-primary">Layering Edit</p>
              <h3 className="mt-1 font-serif text-lg font-normal text-obsidian-text">
                You May Also Pair
              </h3>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {crossSellSuggestions.length > 0 ? (
                crossSellSuggestions.map((perfume) => {
                  const thumb =
                    safeUrl(perfume.image_url, {
                      fallback: '/static/images/aura_oud.png',
                    }) || '/static/images/aura_oud.png';

                  return (
                    <div
                      key={perfume.id}
                      className="border border-white/10 bg-obsidian-card p-3 transition-colors hover:border-gold-primary/40"
                    >
                      <Link
                        to={`/product/${perfume.id}`}
                        onClick={closeDrawer}
                        className="block aspect-[4/5] w-full overflow-hidden border border-white/10 bg-obsidian-surface"
                      >
                        <img
                          src={thumb}
                          alt={perfume.name}
                          className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                        />
                      </Link>
                      <div className="mt-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-primary">
                          {perfume.scent_group}
                        </p>
                        <Link
                          to={`/product/${perfume.id}`}
                          onClick={closeDrawer}
                          className="mt-0.5 block font-serif text-base text-obsidian-text hover:text-gold-primary"
                        >
                          {perfume.name}
                        </Link>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-obsidian-muted">
                            {formatPKR(perfume.price_pkr)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickPair(perfume)}
                            disabled={totalBottles >= MAX_CART_BOTTLES}
                            className="border border-white/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-obsidian-text transition-colors hover:border-gold-primary hover:bg-gold-primary hover:text-obsidian-bg disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            + Add
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs leading-relaxed text-obsidian-muted">
                  Explore our complete olfactory lineup for daytime and evening
                  layering pairings.
                </p>
              )}
            </div>
          </aside>

          {/* Right Main Bag Pane */}
          <div className="flex min-h-0 flex-1 flex-col">
            <SheetHeader className="border-b border-white/10 px-6 pb-4 pt-6 text-left">
              <div className="flex items-center gap-2.5 pr-8">
                <span className="inline-flex items-center gap-1 rounded-pill border border-gold-primary/40 bg-obsidian-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-gold-primary">
                  <span aria-hidden="true">◆</span>
                  <span>
                    {totalBottles}/{MAX_CART_BOTTLES}
                  </span>
                </span>
                <SheetTitle className="font-serif text-2xl font-normal text-obsidian-text">
                  Your Selection
                </SheetTitle>
              </div>
              <SheetDescription className="text-xs text-obsidian-muted">
                Maximum {MAX_CART_BOTTLES} bottles per order across Pakistan.
              </SheetDescription>
            </SheetHeader>

            {/* PKR 5,000 Free Shipping Progress Bar */}
            <div className="border-b border-white/10 bg-obsidian-bg/60 px-6 py-3.5">
              <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-2 text-obsidian-text">
                  <Truck className="h-3.5 w-3.5 text-gold-primary" aria-hidden="true" />
                  {items.length === 0 ? (
                    <span>
                      Free delivery above{' '}
                      <strong className="font-medium text-gold-primary">
                        {formatPKR(freeShippingThreshold)}
                      </strong>
                    </span>
                  ) : qualifiesForFreeShipping ? (
                    <span className="font-medium text-emerald-300">
                      Complimentary Nationwide Delivery Unlocked
                    </span>
                  ) : (
                    <span>
                      Add{' '}
                      <strong className="font-mono text-gold-primary">
                        {formatPKR(remainingForFreeShipping)}
                      </strong>{' '}
                      for Free Delivery
                    </span>
                  )}
                </span>
                <span className="font-mono text-[11px] text-obsidian-muted">
                  {freeShippingProgress}%
                </span>
              </div>
              <div
                className="h-1 w-full overflow-hidden rounded-pill bg-white/10"
                role="progressbar"
                aria-valuenow={freeShippingProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Free shipping threshold progress"
              >
                <div
                  className={cn(
                    'h-full transition-all duration-500',
                    qualifiesForFreeShipping ? 'bg-emerald-400' : 'bg-gold-primary'
                  )}
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
            </div>

            {/* Scrollable Bag Contents */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center border border-gold-primary/30 bg-obsidian-card">
                    <ShoppingBag
                      className="h-6 w-6 text-gold-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <h4 className="font-serif text-2xl font-normal text-obsidian-text">
                    Your Bag Is Empty
                  </h4>
                  <p className="mt-2 max-w-xs text-xs leading-relaxed text-obsidian-muted">
                    Begin with a signature 50ml Extrait or let our 4-step Olfactory
                    Diagnostic curate your match.
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <Link
                      to="/collections"
                      onClick={closeDrawer}
                      className="bg-gold-primary px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-obsidian-bg transition-colors hover:bg-gold-hover"
                    >
                      Explore Catalog
                    </Link>
                    <Link
                      to="/quiz"
                      onClick={closeDrawer}
                      className="border border-white/20 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary"
                    >
                      Take Scent Quiz
                    </Link>
                  </div>
                </div>
              ) : (
                <ul className="divide-y divide-white/10">
                  {items.map((item) => {
                    const thumb =
                      safeUrl(item.image, {
                        fallback: '/static/images/aura_oud.png',
                      }) || '/static/images/aura_oud.png';
                    const atStockLimit =
                      item.stock_quantity !== undefined &&
                      item.qty >= item.stock_quantity;
                    const atBagLimit = totalBottles >= MAX_CART_BOTTLES;

                    return (
                      <li key={item.id} className="flex gap-4 py-4 first:pt-0">
                        <Link
                          to={`/product/${item.id}`}
                          onClick={closeDrawer}
                          className="h-24 w-[72px] shrink-0 overflow-hidden border border-white/10 bg-obsidian-bg"
                        >
                          <img
                            src={thumb}
                            alt={item.name}
                            className="h-full w-full object-cover"
                          />
                        </Link>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-primary">
                                {item.scent_group}
                              </p>
                              <Link
                                to={`/product/${item.id}`}
                                onClick={closeDrawer}
                                className="block truncate font-serif text-lg text-obsidian-text hover:text-gold-primary"
                              >
                                {item.name}
                              </Link>
                              <p className="text-[11px] text-obsidian-muted">
                                {item.intensity || 'Eau de Parfum'} &bull; 50ml
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              aria-label={`Remove ${item.name} from bag`}
                              className="p-1 text-obsidian-muted transition-colors hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2">
                            <div className="inline-flex items-center border border-white/15 bg-obsidian-bg">
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, item.qty - 1)}
                                aria-label={`Decrease quantity of ${item.name}`}
                                className="flex h-7 w-7 items-center justify-center text-obsidian-text transition-colors hover:bg-obsidian-card hover:text-gold-primary"
                              >
                                <Minus className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <span
                                className="min-w-[2rem] text-center font-mono text-xs text-obsidian-text"
                                aria-live="polite"
                              >
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, item.qty + 1)}
                                disabled={atStockLimit || atBagLimit}
                                aria-label={`Increase quantity of ${item.name}`}
                                className="flex h-7 w-7 items-center justify-center text-obsidian-text transition-colors hover:bg-obsidian-card hover:text-gold-primary disabled:cursor-not-allowed disabled:opacity-35"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>

                            <span className="font-mono text-xs font-medium text-obsidian-text">
                              {formatPKR(item.price * item.qty)}
                            </span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Mobile Compact Cross-Sell Strip */}
              {crossSellSuggestions.length > 0 ? (
                <div className="mt-6 border-t border-white/10 pt-5 md:hidden">
                  <p className="eyebrow-label mb-3 flex items-center gap-1.5 text-gold-primary">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>You May Also Pair</span>
                  </p>
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {crossSellSuggestions.map((perfume) => {
                      const thumb =
                        safeUrl(perfume.image_url, {
                          fallback: '/static/images/aura_oud.png',
                        }) || '/static/images/aura_oud.png';

                      return (
                        <div
                          key={perfume.id}
                          className="w-36 shrink-0 border border-white/10 bg-obsidian-card p-2.5"
                        >
                          <div className="aspect-[4/5] w-full overflow-hidden bg-obsidian-bg">
                            <img
                              src={thumb}
                              alt={perfume.name}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <p className="mt-2 truncate font-serif text-sm text-obsidian-text">
                            {perfume.name}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] text-obsidian-muted">
                              {formatPKR(perfume.price_pkr)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleQuickPair(perfume)}
                              disabled={totalBottles >= MAX_CART_BOTTLES}
                              className="border border-white/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-gold-primary hover:border-gold-primary disabled:opacity-40"
                            >
                              + Add
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Pinned Summary Footer */}
            <div className="border-t border-white/15 bg-obsidian-bg/90 p-6">
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between text-obsidian-muted">
                  <span>Subtotal ({totalBottles} {totalBottles === 1 ? 'bottle' : 'bottles'})</span>
                  <span className="font-mono text-obsidian-text">
                    {formatPKR(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-obsidian-muted">
                  <span>Nationwide Shipping</span>
                  <span
                    className={cn(
                      'font-mono',
                      items.length > 0 && qualifiesForFreeShipping
                        ? 'text-emerald-400'
                        : 'text-obsidian-text'
                    )}
                  >
                    {items.length === 0
                      ? '—'
                      : qualifiesForFreeShipping
                        ? 'FREE'
                        : formatPKR(shippingFee)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-sm font-medium text-obsidian-text">
                  <span className="uppercase tracking-[0.16em] text-xs">Estimated Total</span>
                  <span className="font-mono text-base text-gold-primary">
                    {formatPKR(total)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCheckoutNavigate}
                disabled={items.length === 0}
                className="mt-4 flex w-full items-center justify-center gap-2 bg-gold-primary px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-bg transition-colors hover:bg-gold-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span>Checkout (Coming in Phase 2)</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <p className="mt-2.5 text-center text-[11px] text-obsidian-muted">
                COD, EasyPaisa, JazzCash &amp; Meezan IBFT checkout opens in Phase 2.
              </p>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
