import type { BronzeRecord } from './restitutionFmBronzeSelection';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const descriptions = [
  (name: string, value: string) => `Restitution FM is looking for ${name}. Its recorded value is ${value}.`,
  (name: string, value: string) => `Keep an eye out for ${name}. This bronze is valued at ${value}.`,
  (name: string, value: string) => `Our next bronze is ${name}, with a recorded value of ${value}.`,
];

/** Stable phrasing per identity keeps speech cache keys reusable between sessions. */
export function bronzeAnnouncementScript(item: BronzeRecord): string {
  if (!item.price_id || !item.object_name || !Number.isSafeInteger(item.gameplayPriceUSD) || Number(item.gameplayPriceUSD) <= 0) {
    throw new Error('Bronze announcement requires an identified, valued object');
  }
  let hash = 0;
  for (const character of item.price_id) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) | 0;
  const template = descriptions[(hash >>> 0) % descriptions.length];
  return template(item.object_name.trim(), usd.format(Number(item.gameplayPriceUSD)));
}
