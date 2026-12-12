'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type DecisionMemory,
  type PreferenceMemory,
  type RecommendationCategory,
  type CategorySnapshot,
  type RankedRecommendation,
  type RecommendationListing,
} from '@/lib/recommendations';

type FeedbackPayload = {
  preferences: Record<RecommendationCategory, PreferenceMemory>;
  decisions: Record<RecommendationCategory, DecisionMemory>;
  acceptedCounts: Record<RecommendationCategory, number>;
  categories?: Array<CategorySnapshot & { recommendations?: RankedRecommendation[] }>;
  error?: string;
};

type Props = {
  categories: CategorySnapshot[];
  loading: boolean;
  archiveError: string | null;
  seenDialogueItemIds: ReadonlySet<string>;
  cartItemIds: ReadonlySet<string>;
};

const DISPLAY_REGIONS = [
  { marketplace: 'UK', cupid: 'CUPID-I', label: 'United Kingdom' },
  { marketplace: 'US', cupid: 'CUPID-II', label: 'United States' },
  { marketplace: 'DE', cupid: 'CUPID-III', label: 'Germany' },
  { marketplace: 'WORLDWIDE', cupid: 'CUPID-IV', label: 'Worldwide' },
] as const;

function displayTitle(title: string) { return title; }

function priceLabel(value: string | null, currency: string | null) {
  if (!value || !currency) return 'Unknown';
  return currency === 'USD' ? '$' + value : currency + ' ' + value;
}

type CriterionRow = { label: string; value: string };

