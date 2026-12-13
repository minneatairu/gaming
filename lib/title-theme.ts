export const TITLE_TEXT_COLORS = { primary: '#10b981', shadow: '#0096ff' } as const;
export const TITLE_THEME_STORAGE_KEY = 'venus-title-theme';

export const TITLE_THEMES = {
  'black-red': {
    id: 'black-red',
    floor: { sky: '#000000', background: '#000000', checker: '#ef4444' },
    colors: {
      ...TITLE_TEXT_COLORS,
      checker: '#ef4444',
      accent: '#38bdf8',
      nowPlaying: '#4ade80',
      comingSoon: '#f3e6bd',
    },
  },
  'black-cream': {
    id: 'black-cream',
    floor: { sky: '#000000', background: '#000000', checker: '#f3e6bd' },
    colors: {
      ...TITLE_TEXT_COLORS,
      checker: '#f3e6bd',
      accent: '#38bdf8',
      nowPlaying: '#4ade80',
      comingSoon: '#f3e6bd',
    },
  },
  'sky-emerald': {
    id: 'sky-emerald',
    floor: {
      sky: 'linear-gradient(to bottom, #38bdf8 0%, #0369a1 100%)',
      background: '#000000',
      checker: '#10b981',
    },
    colors: {
      ...TITLE_TEXT_COLORS,
      checker: '#10b981',
      accent: '#fed959',
      nowPlaying: '#4ade80',
      comingSoon: '#93c5fd',
    },
  },
} as const;

export type TitleThemeId = keyof typeof TITLE_THEMES;
export type TitleTheme = (typeof TITLE_THEMES)[TitleThemeId];
export type TitleThemeColors = TitleTheme['colors'];
export type TitleThemeColorRole = keyof TitleThemeColors;

export const DEFAULT_TITLE_THEME_ID: TitleThemeId = 'black-red';

export function isTitleThemeId(value: unknown): value is TitleThemeId {
  return typeof value === 'string' && value in TITLE_THEMES;
}

export function getTitleTheme(value: unknown): TitleTheme {
  return TITLE_THEMES[isTitleThemeId(value) ? value : DEFAULT_TITLE_THEME_ID];
}

export function selectTitleTheme(random: () => number = Math.random): TitleTheme {
  const ids = Object.keys(TITLE_THEMES) as TitleThemeId[];
  return TITLE_THEMES[ids[Math.floor(random() * ids.length)] ?? DEFAULT_TITLE_THEME_ID];
}

export function resolveTitleThemeColors(value: unknown): TitleThemeColors {
  return getTitleTheme(value).colors;
}

export function resolveTitleThemeColor(
  value: unknown,
  role: TitleThemeColorRole,
): TitleThemeColors[TitleThemeColorRole] {
  return resolveTitleThemeColors(value)[role];
}

export function createTitleTextShadow(color: string, depth: number): string {
  const layers = Array.from({ length: depth }, (_, i) => `${i + 1}px ${i + 1}px 0 ${color}`);
  layers.push(`${depth + 10}px ${depth + 10}px 40px rgba(0,0,0,0.8)`);
  return layers.join(', ');
}
