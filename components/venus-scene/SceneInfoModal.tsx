'use client';

import GameButton from '@/components/GameButton';
import type { ReactNode } from 'react';
import s from './SceneInfoModal.module.css';

export default function SceneInfoModal({ children }: { children: ReactNode }) {
  return (
    <dialog id="info-modal" data-panel-surface="glass" className={s.dialog} aria-labelledby="info-modal-title"
      onClick={event => {
        const dialog = event.currentTarget;
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) dialog.close();
      }}>
      <header>
        <div className={s.titleRow}>
          <h2 id="info-modal-title" className={s.title}>About Unconditionally Yours</h2>
          <form method="dialog">
            <GameButton size="icon" id="info-modal-close" aria-label="Close About">×</GameButton>
          </form>
        </div>
      </header>
      <section id="info-section-0" tabIndex={0}>
        <article>{children}</article>
      </section>
    </dialog>
  );
}
