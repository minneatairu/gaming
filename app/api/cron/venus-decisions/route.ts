import { NextResponse } from 'next/server';

import {
  isArchiveCategoryTitle,
  isBeninArchiveTitle,
  isExcludedBeninTitle,
  type ArchiveCategory,
  type ArchiveItem,
} from '@/lib/server/ebay-archive';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const TIME_ZONE = 'America/New_York';
const DESIGNER_CATEGORIES: ArchiveCategory[] = ['lvmh', 'gucci', 'hermes', 'prada'];
const MAX_APPROVALS = 3;
const DESIGNER_FALLBACK_LIMIT_USD = 1500;

type CartRow = {
  item_id: string;
  title: string;
  price_value: string | null;
  price_currency: string | null;
  item_web_url: string | null;
  condition: string | null;
  image_url: string | null;
  listing: ArchiveItem | null;
  price_usd_equivalent: number | null;
  category: ArchiveCategory;
  saved_at: string;
};

type DailyDecisionRow = {
  decision_date: string;
  category: ArchiveCategory;
  item_id: string;
  title: string;
  listing: ArchiveItem;
  cupid_score: number;
  venus_score: number;
  evidence_coverage: number;
  market_symbol: string | null;
  market_change_percent: number | null;
  market_adjustment: number;
  decision: 'approve';
  reason: string;
};

type Candidate = {
  category: ArchiveCategory;
  item: ArchiveItem;
  usdPrice: number;
};

function newYorkParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value])) as Record<string, string>;
}

function newYorkDate(date: Date) {
  const parts = newYorkParts(date);
  return [parts.year, parts.month, parts.day].join('-');
}

function usdPrice(item: ArchiveItem): number | null {
  const converted = Number(item.priceUsdEquivalent);
  if (item.priceUsdEquivalent != null && Number.isFinite(converted)) return converted;
  const native = Number(item.priceValue);
  if (String(item.priceCurrency || '').toUpperCase() === 'USD' && Number.isFinite(native)) return native;
  return null;
}

function candidateFromCart(row: CartRow): Candidate | null {
  const item: ArchiveItem = row.listing ? { ...row.listing, id: row.item_id } : {
    id: row.item_id,
    title: row.title,
    priceValue: row.price_value,
    priceCurrency: row.price_currency,
    imageUrl: row.image_url,
    itemWebUrl: row.item_web_url,
    condition: row.condition,
    itemCreationDate: null,
    buyingOptions: [],
    marketplace: row.item_id.split(':', 1)[0] as ArchiveItem['marketplace'],
    seller: null,
    topRatedBuyingExperience: null,
    aspects: [],
    authentication: { qualifiedPrograms: [], authenticityVerification: null, addOnServices: [] },
  };
  const amount = row.price_usd_equivalent != null
    ? Number(row.price_usd_equivalent)
    : usdPrice(item);
  if (amount == null || !Number.isFinite(amount) || amount <= 0) return null;
  item.priceUsdEquivalent = amount;
  return { category: row.category, item, usdPrice: amount };
}

function isEligibleBronze(candidate: Candidate) {
  return candidate.category === 'benin' &&
    isBeninArchiveTitle(candidate.item.title) &&
    !isExcludedBeninTitle(candidate.item.title);
}

function isEligibleDesigner(candidate: Candidate) {
  return DESIGNER_CATEGORIES.includes(candidate.category) &&
    isArchiveCategoryTitle(candidate.category, candidate.item.title);
}

