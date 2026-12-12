import {
  getLongevityDescriptor,
  getPerfumeMetadata,
  getSillageDescriptor,
  type PerfumeOlfactoryMetadata,
} from '@/lib/metadata';
import type { PerfumeResponse } from '@/types/api';

export type QuizOccasion = 'casual' | 'office' | 'evening' | 'festive';
export type QuizMood = 'fresh' | 'floral' | 'spicy' | 'woody';
export type QuizSeason = 'summer' | 'spring' | 'winter' | 'all_year';
export type QuizProjection = 'intimate' | 'balanced' | 'commanding';

export type QuizStepKey = 'occasion' | 'mood' | 'season' | 'projection';

export interface QuizAnswers {
  occasion: QuizOccasion;
  mood: QuizMood;
  season: QuizSeason;
  projection: QuizProjection;
}

export type PartialQuizAnswers = Partial<QuizAnswers>;

export interface QuizOption<T extends string = string> {
  value: T;
  title: string;
  eyebrow: string;
  subtitle: string;
  noteHint: string;
}

export interface QuizStepConfig<K extends QuizStepKey = QuizStepKey> {
  id: K;
  stepNumber: 1 | 2 | 3 | 4;
  categoryLabel: string;
  eyebrow: string;
  question: string;
  description: string;
  options: ReadonlyArray<QuizOption<QuizAnswers[K]>>;
}

export interface QuizScoredMatch {
  perfume: PerfumeResponse;
  metadata: PerfumeOlfactoryMetadata;
  score: number;
  matchPercentage: number;
  reasons: string[];
  roleLabel: string;
}

export interface QuizProfileSummary {
  archetypeTitle: string;
  archetypeSubtitle: string;
  description: string;
  tags: string[];
}

export interface QuizRecommendationResult {
  primary: QuizScoredMatch;
  complementary: QuizScoredMatch[];
  profileSummary: QuizProfileSummary;
}

