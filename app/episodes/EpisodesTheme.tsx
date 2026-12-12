'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import {
  createTitleTextShadow,
  DEFAULT_TITLE_THEME_ID,
  getTitleTheme,
  isTitleThemeId,
  TITLE_THEME_STORAGE_KEY,
  type TitleThemeId,
} from '@/lib/title-theme';

type ThemeProperties = CSSProperties & Record<`--title-${string}`, string>;

export default function EpisodesTheme({ children }: { children: ReactNode }) {
  const [themeId, setThemeId] = useState<TitleThemeId>(DEFAULT_TITLE_THEME_ID);

  useEffect(() => {
    const storedThemeId = window.sessionStorage.getItem(TITLE_THEME_STORAGE_KEY);
    if (isTitleThemeId(storedThemeId)) setThemeId(storedThemeId);
  }, []);

  const colors = getTitleTheme(themeId).colors;
  const properties: ThemeProperties = {
    '--title-text-shadow': createTitleTextShadow(colors.shadow, 40),
    '--title-small-shadow': createTitleTextShadow(colors.shadow, 3),
    '--title-primary': colors.primary,
    '--title-shadow': colors.shadow,
    '--title-checker': colors.checker,
    '--title-accent': colors.accent,
    '--title-now-playing': colors.nowPlaying,
    '--title-coming-soon': colors.comingSoon,
  };

  return <div className="episodes-home-typography" style={properties}>{children}</div>;
}

