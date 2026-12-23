export const USERNAME_PREFIX = 'Unconditional_';
export const USERNAME_STORAGE_KEY = 'unconditional-username';

export const FRUITS = [
  'mango',
  'guava',
  'pawpaw',
  'pineapple',
  'coconut',
  'cashew',
  'soursop',
  'plantain',
  'tamarind',
  'starfruit',
  'passionfruit',
  'watermelon',
  'tangerine',
  'papaya',
  'banana',
  'orange',
  'lime',
  'lemon',
  'pomegranate',
  'lychee',
  'fig',
  'peach',
  'plum',
  'apricot',
  'cherry',
  'pear',
  'apple',
  'grape',
  'kiwi',
  'melon',
  'cantaloupe',
  'honeydew',
  'grapefruit',
  'clementine',
  'nectarine',
  'persimmon',
  'dragonfruit',
  'jackfruit',
  'blackberry',
  'blueberry',
  'raspberry',
  'strawberry',
  'mulberry',
  'cranberry',
  'breadfruit',
  'avocado',
  'date',
  'rambutan',
] as const;

export const VEGETABLES = [
  'okra',
  'yam',
  'cassava',
  'cocoyam',
  'spinach',
  'kale',
  'cabbage',
  'carrot',
  'broccoli',
  'cauliflower',
  'eggplant',
  'pepper',
  'tomato',
  'onion',
  'garlic',
  'ginger',
  'pumpkin',
  'squash',
  'zucchini',
  'cucumber',
  'celery',
  'radish',
  'turnip',
  'beetroot',
  'parsnip',
  'leek',
  'shallot',
  'asparagus',
  'artichoke',
  'lettuce',
  'arugula',
  'fennel',
  'scallion',
  'waterleaf',
  'bitterleaf',
  'potato',
] as const;

export const GRAINS = [
  'rice',
  'millet',
  'sorghum',
  'fonio',
  'maize',
  'corn',
  'wheat',
  'barley',
  'oats',
  'rye',
  'quinoa',
  'spelt',
  'teff',
  'amaranth',
  'buckwheat',
  'bulgur',
  'farro',
  'kamut',
  'couscous',
  'semolina',
] as const;

export const USERNAME_WORDS = [...FRUITS, ...VEGETABLES, ...GRAINS] as const;

function toTitleCaseWord(word: string): string {
  return word ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word;
}

export function formatUsername(value: string): string {
  return value
    .split('_')
    .map(toTitleCaseWord)
    .join('_');
}

export function isValidUsername(value: unknown): value is string {
  return typeof value === 'string' && /^Unconditional_[A-Z][a-z]+$/.test(value);
}

function isLegacyOrValidUsername(value: unknown): value is string {
  return typeof value === 'string' && /^unconditional_[a-z]+$/i.test(value);
}

export function generateUsername(random: () => number = Math.random): string {
  const raw = random();
  const sample = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999999, raw)) : 0;
  const word = USERNAME_WORDS[Math.floor(sample * USERNAME_WORDS.length)];
  return `${USERNAME_PREFIX}${toTitleCaseWord(word)}`;
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readStoredUsername(storage: Pick<Storage, 'getItem'> | null = defaultStorage()): string | null {
  if (!storage) return null;
  try {
    const value = storage.getItem(USERNAME_STORAGE_KEY);
    return isLegacyOrValidUsername(value) ? formatUsername(value) : null;
  } catch {
    return null;
  }
}

export function ensureUsername(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = defaultStorage(),
  random: () => number = Math.random,
): string {
  const existing = readStoredUsername(storage);
  if (existing) {
    try {
      if (storage?.getItem(USERNAME_STORAGE_KEY) !== existing) {
        storage?.setItem(USERNAME_STORAGE_KEY, existing);
      }
    } catch {
      // Keep the formatted username in memory when storage is unavailable.
    }
    return existing;
  }
  const created = generateUsername(random);
  try {
    storage?.setItem(USERNAME_STORAGE_KEY, created);
  } catch {
    // Keep the generated username in memory when storage is unavailable.
  }
  return created;
}