export const QUIZ_STEPS: ReadonlyArray<QuizStepConfig> = [
  {
    id: 'occasion',
    stepNumber: 1,
    categoryLabel: 'Occasion',
    eyebrow: 'Diagnostic 01 / 04',
    question: 'Where will your fragrance speak first?',
    description:
      'Choose the setting your signature scent should anchor, from sunlit daytime ease to candlelit galas.',
    options: [
      {
        value: 'casual',
        title: 'Daily & Brunch',
        eyebrow: 'Effortless Ease',
        subtitle:
          'Sunlit mornings, coastal cafés, and relaxed city rituals with clean sophistication.',
        noteHint: 'Crisp citrus, luminous blooms & sheer white woods',
      },
      {
        value: 'office',
        title: 'Executive / Office',
        eyebrow: 'Composed Authority',
        subtitle:
          'Tailored daytime presence calibrated for boardrooms, client briefings, and focus.',
        noteHint: 'Calabrian bergamot, cardamom, vetiver & refined cedar',
      },
      {
        value: 'evening',
        title: 'Evening Gala & Dates',
        eyebrow: 'After-Hours Allure',
        subtitle:
          'Velvet warmth and magnetic sillage crafted for twilight dinners and intimate rooms.',
        noteHint: 'Spiced mandarin, Damask rose, burnished leather & oud',
      },
      {
        value: 'festive',
        title: 'Festive & Formal',
        eyebrow: 'Ceremonial Presence',
        subtitle:
          'Grand receptions, Eid gatherings, and black-tie evenings that demand royal depth.',
        noteHint: 'Gold saffron, sacred agarwood, amber resin & musk',
      },
    ],
  },
  {
    id: 'mood',
    stepNumber: 2,
    categoryLabel: 'Olfactory Mood',
    eyebrow: 'Diagnostic 02 / 04',
    question: 'Which olfactory family draws you in?',
    description:
      'Select the core accord architecture that resonates most deeply with your personal character.',
    options: [
      {
        value: 'fresh',
        title: 'Fresh Citrus & Marine',
        eyebrow: 'Crisp & Crystalline',
        subtitle:
          'Sparkling lime, Calabrian bergamot, Atlantic sea salt, and invigorating coastal breeze.',
        noteHint: 'Citrus • Aquatic • Vetiver',
      },
      {
        value: 'floral',
        title: 'Luminous Florals & Rose',
        eyebrow: 'Petals & Silk',
        subtitle:
          'Morning-picked Bulgarian rose, nocturnal tuberose, jasmine sambac, and warm skin musk.',
        noteHint: 'Floral • Velvet • Vanilla Musk',
      },
      {
        value: 'spicy',
        title: 'Warm Spices & Leather',
        eyebrow: 'Bold & Theatrical',
        subtitle:
          'Glowing saffron threads, crushed Ceylon cinnamon, clove, and supple burnished leather.',
        noteHint: 'Spicy • Amber • Leather',
      },
      {
        value: 'woody',
        title: 'Deep Oud & Woods',
        eyebrow: 'Architectural Depth',
        subtitle:
          'Smoked agarwood, aged sandalwood, oakmoss, and dark resinous obsidian woods.',
        noteHint: 'Woody • Agarwood • Sandalwood',
      },
    ],
  },
  {
    id: 'season',
    stepNumber: 3,
    categoryLabel: 'Climate & Season',
    eyebrow: 'Diagnostic 03 / 04',
    question: 'Which Pakistani climate must it command?',
    description:
      'Temperature and humidity reshape how top notes lift and base resins project on skin.',
    options: [
      {
        value: 'summer',
        title: 'Summer Heat — Lahore & Karachi',
        eyebrow: 'High Heat & Humidity',
        subtitle:
          'High-clarity accords engineered to slice cleanly through 40°C sun and coastal warmth.',
        noteHint: 'Sea salt, zesty citrus & mineral freshness',
      },
      {
        value: 'spring',
        title: 'Mild Transition — Spring & Autumn',
        eyebrow: 'Temperate Breeze',
        subtitle:
          'Radiant petals and supple woods calibrated for golden afternoons and pleasant nights.',
        noteHint: 'Dewey rose, tuberose & crisp cedar',
      },
      {
        value: 'winter',
        title: 'Winter Evenings',
        eyebrow: 'Deep Thermal Richness',
        subtitle:
          'Dense saffron, resinous amber, and dark oud that bloom luxuriously in crisp winter air.',
        noteHint: 'Ambergris, labdanum, spice & agarwood',
      },
      {
        value: 'all_year',
        title: 'Year-Round Signature',
        eyebrow: 'Four-Season Versatility',
        subtitle:
          'Balanced composition that transitions effortlessly from air-conditioned offices to dusk.',
        noteHint: 'Adaptive woods, citrus & balanced musk',
      },
    ],
  },
  {
    id: 'projection',
    stepNumber: 4,
    categoryLabel: 'Projection & Intensity',
    eyebrow: 'Diagnostic 04 / 04',
    question: 'How far should your sillage travel?',
    description:
      'Define the trail, concentration density, and staying power expected from your 50ml flacon.',
    options: [
      {
        value: 'intimate',
        title: 'Intimate & Subtle',
        eyebrow: 'Close Skin Aura',
        subtitle:
          'A composed personal veil discovered only within an arm’s embrace—effortless and refined.',
        noteHint: 'Soft-to-moderate projection • Refined dry-down',
      },
      {
        value: 'balanced',
        title: 'Balanced Trail — EDP',
        eyebrow: 'Signature Aura',
        subtitle:
          'Distinctive Eau de Parfum presence that trails gracefully for 8 to 12 hours without overwhelming.',
        noteHint: 'Eau de Parfum • Strong balanced sillage',
      },
      {
        value: 'commanding',
        title: 'Commanding Room-Filler — Extrait',
        eyebrow: 'Unforgettable Wake',
        subtitle:
          'Maximum-density Extrait and beast-mode blends that announce your arrival and linger past midnight.',
        noteHint: 'Extrait de Parfum • 9–10/10 longevity',
      },
    ],
  },
];

const MOOD_SCENT_GROUP: Record<QuizMood, string> = {
  fresh: 'citrus',
  floral: 'floral',
  spicy: 'spicy',
  woody: 'woody',
};

const MOOD_ADJACENT_GROUP: Record<QuizMood, Record<string, number>> = {
  fresh: { floral: 11, woody: 9, spicy: 3 },
  floral: { citrus: 11, spicy: 10, woody: 5 },
  spicy: { woody: 14, floral: 8, citrus: 4 },
  woody: { spicy: 14, citrus: 6, floral: 5 },
};

