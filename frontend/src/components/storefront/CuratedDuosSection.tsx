import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Layers, ShoppingBag, Sparkles } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatPKR } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

interface CuratedSetBlueprint {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  image: string;
  description: string;
  perfumeNames: string[];
  ctaLabel: string;
}

const CURATED_SETS: ReadonlyArray<CuratedSetBlueprint> = [
  {
    id: 'floral-oasis-duo',
    title: 'The Floral Oasis Duo',
    subtitle: 'Day-to-Twilight Botanical Pairing',
    badge: '2 × 50ml Duo',
    image: '/static/images/floral_duo.png',
    description:
      'Layer morning-picked Bulgarian rose and silk peony over creamy nocturnal tuberose and Madagascar vanilla.',
    perfumeNames: ['Sassy', 'Flora'],
    ctaLabel: 'Add Duo to Bag',
  },
  {
    id: 'fresh-ascent-trio',
    title: 'The Fresh Ascent Trio',
    subtitle: 'All-Climate Citrus & Crisp Woods',
    badge: '3 × 50ml Trio',
    image: '/static/images/fresh_trio.png',
    description:
      'Three luminous daytime signatures engineered for Pakistani summer heat, executive clarity, and coastal evenings.',
    perfumeNames: ['Destination', 'Imagination', 'Signature'],
    ctaLabel: 'Add Trio to Bag',
  },
  {
    id: 'noir-trilogy',
    title: 'The Noir Trilogy',
    subtitle: 'Commanding Oud, Saffron & Spiced Leather',
    badge: '3 × 50ml Trilogy',
    image: '/static/images/noir_trilogy.png',
    description:
      'Our highest-impact evening and festive creations distilled for 12-hour+ longevity and unmistakable room presence.',
    perfumeNames: ['Aura Oud', 'Millioms', 'Twin Gold'],
    ctaLabel: 'Add Trilogy to Bag',
  },
  {
    id: 'warm-luxury-trio',
    title: 'The Warm Luxury Trio',
    subtitle: 'Resinous Amber, Saffron & Aged Sandalwood',
    badge: '3 × 50ml Collector Set',
    image: '/static/images/warm_luxury_trio.png',
    description:
      'Architectural woods and precious resins crafted for black-tie galas, winter evenings, and signature gifting.',
    perfumeNames: ['Aura Oud', 'Twin Gold', 'Signature'],
    ctaLabel: 'Add Set to Bag',
  },
];

export interface CuratedDuosSectionProps {
  perfumes: PerfumeResponse[];
  loading?: boolean;
}

