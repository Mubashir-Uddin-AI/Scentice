import type { PerfumeResponse } from '@/types/api';

export interface PerfumeOlfactoryMetadata {
  subtitle: string;
  description: string;
  season: 'Winter Warm' | 'All Year Round' | 'Spring / Summer' | 'Autumn / Winter' | 'Summer Fresh';
  occasion: string;
  studioImage: string;
  lifestyleImage: string;
}

const GENERIC_SEEDED_SECONDARY = new Set([
  '/static/images/warm_luxury_trio.png',
  '/static/images/fresh_trio.png',
  '/static/images/floral_duo.png',
  '/static/images/gift_set.png',
]);

/**
 * Pure Scentice niche olfactory metadata for all 8 core house creations.
 * Zero third-party designer brand names.
 */
export const PERFUME_METADATA_BY_NAME: Record<string, PerfumeOlfactoryMetadata> = {
  'aura oud': {
    subtitle: 'Smoked Saffron & Agarwood Accord',
    description:
      'Aura Oud is an architectural study in rare dark agarwood, glowing saffron threads, and charred sandalwood. Opening with a luminous flash of golden spice and bergamot, it settles into velvet Damask rose before anchoring in resinous amber and obsidian woods.',
    season: 'Winter Warm',
    occasion: 'Evening Gala & Formal',
    studioImage: '/static/images/aura_oud_studio.png',
    lifestyleImage: '/static/images/aura_oud_lifestyle.png',
  },
  millions: {
    subtitle: 'Spiced Mandarin & Burnished Leather Accord',
    description:
      'Bold, theatrical, and unapologetically warm, Millions strikes with sun-ripened blood mandarin and crushed Ceylon cinnamon. A spiced rose and clove heart deepens into supple leather, ambergris, and smooth cashmeran that commands late-night rooms.',
    season: 'Autumn / Winter',
    occasion: 'Date Night & Celebrations',
    studioImage: '/static/images/millions_studio.png',
    lifestyleImage: '/static/images/millions_lifestyle.png',
  },
  sassy: {
    subtitle: 'Luminous Tuberose & Madagascar Vanilla Accord',
    description:
      'Sassy captures the poise of twilight white florals against sheer skin musk. Crisp orchard pear and jasmine sambac awaken into creamy tuberose and nocturnal orchid, leaving a soft yet persistent ribbon of vanilla bean and pale cedarwood.',
    season: 'Spring / Summer',
    occasion: 'Daily Elegance & Brunch',
    studioImage: '/static/images/sassy_studio.png',
    lifestyleImage: '/static/images/sassy_lifestyle.png',
  },
  flora: {
    subtitle: 'Dewy Bulgarian Rose & White Musk Accord',
    description:
      'An opulent botanical atrium distilled into 50ml glass. Flora unfolds with morning-picked Bulgarian rose petals and silk peony, blooming into jasmine and lily of the valley before resting upon warm benzoin, patchouli, and skin-soft musk.',
    season: 'Spring / Summer',
    occasion: 'Daytime & Garden Gatherings',
    studioImage: '/static/images/floral_duo.png',
    lifestyleImage: '/static/images/sensual_duo.png',
  },
  destination: {
    subtitle: 'Crisp Bergamot & Smoked Vetiver Accord',
    description:
      'Precision-blended for effortless composure from dawn briefings to evening flights. Zesty Calabrian bergamot, lemon peel, and cracked black pepper transition into aromatic cardamom and geranium, grounded by dry Haitian vetiver, tonka bean, and salted driftwood.',
    season: 'All Year Round',
    occasion: 'Executive & Office Wear',
    studioImage: '/static/images/fresh_trio.png',
    lifestyleImage: '/static/images/lifestyle_shot.png',
  },
  signature: {
    subtitle: 'Crisp Orchard Apple & Aged Sandalwood Accord',
    description:
      'Signature balances kinetic freshness with unmistakable authority. A chilled opening of green apple, crushed mint, and wild juniper berries deepens into rugged cedarwood and oakmoss, drying down to creamy sandalwood, smoky vetiver, and white amber.',
    season: 'All Year Round',
    occasion: 'Signature Daily & Executive',
    studioImage: '/static/images/warm_luxury_trio.png',
    lifestyleImage: '/static/images/collection_lineup.png',
  },
  'twin gold': {
    subtitle: 'Crystalline Ambergris & Royal Saffron Extrait',
    description:
      'Our highest-concentration Extrait de Parfum, aged for hypnotic density and trail. Luminous gold saffron and elemi resin wrap around sacred oud and crimson Damask rose, crystallizing into molten amber resin, labdanum, and radiant musk.',
    season: 'Winter Warm',
    occasion: 'Black-Tie & Festive Galas',
    studioImage: '/static/images/twin_gold_studio.png',
    lifestyleImage: '/static/images/twin_gold_lifestyle.png',
  },
  imagination: {
    subtitle: 'Mineral Sea Salt & Radiant Citrus Accord',
    description:
      'Engineered to cut cleanly through warm Pakistani summers with crystalline clarity. Sparkling lime, pink grapefruit, and Atlantic sea salt glide into wild lavender and a cool aquatic breeze, supported by mineral ambergris, white cedar, and blue musk.',
    season: 'Summer Fresh',
    occasion: 'Warm-Weather & Casual Outings',
    studioImage: '/static/images/imagination_studio.png',
    lifestyleImage: '/static/images/imagination_lifestyle.png',
  },
};

