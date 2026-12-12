'use client';

import { useEffect, useRef, useState } from 'react';

export type MarketQuote = {
  symbol: string;
  price: number;
  changePercent: number;
  timestamp: number | null;
  datetime: string | null;
};

type MarketQuoteResponse = {
  quotes?: MarketQuote[];
};

type MarketQuotesWindow = Window & {
  __VENUS_MARKET_QUOTES__?: Record<string, MarketQuote>;
};

const MARKET_QUOTE_REFRESH_INTERVAL_MS = 15 * 60 * 1000;
export function useSceneMarketQuotes() {
  const [quotes, setQuotes] = useState<Record<string, MarketQuote>>({});
  const quotesRef = useRef<Record<string, MarketQuote>>({});

  useEffect(() => {
    let disposed = false;
    let inFlight = false;
    let pollingTimer: number | null = null;

    const refreshQuotes = async () => {
      if (disposed || inFlight || document.hidden) return;
      inFlight = true;
      try {
        const response = await fetch('/api/market-quotes');
        if (!response.ok) throw new Error(`Market quote request failed (${response.status})`);
        const payload = (await response.json()) as MarketQuoteResponse;
        if (disposed || !Array.isArray(payload.quotes)) return;
        const nextQuotes = Object.fromEntries(
          payload.quotes.map((quote) => [quote.symbol, quote]),
        );
        const marketWindow = window as MarketQuotesWindow;
        const mergedQuotes = {
          ...marketWindow.__VENUS_MARKET_QUOTES__,
          ...quotesRef.current,
          ...nextQuotes,
        };
        quotesRef.current = mergedQuotes;
        marketWindow.__VENUS_MARKET_QUOTES__ = mergedQuotes;
        setQuotes(mergedQuotes);
        window.dispatchEvent(
          new CustomEvent('venus-market-quotes-updated', { detail: mergedQuotes }),
        );
      } catch (error) {
        console.warn('Keeping the last market quotes:', error);
      } finally {
        inFlight = false;
      }
    };

    const updatePolling = () => {
      if (pollingTimer !== null) {
        window.clearInterval(pollingTimer);
        pollingTimer = null;
      }
      if (document.hidden) return;
      void refreshQuotes();
      pollingTimer = window.setInterval(
        () => void refreshQuotes(),
        MARKET_QUOTE_REFRESH_INTERVAL_MS,
      );
    };

    document.addEventListener('visibilitychange', updatePolling);
    updatePolling();
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', updatePolling);
      if (pollingTimer !== null) window.clearInterval(pollingTimer);
    };
  }, []);

  return quotes;
}
