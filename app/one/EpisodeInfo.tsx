'use client';

import GameButton from '@/components/GameButton';
import { useEffect, useRef, useState } from 'react';

export default function EpisodeInfo() {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const closeModal = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <GameButton size="icon"
        ref={triggerRef}
        type="button"
        aria-label="About Episode I"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
        className="fixed bottom-5 left-5 z-20 flex h-10 w-10 items-center justify-center rounded-full border-2 bg-black/80 text-lg font-bold italic backdrop-blur-sm transition duration-200 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 sm:bottom-8 sm:left-8"
        style={{
          color: 'var(--title-primary)',
          borderColor: 'var(--title-primary)',
          boxShadow: '3px 3px 0 var(--title-shadow)',
          outlineColor: 'var(--title-accent)',
        }}
      >
        i
      </GameButton>

      {isOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="episode-info-title"
            className="relative w-full max-w-sm rounded-2xl border-2 bg-black p-6 text-left sm:p-7"
            style={{
              color: 'var(--title-primary)',
              borderColor: 'var(--title-primary)',
              boxShadow: '8px 8px 0 var(--title-shadow)',
            }}
          >
            <p
              className="mb-2 text-xs font-bold uppercase tracking-[0.24em]"
              style={{ color: 'var(--title-accent)' }}
            >
              About
            </p>
            <h2
              id="episode-info-title"
              className="text-2xl font-black uppercase italic tracking-tight"
              style={{ textShadow: '2px 2px 0 var(--title-shadow)' }}
            >
              Episode I
            </h2>
            <p
              className="mt-4 text-sm leading-relaxed"
              style={{ color: 'var(--title-coming-soon)' }}
            >
              Episode I is coming soon.
            </p>
            <p
              className="mt-5 border-t pt-4 text-xs font-bold leading-relaxed"
              style={{
                color: 'var(--title-coming-soon)',
                borderColor: 'var(--title-primary)',
              }}
            >
              Supported by Artistic Production Grant from Goethe-Institut South Africa.
            </p>
          </section>
        </div>
      )}
    </>
  );
}
