'use client';

import { useEffect, useRef, useState } from 'react';
import { useSceneMarketQuotes } from './useSceneMarketQuotes';
import { sceneContent } from '@/components/venus-scene/sceneContent';

const STOCKS = sceneContent.marketStocks;

function formatChange(changePercent: number | undefined) {
  if (typeof changePercent !== 'number' || !Number.isFinite(changePercent)) return '—';
  const direction = changePercent > 0 ? '▲' : changePercent < 0 ? '▼' : '';
  const signed = changePercent >= 0 ? '+' : '';
  return `${signed}${changePercent.toFixed(2)}%${direction ? `  ${direction}` : ''}`;
}

export default function SceneTicker({ repetitions = 4 }: { repetitions?: number }) {
  const quotes = useSceneMarketQuotes();
  const [renderRepetitions, setRenderRepetitions] = useState(repetitions);
  const viewportRef = useRef<HTMLDivElement>(null);
  const firstSegmentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    const firstSegment = firstSegmentRef.current;
    if (!viewport || !firstSegment) return;

    const fitTickerLoop = () => {
      const viewportWidth = viewport.getBoundingClientRect().width;
      const segmentWidth = firstSegment.getBoundingClientRect().width;
      if (viewportWidth <= 0 || segmentWidth <= 0) return;

      // Scroll exactly half of an even number of identical segments, while keeping
      // at least one full viewport of ticker content after the loop point.
      const segmentsPerHalf = Math.max(1, Math.ceil(viewportWidth / segmentWidth));
      const requiredSegments = Math.max(repetitions, segmentsPerHalf * 2);
      const evenSegments = requiredSegments % 2 === 0 ? requiredSegments : requiredSegments + 1;
      setRenderRepetitions((current) => current === evenSegments ? current : evenSegments);
    };

    fitTickerLoop();
    const observer = new ResizeObserver(fitTickerLoop);
    observer.observe(viewport);
    observer.observe(firstSegment);
    return () => observer.disconnect();
  }, [quotes, repetitions]);

  return (
    <aside id="ticker-hud" aria-label="Market data ticker">
      <div className="ticker-viewport" ref={viewportRef}>
        <div
          className="ticker-track"
          style={{ animationDuration: `${35 * renderRepetitions / 4}s` }}
        >
          {Array.from({ length: renderRepetitions }, (_, repetition) => (
            <div
              className="ticker-segment"
              key={repetition}
              ref={repetition === 0 ? firstSegmentRef : undefined}
            >
              {STOCKS.map((stock) => {
                const quote = quotes[stock.symbol];
                const change = quote?.changePercent;
                const trend = typeof change === 'number' && change > 0
                  ? 'up'
                  : typeof change === 'number' && change < 0
                    ? 'down'
                    : 'neutral';
                const updatedAt = quote?.datetime
                  ? ` · Quote time: ${new Date(quote.datetime).toLocaleString()}`
                  : '';
                return (
                  <div className="ticker-card" title={`${stock.label} market movement${updatedAt}`} key={stock.symbol}>
                    <button
                      className="ticker-brand ticker-cupid-trigger"
                      type="button"
                      aria-label={`Open ${stock.cupidId} ID card`}
                      onClick={() => window.dispatchEvent(new CustomEvent('venus-open-cupid-id', {
                        detail: { cupidId: stock.cupidId },
                      }))}
                    >
                      {stock.label}
                    </button>
                    <span className={`ticker-change ${trend} change-${stock.symbol}`}>
                      {formatChange(change)}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