export async function GET(request: Request) {
  const secret = process.env.ARCHIVE_CRON_SECRET || process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== 'Bearer ' + secret) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const now = new Date();
  const local = newYorkParts(now);
  const decisionDate = newYorkDate(now);
  // GitHub scheduled jobs can run late. Retry throughout the same evening;
  // the saved daily decisions below make successful retries idempotent.
  if (Number(local.hour) * 60 + Number(local.minute) < 18 * 60 + 45) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: 'Venus reviews after 6:45 PM America/New_York; today’s review is not due yet.',
      localTime: decisionDate + ' ' + local.hour + ':' + local.minute,
    });
  }

  const existing = await supabaseRequest<Array<{ item_id: string }>>(
    '/venus_daily_decisions?select=item_id&decision_date=eq.' + decisionDate + '&limit=1'
  );
  if (existing.error) {
    return NextResponse.json({ error: 'Daily decision storage is unavailable. Apply supabase/venus_daily_decisions.sql.' }, { status: 503 });
  }
  if ((existing.data ?? []).length) {
    return NextResponse.json({ ok: true, alreadyRan: true, decisionDate });
  }

  try {
    const cartCutoff = new Date(now.getTime() - 30 * 60 * 60 * 1000).toISOString();
    const cartResult = await supabaseRequest<CartRow[]>(
      '/venus_cart_items?select=item_id,title,price_value,price_currency,image_url,item_web_url,condition,category,saved_at,listing,price_usd_equivalent&saved_at=gte.' +
        encodeURIComponent(cartCutoff) + '&order=saved_at.desc&limit=1000'
    );
    if (cartResult.error) throw new Error('The shared wishlist is unavailable. Apply supabase/venus_cart.sql if its snapshot columns are missing: ' + cartResult.error);

    const todaysCart = (cartResult.data ?? []).filter((row) => newYorkDate(new Date(row.saved_at)) === decisionDate);
    if (!todaysCart.length) {
      return NextResponse.json({ ok: true, decisionDate, approved: 0, reason: 'No wishlist items were added today.' });
    }

    const candidates = todaysCart
      .map((row) => candidateFromCart(row))
      .filter((candidate): candidate is Candidate => candidate !== null);

    const bronzeCartRows = todaysCart.filter((row) =>
      row.category === 'benin' &&
      isBeninArchiveTitle(row.title) &&
      !isExcludedBeninTitle(row.title)
    );
    const bronzeItems = candidates.filter(isEligibleBronze);
    if (!bronzeCartRows.length || !bronzeItems.length) {
      return NextResponse.json({ ok: true, decisionDate, approved: 0, reason: 'No eligible, priced Benin Bronze wishlist items were found today.' });
    }

    const allBronzesBelowDesignerThreshold = bronzeCartRows.every((row) => {
      const candidate = candidateFromCart(row);
      return candidate !== null && candidate.usdPrice < DESIGNER_FALLBACK_LIMIT_USD;
    });

    const designerFallback = allBronzesBelowDesignerThreshold
      ? candidates.filter(isEligibleDesigner).sort((a, b) => b.usdPrice - a.usdPrice).slice(0, 1)
      : [];
    const ranked = [...bronzeItems, ...designerFallback].sort((a, b) => {
      const priceDifference = b.usdPrice - a.usdPrice;
      if (priceDifference) return priceDifference;
      if (a.category !== b.category) return a.category === 'benin' ? -1 : 1;
      return a.item.title.localeCompare(b.item.title);
    });
    if (ranked.length < 2) {
      return NextResponse.json({
        ok: true,
        decisionDate,
        approved: 0,
        reason: 'Fewer than two eligible wishlist items are available for today’s approval.',
      });
    }
    const selected = ranked.slice(0, MAX_APPROVALS);

    const bronzeRank = new Map<string, number>();
    [...bronzeItems]
      .sort((a, b) => b.usdPrice - a.usdPrice || a.item.title.localeCompare(b.item.title))
      .forEach((candidate, index) => bronzeRank.set(candidate.item.id, index + 1));
    const rows: DailyDecisionRow[] = selected.map((candidate) => ({
      decision_date: decisionDate,
      category: candidate.category,
      item_id: candidate.item.id,
      title: candidate.item.title,
      listing: candidate.item,
      cupid_score: 0,
      venus_score: 0,
      evidence_coverage: 0,
      market_symbol: null,
      market_change_percent: null,
      market_adjustment: 0,
      decision: 'approve',
      reason: candidate.category === 'benin'
        ? 'Approved from today’s highest-priced Benin Bronze wishlist matches (price rank #' + bronzeRank.get(candidate.item.id) + ').'
        : 'Approved as the one designer fallback: every Benin Bronze wishlist item today is below $1,500.',
    }));

    const { error: saveError } = await supabaseRequest<unknown>(
      '/venus_daily_decisions?on_conflict=decision_date,category,item_id',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows),
      }
    );
    if (saveError) throw new Error('Could not save Venus’s daily approvals: ' + saveError);

    return NextResponse.json({
      ok: true,
      decisionDate,
      localTimeZone: TIME_ZONE,
      candidates: candidates.length,
      bronzeCandidates: bronzeItems.length,
      designerFallbackEligible: allBronzesBelowDesignerThreshold,
      approved: rows.length,
    });
  } catch (error) {
    console.error('Venus daily approval run failed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Daily approval run failed.' },
      { status: 502 }
    );
  }
}
