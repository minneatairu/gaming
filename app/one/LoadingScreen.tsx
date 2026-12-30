'use client';

interface LoadingScreenProps {
  reduced?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export default function LoadingScreen({
  reduced = false,
  error = null,
  onRetry,
}: LoadingScreenProps) {
  return (
    <div
      className="loading-screen"
      data-reduced={reduced || undefined}
      role={error ? 'alert' : 'status'}
      aria-live={error ? 'assertive' : 'polite'}
      aria-label="Loading The Home Leopards"
    >
      <div className="loading-bar-slot">
        {error ? (
          <div className="loading-error">
            <p className="loading-error-message">{error}</p>
            {onRetry && (
              <button type="button" className="loading-retry-link" onClick={onRetry}>
                Try Again
              </button>
            )}
          </div>
        ) : (
          <span className="loading-label">Starting The Home Leopards</span>
        )}
      </div>
    </div>
  );
}
