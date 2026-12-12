import type { ReactNode } from 'react';

export default function SceneInfoModal({ children }: { children: ReactNode }) {
  return (
    <div id="info-modal" aria-hidden="true" role="dialog" aria-modal="true" aria-label="About CUPID" tabIndex={-1}>
      <button id="info-modal-close" className="modal-close" type="button" aria-label="Close information modal">
        ×
      </button>
      <div className="modal-content">
        {children}
      </div>
    </div>
  );
}
