import type { SearchDiscovery } from './ebay-archive';
import { supabaseRequest } from './supabase';

export async function recordSearchFinds(discoveries: SearchDiscovery[], observedAt: string) {
  const unique = new Map(discoveries.map(item => [`${item.category}:${item.marketplace}:${item.item_id}`, item]));
  const rows = [...unique.values()].map(item => ({ ...item, first_found_at: observedAt }));
  for (let offset = 0; offset < rows.length; offset += 500) {
    const response = await supabaseRequest('/cupid_search_finds?on_conflict=category,marketplace,item_id', {
      method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify(rows.slice(offset, offset + 500)),
    });
    if (response.error) {
      console.warn('Search-find totals unavailable; apply supabase/cupid_search_finds.sql.', response.error);
      return;
    }
  }
}
