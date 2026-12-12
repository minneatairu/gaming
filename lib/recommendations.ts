export type RecommendationCategory =
  | 'lvmh'
  | 'gucci'
  | 'hermes'
  | 'prada'
  | 'benin';

export type RecommendationListing = {
  id: string;
  title: string;
  priceValue: string | null;
  priceCurrency: string | null;
  priceUsdEquivalent?: number | null;
  priceUsdRate?: number | null;
  priceFxDate?: string | null;
  itemWebUrl: string | null;
  condition?: string | null;
  itemCreationDate?: string | null;
  marketplace?: 'US' | 'UK' | 'DE' | 'WORLDWIDE' | null;

  aspects?: Array<{
    name: string;
    values: string[];
  }>;

  buyingOptions?: string[];

  seller?: {
    feedbackPercentage: string | null;
    feedbackScore: number | null;
  } | null;

  topRatedBuyingExperience?: boolean | null;

  authentication?: {
    qualifiedPrograms?: string[];
    authenticityVerification?: unknown | null;
    addOnServices?: unknown[];
  } | null;
};

export type CategorySnapshot = {
  code: RecommendationCategory;
  observedAt?: string | null;
  items: RecommendationListing[];
};

export type PreferenceTally = {
  approved: number;
  rejected: number;
};

export type PreferenceMemory = Partial<
  Record<string, PreferenceTally>
>;

export type DecisionMemory = Record<
  string,
  'approve' | 'reject'
>;

export type RankedRecommendation = {
  item: RecommendationListing;
  score: number;
  scoreBreakdown?: {
    cost: number;
    benin: number;
    seller: number;
  };
  evidenceCoverage: number;
  reasons: string[];
  signals: string[];
  decision?: 'approve' | 'reject';
};


// ------------------------------------------------------------
// GENERAL HELPERS
// ------------------------------------------------------------

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9à-ž]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleKey(title: string): string {
  return normalizeText(title);
}

function aspectText(
  item: RecommendationListing
): string {
  return (item.aspects ?? [])
    .flatMap((aspect) => [
      aspect.name,
      ...(aspect.values ?? []),
    ])
    .map(normalizeText)
    .filter(Boolean)
    .join(' ');
}

function listingEvidenceText(
  item: RecommendationListing
): string {
  return [
    item.title,
    item.condition,
    aspectText(item),
  ]
    .map(normalizeText)
    .filter(Boolean)
    .join(' ');
}

function includesAny(
  text: string,
  terms: string[]
): boolean {
  return terms.some((term) =>
    text.includes(
      normalizeText(term)
    )
  );
}