export function CuratedDuosSection({
  perfumes,
  loading = false,
}: CuratedDuosSectionProps) {
  const { addMultipleItems } = useCart();

  const perfumeLookup = useMemo(() => {
    const map = new Map<string, PerfumeResponse>();
    for (const perfume of perfumes) {
      map.set(perfume.name.trim().toLowerCase(), perfume);
    }
    return map;
  }, [perfumes]);

  const resolvedSets = useMemo(() => {
    return CURATED_SETS.map((setItem) => {
      const bottles = setItem.perfumeNames
        .map((name) => perfumeLookup.get(name.toLowerCase()))
        .filter((item): item is PerfumeResponse => Boolean(item));

      const isComplete = bottles.length === setItem.perfumeNames.length;
      const outOfStockBottle = bottles.find((bottle) => bottle.stock_quantity <= 0);
      const exactTotalPkr = bottles.reduce(
        (sum, bottle) => sum + Number(bottle.price_pkr || 0),
        0
      );

      return {
        ...setItem,
        bottles,
        isComplete,
        outOfStockBottle,
        exactTotalPkr,
      };
    });
  }, [perfumeLookup]);

  const handleAddSet = (bottles: PerfumeResponse[]) => {
    if (bottles.length === 0) return;
    addMultipleItems(
      bottles.map((perfume) => ({
        product: {
          id: perfume.id,
          name: perfume.name,
          price: perfume.price_pkr,
          image: perfume.image_url,
          scent_group: perfume.scent_group,
          intensity: perfume.intensity,
          stock_quantity: perfume.stock_quantity,
        },
        qty: 1,
      })),
      true
    );
  };

  return (
    <section
      id="curated-duos"
      aria-labelledby="curated-duos-heading"
      className="border-b border-white/10 bg-obsidian-surface py-20 lg:py-24"
    >
      <div className="mx-auto max-w-container px-5 md:px-8 lg:px-20">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="eyebrow-label flex items-center gap-2 text-gold-primary">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Olfactory Layering &amp; Gifting</span>
            </p>
            <h2
              id="curated-duos-heading"
              className="section-heading mt-3 text-obsidian-text"
            >
              Curated Duos &amp; Discovery Trios
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-obsidian-muted sm:text-base">
              Harmonized multi-bottle pairings composed for effortless layering
              across seasons. Every set adds individual 50ml flacons at exact
              house pricing.
            </p>
          </div>
          <p className="text-xs uppercase tracking-[0.18em] text-obsidian-muted">
            Qualifies for Free Delivery above PKR 5,000
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
          {resolvedSets.map((setItem) => {
            const canPurchase =
              !loading &&
              setItem.isComplete &&
              !setItem.outOfStockBottle &&
              setItem.bottles.length > 0;

            return (
              <article
                key={setItem.id}
                className="group flex flex-col overflow-hidden border border-white/15 bg-obsidian-card transition-colors duration-300 hover:border-gold-primary/50 lg:grid lg:grid-cols-12"
              >
                {/* Visual Frame */}
                <div className="relative aspect-[4/3] overflow-hidden border-b border-white/10 bg-obsidian-bg lg:col-span-5 lg:aspect-auto lg:border-b-0 lg:border-r">
                  <img
                    src={setItem.image}
                    alt={`${setItem.title} — ${setItem.perfumeNames.join(', ')}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <span className="absolute left-3 top-3 rounded-pill border border-gold-primary/40 bg-obsidian-bg/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-primary backdrop-blur-sm">
                    {setItem.badge}
                  </span>
                </div>

                {/* Pairing Breakdown & CTA */}
                <div className="flex flex-col justify-between p-6 lg:col-span-7">
                  <div>
                    <p className="eyebrow-label text-obsidian-muted">
                      {setItem.subtitle}
                    </p>
                    <h3 className="mt-1.5 font-serif text-2xl font-normal text-obsidian-text">
                      {setItem.title}
                    </h3>
                    <p className="mt-2.5 text-xs leading-relaxed text-obsidian-muted sm:text-sm">
                      {setItem.description}
                    </p>

                    {/* Constituent Bottles Exact Breakdown */}
                    <div className="mt-5 border-t border-white/10 pt-4">
                      <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-primary">
                        Included 50ml Creations
                      </p>

                      {loading && perfumes.length === 0 ? (
                        <div className="space-y-2">
                          <div className="h-4 w-full animate-pulse bg-white/10" />
                          <div className="h-4 w-5/6 animate-pulse bg-white/10" />
                        </div>
                      ) : setItem.bottles.length > 0 ? (
                        <ul className="space-y-2">
                          {setItem.bottles.map((bottle) => (
                            <li
                              key={bottle.id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <Link
                                to={`/product/${bottle.id}`}
                                className="flex items-center gap-2 text-obsidian-text transition-colors hover:text-gold-primary"
                              >
                                <Sparkles
                                  className="h-3 w-3 text-gold-primary"
                                  aria-hidden="true"
                                />
                                <span className="font-medium">{bottle.name}</span>
                                <span className="text-[11px] text-obsidian-muted">
                                  ({bottle.scent_group})
                                </span>
                              </Link>
                              <span className="font-mono text-[11px] text-obsidian-muted">
                                {formatPKR(bottle.price_pkr)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-obsidian-muted">
                          {setItem.perfumeNames.join(' + ')}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Split Add Set CTA */}
                  <div className="mt-6 pt-2">
                    <button
                      type="button"
                      onClick={() => handleAddSet(setItem.bottles)}
                      disabled={!canPurchase}
                      className="flex w-full items-stretch border border-gold-primary/50 bg-obsidian-surface text-[11px] font-semibold uppercase tracking-[0.18em] text-obsidian-text transition-colors hover:bg-gold-primary hover:text-obsidian-bg disabled:cursor-not-allowed disabled:opacity-50 group/btn"
                    >
                      <span className="flex flex-1 items-center justify-center gap-2 px-4 py-3.5">
                        <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {loading && perfumes.length === 0
                            ? 'Loading Set...'
                            : setItem.outOfStockBottle
                              ? `${setItem.outOfStockBottle.name} Sold Out`
                              : !setItem.isComplete
                                ? 'Set Unavailable'
                                : setItem.ctaLabel}
                        </span>
                      </span>
                      <span className="flex items-center justify-center border-l border-gold-primary/35 px-4 py-3.5 font-mono text-xs group-hover/btn:border-obsidian-bg/25">
                        {setItem.exactTotalPkr > 0
                          ? formatPKR(setItem.exactTotalPkr)
                          : '—'}
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
