const BASE_URL = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api';
const BASE_CURRENCIES = ['usd', 'eur', 'gbp'] as const;
const TARGET_CURRENCY = 'ngn' as const;
const DATE_LOOKBACK_DAYS = 7;
const DAY_SECONDS = 86400;
const SPOTIFY_MARKET = 'US';
const SPOTIFY_TOP_TRACKS_LIMIT = 5;
const ALPHAVANTAGE_API_KEY = process.env.ALPHAVANTAGE_API_KEY ?? 'F9ROYWAQY2UTE8M3';
const ALPHAVANTAGE_BASE_URL = 'https://www.alphavantage.co/query';
const WEATHER_API_URL = 'https://api.open-meteo.com/v1/forecast';
const WEATHER_LATITUDE = 6.335;
const WEATHER_LONGITUDE = 5.6275;

const LUXURY_STOCKS = [
  { name: 'LVMH', symbols: ['MC.PAR', 'LVMUY'] },
  { name: 'Kering', symbols: ['KER.PAR', 'PPRUY'] },
  { name: 'Hermès', symbols: ['RMS.PAR', 'HESAY'] },
] as const;

const SPOTIFY_ARTISTS = [
  { id: '687cZJR45JO7jhk1LHIbgq', name: 'Tems' },
  { id: '3ZpEKRjHaHANcpk10u6Ntq', name: 'Ayra Starr' },
  { id: '3SozjO3Lat463tQICI9LcE', name: 'Tyla' },
] as const;

type BaseCurrency = (typeof BASE_CURRENCIES)[number];

type CurrencyApiResponse = {
  date: string;
} & Record<string, Record<string, number> | string>;

type RateTable = Record<BaseCurrency, number>;

type DashboardData = {
  date: string;
  rates: RateTable;
};

type SpotifyTokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
};

type SpotifyTrack = {
  id: string;
  name: string;
  popularity: number;
  external_urls?: {
    spotify?: string;
  };
};

type SpotifyTopTracksResponse = {
  tracks: SpotifyTrack[];
};

type SpotifyArtistTopTracks = {
  artistId: string;
  artistName: string;
  tracks: SpotifyTrack[];
};

type AlphaVantageGlobalQuoteResponse = {
  'Global Quote'?: {
    '01. symbol'?: string;
    '05. price'?: string;
    '09. change'?: string;
    '10. change percent'?: string;
    '07. latest trading day'?: string;
    '08. previous close'?: string;
  };
};

type StockQuote = {
  symbol: string;
  name: string;
  latestTradingDay: string;
  price: number;
  previousClose: number;
  change: number;
  changePercent: string;
};

type StockQuoteRow = {
  name: string;
  quote: StockQuote | null;
  error?: string;
};

type WeatherApiResponse = {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
  };
};

type WeatherDashboardData = {
  temperatureC: number;
  weatherCode: number;
  summary: string;
};

const displayNames: Record<BaseCurrency, string> = {
  usd: 'US Dollar (USD)',
  eur: 'Euro (EUR)',
  gbp: 'British Pound (GBP)',
};

function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

async function fetchRatesForDate(dateTag: string, baseCurrency: BaseCurrency): Promise<CurrencyApiResponse> {
  const endpoint = `${BASE_URL}@${dateTag}/v1/currencies/${baseCurrency}.json`;

  const response = await fetch(endpoint, { next: { revalidate: 3600 } });

  if (!response.ok) {
    throw new Error(`Failed to fetch ${baseCurrency.toUpperCase()} rates for ${dateTag}.`);
  }

  return response.json();
}

function normalizeRates(baseCurrency: BaseCurrency, payload: CurrencyApiResponse): number {
  const rates = payload[baseCurrency];

  if (!rates || typeof rates !== 'object') {
    throw new Error(`Unexpected API payload for ${baseCurrency.toUpperCase()}.`);
  }

  const value = (rates as Record<string, number>)[TARGET_CURRENCY];

  if (typeof value !== 'number') {
    throw new Error(`Missing ${TARGET_CURRENCY.toUpperCase()} rate in ${baseCurrency.toUpperCase()} payload.`);
  }

  return value;
}