const MOOD_KEYWORDS: Record<QuizMood, string[]> = {
  fresh: ['bergamot', 'lime', 'grapefruit', 'lemon', 'sea salt', 'aquatic', 'mint', 'lavender', 'vetiver'],
  floral: ['rose', 'jasmine', 'tuberose', 'peony', 'orchid', 'lily', 'vanilla', 'musk'],
  spicy: ['saffron', 'cinnamon', 'clove', 'black pepper', 'cardamom', 'leather', 'amber', 'labdanum'],
  woody: ['oud', 'agarwood', 'sandalwood', 'cedar', 'oakmoss', 'vetiver', 'driftwood', 'patchouli'],
};

const MOOD_LABELS: Record<QuizMood, string> = {
  fresh: 'Fresh Citrus & Marine',
  floral: 'Luminous Florals & Rose',
  spicy: 'Warm Spices & Leather',
  woody: 'Deep Oud & Woods',
};

const OCCASION_LABELS: Record<QuizOccasion, string> = {
  casual: 'Daily & Brunch',
  office: 'Executive / Office',
  evening: 'Evening Gala & Dates',
  festive: 'Festive & Formal',
};

const SEASON_LABELS: Record<QuizSeason, string> = {
  summer: 'Summer Heat — Lahore & Karachi',
  spring: 'Spring & Autumn Transition',
  winter: 'Winter Evenings',
  all_year: 'Year-Round Signature',
};

const PROJECTION_LABELS: Record<QuizProjection, string> = {
  intimate: 'Intimate & Subtle',
  balanced: 'Balanced Trail (EDP)',
  commanding: 'Commanding Extrait',
};

const THEORETICAL_MAX_SCORE = 114;

interface EvaluatedCandidate {
  perfume: PerfumeResponse;
  metadata: PerfumeOlfactoryMetadata;
  fitScore: number;
  rankingScore: number;
  reasons: string[];
}

function combinedNotesText(perfume: PerfumeResponse): string {
  return `${perfume.top_note} ${perfume.heart_note} ${perfume.base_note}`.toLowerCase();
}

function countKeywordHits(text: string, keywords: string[]): number {
  let hits = 0;
  for (const kw of keywords) {
    if (text.includes(kw)) {
      hits += 1;
    }
  }
  return hits;
}

function isExtraitConcentration(intensity: string): boolean {
  return intensity.toLowerCase().includes('extrait');
}

function scoreMood(
  perfume: PerfumeResponse,
  mood: QuizMood
): { points: number; reason: string | null } {
  const group = perfume.scent_group.trim().toLowerCase();
  const targetGroup = MOOD_SCENT_GROUP[mood];
  const notes = combinedNotesText(perfume);
  const noteHits = countKeywordHits(notes, MOOD_KEYWORDS[mood]);
  const noteBonus = Math.min(6, noteHits * 2);

  if (group === targetGroup) {
    return {
      points: 38 + noteBonus,
      reason: `Matches your ${MOOD_LABELS[mood]} mood`,
    };
  }

  const adjacentPoints = MOOD_ADJACENT_GROUP[mood][group] ?? 0;
  const total = adjacentPoints + noteBonus;
  if (noteHits >= 2) {
    return {
      points: total,
      reason: `Shares ${MOOD_LABELS[mood].toLowerCase()} accents in its dry-down`,
    };
  }
  return { points: total, reason: null };
}

