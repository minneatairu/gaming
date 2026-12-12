import type { ReactNode } from 'react';

export default function SceneInfoModal({ children }: { children: ReactNode }) {
  return (
    <div id="info-modal" aria-hidden="true" role="dialog" aria-modal="true" aria-label="About BBL" tabIndex={-1}>
      <div className="statement-panel">
        <button id="info-modal-close" className="modal-close" type="button" aria-label="Close information modal">
          ×
        </button>
        <div className="statement-copy" tabIndex={0}>{children}</div>
      </div>
    </div>
  );
}
