import { isBeninArchiveTitle, isExcludedBeninTitle, type ArchiveItem } from './ebay-archive';
import { supabaseRequest } from './supabase';

type BronzeRow = { item_id: string; observed_at: string; item: ArchiveItem };
export function isPersistentBronze(item: ArchiveItem) {
  return isBeninArchiveTitle(item.title) && !isExcludedBeninTitle(item.title) && !/herm[eè]s/i.test(item.title);
}

export async function readBronzePool(unusedOnly = true): Promise<BronzeRow[]> {
  const table = unusedOnly ? 'unused_bronze_dialogue_pool' : 'bronze_dialogue_pool';
  const rows: BronzeRow[] = [];
  for (let offset = 0; ; offset += 1000) {
    const response = await supabaseRequest<BronzeRow[]>(`/${table}?select=item_id,observed_at,item&order=observed_at.desc,item_id.asc&limit=1000&offset=${offset}`);
    if (response.error) {
      console.warn('Persistent bronze pool unavailable; apply supabase/bronze_dialogue_pool.sql.', response.error);
      return [];
    }
    rows.push(...(response.data ?? []));
    if ((response.data?.length ?? 0) < 1000) return rows;
  }
}

export async function saveBronzePool(items: ArchiveItem[], observedAt: string, existing: BronzeRow[] = []) {
  const firstDiscovered = new Map(existing.map(row => [row.item_id, row.observed_at]));
  const rows = items.filter(isPersistentBronze).map(item => ({
    item_id: item.id, observed_at: firstDiscovered.get(item.id) ?? observedAt, item,
  }));
  for (let start = 0; start < rows.length; start += 500) {
    const response = await supabaseRequest('/bronze_dialogue_pool?on_conflict=item_id', {
      method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows.slice(start, start + 500)),
    });
    if (response.error) {
      console.warn('Persistent bronze pool write failed; apply supabase/bronze_dialogue_pool.sql.', response.error);
      return;
    }
  }
}

export async function findPersistentBronze(itemId: string): Promise<ArchiveItem | undefined> {
  const response = await supabaseRequest<Array<{ item: ArchiveItem }>>(`/bronze_dialogue_pool?select=item&item_id=eq.${encodeURIComponent(itemId)}&limit=1`);
  return response.data?.[0]?.item;
}
