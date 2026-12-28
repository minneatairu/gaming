'use client';

import { useEffect, type ReactNode } from 'react';
import { createGamepadMenuPoller } from '../../public/episode-one/menu-navigation';
import s from './SceneInfoModal.module.css';

type Props = {
  id: string;
  title: string;
  children: ReactNode;
  editorial?: boolean;
  onClose?: () => void;
};

export function ReadingMenuChevron() {
  return <span className={s.chevron} aria-hidden="true"><svg viewBox="0 0 10 12"><path d="M2 1.5L8.5 6L2 10.5V1.5Z" fill="currentColor" /></svg></span>;
}

export default function ReadingMenu({ id, title, children, onClose, editorial = false }: Props) {
  useEffect(() => {
    const dialog = document.getElementById(id) as HTMLDialogElement | null;
    if (!dialog) return;
    const actions = () => [...dialog.querySelectorAll<HTMLButtonElement>('[role="tab"], #replay-gameplay-tutorial, #replay-intro, [data-reading-action], footer button')].filter(button => !button.disabled && !button.hidden);
    const poller = createGamepadMenuPoller({
      isActive: () => Boolean(dialog.open),
      onNavigate: (delta: number) => {
        const buttons = actions();
        if (!buttons.length) return;
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        buttons[(index + delta + buttons.length) % buttons.length].focus({ preventScroll: true });
      },
      onConfirm: () => (document.activeElement as HTMLButtonElement)?.click?.(),
      onCancel: () => dialog.close(),
    });
    const observer = new MutationObserver(() => { if (dialog.open) poller.start(); else poller.stop(); });
    observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
    return () => { observer.disconnect(); poller.stop(); };
  }, [id]);
  return <dialog id={id} className={editorial ? `${s.dialog} ${s.editorial}` : s.dialog} aria-labelledby={`${id}-title`} onClose={onClose}>
    <div className={s.page}>
      <header className={s.header}><h2 id={`${id}-title`} className={s.title}>{title}</h2></header>
      <div className={s.scroll} tabIndex={editorial ? undefined : 0}>{children}</div>
      <footer className={s.footer}>
        <form method="dialog"><button type="submit" className={s.menuAction} data-selected="true"><ReadingMenuChevron /><span>BACK</span></button></form>
      </footer>
    </div>
  </dialog>;
}
