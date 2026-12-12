import { NextResponse } from 'next/server';

import { GET as getArchive } from '@/app/api/ebay/archive/route';
import { isArchiveCategoryTitle, isBeninArchiveTitle, isExcludedBeninTitle, isIyobaIdiaListingTitle, isPriceAtLeastNativeAmount } from '@/lib/server/ebay-archive';
import { GET as getFeedback } from '@/app/api/recommendations/feedback/route';
import { rankRecommendations, type RecommendationCategory, type RecommendationListing } from '@/lib/recommendations';
import { supabaseRequest } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

const CATEGORIES: RecommendationCategory[] = ['benin'];
const DIALOGUE_CATEGORIES: RecommendationCategory[] = ['benin', 'hermes', 'prada'];
const CUPID_MARKETPLACES = ['UK', 'US', 'DE', 'WORLDWIDE'] as const;
const MAX_RECOMMENDATIONS_PER_MARKETPLACE = 5;

type CupidId = 'CUPID-I' | 'CUPID-II' | 'CUPID-III' | 'CUPID-IV';

const CUPID_IDS: CupidId[] = ['CUPID-I', 'CUPID-II', 'CUPID-III', 'CUPID-IV'];

export async function GET() {
  const [archiveResponse, feedbackResponse, findTotals] = await Promise.all([
    getArchive(),
    getFeedback(),
    supabaseRequest<Array<{ cupid_id: CupidId; total_finds: number | string }>>(
      '/rpc/get_cupid_search_find_totals',
      { method: 'POST', body: '{}' },
    ),
  ]);
  if (!archiveResponse.ok) {
    return NextResponse.json({ error: 'The listing archive is unavailable.' }, { status: archiveResponse.status });
  }
  if (!feedbackResponse.ok) {
    return NextResponse.json({ error: 'Recommendation memory is unavailable.' }, { status: feedbackResponse.status });
  }

  const archive = await archiveResponse.json();
  const feedback = await feedbackResponse.json();
  const categories = (archive.categories ?? []).map((snapshot: { code: RecommendationCategory; items: RecommendationListing[] }) => {
    const dialogueItems = DIALOGUE_CATEGORIES.includes(snapshot.code)
      ? (snapshot.items ?? []).filter((item) => {
          if (snapshot.code === 'benin') {
            return isBeninArchiveTitle(item.title) && !isExcludedBeninTitle(item.title);
          }
          return isArchiveCategoryTitle(snapshot.code, item.title) && isPriceAtLeastNativeAmount(item, 1000);
        })
      : [];
    const ranked = CATEGORIES.includes(snapshot.code)
      ? rankRecommendations(
          snapshot.code,
          dialogueItems,
          feedback.preferences?.[snapshot.code] ?? {},
          feedback.decisions?.[snapshot.code] ?? {},
        )
      : [];

    return {
      ...snapshot,
      // Broad, eligible listings drive conversation; ranking is a separate pool.
      dialogueItems,
      ...(snapshot.code === 'benin' ? {
        idiaListingScores: Object.fromEntries(ranked
          .filter(({ item }) => isIyobaIdiaListingTitle(item.title))
          .map(({ item, score }) => [item.id, score])),
      } : {}),
      recommendations: CUPID_MARKETPLACES.flatMap((marketplace) =>
        ranked
          .filter((recommendation) => recommendation.item.marketplace === marketplace)
          .slice(0, MAX_RECOMMENDATIONS_PER_MARKETPLACE),
      ),
    };
  });

  const lifetimeFindsByCupid: Record<CupidId, number | null> = {
    'CUPID-I': null, 'CUPID-II': null, 'CUPID-III': null, 'CUPID-IV': null,
  };
  if (!findTotals.error) {
    for (const row of findTotals.data ?? []) {
      if (CUPID_IDS.includes(row.cupid_id)) lifetimeFindsByCupid[row.cupid_id] = Math.max(0, Number(row.total_finds) || 0);
    }
  }

  return NextResponse.json(
    { ...archive, categories, preferences: feedback.preferences, decisions: feedback.decisions, acceptedCounts: feedback.acceptedCounts, lifetimeFindsByCupid },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