function normalizedTitle(title: string) {
  return title.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function authenticitySignal(item: RecommendationListing) {
  const auth = item.authentication;
  const programs = auth?.qualifiedPrograms ?? [];
  const services = auth?.addOnServices ?? [];
  const verification = auth?.authenticityVerification;
  const known = verification != null || programs.length > 0 || services.length > 0;
  if (!known) return 'Unknown';
  const details = [
    ...programs,
    ...services.map((value) => typeof value === 'string' ? value : JSON.stringify(value)),
    typeof verification === 'string' ? verification : JSON.stringify(verification),
  ].filter(Boolean).join(' ').toLowerCase();
  const positive = /authenticity guarantee|authenticated|verified authentic/.test(details) || verification === true;
  return positive ? 'Signal found' : 'No positive signal';
}

function usdEquivalentLabel(item: RecommendationListing) {
  const stored = item.priceUsdEquivalent;
  const native = Number(item.priceValue);
  const amount = stored != null && Number.isFinite(Number(stored))
    ? Number(stored)
    : item.priceCurrency?.toUpperCase() === 'USD' && Number.isFinite(native)
      ? native
      : null;
  if (amount == null) return 'Unavailable';
  const label = '$' + amount.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return item.priceFxDate ? label + ' · FX ' + item.priceFxDate : label;
}

function recommendationCriteria(
  recommendation: RankedRecommendation,
  pool: RecommendationListing[],
  preferences: PreferenceMemory
): CriterionRow[] {
  const item = recommendation.item;
  const seller = item.seller;
  const similarTitles = pool.filter((candidate) => normalizedTitle(candidate.title) === normalizedTitle(item.title)).length || 1;
  const feedbackPercentage = seller?.feedbackPercentage == null ? null : Number(seller.feedbackPercentage);
  const sellerScore = seller?.feedbackScore;
  const hasSellerCount = sellerScore != null && Number.isFinite(sellerScore);

  let preferenceAdjustment = 0;
  let hasPreferenceHistory = false;
  for (const signal of recommendation.signals) {
    const tally = preferences[signal];
    if (!tally) continue;
    hasPreferenceHistory = true;
    const count = tally.approved + tally.rejected;
    preferenceAdjustment += ((tally.approved - tally.rejected) / (count + 3)) * 6;
  }
  preferenceAdjustment = Math.max(-15, Math.min(15, preferenceAdjustment));
  if (recommendation.decision === 'approve') preferenceAdjustment += 5;

  const hasAuction = item.buyingOptions?.includes('AUCTION') ?? false;
  const hasFixedPrice = item.buyingOptions?.includes('FIXED_PRICE') ?? false;
  const saleType = hasAuction && hasFixedPrice ? 'Auction + fixed price' : hasAuction ? 'Auction' : hasFixedPrice ? 'Fixed price' : 'Unknown';

  return [
    { label: 'Price', value: priceLabel(item.priceValue, item.priceCurrency) },
    { label: 'USD equivalent', value: usdEquivalentLabel(item) },
    { label: 'Cost score', value: recommendation.scoreBreakdown ? recommendation.scoreBreakdown.cost.toFixed(1) + ' / 50' : 'Unknown' },
    { label: 'Benin relevance score', value: recommendation.scoreBreakdown ? recommendation.scoreBreakdown.benin.toFixed(1) + ' / 40' : 'Unknown' },
    { label: 'Seller evidence score', value: recommendation.scoreBreakdown ? recommendation.scoreBreakdown.seller.toFixed(1) + ' / 10' : 'Unknown' },
    { label: 'Seller trust', value: feedbackPercentage != null && Number.isFinite(feedbackPercentage) ? feedbackPercentage + '%' : 'Unknown' },
    { label: 'Seller reviews', value: hasSellerCount ? Number(sellerScore).toLocaleString() + ' ratings' : 'Unknown' },
    { label: 'eBay top-rated', value: item.topRatedBuyingExperience == null ? 'Unknown' : item.topRatedBuyingExperience ? 'Yes' : 'No' },
    { label: 'Snapshot rarity', value: similarTitles === 1 ? 'Unique title' : 'Repeated ×' + similarTitles },
    { label: 'Rare claim', value: /\brare\b/i.test(item.title) ? 'Yes · unverified' : 'No' },
    { label: 'Vintage claim', value: /\b(vintage|antique)\b/i.test(item.title) ? 'Yes · unverified' : 'No' },
    { label: 'eBay authenticity', value: authenticitySignal(item) },
    { label: 'Sale type', value: saleType },
    { label: 'Venus feedback', value: hasPreferenceHistory || recommendation.decision === 'approve'
      ? (preferenceAdjustment > 0 ? '+' : '') + Math.round(preferenceAdjustment) + ' pts'
      : 'No history' },
  ];
}

export default function RecommendationPanel({ categories, loading, archiveError, seenDialogueItemIds, cartItemIds }: Props) {
  const [feedback, setFeedback] = useState<FeedbackPayload | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const loadFeedback = useCallback(async () => {
    try {
      const response = await fetch('/api/recommendations', { cache: 'no-store' });
      const data = (await response.json()) as FeedbackPayload;
      if (!response.ok) throw new Error(data.error || 'Could not load preference memory.');
      setFeedback(data);
      setFeedbackError(null);
    } catch (error) {
      setFeedbackError(error instanceof Error ? error.message : 'Could not load preference memory.');
    }
  }, []);

  useEffect(() => {
    void loadFeedback();
  }, [loadFeedback]);

  const snapshotByCategory = useMemo(() => {
    const result = new Map<RecommendationCategory, CategorySnapshot>();
    for (const category of categories) result.set(category.code, category);
    return result;
  }, [categories]);

  return (
    <section className="mt-8 border border-gray-400 p-4 md:p-6" aria-label="CUPID recommendations">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-base tracking-wide">CUPID recommendations</h2>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p className="normal-case text-xs">Top five from each recent six-hour sample</p>
          <a href="/listings" className="text-xs underline underline-offset-4">See all dialogue listings</a>
        </div>
      </div>
      <p className="mt-2 max-w-4xl normal-case text-xs">
        Only listings above $1,000 USD equivalent enter the recommendation pool. Scores weight cost 50 points, Benin and historical relevance 40, and seller evidence 10. Seller claims are not proof of age, rarity, or authenticity.
      </p>
      {feedbackError ? <p className="mt-3 normal-case text-xs text-red-700" role="status">{feedbackError}</p> : null}
      {loading ? <p className="mt-4 normal-case text-xs">Loading recommendations…</p> : null}
      {archiveError ? <p className="mt-4 normal-case text-xs text-red-700" role="status">{archiveError}</p> : null}

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        {DISPLAY_REGIONS.map((region) => {
          const category: RecommendationCategory = 'benin';
          const snapshot = snapshotByCategory.get(category);
          const regionalItems = (snapshot?.items ?? []).filter((item) => item.marketplace === region.marketplace);
          const ranked = (feedback?.categories?.find((entry) => entry.code === category)?.recommendations ?? [])
            .filter((recommendation) => recommendation.item.marketplace === region.marketplace);

          return (
            <article key={region.marketplace} className="border border-gray-400 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="text-sm tracking-wide">{region.cupid} · Benin Bronze · {region.label}</h3>
                <span className="normal-case text-xs">{regionalItems.length} archived listings</span>
              </div>
              {snapshot?.observedAt ? (
                <p className="mt-1 normal-case text-xs">Data as of {new Date(snapshot.observedAt).toLocaleString()}</p>
              ) : null}
              {!loading && Boolean(feedback) && !archiveError && ranked.length === 0 ? (
                <p className="mt-4 normal-case text-xs">No eligible listings in the recent archive.</p>
              ) : null}
              <ol className="mt-4 space-y-3">
                {ranked.map((recommendation, index) => {
                  const key = category + ':' + recommendation.item.id;
                  const savedDecision = feedback?.decisions?.[category]?.[recommendation.item.id];
                  const alreadyUsed = seenDialogueItemIds.has(recommendation.item.id);
                  const inCart = cartItemIds.has(recommendation.item.id);
                  const markedGreen = alreadyUsed || inCart;
                  const criteria = recommendationCriteria(
                    recommendation,
                    snapshot?.items ?? [],
                    feedback?.preferences?.[category] ?? {}
                  );
                  return (
                    <li
                      key={recommendation.item.id}
                      className={`border p-3 ${markedGreen ? 'border-[#11b981] bg-[#11b981]/10' : 'border-gray-400'}`}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <h4 className={`text-xs tracking-wide ${markedGreen ? 'text-[#11b981]' : ''}`}>
                          #{index + 1} · SCORE {recommendation.score}/100
                          {alreadyUsed ? <span className="ml-2 border border-[#11b981] px-1 py-0.5 text-[9px] font-bold">ALREADY IN DIALOGUE</span> : null}
                          {inCart ? <span className="ml-2 border border-[#11b981] px-1 py-0.5 text-[9px] font-bold">IN WISHLIST</span> : null}
                        </h4>
                        <span className="normal-case text-xs">Evidence {recommendation.evidenceCoverage}%</span>
                      </div>
                      <p className="mt-2 text-xs normal-case">
                        {recommendation.item.itemWebUrl ? (
                          <a href={recommendation.item.itemWebUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                            {displayTitle(recommendation.item.title)}
                          </a>
                        ) : displayTitle(recommendation.item.title)}
                      </p>
                      <dl className="mt-2 grid grid-cols-1 gap-x-4 text-xs normal-case sm:grid-cols-2" aria-label="Recommendation criteria">
                        {criteria.map((criterion) => (
                          <div key={criterion.label} className="flex min-w-0 items-baseline justify-between gap-3 border-t border-gray-200 py-1">
                            <dt className="shrink-0 text-gray-600">{criterion.label}</dt>
                            <dd className="m-0 truncate text-right font-medium" title={criterion.value}>{criterion.value}</dd>
                          </div>
                        ))}
                      </dl>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {savedDecision ? (
                          <span className="normal-case text-xs" role="status">
                            Venus {savedDecision === 'approve' ? 'approved' : 'passed'} this listing
                          </span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </article>
          );
        })}
      </div>
    </section>
  );
}