function scoreSeason(
  perfume: PerfumeResponse,
  metadata: PerfumeOlfactoryMetadata,
  season: QuizSeason
): { points: number; reason: string | null } {
  const metaSeason = metadata.season;
  const group = perfume.scent_group.trim().toLowerCase();

  switch (season) {
    case 'summer': {
      if (metaSeason === 'Summer Fresh') {
        return { points: 24, reason: 'Engineered for Lahore & Karachi summer heat' };
      }
      if (metaSeason === 'All Year Round') {
        return { points: 16, reason: 'Crisp structure holds cleanly in warm weather' };
      }
      if (metaSeason === 'Spring / Summer') {
        return { points: 16, reason: 'Luminous profile suited for warm daytime air' };
      }
      if (group === 'citrus') {
        return { points: 18, reason: 'Refreshing citrus lift built for high heat' };
      }
      return { points: 0, reason: null };
    }
    case 'spring': {
      if (metaSeason === 'Spring / Summer') {
        return { points: 24, reason: 'Tailored for Spring & Autumn transition days' };
      }
      if (metaSeason === 'All Year Round') {
        return { points: 18, reason: 'Adaptable character for temperate weather' };
      }
      if (metaSeason === 'Autumn / Winter' || metaSeason === 'Summer Fresh') {
        return { points: 12, reason: null };
      }
      return { points: 4, reason: null };
    }
    case 'winter': {
      if (metaSeason === 'Winter Warm') {
        return { points: 24, reason: 'Built for crisp Winter Evenings' };
      }
      if (metaSeason === 'Autumn / Winter') {
        return { points: 22, reason: 'Warm resinous trail suited for cooler evenings' };
      }
      if (metaSeason === 'All Year Round') {
        return { points: 10, reason: null };
      }
      return { points: 2, reason: null };
    }
    case 'all_year': {
      if (metaSeason === 'All Year Round') {
        return { points: 24, reason: 'Versatile Year-Round Signature across climates' };
      }
      if (metaSeason === 'Spring / Summer' || metaSeason === 'Autumn / Winter') {
        return { points: 14, reason: 'Balances cleanly across shifting seasons' };
      }
      return { points: 8, reason: null };
    }
  }
}

function scoreOccasion(
  perfume: PerfumeResponse,
  metadata: PerfumeOlfactoryMetadata,
  occasion: QuizOccasion
): { points: number; reason: string | null } {
  const occText = metadata.occasion.toLowerCase();
  const group = perfume.scent_group.trim().toLowerCase();
  const extrait = isExtraitConcentration(perfume.intensity);

  switch (occasion) {
    case 'casual': {
      if (
        occText.includes('daily') ||
        occText.includes('brunch') ||
        occText.includes('casual') ||
        occText.includes('daytime') ||
        occText.includes('garden')
      ) {
        return {
          points: occText.includes('daily') || occText.includes('brunch') || occText.includes('casual') ? 22 : 20,
          reason: 'Curated for Daily & Brunch elegance',
        };
      }
      if (group === 'citrus' || group === 'floral') {
        return { points: 10, reason: 'Effortless daytime character' };
      }
      return { points: 3, reason: null };
    }
    case 'office': {
      if (occText.includes('executive') || occText.includes('office')) {
        return {
          points: 24,
          reason: 'Crafted for Executive & Office composure',
        };
      }
      if (occText.includes('daily') || occText.includes('signature')) {
        return { points: 15, reason: 'Polished daytime trail for professional settings' };
      }
      if (group === 'citrus') {
        return { points: 12, reason: 'Crisp, distraction-free citrus composure' };
      }
      // Ultra-heavy sillage without an executive profile scores conservatively for office
      return { points: perfume.sillage_rating >= 9 ? 1 : 5, reason: null };
    }
    case 'evening': {
      if (occText.includes('date') || occText.includes('evening') || occText.includes('gala')) {
        return {
          points: 22,
          reason: 'Composed for Evening Gala & Date Nights',
        };
      }
      if (occText.includes('festive') || occText.includes('black-tie') || occText.includes('celebration')) {
        return { points: 16, reason: 'Luminous after-hours projection' };
      }
      if (group === 'spicy' || group === 'woody') {
        return { points: 10, reason: null };
      }
      return { points: 4, reason: null };
    }
    case 'festive': {
      if (occText.includes('festive') || occText.includes('black-tie')) {
        return {
          points: 22 + (extrait ? 4 : 0),
          reason: 'Grand ceremonial presence for Festive & Formal occasions',
        };
      }
      if (occText.includes('formal') || occText.includes('gala') || occText.includes('celebration')) {
        return {
          points: 20 + (extrait ? 4 : 0),
          reason: 'Statement trail suited to formal celebrations',
        };
      }
      if (group === 'spicy' || group === 'woody') {
        return { points: 10, reason: null };
      }
      return { points: 4, reason: null };
    }
  }
}

