/** RB² tracks the current announcement, never the nearest unannounced bronze. */
export function announcedBronzeTarget(targets, announcedId, excludedId = null) {
  if (!announcedId || announcedId === excludedId) return [];
  const target = targets.find(item => item.id === announcedId);
  return target ? [target] : [];
}