async function fetchDashboardData(dateTag: string): Promise<DashboardData> {
  const results = await Promise.all(BASE_CURRENCIES.map((currency) => fetchRatesForDate(dateTag, currency)));

  const date = results[0].date;

  const rates = BASE_CURRENCIES.reduce((acc, baseCurrency, index) => {
    acc[baseCurrency] = normalizeRates(baseCurrency, results[index]);
    return acc;
  }, {} as RateTable);

  return { date, rates };
}

async function fetchRecentHistoricalData(): Promise<DashboardData> {
  for (let dayOffset = 1; dayOffset <= DATE_LOOKBACK_DAYS; dayOffset += 1) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - dayOffset);
    const dateTag = formatDate(date);

    try {
      return await fetchDashboardData(dateTag);
    } catch {
      // Try earlier dates if this one is unavailable.
    }
  }

  throw new Error('Could not load historical exchange rates in the past week.');
}

async function getSpotifyAccessToken(): Promise<string> {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('Missing Spotify credentials. Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in your .env file.');
  }

  const encodedCredentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${encodedCredentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    next: { revalidate: DAY_SECONDS },
  });

  if (!response.ok) {
    throw new Error('Unable to authenticate with Spotify API.');
  }

  const tokenData = (await response.json()) as SpotifyTokenResponse;

  return tokenData.access_token;
}

async function fetchArtistTopTracks(accessToken: string, artistId: string): Promise<SpotifyTrack[]> {
  const response = await fetch(
    `https://api.spotify.com/v1/artists/${artistId}/top-tracks?market=${SPOTIFY_MARKET}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      next: { revalidate: DAY_SECONDS },
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to load Spotify top tracks for artist ${artistId}.`);
  }

  const payload = (await response.json()) as SpotifyTopTracksResponse;

  return payload.tracks.slice(0, SPOTIFY_TOP_TRACKS_LIMIT);
}

async function fetchSpotifyDashboardData(): Promise<SpotifyArtistTopTracks[]> {
  const token = await getSpotifyAccessToken();

  return Promise.all(
    SPOTIFY_ARTISTS.map(async (artist) => ({
      artistId: artist.id,
      artistName: artist.name,
      tracks: await fetchArtistTopTracks(token, artist.id),
    })),
  );
}

function formatRate(value: number): string {
  return value.toFixed(4);
}

function parseQuoteNumber(rawValue: string | undefined, fieldName: string, symbol: string): number {
  if (!rawValue) {
    throw new Error(`Missing "${fieldName}" in Alpha Vantage quote for ${symbol}.`);
  }

  const parsed = Number(rawValue);

  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid "${fieldName}" value in Alpha Vantage quote for ${symbol}.`);
  }

  return parsed;
}

function getWeatherSummary(code: number): string {
  if (code === 0) return 'Clear sky';
  if ([1, 2, 3].includes(code)) return 'Partly cloudy';
  if ([45, 48].includes(code)) return 'Foggy';
  if ([51, 53, 55, 56, 57].includes(code)) return 'Drizzle';
  if ([61, 63, 65, 66, 67].includes(code)) return 'Rain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snow';
  if ([80, 81, 82].includes(code)) return 'Rain showers';
  if ([95, 96, 99].includes(code)) return 'Thunderstorm';
  return 'Weather update unavailable';
}

async function fetchWeatherDashboardData(): Promise<WeatherDashboardData | null> {
  const params = new URLSearchParams({
    latitude: String(WEATHER_LATITUDE),
    longitude: String(WEATHER_LONGITUDE),
    current: 'temperature_2m,weather_code',
  });

  const response = await fetch(`${WEATHER_API_URL}?${params.toString()}`, {
    next: { revalidate: 900 },
  });

  if (!response.ok) {
    throw new Error('Failed to fetch weather data.');
  }

  const payload = (await response.json()) as WeatherApiResponse;
  const temperature = payload.current?.temperature_2m;
  const weatherCode = payload.current?.weather_code;

  if (typeof temperature !== 'number' || typeof weatherCode !== 'number') {
    return null;
  }

  return {
    temperatureC: temperature,
    weatherCode,
    summary: getWeatherSummary(weatherCode),
  };
}

async function fetchLuxuryStockQuote(
  name: string,
  symbol: string,
): Promise<StockQuote> {
  const params = new URLSearchParams({
    function: 'GLOBAL_QUOTE',
    symbol,
    apikey: ALPHAVANTAGE_API_KEY,
  });

  const response = await fetch(`${ALPHAVANTAGE_BASE_URL}?${params.toString()}`, {
    next: { revalidate: 86400 },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch stock quote for ${name} (${symbol}).`);
  }

  const payload = (await response.json()) as AlphaVantageGlobalQuoteResponse;
  const quote = payload['Global Quote'];

  if (!quote || Object.keys(quote).length === 0) {
    throw new Error(`No quote data returned for ${name} (${symbol}).`);
  }

  return {
    symbol: quote['01. symbol'] ?? symbol,
    name,
    latestTradingDay: quote['07. latest trading day'] ?? 'N/A',
    price: parseQuoteNumber(quote['05. price'], '05. price', symbol),
    previousClose: parseQuoteNumber(quote['08. previous close'], '08. previous close', symbol),
    change: parseQuoteNumber(quote['09. change'], '09. change', symbol),
    changePercent: quote['10. change percent'] ?? 'N/A',
  };
}

