'use client';

import GameButton from '@/components/GameButton';
import styles from './ScreenSizeNotice.module.css';

export default function ScreenSizeNotice({ showEmailLink = false }: { showEmailLink?: boolean }) {
  function emailLink() {
    const link = new URL(window.location.pathname, window.location.origin).href;
    const subject = encodeURIComponent('Venus of Benin — Episode I');
    window.location.href = `mailto:?subject=${subject}&body=${encodeURIComponent(link)}`;
  }

  return (
    <aside
      className={showEmailLink ? `${styles.notice} ${styles.emailNotice}` : styles.notice}
      aria-label="Viewing recommendation"
    >
      Venus of Benin is best viewed on desktops. Please use &gt; 900px
      {showEmailLink && (
        <GameButton className={styles.emailButton} type="button" onClick={emailLink}>
          Send Link to Email
        </GameButton>
      )}
    </aside>
  );
}
