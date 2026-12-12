import { NextResponse } from 'next/server';

const FINNHUB_QUOTE_URL = 'https://finnhub.io/api/v1/quote';
const SYMBOLS = ['LVMUY', 'PPRUY', 'HESAY', 'PRDSY'] as const;

type FinnhubQuote = {
  c?: number;
  dp?: number;
  t?: number;
  error?: string;
};

type MarketQuote = {
  symbol: string;
  price: number;
  changePercent: number;
  timestamp: number | null;
  datetime: string | null;
};

function normalizeQuote(symbol: string, quote: FinnhubQuote): MarketQuote | null {
  const price = quote.c;
  const changePercent = quote.dp;
  const timestamp = quote.t;

  if (!Number.isFinite(price) || !Number.isFinite(changePercent)) {
    return null;
  }

  return {
    symbol,
    price: price as number,
    changePercent: changePercent as number,
    timestamp: Number.isFinite(timestamp) && timestamp !== 0 ? (timestamp as number) : null,
    datetime:
      Number.isFinite(timestamp) && timestamp !== 0
        ? new Date((timestamp as number) * 1000).toISOString()
        : null,
  };
}

const noStoreHeaders = { 'Cache-Control': 'no-store' };
const quoteCacheHeaders = {
  'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=3600',
};

async function fetchQuote(symbol: string, apiKey: string) {
  const searchParams = new URLSearchParams({ symbol, token: apiKey });
  const response = await fetch(`${FINNHUB_QUOTE_URL}?${searchParams}`, {
    cache: 'no-store',
  });
  const payload = (await response.json()) as FinnhubQuote;

  if (!response.ok || payload.error) {
    throw new Error(payload.error ?? `HTTP ${response.status}`);
  }

  return normalizeQuote(symbol, payload);
}

export async function GET() {
  const apiKey = process.env.FINNHUB_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: 'Finnhub is not configured.' },
      { status: 503, headers: noStoreHeaders },
    );
  }

  try {
    const results = await Promise.all(
      SYMBOLS.map(async (symbol) => {
        try {
          return await fetchQuote(symbol, apiKey);
        } catch (error) {
          console.error(`Finnhub quote request failed for ${symbol}:`, error);
          return null;
        }
      }),
    );
    const quotes = results.filter((quote): quote is MarketQuote => quote !== null);

    if (quotes.length === 0) {
      return NextResponse.json(
        { error: 'No market quotes were returned.' },
        { status: 502, headers: noStoreHeaders },
      );
    }

    return NextResponse.json(
      { quotes, provider: 'Finnhub', fetchedAt: new Date().toISOString() },
      { headers: quoteCacheHeaders },
    );
  } catch (error) {
    console.error('Unable to load Finnhub quotes:', error);
    return NextResponse.json(
      { error: 'Market data is unavailable.' },
      { status: 502, headers: noStoreHeaders },
    );
  }
}
