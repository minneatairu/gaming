import { NextResponse } from 'next/server';

import {
  ARCHIVE_CATEGORIES,
  type ArchiveBatch,
  type ArchiveCategory,
  type ArchiveItem,
  isArchiveCategoryTitle,
  isBeninArchiveTitle,
  isExcludedBeninTitle,
  isPriceAtLeastNativeAmount,
} from '@/lib/server/ebay-archive';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

import { readBronzePool, isPersistentBronze } from '@/lib/server/bronze-dialogue-pool';

export const dynamic = 'force-dynamic';

type ArchiveChange = {
  kind: 'newlyObserved' | 'priceChanged';
  item: ArchiveItem;
  previousPriceValue?: string | null;
};

function changesBetween(current: ArchiveBatch, previous?: ArchiveBatch): ArchiveChange[] {
  if (!previous) return [];
  const before = new Map(previous.items.map((item) => [item.id, item]));
  const changes: ArchiveChange[] = [];
  for (const item of current.items) {
    const old = before.get(item.id);
    if (!old) changes.push({ kind: 'newlyObserved', item });
    else if (
      old.priceValue !== item.priceValue &&
      old.priceCurrency === item.priceCurrency &&
      old.priceValue !== null &&
      item.priceValue !== null
    ) changes.push({ kind: 'priceChanged', item, previousPriceValue: old.priceValue });
  }
  return changes.slice(0, 50);
}

function normalizeArchiveItem(item: ArchiveItem): ArchiveItem {
  return {
    ...item,
    buyingOptions: Array.isArray(item.buyingOptions) ? item.buyingOptions : [],
  };
}

function withoutExcludedBeninItems(batch: ArchiveBatch): ArchiveBatch {
  const items = batch.items.map(normalizeArchiveItem);
  return {
    ...batch,
    items: items.filter((item) => {
      if (batch.category === 'benin') {
        return isBeninArchiveTitle(item.title) && !isExcludedBeninTitle(item.title);
      }
      if (batch.category === 'lvmh' || batch.category === 'gucci' || batch.category === 'hermes' || batch.category === 'prada') {
        return isArchiveCategoryTitle(batch.category, item.title) && isPriceAtLeastNativeAmount(item, 1000);
      }
      return false;
    }),
  };
}

function mergeArchiveItems(batches: ArchiveBatch[]): ArchiveItem[] {
  const itemsById = new Map<string, ArchiveItem>();
  // Rows are newest first, so retain the newest listing details and merge the
  // buying options discovered by earlier hourly searches.
  for (const batch of batches) {
    for (const rawItem of batch.items) {
      const item = normalizeArchiveItem(rawItem);
      const existing = itemsById.get(item.id);
      if (!existing) {
        itemsById.set(item.id, item);
      } else {
        itemsById.set(item.id, {
          ...existing,
          buyingOptions: [...new Set([...existing.buyingOptions, ...item.buyingOptions])],
        });
      }
    }
  }
  return [...itemsById.values()];
}

function bronzeGalleryItems(batches: ArchiveBatch[], items: ArchiveItem[], retained: Awaited<ReturnType<typeof readBronzePool>>) {
  const identifiedAt = new Map<string, string>();
  for (const batch of batches) {
    for (const item of batch.items) identifiedAt.set(item.id, batch.observed_at);
  }
  const byId = new Map(items.map(item => [item.id, item]));
  for (const row of retained) {
    const observedAt = identifiedAt.get(row.item_id);
    if (!observedAt || row.observed_at < observedAt) identifiedAt.set(row.item_id, row.observed_at);
    if (!byId.has(row.item_id)) byId.set(row.item_id, row.item);
  }
  return [...byId.values()].filter(item => /^https:\/\//i.test(item.imageUrl ?? ''))
    .map(({ id, title, imageUrl, marketplace, itemCreationDate }) => ({
      id, title, imageUrl, marketplace, itemCreationDate, identifiedAt: identifiedAt.get(id),
    }));
}

export async function GET() {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }
  const cutoff = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
  const bronzeCutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabaseRequest<ArchiveBatch[]>(
    `/ebay_archive_batches?select=category,observed_at,items&observed_at=gte.${encodeURIComponent(bronzeCutoff)}&order=observed_at.desc&limit=1000`
  );
  if (error) return NextResponse.json({ error: 'Archive unavailable.' }, { status: 502 });

  const byCategory = new Map<ArchiveCategory, ArchiveBatch[]>();
  for (const row of data ?? []) {
    if (!ARCHIVE_CATEGORIES.some(({ code }) => code === row.category)) continue;
    const withinRecentWindow = row.observed_at >= cutoff;
    if (!withinRecentWindow) {
      if (row.category !== 'benin') continue;
      // Preserve older bronze discoveries as sample material, without extending designer freshness.
      row.items = row.items.filter(item => !/herm[eè]s/i.test(item.title));
    }
    const batches = byCategory.get(row.category) ?? [];
    batches.push(withoutExcludedBeninItems(row));
    byCategory.set(row.category, batches);
  }

  // Keep conversations active if the hourly job is delayed. Older batches are
  // sample material only: they retain their observed timestamp and never create
  // "new listing" or price-change dialogue.
  const missingCategories = ARCHIVE_CATEGORIES.filter(({ code }) =>
    !(byCategory.get(code) ?? []).some((batch) => batch.items.length > 0)
  );
  const fallbacks = await Promise.all(
    missingCategories.map(async ({ code }) => {
      const { data: rows, error: fallbackError } = await supabaseRequest<ArchiveBatch[]>(
        `/ebay_archive_batches?select=category,observed_at,items&category=eq.${encodeURIComponent(code)}&order=observed_at.desc&limit=24`
      );
      return {
        code,
        batch: fallbackError
          ? undefined
          : rows?.map(withoutExcludedBeninItems).find((row) => row.items.length > 0),
      };
    })
  );

  for (const { code, batch } of fallbacks) {
    if (batch) byCategory.set(code, [batch]);
  }

  const persistentBronzes = await readBronzePool();
  const categories = ARCHIVE_CATEGORIES.map(({ code }) => {
    const batches = byCategory.get(code) ?? [];
    const [current, previous] = batches;
    const mergedItems = mergeArchiveItems(batches);
    const isFallback = Boolean(current && current.observed_at < cutoff);
    return {
      code,
      observedAt: current?.observed_at ?? null,
      isFallback,
      // Bronzes can draw on 48 hours of retained discoveries; designers use the recent six-hour window.
      items: code === 'benin' && persistentBronzes.length
        ? [
            ...persistentBronzes.filter(row => isPersistentBronze(row.item)).map(row => ({
              ...row.item, bronzeCarryover: row.observed_at < cutoff,
            })),
            ...mergedItems.filter(item => !isPersistentBronze(item)),
          ]
        : mergedItems,
      ...(code === 'benin' ? { galleryItems: bronzeGalleryItems(batches, mergedItems, persistentBronzes) } : {}),
      changes: !isFallback && current ? changesBetween(current, previous) : [],
    };
  });
  return NextResponse.json(
    {
      source: 'eBay Browse API',
      freshnessHours: 6,
      lastSearchAt: data?.[0]?.observed_at ?? categories[0]?.observedAt ?? null,
      categories,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