function titleClaimAuthenticity(
  item: RecommendationListing
): {
  known: boolean;
  positive: boolean;
} {
  const auth = item.authentication;

  const programs =
    auth?.qualifiedPrograms ?? [];

  const services =
    auth?.addOnServices ?? [];

  const verification =
    auth?.authenticityVerification;

  const hasAnyEvidence =
    verification != null ||
    programs.length > 0 ||
    services.length > 0;

  const text = [
    ...programs,

    ...services.map((value) =>
      typeof value === 'string'
        ? value
        : JSON.stringify(value)
    ),

    typeof verification === 'string'
      ? verification
      : JSON.stringify(verification),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const positive =
    /authenticity guarantee|authenticated|verified authentic/.test(
      text
    ) ||
    verification === true;

  return {
    known: hasAnyEvidence,
    positive,
  };
}


// ------------------------------------------------------------
// BENIN VOCABULARY
// ------------------------------------------------------------
//
// These are relevance signals, NOT authenticity claims.
//
// CUPID uses them to decide whether a listing deserves
// closer surveillance.

const BENIN_IDENTITY_TERMS = [
  'benin',
  'queen idia',
  'kingdom of benin',
  'benin kingdom',
  'benin city',
  'edo',
  'bini',
];

const BENIN_OBJECT_TERMS = [
  'oba',
  'iyoba',
  'queen mother',
  'commemorative head',
  'memorial head',
  'royal head',
  'leopard',
  'leopard head',
  'plaque',
  'court official',
  'courtier',
  'warrior',
  'warrior chief',
  'chief',
  'equestrian',
  'horseman',
  'horn player',
  'rooster',
  'cock',
  'mudfish',
  'fish',
  'ukhurhe',
  'idiophone',
  'altar',
  'altar tusk',
  'tusk',
  'mask',
  'pendant mask',
  'portuguese',
  'portuguese merchant',
  'attendant',
  'attendants',
];

const BENIN_MATERIAL_TERMS = [
  'bronze',
  'brass',
  'ivory',
  'wood',
  'iron',
  'terracotta',
  'coral',
  'leather',
  'textile',
];

const BENIN_GEOGRAPHY_TERMS = [
  'nigeria',
  'nigerian',
  'benin city',
  'edo state',
  'west africa',
  'west african',
];

const HISTORICAL_CLAIM_TERMS = [
  'antique',
  'old',
  'historic',
  'historical',
  '19th century',
  '18th century',
  '17th century',
  '16th century',
  '15th century',
  'pre 1897',
  'pre-1897',
];

const MODERN_OR_REPRODUCTION_TERMS = [
  'replica',
  'reproduction',
  'repro',
  'souvenir',
  'tourist',
  'tourist art',
  'modern',
  'contemporary',
  'recent',
  'style of',
  'in the style of',
  'after benin',
];


// ------------------------------------------------------------
// BENIN DATE DETECTION
// ------------------------------------------------------------

function extractYears(
  item: RecommendationListing
): number[] {
  const text =
    listingEvidenceText(item);

  const matches =
    text.match(
      /\b(?:1[5-9]\d{2}|20\d{2})\b/g
    ) ?? [];

  return [
    ...new Set(
      matches
        .map(Number)
        .filter(
          (year) =>
            year >= 1500 &&
            year <=
              new Date().getFullYear() + 1
        )
    ),
  ];
}

function hasPre1897CenturyClaim(
  text: string
): boolean {
  return (
    /\b(?:15th|16th|17th|18th)\s+century\b/i.test(
      text
    ) ||
    /\b19th\s+century\b/i.test(
      text
    ) ||
    /\bpre[\s-]?1897\b/i.test(
      text
    )
  );
}


// ------------------------------------------------------------
// BENIN CANDIDATE ANALYSIS
// ------------------------------------------------------------

type BeninAnalysis = {
  score: number;
  evidenceCoverage: number;
  reasons: string[];
  signals: string[];
};

function analyzeBeninCandidate(
  item: RecommendationListing
): BeninAnalysis {
  const text =
    listingEvidenceText(item);

  const reasons: string[] = [];
  const signals: string[] = [];

  let score = 0;
  let evidenceCoverage = 0;

  const addPositive = (
    points: number,
    signal: string,
    reason: string
  ) => {
    score += points;
    evidenceCoverage += points;
    signals.push(signal);
    reasons.push(reason);
  };

  const addNegative = (
    points: number,
    signal: string,
    reason: string
  ) => {
    score -= points;
    evidenceCoverage += Math.abs(points);
    signals.push(signal);
    reasons.push(reason);
  };


  // ----------------------------------------------------------
  // 1. BENIN / EDO IDENTITY
  // ----------------------------------------------------------

  if (
    includesAny(
      text,
      BENIN_IDENTITY_TERMS
    )
  ) {
    addPositive(
      25,
      'benin_identity_signal',
      'Listing contains Benin/Edo identity language'
    );
  } else {
    reasons.push(
      'No explicit Benin/Edo identity language detected'
    );
  }


  // ----------------------------------------------------------
  // 2. RECOGNIZED OBJECT VOCABULARY
  // ----------------------------------------------------------

  if (
    includesAny(
      text,
      BENIN_OBJECT_TERMS
    )
  ) {
    addPositive(
      20,
      'benin_object_signal',
      'Listing contains vocabulary associated with Benin objects'
    );
  } else {
    reasons.push(
      'No recognized Benin object term detected'
    );
  }


  // ----------------------------------------------------------
  // 3. MATERIAL
  // ----------------------------------------------------------

  if (
    includesAny(
      text,
      BENIN_MATERIAL_TERMS
    )
  ) {
    addPositive(
      10,
      'benin_material_signal',
      'Listing identifies a material associated with Benin objects'
    );
  } else {
    reasons.push(
      'Relevant material information unavailable'
    );
  }


  // ----------------------------------------------------------
  // 4. GEOGRAPHY
  // ----------------------------------------------------------

  if (
    includesAny(
      text,
      BENIN_GEOGRAPHY_TERMS
    )
  ) {
    addPositive(
      10,
      'benin_geography_signal',
      'Listing contains Nigeria/Benin geographic language'
    );
  }


  // ----------------------------------------------------------
  // 5. HISTORICAL LANGUAGE
  // ----------------------------------------------------------

  if (
    includesAny(
      text,
      HISTORICAL_CLAIM_TERMS
    )
  ) {
    addPositive(
      10,
      'historical_claim_signal',
      'Listing contains historical or antique language; seller claim is unverified'
    );
  }


  // ----------------------------------------------------------
  // 6. DATE EVIDENCE
  // ----------------------------------------------------------

  const years =
    extractYears(item);

  const pre1897Years =
    years.filter(
      (year) => year < 1897
    );

  const post1897Years =
    years.filter(
      (year) => year >= 1897
    );

  if (
    pre1897Years.length > 0
  ) {
    addPositive(
      25,
      'pre_1897_year_signal',
      `Listing contains a pre-1897 date claim (${pre1897Years.join(
        ', '
      )}); unverified`
    );
  } else if (
    hasPre1897CenturyClaim(text)
  ) {
    addPositive(
      20,
      'pre_1897_period_signal',
      'Listing contains a historical period claim that may place the object before 1897; unverified'
    );
  }

  if (
    post1897Years.length > 0 &&
    pre1897Years.length === 0
  ) {
    addNegative(
      20,
      'post_1897_year_signal',
      `Listing contains a post-1897 date (${post1897Years.join(
        ', '
      )})`
    );
  }


  // ----------------------------------------------------------
  // 7. MODERN / REPRODUCTION LANGUAGE
  // ----------------------------------------------------------

  if (
    includesAny(
      text,
      MODERN_OR_REPRODUCTION_TERMS
    )
  ) {
    addNegative(
      30,
      'modern_or_reproduction_signal',
      'Listing contains modern, reproduction, replica, or tourist-art language'
    );
  }


  // ----------------------------------------------------------
  // 8. EBAY AUTHENTICATION METADATA
  // ----------------------------------------------------------
  //
  // This is intentionally weak evidence.
  //
  // An eBay program signal does NOT establish that an
  // object is a historical Benin Bronze.

  const authentication =
    titleClaimAuthenticity(item);

  if (
    authentication.known &&
    authentication.positive
  ) {
    addPositive(
      5,
      'ebay_authenticity_signal',
      'eBay authentication-program metadata is present; this does not establish historical authenticity'
    );
  }


  // ----------------------------------------------------------
  // SCORE
  // ----------------------------------------------------------

  return {
    score: Math.max(
      0,
      Math.min(
        100,
        Math.round(score)
      )
    ),

    evidenceCoverage: Math.min(
      100,
      evidenceCoverage
    ),

    reasons,
    signals,
  };
}


// ------------------------------------------------------------
// GENERAL RECOMMENDATION SIGNALS
// ------------------------------------------------------------

export function getRecommendationSignals(
  item: RecommendationListing,
  pool: RecommendationListing[]
): string[] {
  /*
   * Benin gets its own surveillance signals.
   */
  if (
    item.id &&
    analyzeBeninCandidate(item)
      .signals.some((signal) =>
        signal.startsWith('benin_') ||
        signal.includes('1897') ||
        signal ===
          'historical_claim_signal' ||
        signal ===
          'modern_or_reproduction_signal'
      )
  ) {
    /*
     * We cannot infer category from the item alone,
     * so this branch is deliberately conservative.
     * Generic signals are still added below.
     */
  }

  const signals: string[] = [];

  const nativePrice = Number(item.priceValue);

  if (Number.isFinite(nativePrice)) {
    signals.push(
      nativePrice >= 1000
        ? 'price_1000_plus'
        : 'price_at_or_below_1000'
    );
  }

  const feedback =
    item.seller
      ?.feedbackPercentage == null
      ? null
      : Number(
          item.seller
            .feedbackPercentage
        );

  if (
    feedback != null &&
    Number.isFinite(feedback)
  ) {
    signals.push(
      feedback >= 99
        ? 'seller_feedback_99_plus'
        : 'seller_feedback_below_99'
    );
  }

  if (
    item.topRatedBuyingExperience !=
    null
  ) {
    signals.push(
      item.topRatedBuyingExperience
        ? 'ebay_top_rated'
        : 'not_ebay_top_rated'
    );
  }

  const key =
    titleKey(item.title);

  const count =
    pool.filter(
      (candidate) =>
        titleKey(
          candidate.title
        ) === key
    ).length || 1;

  signals.push(
    count === 1
      ? 'title_unique_in_snapshot'
      : 'title_repeated_in_snapshot'
  );

  signals.push(
    /\brare\b/i.test(
      item.title
    )
      ? 'title_claims_rare'
      : 'title_no_rare_claim'
  );

  signals.push(
    /\b(vintage|antique)\b/i.test(
      item.title
    )
      ? 'title_claims_vintage_or_antique'
      : 'title_no_vintage_or_antique_claim'
  );

  const auth =
    titleClaimAuthenticity(item);

  if (
    auth.known &&
    auth.positive
  ) {
    signals.push(
      'ebay_authenticity_signal'
    );
  }

  return signals;
}


// ------------------------------------------------------------
// BENIN RANKING
// ------------------------------------------------------------

const MIN_USD_EQUIVALENT = 1000;
const PRICE_SCORE_CAP_USD = 10000;

function usdEquivalentPrice(item: RecommendationListing): number | null {
  const native = Number(item.priceValue);
  if (item.priceUsdEquivalent != null && Number.isFinite(Number(item.priceUsdEquivalent))) {
    return Number(item.priceUsdEquivalent);
  }
  return String(item.priceCurrency ?? '').toUpperCase() === 'USD' && Number.isFinite(native)
    ? native
    : null;
}

function costScore(usdEquivalent: number): number {
  const capped = Math.min(PRICE_SCORE_CAP_USD, Math.max(MIN_USD_EQUIVALENT, usdEquivalent));
  const progress = Math.log(capped / MIN_USD_EQUIVALENT) / Math.log(PRICE_SCORE_CAP_USD / MIN_USD_EQUIVALENT);
  return Math.max(0, Math.min(50, progress * 50));
}

function scoreSellerEvidence(item: RecommendationListing): {
  score: number;
  coverage: number;
  reasons: string[];
} {
  let score = 0;
  let coverage = 0;
  const reasons: string[] = [];
  const feedbackPercent = Number(item.seller?.feedbackPercentage);
  if (item.seller?.feedbackPercentage != null && Number.isFinite(feedbackPercent)) {
    const bounded = Math.max(0, Math.min(100, feedbackPercent));
    const points = bounded / 100 * 5;
    score += points;
    coverage += 5;
    reasons.push('Seller feedback ' + bounded + '% (' + points.toFixed(1) + '/5 trust points)');
  }

  const feedbackCount = Number(item.seller?.feedbackScore);
  if (item.seller?.feedbackScore != null && Number.isFinite(feedbackCount) && feedbackCount >= 0) {
    const points = Math.min(3, Math.log10(feedbackCount + 1) / Math.log10(100001) * 3);
    score += points;
    coverage += 3;
    reasons.push('Seller review volume ' + feedbackCount + ' (' + points.toFixed(1) + '/3 trust points)');
  }

  if (item.topRatedBuyingExperience != null) {
    const points = item.topRatedBuyingExperience ? 2 : 0;
    score += points;
    coverage += 2;
    reasons.push('eBay top-rated seller: ' + (item.topRatedBuyingExperience ? 'yes' : 'no') + ' (' + points + '/2 trust points)');
  }

  return { score, coverage, reasons };
}

function rankBeninRecommendations(
  items: RecommendationListing[],
  preferences: PreferenceMemory,
  decisions: DecisionMemory
): RankedRecommendation[] {
  return items
    .flatMap((item) => {
      const decision = decisions[item.id];
      if (decision === 'reject') return [];

      const nativePrice = Number(item.priceValue);
      const usdEquivalent = usdEquivalentPrice(item);
      if (!Number.isFinite(nativePrice) || nativePrice < 1000 || usdEquivalent == null) return [];

      const analysis = analyzeBeninCandidate(item);
      const sellerEvidence = scoreSellerEvidence(item);
      const costPoints = costScore(usdEquivalent);
      const beninPoints = analysis.score * 0.4;
      const reasons = [
        ...analysis.reasons,
        'USD-equivalent price $' +
          usdEquivalent.toLocaleString('en-US', { maximumFractionDigits: 2 }) +
          ' (' + costPoints.toFixed(1) + '/50 cost points)' +
          (item.priceFxDate ? '; FX date ' + item.priceFxDate : ''),
        'Benin and historical evidence: ' + beninPoints.toFixed(1) + '/40 relevance points',
        ...sellerEvidence.reasons,
      ];

      const signals = [...new Set([
        ...analysis.signals,
        ...getRecommendationSignals(item, items),
      ])];

      let adjustment = 0;
      for (const signal of signals) {
        const tally = preferences[signal];
        if (!tally) continue;
        const count = tally.approved + tally.rejected;
        adjustment += ((tally.approved - tally.rejected) / (count + 3)) * 5;
      }

      adjustment = Math.max(-10, Math.min(10, adjustment));
      if (adjustment) {
        reasons.push(
          'Venus preference memory ' +
            (adjustment > 0 ? '+' : '') +
            Math.round(adjustment) +
            ' points'
        );
      }

      if (decision === 'approve') {
        adjustment += 5;
        reasons.push('Previously approved by Venus (+5 points)');
      }

      const finalScore = Math.max(
        0,
        Math.min(100, Math.round(costPoints + beninPoints + sellerEvidence.score + adjustment))
      );
      const evidenceCoverage = Math.min(
        100,
        Math.round(50 + analysis.evidenceCoverage * 0.4 + sellerEvidence.coverage)
      );

      return [{
        item,
        score: finalScore,
        scoreBreakdown: {
          cost: costPoints,
          benin: beninPoints,
          seller: sellerEvidence.score,
        },
        evidenceCoverage,
        reasons,
        signals,
        decision,
      }];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.evidenceCoverage - a.evidenceCoverage ||
        a.item.title.localeCompare(b.item.title)
    );
}
// ------------------------------------------------------------
// PUBLIC RANKING FUNCTION
// ------------------------------------------------------------

export function rankRecommendations(
  category: RecommendationCategory,
  items: RecommendationListing[],
  preferences: PreferenceMemory = {},
  decisions: DecisionMemory = {}
): RankedRecommendation[] {
  if (category !== 'benin') return [];
  return rankBeninRecommendations(items, preferences, decisions);
}