function scoreProjection(
  perfume: PerfumeResponse,
  projection: QuizProjection
): { points: number; reason: string | null } {
  const extrait = isExtraitConcentration(perfume.intensity);
  const lon = perfume.longevity_rating;
  const sil = perfume.sillage_rating;

  switch (projection) {
    case 'intimate': {
      let points = 0;
      if (sil <= 7) points += 15;
      else if (sil === 8) points += 7;

      if (lon <= 7) points += 6;
      else if (lon === 8) points += 4;
      else points += 1;

      if (!extrait) points += 3;

      return {
        points,
        reason:
          sil <= 7
            ? `Refined ${sil}/10 sillage for an intimate personal aura`
            : `Balanced ${lon}/10 lasting skin trail`,
      };
    }
    case 'balanced': {
      let points = !extrait ? 10 : 3;
      if (sil >= 7 && sil <= 8) points += 8;
      else if (sil === 9) points += 4;

      if (lon >= 7 && lon <= 9) points += 6;
      else points += 2;

      return {
        points,
        reason: `Balanced Eau de Parfum trail (${lon}/10 longevity)`,
      };
    }
    case 'commanding': {
      let points = extrait ? 12 : 4;
      if (lon >= 10) points += 8;
      else if (lon === 9) points += 7;
      else if (lon === 8) points += 4;

      if (sil >= 9) points += 7;
      else if (sil === 8) points += 5;

      if (extrait) {
        return {
          points,
          reason: `Extrait-grade ${lon}/10 longevity & commanding trail`,
        };
      }
      if (lon >= 9) {
        return {
          points,
          reason: `Beast-mode ${lon}/10 longevity with ${sil}/10 sillage`,
        };
      }
      return {
        points,
        reason: `Strong ${sil}/10 sillage projection`,
      };
    }
  }
}

function evaluatePerfume(
  perfume: PerfumeResponse,
  answers: QuizAnswers
): EvaluatedCandidate {
  const metadata = getPerfumeMetadata(perfume);

  const moodEval = scoreMood(perfume, answers.mood);
  const seasonEval = scoreSeason(perfume, metadata, answers.season);
  const occasionEval = scoreOccasion(perfume, metadata, answers.occasion);
  const projectionEval = scoreProjection(perfume, answers.projection);

  const fitScore =
    moodEval.points +
    seasonEval.points +
    occasionEval.points +
    projectionEval.points;

  // Prefer in-stock items on close/tied matches without overwhelming a genuine scent mismatch
  const stockAdjustment = perfume.stock_quantity > 0 ? 3 : -3;
  const rankingScore = fitScore + stockAdjustment;

  const rawReasons = [
    moodEval.reason,
    seasonEval.reason,
    occasionEval.reason,
    projectionEval.reason,
  ].filter((r): r is string => Boolean(r));

  if (rawReasons.length < 3) {
    rawReasons.push(
      `${getLongevityDescriptor(perfume.longevity_rating)} • ${getSillageDescriptor(perfume.sillage_rating)}`
    );
  }

  const reasons = Array.from(new Set(rawReasons)).slice(0, 4);

  return {
    perfume,
    metadata,
    fitScore,
    rankingScore,
    reasons,
  };
}

function compareCandidates(a: EvaluatedCandidate, b: EvaluatedCandidate): number {
  if (b.rankingScore !== a.rankingScore) {
    return b.rankingScore - a.rankingScore;
  }
  const aInStock = a.perfume.stock_quantity > 0 ? 1 : 0;
  const bInStock = b.perfume.stock_quantity > 0 ? 1 : 0;
  if (bInStock !== aInStock) {
    return bInStock - aInStock;
  }
  const aPerf = a.perfume.longevity_rating + a.perfume.sillage_rating;
  const bPerf = b.perfume.longevity_rating + b.perfume.sillage_rating;
  if (bPerf !== aPerf) {
    return bPerf - aPerf;
  }
  const aRating = Number(a.perfume.average_rating ?? 0);
  const bRating = Number(b.perfume.average_rating ?? 0);
  if (bRating !== aRating) {
    return bRating - aRating;
  }
  if (b.perfume.stock_quantity !== a.perfume.stock_quantity) {
    return b.perfume.stock_quantity - a.perfume.stock_quantity;
  }
  return a.perfume.id - b.perfume.id;
}

function toMatchPercentage(fitScore: number, floor = 68, ceiling = 99): number {
  const ratio = Math.max(0, Math.min(1, fitScore / THEORETICAL_MAX_SCORE));
  const scaled = Math.round(62 + ratio * 37);
  return Math.max(floor, Math.min(ceiling, scaled));
}

