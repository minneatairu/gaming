export const USERNAME_PREFIX = 'Unconditional_';
export const USERNAME_STORAGE_KEY = 'unconditional-username';
export const USERNAME_SUFFIX_MAX_LENGTH = 24;

export const USERNAME_PROMPTS = [
  'Your alias is Unconditional + the last thing you ate.',
  'Your alias is Unconditional + the last thing you bought.',
] as const;

export type UsernamePrompt = (typeof USERNAME_PROMPTS)[number];

const VALID_USERNAME_PATTERN = new RegExp(`^Unconditional_[A-Za-z0-9]{1,${USERNAME_SUFFIX_MAX_LENGTH}}$`);
const STORED_USERNAME_PATTERN = new RegExp(`^unconditional_[a-z0-9]{1,${USERNAME_SUFFIX_MAX_LENGTH}}$`, 'i');

export function pickUsernamePrompt(random: () => number = Math.random): UsernamePrompt {
  const raw = random();
  const sample = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999999, raw)) : 0;
  return USERNAME_PROMPTS[Math.floor(sample * USERNAME_PROMPTS.length)];
}

/**
 * Strip spaces and unsupported characters from the user-entered suffix,
 * allowing only ASCII letters and digits up to USERNAME_SUFFIX_MAX_LENGTH.
 */
export function sanitizeUsernameSuffix(raw: string): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^a-zA-Z0-9]/g, '').slice(0, USERNAME_SUFFIX_MAX_LENGTH);
}

/**
 * Normalize the first character of the sanitized suffix to uppercase while
 * preserving any intentional casing or digits the player typed (e.g. Guava, PS5, IcedCoffee).
 */
export function formatUsernameSuffix(raw: string): string {
  const clean = sanitizeUsernameSuffix(raw);
  if (!clean) return '';
  return clean[0].toUpperCase() + clean.slice(1);
}

/**
 * Build the complete username (`Unconditional_<Suffix>`) from a raw suffix.
 * Returns an empty string if the sanitized suffix is empty.
 */
export function buildUsername(rawSuffix: string): string {
  const suffix = formatUsernameSuffix(rawSuffix);
  return suffix ? `${USERNAME_PREFIX}${suffix}` : '';
}

export function formatUsername(value: string): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  const rawSuffix = /^unconditional_/i.test(trimmed)
    ? trimmed.slice(USERNAME_PREFIX.length)
    : trimmed;
  return buildUsername(rawSuffix);
}

export function isValidUsername(value: unknown): value is string {
  return typeof value === 'string' && VALID_USERNAME_PATTERN.test(value);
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
    if (typeof value !== 'string' || !STORED_USERNAME_PATTERN.test(value)) return null;
    const formatted = formatUsername(value);
    return isValidUsername(formatted) ? formatted : null;
  } catch {
    return null;
  }
}

export function saveUsername(
  usernameOrSuffix: string,
  storage: Pick<Storage, 'setItem'> | null = defaultStorage(),
): string | null {
  const formatted = formatUsername(usernameOrSuffix);
  if (!isValidUsername(formatted)) return null;
  try {
    storage?.setItem(USERNAME_STORAGE_KEY, formatted);
  } catch {
    // Keep the confirmed username in memory when storage is unavailable.
  }
  return formatted;
}
