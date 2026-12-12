import { NextResponse } from 'next/server';

import {
  getRecommendationSignals,
  type RecommendationCategory,
} from '@/lib/recommendations';
import { isBeninArchiveTitle, isExcludedBeninTitle, type ArchiveBatch, type ArchiveItem } from '@/lib/server/ebay-archive';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

const TABLE_NAME = 'venus_recommendation_feedback';
const CATEGORIES: RecommendationCategory[] = ['benin'];

type FeedbackRow = {
  category: RecommendationCategory;
  item_id: string;
  marketplace?: string | null;
  decision: 'approve' | 'reject';
  signals: string[] | null;
  created_at: string;
};

type FeedbackResponse = {
  preferences: Record<RecommendationCategory, Record<string, { approved: number; rejected: number }>>;
  decisions: Record<RecommendationCategory, Record<string, 'approve' | 'reject'>>;
  acceptedCounts: Record<RecommendationCategory, number>;
};

function emptyFeedback(): FeedbackResponse {
  return {
    preferences: { lvmh: {}, gucci: {}, hermes: {}, prada: {}, benin: {} },
    decisions: { lvmh: {}, gucci: {}, hermes: {}, prada: {}, benin: {} },
    acceptedCounts: { lvmh: 0, gucci: 0, hermes: 0, prada: 0, benin: 0 },
  };
}

export async function GET() {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const { data, error } = await supabaseRequest<FeedbackRow[]>(
    '/' + TABLE_NAME + '?select=category,item_id,decision,signals,created_at&order=created_at.desc&limit=2000'
  );
  if (error) {
    return NextResponse.json(
      { error: 'Recommendation memory is unavailable. Apply supabase/venus_recommendations.sql in Supabase.' },
      { status: 503 }
    );
  }

  const result = emptyFeedback();
  for (const row of data ?? []) {
    if (!CATEGORIES.includes(row.category)) continue;
    if (!result.decisions[row.category][row.item_id]) {
      result.decisions[row.category][row.item_id] = row.decision;
    }
    for (const signal of row.signals ?? []) {
      const tally = result.preferences[row.category][signal] ??= { approved: 0, rejected: 0 };
      if (row.decision === 'approve') tally.approved += 1;
      else tally.rejected += 1;
    }
  }
  for (const category of CATEGORIES) {
    result.acceptedCounts[category] = Object.values(result.decisions[category])
      .filter((decision) => decision === 'approve').length;
  }
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as {
    category?: unknown;
    itemId?: unknown;
    decision?: unknown;
  } | null;
  const category = body?.category;
  const itemId = typeof body?.itemId === 'string' ? body.itemId.trim() : '';
  const decision = body?.decision;
  if (!CATEGORIES.includes(category as RecommendationCategory) || !itemId || itemId.length > 200) {
    return NextResponse.json({ error: 'A valid category and archived listing ID are required.' }, { status: 400 });
  }
  if (decision !== 'approve' && decision !== 'reject') {
    return NextResponse.json({ error: 'Decision must be approve or reject.' }, { status: 400 });
  }

  const selectedCategory = category as RecommendationCategory;
  const { data: batches, error: archiveError } = await supabaseRequest<ArchiveBatch[]>(
    '/ebay_archive_batches?select=category,observed_at,items&category=eq.' +
      selectedCategory + '&order=observed_at.desc&limit=200'
  );
  if (archiveError) {
    return NextResponse.json({ error: 'The eBay archive is unavailable.' }, { status: 502 });
  }

  let matchedItem: ArchiveItem | undefined;
  let matchedPool: ArchiveItem[] = [];
  for (const batch of batches ?? []) {
    const found = batch.items.find((item) =>
      item.id === itemId &&
      isBeninArchiveTitle(item.title) &&
      !isExcludedBeninTitle(item.title)
    );
    if (found) {
      matchedItem = found;
      matchedPool = batch.items;
      break;
    }
  }
  if (!matchedItem) {
    return NextResponse.json({ error: 'This listing is no longer in the retained archive.' }, { status: 404 });
  }

  const signals = getRecommendationSignals(matchedItem, matchedPool);
  const { error } = await supabaseRequest<FeedbackRow[]>('/' + TABLE_NAME, {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      category: selectedCategory,
      item_id: itemId,
      marketplace: matchedItem.marketplace ?? null,
      decision,
      signals,
    }),
  });
  if (error) {
    return NextResponse.json(
      { error: 'Could not save recommendation feedback. Check supabase/venus_recommendations.sql.' },
      { status: 502 }
    );
  }
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