function isEveningOrWinterProfile(candidate: EvaluatedCandidate): boolean {
  const season = candidate.metadata.season;
  const occasion = candidate.metadata.occasion.toLowerCase();
  return (
    season === 'Winter Warm' ||
    season === 'Autumn / Winter' ||
    occasion.includes('evening') ||
    occasion.includes('gala') ||
    occasion.includes('date') ||
    occasion.includes('festive') ||
    occasion.includes('black-tie')
  );
}

function isDaytimeOrBrightProfile(candidate: EvaluatedCandidate): boolean {
  const season = candidate.metadata.season;
  const group = candidate.perfume.scent_group.trim().toLowerCase();
  const occasion = candidate.metadata.occasion.toLowerCase();
  return (
    season === 'Summer Fresh' ||
    season === 'Spring / Summer' ||
    group === 'citrus' ||
    group === 'floral' ||
    occasion.includes('daily') ||
    occasion.includes('office')
  );
}

function buildComplementaryPair(
  primary: EvaluatedCandidate,
  remaining: EvaluatedCandidate[]
): QuizScoredMatch[] {
  if (remaining.length === 0) return [];

  // Companion 1: Best-scoring wardrobe runner-up (preferring in-stock and subtle scent variation if close)
  const sortedForCompanionOne = [...remaining].sort((a, b) => {
    const aStock = a.perfume.stock_quantity > 0 ? 6 : -12;
    const bStock = b.perfume.stock_quantity > 0 ? 6 : -12;
    const aDiversity = a.perfume.scent_group !== primary.perfume.scent_group ? 4 : 0;
    const bDiversity = b.perfume.scent_group !== primary.perfume.scent_group ? 4 : 0;
    const diff = b.fitScore + bStock + bDiversity - (a.fitScore + aStock + aDiversity);
    if (diff !== 0) return diff;
    return compareCandidates(a, b);
  });

  const companionOne = sortedForCompanionOne[0];
  const companionOneRole =
    companionOne.perfume.scent_group === primary.perfume.scent_group
      ? 'Closely Aligned Alternative'
      : 'Layering Companion';

  const companionOneReasons = [
    companionOne.perfume.scent_group === primary.perfume.scent_group
      ? `Shares your ${primary.perfume.scent_group} signature with a distinct ${companionOne.perfume.top_note.split(',')[0]?.trim() || 'olfactory'} opening`
      : `Complements ${primary.perfume.name} with ${companionOne.perfume.scent_group} depth for effortless rotation`,
    ...companionOne.reasons.slice(0, 2),
  ];

  const results: QuizScoredMatch[] = [
    {
      perfume: companionOne.perfume,
      metadata: companionOne.metadata,
      score: companionOne.fitScore,
      matchPercentage: toMatchPercentage(companionOne.fitScore, 72, 95),
      reasons: Array.from(new Set(companionOneReasons)).slice(0, 3),
      roleLabel: companionOneRole,
    },
  ];

  // Companion 2: Contrasting occasion/climate counterpart (Daytime vs Evening balance)
  const rest = remaining.filter((item) => item.perfume.id !== companionOne.perfume.id);
  if (rest.length === 0) return results;

  const primaryIsEvening = isEveningOrWinterProfile(primary);
  const sortedForContrast = [...rest].sort((a, b) => {
    const aContrast = primaryIsEvening
      ? isDaytimeOrBrightProfile(a) && !isEveningOrWinterProfile(a)
        ? 30
        : 0
      : isEveningOrWinterProfile(a)
        ? 30
        : 0;
    const bContrast = primaryIsEvening
      ? isDaytimeOrBrightProfile(b) && !isEveningOrWinterProfile(b)
        ? 30
        : 0
      : isEveningOrWinterProfile(b)
        ? 30
        : 0;
    const aStock = a.perfume.stock_quantity > 0 ? 8 : -15;
    const bStock = b.perfume.stock_quantity > 0 ? 8 : -15;
    const aDistinctGroup =
      a.perfume.scent_group !== primary.perfume.scent_group &&
      a.perfume.scent_group !== companionOne.perfume.scent_group
        ? 8
        : 0;
    const bDistinctGroup =
      b.perfume.scent_group !== primary.perfume.scent_group &&
      b.perfume.scent_group !== companionOne.perfume.scent_group
        ? 8
        : 0;

    const aScore = a.fitScore * 0.55 + aContrast + aStock + aDistinctGroup;
    const bScore = b.fitScore * 0.55 + bContrast + bStock + bDistinctGroup;
    if (bScore !== aScore) return bScore - aScore;
    return compareCandidates(a, b);
  });

  const companionTwo = sortedForContrast[0];
  const isContrastPair = primaryIsEvening
    ? isDaytimeOrBrightProfile(companionTwo) && !isEveningOrWinterProfile(companionTwo)
    : isEveningOrWinterProfile(companionTwo);
  const companionTwoRole = isContrastPair
    ? primaryIsEvening
      ? 'Daytime Contrast'
      : 'Evening Counterpart'
    : 'Wardrobe Rotation';

  const contrastReason = isContrastPair
    ? primaryIsEvening
      ? `Crisp ${companionTwo.perfume.scent_group.toLowerCase()} daytime balance to offset heavier evening accords`
      : `Rich ${companionTwo.perfume.scent_group.toLowerCase()} evening counterpart for cooler nights and formal galas`
    : `Versatile ${companionTwo.metadata.season} companion for your collection`;

  const companionTwoReasons = Array.from(
    new Set([
      contrastReason,
      `${companionTwo.perfume.longevity_rating}/10 longevity • ${companionTwo.metadata.occasion}`,
      ...companionTwo.reasons.slice(0, 1),
    ])
  ).slice(0, 3);

  results.push({
    perfume: companionTwo.perfume,
    metadata: companionTwo.metadata,
    score: companionTwo.fitScore,
    matchPercentage: toMatchPercentage(companionTwo.fitScore, 68, 91),
    reasons: companionTwoReasons,
    roleLabel: companionTwoRole,
  });

  return results;
}

