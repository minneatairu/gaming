'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import TitleScreen from '@/components/TitleScreen';
import Starfield from '@/components/Starfield';
import { getTitleTheme, selectTitleTheme, TITLE_THEME_STORAGE_KEY } from '@/lib/title-theme';

export default function HomeTitleScreen() {
  const router = useRouter();
  // Render a complete title on the server and the first client render.
  const [theme, setTheme] = useState(() => getTitleTheme(null));
  const [direction, setDirection] = useState({ x: 1, y: 1 });

  useEffect(() => {
    setTheme(selectTitleTheme());
    const directions = [{ x: 1, y: 1 }, { x: -1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: -1 },
      { x: 1.2, y: .2 }, { x: -1.2, y: .2 }, { x: .2, y: 1.2 }, { x: -.2, y: -1.2 }];
    setDirection(directions[Math.floor(Math.random() * directions.length)]);
  }, []);

  useEffect(() => {
    try { window.sessionStorage.setItem(TITLE_THEME_STORAGE_KEY, theme.id); } catch {}
    document.documentElement.style.setProperty('--venus-title-primary', theme.colors.primary);
  }, [theme]);

  function start() {
    // Storage restrictions must never prevent navigation.
    try { window.sessionStorage.setItem(TITLE_THEME_STORAGE_KEY, theme.id); } catch {}
    const audio = new Audio('/start.mp3');
    audio.play().catch(() => {});
    router.push('/episodes');
  }

  return (
    <main className="min-h-screen w-full bg-black">
      <Starfield />
      <TitleScreen onStart={start} primaryColor={theme.colors.primary}
        shadowColor={theme.colors.shadow} shadowDirection={direction} />
    </main>
  );
}