export const PERFUME_METADATA_BY_ID: Record<number, PerfumeOlfactoryMetadata> = {
  1: PERFUME_METADATA_BY_NAME['aura oud'],
  2: PERFUME_METADATA_BY_NAME['millions'],
  3: PERFUME_METADATA_BY_NAME['sassy'],
  4: PERFUME_METADATA_BY_NAME['flora'],
  5: PERFUME_METADATA_BY_NAME['destination'],
  6: PERFUME_METADATA_BY_NAME['signature'],
  7: PERFUME_METADATA_BY_NAME['twin gold'],
  8: PERFUME_METADATA_BY_NAME['imagination'],
};

function inferSeasonFromGroup(scentGroup: string): PerfumeOlfactoryMetadata['season'] {
  const normalized = scentGroup.toLowerCase();
  if (normalized === 'citrus') return 'Summer Fresh';
  if (normalized === 'floral') return 'Spring / Summer';
  if (normalized === 'spicy') return 'Autumn / Winter';
  if (normalized === 'woody') return 'Winter Warm';
  return 'All Year Round';
}

export function getPerfumeMetadata(
  perfume: Pick<
    PerfumeResponse,
    'id' | 'name' | 'scent_group' | 'top_note' | 'heart_note' | 'base_note' | 'image_url_2' | 'image_url_3'
  >
): PerfumeOlfactoryMetadata {
  const normalizedName = perfume.name.trim().toLowerCase();
  const byName =
    normalizedName === 'millioms'
      ? PERFUME_METADATA_BY_NAME['millions']
      : PERFUME_METADATA_BY_NAME[normalizedName];
  if (byName) return byName;

  const byId = PERFUME_METADATA_BY_ID[perfume.id];
  if (byId) return byId;

  const primaryTop = perfume.top_note.split(',')[0]?.trim() || perfume.top_note;
  const primaryBase = perfume.base_note.split(',')[0]?.trim() || perfume.base_note;

  return {
    subtitle: `${primaryTop} & ${primaryBase} Accord`,
    description: `An original Scentice ${perfume.scent_group.toLowerCase()} composition opening with ${perfume.top_note}, unfolding into a heart of ${perfume.heart_note}, and settling on ${perfume.base_note}.`,
    season: inferSeasonFromGroup(perfume.scent_group),
    occasion: 'Signature Wear',
    studioImage: perfume.image_url_2 || '/static/images/warm_luxury_trio.png',
    lifestyleImage: perfume.image_url_3 || '/static/images/gift_set.png',
  };
}

/**
 * Returns the secondary hover image for ProductCard, preferring authentic
 * per-fragrance _studio.png angles over generic group fallbacks.
 */
export function getHoverImageUrl(perfume: PerfumeResponse): string {
  const meta = getPerfumeMetadata(perfume);
  if (
    perfume.image_url_2 &&
    !GENERIC_SEEDED_SECONDARY.has(perfume.image_url_2) &&
    perfume.image_url_2 !== perfume.image_url
  ) {
    return perfume.image_url_2;
  }
  if (meta.studioImage && meta.studioImage !== perfume.image_url) {
    return meta.studioImage;
  }
  return perfume.image_url_2 || perfume.image_url;
}