function buildProfileSummary(answers: QuizAnswers): QuizProfileSummary {
  const archetypeByMood: Record<QuizMood, { title: string; subtitle: string }> = {
    fresh: {
      title: 'Crystalline Horizon',
      subtitle: 'Crisp Citrus & Mineral Clarity',
    },
    floral: {
      title: 'Velvet Atrium',
      subtitle: 'Luminous Petals & Skin-Soft Musk',
    },
    spicy: {
      title: 'Gilded Ember',
      subtitle: 'Glowing Saffron & Burnished Leather',
    },
    woody: {
      title: 'Obsidian Sovereign',
      subtitle: 'Smoked Agarwood & Architectural Woods',
    },
  };

  const base = archetypeByMood[answers.mood];
  const tags = [
    OCCASION_LABELS[answers.occasion],
    MOOD_LABELS[answers.mood],
    SEASON_LABELS[answers.season],
    PROJECTION_LABELS[answers.projection],
  ];

  const description = `Calibrated for ${OCCASION_LABELS[answers.occasion].toLowerCase()} in ${SEASON_LABELS[answers.season].toLowerCase()}, favoring ${MOOD_LABELS[answers.mood].toLowerCase()} with ${PROJECTION_LABELS[answers.projection].toLowerCase()} presence.`;

  return {
    archetypeTitle: base.title,
    archetypeSubtitle: base.subtitle,
    description,
    tags,
  };
}

/**
 * Pure weighted olfactory recommendation engine over Scentice catalog perfumes.
 * Returns Primary Signature Match + up to 2 Complementary Recommendations + human-readable match reasons.
 */
export function recommendPerfumes(
  perfumes: PerfumeResponse[],
  answers: QuizAnswers
): QuizRecommendationResult | null {
  if (!Array.isArray(perfumes) || perfumes.length === 0) {
    return null;
  }

  const evaluated = perfumes
    .map((perfume) => evaluatePerfume(perfume, answers))
    .sort(compareCandidates);

  const primaryCandidate = evaluated[0];
  const remaining = evaluated.slice(1);

  const primary: QuizScoredMatch = {
    perfume: primaryCandidate.perfume,
    metadata: primaryCandidate.metadata,
    score: primaryCandidate.fitScore,
    matchPercentage: toMatchPercentage(primaryCandidate.fitScore, 78, 99),
    reasons: primaryCandidate.reasons,
    roleLabel: 'Primary Signature Match',
  };

  const complementary = buildComplementaryPair(primaryCandidate, remaining);
  const profileSummary = buildProfileSummary(answers);

  return {
    primary,
    complementary,
    profileSummary,
  };
}
