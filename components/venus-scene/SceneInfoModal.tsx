'use client';

import type { ReactNode } from 'react';
import ReadingMenu from './ReadingMenu';
import s from './SceneInfoModal.module.css';

export default function SceneInfoModal({ children }: { children: ReactNode }) {
  return <ReadingMenu id="info-modal" title="About Unconditionally Yours">
    <article className={s.reading}>{children}</article>
  </ReadingMenu>;
}