async function fetchLuxuryStocksDashboardData(): Promise<StockQuoteRow[]> {
  const rows = await Promise.all(
    LUXURY_STOCKS.map(async (stock) => {
      let lastError = '';

      for (const symbol of stock.symbols) {
        try {
          const quote = await fetchLuxuryStockQuote(stock.name, symbol);
          return { name: stock.name, quote } satisfies StockQuoteRow;
        } catch (error) {
          lastError = error instanceof Error ? error.message : 'Unexpected stock quote error.';
        }
      }

      return {
        name: stock.name,
        quote: null,
        error: lastError || 'Could not load quote for this company.',
      } satisfies StockQuoteRow;
    }),
  );

  return rows;
}

export default async function ExchangeDashboardPage() {
  const [currentDay, previousDay, spotifyArtists, luxuryStocks, weatherData] = await Promise.all([
    fetchDashboardData('latest'),
    fetchRecentHistoricalData(),
    fetchSpotifyDashboardData().catch(() => [] as SpotifyArtistTopTracks[]),
    fetchLuxuryStocksDashboardData().catch(() => [] as StockQuoteRow[]),
    fetchWeatherDashboardData().catch(() => null),
  ]);
  const tomorrow = new Date(`${currentDay.date}T00:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const nextDayLabel = formatDate(tomorrow);

  return (
    <main className="min-h-screen bg-[#eaebde] px-6 py-10 font-google-sans-code font-normal uppercase text-gray-700 [&_*]:font-normal">
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <section className="border border-slate-800/30 p-6">
          <header className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
              <h1 className="text-base tracking-tight">Currency Exchange</h1>
              <p className="text-base">
                today ({nextDayLabel})
              </p>
            </div>
          </header>

          <div className="mt-5 overflow-x-auto border border-slate-800/30">
            <table className="w-full min-w-[720px] border-collapse text-base">
              <thead className="bg-[#E6E6FA] text-left">
              <tr>
                <th className="px-4 py-3">Foreign Currency</th>
                <th className="px-4 py-3">Local Currency</th>
                <th className="px-4 py-3">Current Day Rate</th>
                <th className="px-4 py-3">Previous Day Rate</th>
                <th className="px-4 py-3">Change</th>
              </tr>
              </thead>
              <tbody>
                {BASE_CURRENCIES.map((baseCurrency) => {
                  const currentRate = currentDay.rates[baseCurrency];
                  const previousRate = previousDay.rates[baseCurrency];
                  const change = currentRate - previousRate;
                  const isPositive = change >= 0;

                  return (
                    <tr key={`${baseCurrency}-${TARGET_CURRENCY}`} className="border-t border-slate-800/30">
                      <td className="px-4 py-3">{displayNames[baseCurrency]}</td>
                      <td className="px-4 py-3">Naira (NGN)</td>
                      <td className="px-4 py-3">{formatRate(currentRate)}</td>
                      <td className="px-4 py-3">{formatRate(previousRate)}</td>
                      <td className={`px-4 py-3 ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {isPositive ? '+' : ''}
                        {formatRate(change)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="border border-slate-800/30 p-6">
          <h2 className="text-base tracking-tight">Luxury Stocks</h2>

          {luxuryStocks.length === 0 ? (
            <p className="mt-4 text-base text-amber-300">
              Stock data is currently unavailable. Alpha Vantage may be rate-limited or blocked from this environment.
            </p>
          ) : (
            <div className="mt-5 overflow-x-auto border border-slate-800/30">
              <table className="w-full min-w-[760px] border-collapse text-base">
                <thead className="bg-[#E6E6FA] text-left">
                  <tr>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Symbol</th>
                    <th className="px-4 py-3">Price (USD)</th>
                    <th className="px-4 py-3">Previous Close</th>
                    <th className="px-4 py-3">Change</th>
                    <th className="px-4 py-3">Change %</th>
                    <th className="px-4 py-3">Latest Trading Day</th>
                  </tr>
                </thead>
                <tbody>
                  {luxuryStocks.map((stockRow) => {
                    if (!stockRow.quote) {
                      return (
                        <tr key={stockRow.name} className="border-t border-slate-800/30">
                          <td className="px-4 py-3">{stockRow.name}</td>
                          <td className="px-4 py-3" colSpan={6}>
                            <span className="text-amber-300">{stockRow.error ?? 'Quote unavailable.'}</span>
                          </td>
                        </tr>
                      );
                    }

                    const { quote } = stockRow;
                    const isPositive = quote.change >= 0;

                    return (
                      <tr key={quote.symbol} className="border-t border-slate-800/30">
                        <td className="px-4 py-3">{quote.name}</td>
                        <td className="px-4 py-3 uppercase">{quote.symbol}</td>
                        <td className="px-4 py-3">{quote.price.toFixed(2)}</td>
                        <td className="px-4 py-3">{quote.previousClose.toFixed(2)}</td>
                        <td className={`px-4 py-3 ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isPositive ? '+' : ''}
                          {quote.change.toFixed(2)}
                        </td>
                        <td className={`px-4 py-3 ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {quote.changePercent}
                        </td>
                        <td className="px-4 py-3">{quote.latestTradingDay}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="border border-slate-800/30 p-6">
          <p className="mt-1 text-base">Current weather conditions for Benin City, Nigeria.</p>

          {weatherData ? (
            <div className="mt-4 grid gap-3 text-base md:grid-cols-3">
              <div className="border border-slate-800/30 p-4">
                <p className="text-slate-400">Temperature</p>
                <p className="mt-1 text-black">{weatherData.temperatureC.toFixed(1)}°C</p>
              </div>
              <div className="border border-slate-800/30 p-4">
                <p className="text-slate-400">Condition</p>
                <p className="mt-1 text-black">{weatherData.summary}</p>
              </div>
              <div className="border border-slate-800/30 p-4">
                <p className="text-slate-400">Weather code</p>
                <p className="mt-1 text-black">{weatherData.weatherCode}</p>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-base text-amber-300">Weather data is currently unavailable.</p>
          )}
        </section>

        <section className="border border-slate-800/30 p-6">
          <p className="text-base">
            Top {SPOTIFY_TOP_TRACKS_LIMIT} Spotify tracks ({SPOTIFY_MARKET} market) for Tems, Ayra Starr, and Tyla.
          </p>

          {spotifyArtists.length === 0 ? (
            <p className="mt-4 text-base text-amber-300">
              Spotify data is unavailable. Add valid Spotify credentials to your .env file.
            </p>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {spotifyArtists.map((artist) => (
                <article key={artist.artistId} className="border border-slate-800/30 p-4">
                  <h3 className="text-base">{artist.artistName}</h3>
                  <ul className="mt-3 space-y-2 text-base">
                    {artist.tracks.map((track) => (
                      <li key={track.id} className="flex items-start justify-between gap-3">
                        {track.external_urls?.spotify ? (
                          <a
                            href={track.external_urls.spotify}
                            target="_blank"
                            rel="noreferrer"
                            className="text-slate-200 underline decoration-slate-500 hover:text-white"
                          >
                            {track.name}
                          </a>
                        ) : (
                          <span className="text-slate-200">{track.name}</span>
                        )}
                        <span className="shrink-0 text-base text-slate-400">popularity {track.popularity}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          )}
        </section>

      </div>
    </main>
  );
}
