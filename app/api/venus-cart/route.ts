import { NextResponse } from 'next/server';

import { isBeninArchiveTitle, isExcludedBeninTitle, type ArchiveBatch, type ArchiveCategory, type ArchiveItem } from '@/lib/server/ebay-archive';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

import { findPersistentBronze } from '@/lib/server/bronze-dialogue-pool';

export const dynamic = 'force-dynamic';

type CartRow = {
  item_id: string;
  title: string;
  price_value: string | null;
  price_currency: string | null;
  image_url: string | null;
  item_web_url: string | null;
  condition: string | null;
  category: ArchiveCategory;
  added_by?: string | null;
  cupid_rating?: number | string | null;
  listing?: ArchiveItem | null;
  price_usd_equivalent?: number | null;
  saved_at: string;
};

type CartItem = {
  id: string;
  title: string;
  priceValue: string | null;
  priceCurrency: string | null;
  imageUrl: string | null;
  itemWebUrl: string | null;
  condition: string | null;
  category: ArchiveCategory;
  addedBy: string;
  cupidRating: number | null;
  savedAt: string;
};

const TABLE_NAME = 'venus_cart_items';
const HOUR_MS = 60 * 60 * 1000;

function utcDayStart(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

function nextUtcDayStart(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();
}

function isMissingColumn(error: string | null, column: string): boolean {
  return Boolean(error && new RegExp(column, 'i').test(error) && /(column|schema cache|field)/i.test(error));
}

function isMissingAddedByColumn(error: string | null): boolean {
  return isMissingColumn(error, 'added_by');
}

function toCartItem(row: CartRow): CartItem {
  return {
    id: row.item_id,
    title: row.title,
    priceValue: row.price_value,
    priceCurrency: row.price_currency,
    imageUrl: row.image_url,
    itemWebUrl: row.item_web_url,
    condition: row.condition,
    category: row.category,
    addedBy: row.added_by ?? cupidForCartRow(row),
    cupidRating: row.cupid_rating == null ? null : Number(row.cupid_rating),
    savedAt: row.saved_at,
  };
}

function cupidForListing(marketplace?: ArchiveItem['marketplace'] | null): string {
  switch (marketplace) {
    case 'UK': return 'CUPID-I';
    case 'US': return 'CUPID-II';
    case 'DE': return 'CUPID-III';
    case 'WORLDWIDE': return 'CUPID-IV';
    default: return 'CUPID-IV';
  }
}

function cupidForCartRow(row: Pick<CartRow, 'category' | 'item_id'>): string {
  const region = row.item_id.split(':', 1)[0];
  if (row.category !== 'benin') return 'CUPID-IV';
  return cupidForListing(region as ArchiveItem['marketplace']);
}

function archiveItemToRow(item: ArchiveItem, category: ArchiveCategory, addedBy: string, cupidRating: number, usdEquivalent: number): Omit<CartRow, 'saved_at'> {
  return {
    item_id: item.id,
    title: item.title,
    price_value: item.priceValue,
    price_currency: item.priceCurrency,
    image_url: item.imageUrl,
    item_web_url: item.itemWebUrl,
    condition: item.condition,
    category,
    added_by: addedBy,
    cupid_rating: cupidRating,
    listing: { ...item, priceUsdEquivalent: usdEquivalent },
    price_usd_equivalent: usdEquivalent,
  };
}

export async function GET(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const params = new URL(request.url).searchParams;
  const history = params.get('history') === 'all';
  const requestedHours = params.get('hours');
  const hours = Number(requestedHours);
  if (!history && requestedHours !== null && (hours < 24 || hours > 168 || hours % 24 !== 0)) {
    return NextResponse.json({ error: 'Choose a 24-hour increment from 24 to 168 hours.' }, { status: 400 });
  }
  const windowMs = history ? 0 : (hours || (params.get('window') === 'week' ? 168 : 0)) * HOUR_MS;
  const easternDay = !windowMs && params.get('day') === 'eastern';
  const easternDate = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  const now = new Date();
  const cutoff = easternDay ? new Date(now.getTime() - 30 * 60 * 60 * 1000).toISOString() : utcDayStart(now);
  const savedAtFilter = windowMs
    ? `&saved_at=gt.${encodeURIComponent(new Date(now.getTime() - windowMs).toISOString())}`
    : history ? '' : `&saved_at=gte.${encodeURIComponent(cutoff)}`;
  let includeAddedBy = true;
  let includeCupidRating = true;
  let data: CartRow[] | null = null;
  let error: string | null = null;

  // Retry against older tables until both optional cart metadata columns are available.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const fields = [
      'item_id', 'title', 'price_value', 'price_currency', 'image_url',
      'item_web_url', 'condition', 'category',
      ...(includeAddedBy ? ['added_by'] : []),
      ...(includeCupidRating ? ['cupid_rating'] : []),
      'saved_at',
    ].join(',');
    ({ data, error } = await supabaseRequest<CartRow[]>(
      `/${TABLE_NAME}?select=${fields}${savedAtFilter}&order=saved_at.desc&limit=${windowMs || easternDay ? 1000 : 200}`
    ));
    if (isMissingColumn(error, 'cupid_rating') && includeCupidRating) {
      includeCupidRating = false;
      continue;
    }
    if (isMissingAddedByColumn(error) && includeAddedBy) {
      includeAddedBy = false;
      continue;
    }
    break;
  }

  if (error) return NextResponse.json({ error: 'Cart is unavailable.' }, { status: 502 });
  const rows = (data ?? []).filter(row => !easternDay || easternDate(new Date(row.saved_at)) === easternDate(now));
  const oldest = rows[rows.length - 1];
  const resetAt = windowMs
    ? oldest ? new Date(Date.parse(oldest.saved_at) + windowMs).toISOString() : null
    : nextUtcDayStart(now);
  return NextResponse.json(
    { items: rows.map(toCartItem), resetAt },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as { itemId?: unknown; addedBy?: unknown; cupidRating?: unknown } | null;
  const itemId = typeof body?.itemId === 'string' ? body.itemId.trim() : '';
  const addedBy = typeof body?.addedBy === 'string' ? body.addedBy.trim() : '';
  if (!itemId || itemId.length > 200) {
    return NextResponse.json({ error: 'A valid archived listing ID is required.' }, { status: 400 });
  }
  if (!/^CUPID-(?:I|II|III|IV)$/.test(addedBy)) {
    return NextResponse.json({ error: 'A valid CUPID name is required.' }, { status: 400 });
  }
  const cupidRating = typeof body?.cupidRating === 'number' ? body.cupidRating : Number(body?.cupidRating);
  if (!Number.isFinite(cupidRating) || cupidRating < 0 || cupidRating > 100) {
    return NextResponse.json({ error: 'A valid CUPID recommendation rating is required.' }, { status: 400 });
  }

  // Dialogue can continue from an older archived batch when the hourly refresh is delayed.
  // Look up the item in the latest retained batches instead of rejecting it after six hours.
  const { data: batches, error: archiveError } = await supabaseRequest<ArchiveBatch[]>(
    `/ebay_archive_batches?select=category,observed_at,items&order=observed_at.desc&limit=200`
  );
  if (archiveError) {
    return NextResponse.json({ error: 'The listing archive is unavailable.' }, { status: 502 });
  }

  let archivedItem: ArchiveItem | undefined;
  let category: ArchiveCategory | undefined;
  for (const batch of batches ?? []) {
    archivedItem = batch.items.find((item) => item.id === itemId);
    if (archivedItem) {
      category = batch.category;
      break;
    }
  }
  if (!archivedItem) {
    archivedItem = await findPersistentBronze(itemId);
    if (archivedItem) category = 'benin';
  }
  if (
    !archivedItem ||
    category !== 'benin' ||
    !isBeninArchiveTitle(archivedItem.title) ||
    isExcludedBeninTitle(archivedItem.title)
  ) {
    return NextResponse.json({ error: 'This listing is no longer an eligible Benin Bronze listing.' }, { status: 404 });
  }

  const amount = Number(archivedItem.priceValue);
  const usdEquivalent = archivedItem.priceUsdEquivalent != null && Number.isFinite(Number(archivedItem.priceUsdEquivalent))
    ? Number(archivedItem.priceUsdEquivalent)
    : String(archivedItem.priceCurrency || '').toUpperCase() === 'USD' && Number.isFinite(amount)
      ? amount
      : null;
  if (usdEquivalent == null || usdEquivalent < 1000) {
    return NextResponse.json({ error: 'Only listings worth at least $1,000 USD equivalent can be added.' }, { status: 422 });
  }
  if (addedBy !== cupidForListing(archivedItem.marketplace)) {
    return NextResponse.json({ error: 'This listing belongs to a different CUPID.' }, { status: 400 });
  }

  const { data: existingToday, error: duplicateCheckError } = await supabaseRequest<Array<{ item_id: string }>>(
    `/${TABLE_NAME}?select=item_id&item_id=eq.${encodeURIComponent(itemId)}&saved_at=gte.${encodeURIComponent(utcDayStart())}&limit=1`
  );
  if (duplicateCheckError) {
    return NextResponse.json({ error: 'Could not check whether this listing is already in the wishlist.' }, { status: 502 });
  }
  if (existingToday?.length) {
    return NextResponse.json(
      { alreadySaved: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const row = archiveItemToRow(archivedItem, category, addedBy, cupidRating, usdEquivalent);
  const savedAt = new Date().toISOString();
  const writePath = `/${TABLE_NAME}?on_conflict=item_id`;
  const writeOptions = {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  } as const;

  let includeRating = true;
  let includeAddedBy = true;
  let error: string | null = null;

  // Cart saves remain available against older schemas; cupid_rating persists after its SQL update.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const payload = { ...row, saved_at: savedAt };
    if (!includeRating) delete (payload as Partial<typeof payload>).cupid_rating;
    if (!includeAddedBy) delete (payload as Partial<typeof payload>).added_by;
    ({ error } = await supabaseRequest<CartRow[]>(writePath, {
      ...writeOptions,
      body: JSON.stringify(payload),
    }));
    if (isMissingColumn(error, 'cupid_rating') && includeRating) {
      includeRating = false;
      continue;
    }
    if (isMissingAddedByColumn(error) && includeAddedBy) {
      includeAddedBy = false;
      continue;
    }
    break;
  }

  if (isMissingColumn(error, 'listing') || isMissingColumn(error, 'price_usd_equivalent')) {
    return NextResponse.json({ error: 'Wishlist storage needs an update. Apply supabase/venus_cart.sql before saving recommendations.' }, { status: 503 });
  }
  if (error) return NextResponse.json({ error: 'Could not save this listing.' }, { status: 502 });

  return NextResponse.json(
    { item: toCartItem({ ...row, saved_at: savedAt }) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const itemId = new URL(request.url).searchParams.get('id')?.trim();
  if (!itemId || itemId.length > 200) {
    return NextResponse.json({ error: 'A valid cart listing ID is required.' }, { status: 400 });
  }

  const { error } = await supabaseRequest<CartRow[]>(
    `/${TABLE_NAME}?item_id=eq.${encodeURIComponent(itemId)}`,
    {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
    }
  );
  if (error) return NextResponse.json({ error: 'Could not remove this cart listing.' }, { status: 502 });

  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