/**
 * Returns up to 3 distinct gallery images for Product Detail view.
 */
export function getPerfumeGalleryImages(perfume: PerfumeResponse): string[] {
  const meta = getPerfumeMetadata(perfume);
  const candidates = [
    perfume.image_url,
    perfume.image_url_2 && !GENERIC_SEEDED_SECONDARY.has(perfume.image_url_2)
      ? perfume.image_url_2
      : meta.studioImage,
    perfume.image_url_3 && !GENERIC_SEEDED_SECONDARY.has(perfume.image_url_3)
      ? perfume.image_url_3
      : meta.lifestyleImage,
    perfume.image_url_2,
    perfume.image_url_3,
  ].filter((url): url is string => Boolean(url && url.trim()));

  return Array.from(new Set(candidates)).slice(0, 3);
}

export function getLongevityDescriptor(rating: number): string {
  if (rating >= 9) return 'Beast Mode (12h+)';
  if (rating >= 7) return 'Long Lasting (8–12h)';
  if (rating >= 5) return 'Moderate (4–8h)';
  return 'Intimate (2–4h)';
}

export function getSillageDescriptor(rating: number): string {
  if (rating >= 9) return 'Heavy Projection';
  if (rating >= 7) return 'Strong Sillage';
  if (rating >= 5) return 'Moderate Trail';
  return 'Soft / Intimate';
}

export const STATIC_IMAGE_ASSETS: ReadonlyArray<{ label: string; url: string }> = [
  { label: 'Aura Oud — Primary', url: '/static/images/aura_oud.png' },
  { label: 'Aura Oud — Studio', url: '/static/images/aura_oud_studio.png' },
  { label: 'Aura Oud — Lifestyle', url: '/static/images/aura_oud_lifestyle.png' },
  { label: 'Millions — Primary', url: '/static/images/millions.png' },
  { label: 'Millions — Studio', url: '/static/images/millions_studio.png' },
  { label: 'Millions — Lifestyle', url: '/static/images/millions_lifestyle.png' },
  { label: 'Sassy — Primary', url: '/static/images/sassy.png' },
  { label: 'Sassy — Studio', url: '/static/images/sassy_studio.png' },
  { label: 'Sassy — Lifestyle', url: '/static/images/sassy_lifestyle.png' },
  { label: 'Flora — Primary', url: '/static/images/flora.png' },
  { label: 'Destination — Primary', url: '/static/images/destination.png' },
  { label: 'Signature — Primary', url: '/static/images/signature.png' },
  { label: 'Twin Gold — Primary', url: '/static/images/twin_gold.png' },
  { label: 'Twin Gold — Studio', url: '/static/images/twin_gold_studio.png' },
  { label: 'Twin Gold — Lifestyle', url: '/static/images/twin_gold_lifestyle.png' },
  { label: 'Imagination — Primary', url: '/static/images/imagination.png' },
  { label: 'Imagination — Studio', url: '/static/images/imagination_studio.png' },
  { label: 'Imagination — Lifestyle', url: '/static/images/imagination_lifestyle.png' },
  { label: 'Floral Duo', url: '/static/images/floral_duo.png' },
  { label: 'Fresh Duo', url: '/static/images/fresh_duo.png' },
  { label: 'Fresh Trio', url: '/static/images/fresh_trio.png' },
  { label: 'Sensual Duo', url: '/static/images/sensual_duo.png' },
  { label: 'Noir Trilogy', url: '/static/images/noir_trilogy.png' },
  { label: 'Warm Luxury Trio', url: '/static/images/warm_luxury_trio.png' },
  { label: 'Gift Set', url: '/static/images/gift_set.png' },
  { label: 'Collection Lineup', url: '/static/images/collection_lineup.png' },
  { label: 'Hero Banner', url: '/static/images/hero_banner.png' },
  { label: 'Expanded Hero Banner', url: '/static/images/expanded_hero_banner.png' },
  { label: 'Festive Banner', url: '/static/images/festive_banner.png' },
  { label: 'Scent Quiz Backdrop', url: '/static/images/scent_quiz_bg.png' },
  { label: 'Packaging Stack', url: '/static/images/packaging_stack.png' },
  { label: 'Lifestyle Shot', url: '/static/images/lifestyle_shot.png' },
];
