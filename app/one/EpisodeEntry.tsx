'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import MobileCupidScene from './MobileCupidScene';
import { createTitleTextShadow, getTitleTheme, TITLE_THEME_STORAGE_KEY } from '@/lib/title-theme';

const beninCityTimeZone = 'Africa/Lagos';
const introStarCount = 20;

const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: beninCityTimeZone,
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const timeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: beninCityTimeZone,
  hour: 'numeric',
  minute: '2-digit',
});

export default function EpisodeEntry({ children }: { children: ReactNode }) {
  const [compact, setCompact] = useState<boolean | null>(null);
  const [started, setStarted] = useState(false);
  const [renderMode, setRenderMode] = useState<'full' | 'optimized' | null>(null);
  const entering = renderMode !== null;
  const [openedAt, setOpenedAt] = useState<Date | null>(null);
  const [themeId, setThemeId] = useState<string | null>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const introBodyRef = useRef<HTMLParagraphElement>(null);
  const introStarsRef = useRef<HTMLDivElement>(null);
  const introContentRef = useRef<HTMLDivElement>(null);
  const introNoteRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    setCompact(window.matchMedia('(hover: none) and (pointer: coarse)').matches);
    setOpenedAt(new Date());
    try {
      setThemeId(window.sessionStorage.getItem(TITLE_THEME_STORAGE_KEY));
    } catch {
      // Use the default title theme when storage is unavailable.
    }
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.inert = !started;
    if (started) scene.focus({ preventScroll: true });
  }, [started]);

  useEffect(() => {
    const field = introStarsRef.current;
    const content = introContentRef.current;
    const note = introNoteRef.current;
    if (compact !== false || started || !field || !content || !note) return;

    const stars = Array.from(field.querySelectorAll<HTMLSpanElement>('.episode-entry-star'));
    const candidates = Array.from({ length: introStarCount * 12 }, () => ({
      x: Math.random(),
      y: Math.random(),
    }));
    const placeStars = () => {
      const viewport = field.getBoundingClientRect();
      const textBounds = [content.getBoundingClientRect(), note.getBoundingClientRect()];
      const margin = 16;
      const placed: { x: number; y: number }[] = [];
      for (const point of candidates) {
        if (placed.length === stars.length) break;
        const x = viewport.left + margin + point.x * (viewport.width - 2 * margin);
        const y = viewport.top + margin + point.y * (viewport.height - 2 * margin);
        const overlapsText = textBounds.some(rect => x > rect.left - margin && x < rect.right + margin &&
          y > rect.top - margin && y < rect.bottom + margin);
        if (overlapsText || placed.some(star => Math.hypot(star.x - x, star.y - y) < 32)) continue;
        placed.push({ x, y });
      }
      stars.forEach((star, index) => {
        const point = placed[index];
        star.hidden = !point;
        if (!point) return;
        star.style.left = `${point.x - viewport.left}px`;
        star.style.top = `${point.y - viewport.top}px`;
      });
    };
    placeStars();
    const observer = new ResizeObserver(placeStars);
    for (const element of [field, content, note]) observer.observe(element);
    return () => observer.disconnect();
  }, [compact, started]);

  useEffect(() => {
    const introBody = introBodyRef.current;
    if (!introBody || compact !== false || entering) return;

    const stars = Array.from(introBody.querySelectorAll('.episode-entry-star'));
    if (stars.length < 2) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let remaining = [...stars];
    let activeStar: Element | undefined;
    const blinkTimer = window.setInterval(() => {
      activeStar?.removeAttribute('data-blinking');
      if (reducedMotion.matches) return;

      if (remaining.length === 0) remaining = [...stars];
      const candidates = remaining.filter(star => star !== activeStar);
      activeStar = candidates[Math.floor(Math.random() * candidates.length)];
      activeStar?.setAttribute('data-blinking', '');
      remaining = remaining.filter(star => star !== activeStar);
    }, 950);

    return () => {
      window.clearInterval(blinkTimer);
      activeStar?.removeAttribute('data-blinking');
    };
  }, [compact, entering]);

  if (compact) return <MobileCupidScene />;

  const { colors } = getTitleTheme(themeId);
  const titleShadow = createTitleTextShadow(colors.shadow, 40);
  const titleColor = `var(--venus-title-primary, ${colors.primary})`;

  return (
    <>
      <div
        className="episode-entry-scene"
        style={{
          '--episode-title-shadow': titleShadow,
          '--episode-title-color': titleColor,
          '--venus-search-tip-shadow': createTitleTextShadow(colors.shadow, 10),
          '--cupid-gallery-shadow-color': colors.shadow,
          '--cupid-gallery-title-shadow': createTitleTextShadow(colors.shadow, 14),
          '--cupid-id-text-color': titleColor,
          '--cupid-id-row-shadow': createTitleTextShadow(colors.shadow, 5),
        } as CSSProperties}
        ref={sceneRef}
        tabIndex={-1}
        data-render-mode={renderMode ?? undefined}
        aria-hidden={started ? undefined : true}
      >
        {compact === false && children}
      </div>
      {!started && (
        <section
          className={entering ? 'episode-entry episode-entry-exiting' : 'episode-entry'}
          style={{ color: titleColor }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="episode-entry-title"
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && event.animationName === 'episode-entry-exit') {
              setStarted(true);
            }
          }}
        >
          <div className="episode-entry-scattered-stars" ref={introStarsRef} aria-hidden="true">
            {Array.from({ length: introStarCount }, (_, index) => (
              <span key={index} className="episode-entry-star" hidden style={{ animationDelay: `${index * -180}ms` }}>
                &#9733;
              </span>
            ))}
          </div>
          <div className="episode-entry-content" ref={introContentRef}>
            <h1 id="episode-entry-title" style={{ textShadow: titleShadow }}>
              {openedAt ? (
                <>It&apos;s <time dateTime={openedAt.toISOString()}>{dateFormat.format(openedAt)} @ {timeFormat.format(openedAt)}</time> @ Venus HQ.</>
              ) : '@ Venus HQ.'}
            </h1>
            <p ref={introBodyRef}>
              You&apos;ve just triggered Venus&apos; CUPIDs to search for pre-1897 Benin Bronzes via eBay in real-time{' '}
              <span className="episode-entry-star" aria-hidden="true">&#9733;</span>&nbsp;
              Here&apos;s how to explore the 3D comic:&nbsp;click and drag to navigate{' '}
              <span className="episode-entry-star" aria-hidden="true">&#9733;</span>{' '}
              Scroll up/down to zoom{' '}
              <span className="episode-entry-star" aria-hidden="true">&#9733;</span>{' '}
              Tap a CUPID to view stats.
            </p>
            <div className="episode-entry-actions">
              <button type="button" disabled={entering} onClick={() => setRenderMode('full')}>Full HQ</button>
              <button type="button" disabled={entering} onClick={() => setRenderMode('optimized')}>Optimized HQ</button>
            </div>
          </div>
          <p className="episode-entry-mode-note" ref={introNoteRef}>
            Full HQ=Includes 3rd person&nbsp;&nbsp;&nbsp;<span aria-hidden="true">&#9733;</span>&nbsp;&nbsp;&nbsp;Optimized HQ=Fewer features
          </p>
        </section>
      )}
    </>
  );
}
