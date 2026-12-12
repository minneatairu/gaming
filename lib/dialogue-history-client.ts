export async function loadDialogueHistory(itemIds: string[]): Promise<Map<string, string | null>> {
  const ids = [...new Set(itemIds.map(String).filter(Boolean))];
  const seen = new Map<string, string | null>();

  for (let offset = 0; offset < ids.length; offset += 1000) {
    const response = await fetch('/api/dialogue-history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'check', itemIds: ids.slice(offset, offset + 1000) }),
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`Dialogue history check failed (${response.status}).`);

    const result = (await response.json()) as { seenItemIds?: string[]; firstSeenAt?: Record<string, string> };
    for (const itemId of result.seenItemIds ?? []) seen.set(String(itemId), result.firstSeenAt?.[String(itemId)] ?? null);
  }

  return seen;
}

export async function checkDialogueHistory(itemIds: string[]): Promise<Set<string>> {
  return new Set((await loadDialogueHistory(itemIds)).keys());
}
