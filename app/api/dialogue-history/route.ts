import { NextResponse } from 'next/server';

import {
  isArchiveCategoryTitle,
  isBeninArchiveTitle,
  isExcludedBeninTitle,
  isPriceAtLeastNativeAmount,
  type ArchiveBatch,
  type ArchiveCategory,
  type ArchiveItem,
} from '@/lib/server/ebay-archive';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

import { findPersistentBronze } from '@/lib/server/bronze-dialogue-pool';

export const dynamic = 'force-dynamic';

const TABLE_NAME = 'venus_dialogue_history';
const DIALOGUE_BRAND_CATEGORIES = new Set<ArchiveCategory>([
  'lvmh',
  'gucci',
  'hermes',
  'prada',
]);

function validItemId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 200;
}

function isEligibleDialogueListing(category: ArchiveCategory, item: ArchiveItem): boolean {
  if (category === 'benin') {
    return isBeninArchiveTitle(item.title) && !isExcludedBeninTitle(item.title);
  }

  return DIALOGUE_BRAND_CATEGORIES.has(category) &&
    isArchiveCategoryTitle(category, item.title) &&
    isPriceAtLeastNativeAmount(item, 1000);
}

async function findArchivedListing(itemId: string): Promise<{
  category: ArchiveCategory;
  item: ArchiveItem;
} | null> {
  const encodedItem = encodeURIComponent(JSON.stringify([{ id: itemId }]));
  const { data, error } = await supabaseRequest<ArchiveBatch[]>(
    `/ebay_archive_batches?select=category,observed_at,items&items=cs.${encodedItem}&order=observed_at.desc&limit=1`,
  );
  if (error) throw new Error('The listing archive is unavailable.');

  for (const batch of data ?? []) {
    const item = batch.items.find((candidate) => candidate.id === itemId);
    if (item && isEligibleDialogueListing(batch.category, item)) {
      return { category: batch.category, item };
    }
  }

  const persistent = await findPersistentBronze(itemId);
  return persistent && isEligibleDialogueListing('benin', persistent) ? { category: 'benin', item: persistent } : null;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
    itemId?: unknown;
    itemIds?: unknown;
  } | null;

  if (body?.action === 'check') {
    if (!Array.isArray(body.itemIds) || body.itemIds.length > 1000) {
      return NextResponse.json({ error: 'Provide up to 1,000 listing IDs.' }, { status: 400 });
    }
    const itemIds = [...new Set(body.itemIds.filter(validItemId).map((id) => id.trim()))];
    if (!itemIds.length) {
      return NextResponse.json({ seenItemIds: [] }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const values = itemIds
      .map((id) => `"${id.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`)
      .join(',');
    const { data, error } = await supabaseRequest<Array<{ item_id: string; first_seen_at: string }>>(
      `/${TABLE_NAME}?select=item_id,first_seen_at&item_id=in.${encodeURIComponent(`(${values})`)}&limit=1000`,
    );
    if (error) {
      return NextResponse.json({ error: 'Shared dialogue history is unavailable.' }, { status: 502 });
    }

    return NextResponse.json(
      { seenItemIds: (data ?? []).map((row) => row.item_id),
        firstSeenAt: Object.fromEntries((data ?? []).map((row) => [row.item_id, row.first_seen_at])) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  if (body?.action !== 'claim' || !validItemId(body.itemId)) {
    return NextResponse.json({ error: 'A valid listing ID is required.' }, { status: 400 });
  }

  const itemId = body.itemId.trim();
  let archived: Awaited<ReturnType<typeof findArchivedListing>>;
  try {
    archived = await findArchivedListing(itemId);
  } catch {
    return NextResponse.json({ error: 'The listing archive is unavailable.' }, { status: 502 });
  }
  if (!archived) {
    return NextResponse.json({ error: 'This listing is not eligible for CUPID dialogue.' }, { status: 404 });
  }

  // The primary key makes this an atomic first-heard claim shared by all visitors.
  const { data, error } = await supabaseRequest<Array<{ item_id: string }>>(
    `/${TABLE_NAME}?on_conflict=item_id`,
    {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify({
        item_id: itemId,
        category: archived.category,
        first_seen_at: new Date().toISOString(),
      }),
    },
  );
  if (error) {
    return NextResponse.json({ error: 'Shared dialogue history could not be updated.' }, { status: 502 });
  }

  return NextResponse.json(
    { claimed: Boolean(data?.some((row) => row.item_id === itemId)) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
