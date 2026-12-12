import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CollectionGridSection } from '@/components/storefront/CollectionGridSection';
import { CuratedDuosSection } from '@/components/storefront/CuratedDuosSection';
import { HeroSection } from '@/components/storefront/HeroSection';
import { QuizBannerSection } from '@/components/storefront/QuizBannerSection';
import { StorySection } from '@/components/storefront/StorySection';
import { TrackOrderSection } from '@/components/storefront/TrackOrderSection';
import { useCart } from '@/context/CartContext';
import { ApiError, fetchLayout, fetchPerfumes, safeUrl } from '@/lib/api';
import type { CmsComponentInstance, LayoutResponse, PerfumeResponse } from '@/types/api';

function findComponent(
  components: CmsComponentInstance[] | undefined,
  name: string
): CmsComponentInstance | undefined {
  return components?.find((comp) => comp.name.toUpperCase() === name.toUpperCase());
}

function normalizeBannerTarget(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return '/collections';
  }
  const safe = safeUrl(rawUrl, { allowHash: true, fallback: '/collections' });
  if (!safe || safe === '#collection' || safe === '/#collection') {
    return '/collections';
  }
  if (safe === '#quiz-section' || safe === '/#quiz-section') {
    return '/quiz';
  }
  return safe;
}

export function HomePage() {
  const { syncCatalogStock } = useCart();

  const [layout, setLayout] = useState<LayoutResponse | null>(null);
  const [perfumes, setPerfumes] = useState<PerfumeResponse[]>([]);
  const [perfumesLoading, setPerfumesLoading] = useState(true);
  const [perfumesError, setPerfumesError] = useState<string | null>(null);

  const loadStorefront = useCallback(async () => {
    setPerfumesLoading(true);
    setPerfumesError(null);

    const [layoutResult, perfumesResult] = await Promise.allSettled([
      fetchLayout('/'),
      fetchPerfumes({ limit: 50 }),
    ]);

    if (layoutResult.status === 'fulfilled' && layoutResult.value) {
      setLayout(layoutResult.value);
      const cmsTitle = layoutResult.value.page?.title?.trim();
      if (cmsTitle) {
        document.title = cmsTitle.toUpperCase().includes('SCENTICE')
          ? cmsTitle
          : `${cmsTitle} | SCENTICE`;
      }
    }

    if (perfumesResult.status === 'fulfilled') {
      setPerfumes(perfumesResult.value);
      syncCatalogStock(perfumesResult.value);
    } else {
      const reason = perfumesResult.reason;
      const message =
        reason instanceof ApiError
          ? reason.message
          : 'Unable to reach the fragrance catalog. Please check your connection.';
      setPerfumesError(message);
    }

    setPerfumesLoading(false);
  }, [syncCatalogStock]);

  useEffect(() => {
    void loadStorefront();
  }, [loadStorefront]);

  const heroComponent = useMemo(
    () => findComponent(layout?.components, 'HERO'),
    [layout]
  );
  const gridComponent = useMemo(
    () => findComponent(layout?.components, 'GRID'),
    [layout]
  );
  const quizComponent = useMemo(
    () => findComponent(layout?.components, 'QUIZ'),
    [layout]
  );
  const bannerComponent = useMemo(
    () => findComponent(layout?.components, 'BANNER'),
    [layout]
  );
  const storyComponent = useMemo(
    () => findComponent(layout?.components, 'STORY'),
    [layout]
  );
  const trackOrderComponent = useMemo(
    () => findComponent(layout?.components, 'TRACK_ORDER'),
    [layout]
  );

  const bannerImageUrl =
    safeUrl(
      typeof bannerComponent?.content?.image_url === 'string'
        ? bannerComponent.content.image_url
        : '/static/images/collection_lineup.png',
      { fallback: '/static/images/collection_lineup.png' }
    ) || '/static/images/collection_lineup.png';

  const bannerAlt =
    typeof bannerComponent?.content?.alt_text === 'string' &&
    bannerComponent.content.alt_text.trim()
      ? bannerComponent.content.alt_text.trim()
      : 'Complete Scentice 50ml perfume collection lineup';

  const bannerTarget = normalizeBannerTarget(bannerComponent?.content?.link_url);

  return (
    <div className="surface-obsidian min-h-screen bg-obsidian-bg text-obsidian-text">
      <HeroSection content={heroComponent?.content} />

      <CollectionGridSection
        content={gridComponent?.content}
        perfumes={perfumes}
        loading={perfumesLoading}
        error={perfumesError}
        onRetry={loadStorefront}
      />

      <CuratedDuosSection perfumes={perfumes} loading={perfumesLoading} />

      <QuizBannerSection content={quizComponent?.content} />

      {/* Editorial Collection Lineup Strip (CMS BANNER) */}
      <section
        aria-label="Scentice Complete Lineup Showcase"
        className="border-b border-white/10 bg-obsidian-bg py-12 lg:py-16"
      >
        <div className="mx-auto max-w-container px-5 md:px-8 lg:px-20">
          <Link
            to={bannerTarget}
            className="group relative block overflow-hidden border border-white/15 bg-obsidian-surface"
          >
            <div className="relative aspect-[21/9] min-h-[200px] w-full overflow-hidden">
              <img
                src={bannerImageUrl}
                alt={bannerAlt}
                loading="lazy"
                className="h-full w-full object-cover opacity-80 transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-obsidian-bg/90 via-obsidian-bg/55 to-transparent"
              />
              <div className="absolute inset-0 flex flex-col justify-end p-6 sm:justify-center sm:p-10 lg:p-14">
                <p className="eyebrow-label text-gold-primary">
                  Architectural Wardrobe
                </p>
                <h2 className="mt-2 font-serif text-2xl font-normal text-obsidian-text sm:text-4xl">
                  Explore All 8 Signature Editions
                </h2>
                <span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-primary transition-transform duration-300 group-hover:translate-x-1">
                  <span>Open Full Catalog</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </div>
          </Link>
        </div>
      </section>

      <StorySection content={storyComponent?.content} />

      <TrackOrderSection content={trackOrderComponent?.content} />
    </div>
  );
}

export default HomePage;
