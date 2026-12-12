'use client';

import { useEffect, useRef } from 'react';
import { getTitleTheme, selectTitleTheme, TITLE_THEME_STORAGE_KEY } from '@/lib/title-theme';

export default function SceneLoading() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let titleTheme: ReturnType<typeof getTitleTheme>;
    try {
      let savedTitleTheme = window.sessionStorage.getItem(TITLE_THEME_STORAGE_KEY);
      if (!savedTitleTheme) {
        titleTheme = selectTitleTheme();
        savedTitleTheme = titleTheme.id;
        window.sessionStorage.setItem(TITLE_THEME_STORAGE_KEY, savedTitleTheme);
      } else {
        titleTheme = getTitleTheme(savedTitleTheme);
      }
    } catch {
      titleTheme = selectTitleTheme();
    }
    const colors = titleTheme.colors;
    document.documentElement.style.setProperty('--venus-title-primary', colors.primary);

    const directions = [
      { x: 1.2, y: 0.2 },
      { x: 0.2, y: 1.2 },
      { x: -1.2, y: 0.2 },
      { x: -0.2, y: -1.2 },
    ];
    const shadowDirectionKey = 'venus-title-shadow-direction';
    let directionIndex = -1;
    try {
      const savedDirection = Number(window.sessionStorage.getItem(shadowDirectionKey));
      if (Number.isInteger(savedDirection) && savedDirection >= 0 && savedDirection < directions.length) {
        directionIndex = savedDirection;
      } else {
        directionIndex = Math.floor(Math.random() * directions.length);
        window.sessionStorage.setItem(shadowDirectionKey, String(directionIndex));
      }
    } catch {
      directionIndex = Math.floor(Math.random() * directions.length);
    }
    const direction = directions[directionIndex];
    const layers = Array.from({ length: 40 }, (_, index) =>
      `${((index + 1) * direction.x).toFixed(1)}px ${((index + 1) * direction.y).toFixed(1)}px 0 ${colors.shadow}`
    );
    layers.push(`${(50 * direction.x).toFixed(1)}px ${(50 * direction.y).toFixed(1)}px 60px rgba(0,0,0,0.8)`);
    element.style.textShadow = layers.join(', ');
  }, []);

  return <div ref={ref} id="loading" role="status" aria-label="Loading scene">0%</div>;
}
