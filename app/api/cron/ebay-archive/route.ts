import { NextResponse } from 'next/server';

import { ARCHIVE_CATEGORIES, fetchArchiveSamples, type ArchiveItem, type SearchDiscovery } from '@/lib/server/ebay-archive';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

import { recordSearchFinds } from '@/lib/server/search-finds';
import { readBronzePool, saveBronzePool } from '@/lib/server/bronze-dialogue-pool';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const secret = process.env.ARCHIVE_CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  try {
    const now = new Date();
    const cacheCutoff = new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString();
    const cached = await supabaseRequest<Array<{ items: ArchiveItem[] }>>(
      `/ebay_archive_batches?select=items&observed_at=gte.${encodeURIComponent(cacheCutoff)}&order=observed_at.desc&limit=1000`
    );
    if (cached.error) throw new Error(`Could not read saved listing details: ${cached.error}`);
    const persistent = await readBronzePool(false);
    const discoveries: SearchDiscovery[] = [];
    const samples = await fetchArchiveSamples([...(cached.data ?? []).flatMap(batch => batch.items), ...persistent.map(row => row.item)], items => discoveries.push(...items), now);
    const observedAt = now;
    const rows = ARCHIVE_CATEGORIES.map(({ code }) => ({
      category: code,
      observed_at: observedAt.toISOString(),
      items: samples[code],
    }));
    const { error } = await supabaseRequest<unknown>(
      '/ebay_archive_batches?on_conflict=category,observed_at',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows),
      }
    );
    if (error) throw new Error(`Database write failed: ${error}`);

    await saveBronzePool(samples.benin, observedAt.toISOString(), persistent);
    await recordSearchFinds(discoveries, observedAt.toISOString());

    // Keep a 24-hour decision pool plus a full day's retry window.
    const cutoff = new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString();
    const cleanup = await supabaseRequest<unknown>(
      `/ebay_archive_batches?observed_at=lt.${encodeURIComponent(cutoff)}`,
      { method: 'DELETE', headers: { Prefer: 'return=minimal' } }
    );
    if (cleanup.error) console.error('eBay archive cleanup failed:', cleanup.error);
    return NextResponse.json({ observedAt: observedAt.toISOString(), categories: rows.length });
  } catch (error) {
    console.error('eBay archive collection failed:', error);
    return NextResponse.json({ error: 'Archive collection failed.' }, { status: 502 });
  }
}
