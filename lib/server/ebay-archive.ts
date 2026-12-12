export const ARCHIVE_CATEGORIES = [
  {
    code: 'benin',
    queries: [
      'Benin bronze',
      'Queen Idia',
      'Hermès Trésor Royal du Bénin',
      'Hermes Royal Treasure of Benin',
    ],
  },
  { code: 'gucci', queries: ['Gucci'] },
  { code: 'hermes', queries: ['Hermès'] },
  { code: 'lvmh', queries: ['Louis Vuitton'] },
  { code: 'prada', queries: ['Prada'] },
] as const;

export type ArchiveCategory = 'lvmh' | 'gucci' | 'hermes' | 'prada' | 'benin';
type ActiveArchiveCategory = (typeof ARCHIVE_CATEGORIES)[number]['code'];

export type ArchiveMarketplace =
  | 'US'
  | 'UK'
  | 'DE'
  | 'WORLDWIDE';

export type ArchiveSeller = {
  username: string | null;
  feedbackPercentage: string | null;
  feedbackScore: number | null;
  sellerAccountType: string | null;
};

export type ArchiveAspect = {
  name: string;
  values: string[];
};

export type ArchiveAuthentication = {
  qualifiedPrograms: string[];
  authenticityVerification: unknown | null;
  addOnServices: unknown[];
};

export type ArchiveLocation = {
  city: string | null;
  stateOrProvince: string | null;
  postalCode: string | null;
  country: string | null;
};

export type ArchiveItem = {
  id: string;
  title: string;
  priceValue: string | null;
  priceCurrency: string | null;
  // USD conversion is fixed at archive capture time so visitors share the same cutoff.
  priceUsdEquivalent?: number | null;
  priceUsdRate?: number | null;
  priceFxDate?: string | null;
  imageUrl: string | null;
  itemWebUrl: string | null;
  condition: string | null;
  itemCreationDate: string | null;
  buyingOptions: string[];
  bronzeCarryover?: boolean;
  detailFetchedAt?: string;
  bidCount?: number | null;
  currentBidPriceValue?: string | null;
  currentBidPriceCurrency?: string | null;

  // Search assignment and eBay marketplace where the listing was found.
  marketplace?: ArchiveMarketplace | null;
  sourceMarketplaceId?: string;

  // Physical location associated with the eBay listing.
  itemLocation?: ArchiveLocation | null;

  seller: ArchiveSeller | null;
  topRatedBuyingExperience: boolean | null;
  aspects: ArchiveAspect[];
  authentication: ArchiveAuthentication;
};

export type ArchiveBatch = {
  category: ArchiveCategory;
  observed_at: string;
  items: ArchiveItem[];
};

const EXCLUDED_BENIN_TITLE_PHRASES = [
  'dan hicks',
  'brutish museum',
];
const BENIN_BOOK_TITLE_PATTERN = /\b(?:books?|booklets?|paperbacks?|hardcovers?|isbn)\b/;
const BENIN_EXCLUDED_REGION_PATTERN = /\b(?:yoruba|igbo|ashanti)\b/;

function normalizeBeninSearchTitle(title: string) {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isBeninHermesDesignerListing(title: string) {
  const normalizedTitle = normalizeBeninSearchTitle(title);
  return (
    normalizedTitle.includes('hermes tresor royal du benin') ||
    normalizedTitle.includes('hermes royal treasure of benin')
  );
}

export function isIyobaIdiaListingTitle(title: string) {
  const normalized = normalizeBeninSearchTitle(title);
  return /\b(?:queen|iyoba|reine|regina|reina|konigin) idia\b/.test(normalized) ||
    (/\bbenin\b/.test(normalized) && /\bidia\b/.test(normalized) &&
      /\b(?:mask|head|bust|statue|sculpture|masque|maschera|mascara|busto)\b/.test(normalized));
}

export function isBeninArchiveTitle(title: string) {
  const normalizedTitle = normalizeBeninSearchTitle(title);
  const isBronzeListing =
    normalizedTitle.includes('benin') && /\b(?:bronzes?|bronz[oi]|bronces?)\b/.test(normalizedTitle);
  const isQueenIdiaListing = /\b(?:queen|reine|regina|reina) idia\b/.test(normalizedTitle);
  const isHermesRoyalTreasureListing = isBeninHermesDesignerListing(title);

  return isBronzeListing || isQueenIdiaListing || isHermesRoyalTreasureListing;
}

export function isArchiveCategoryTitle(category: ArchiveCategory, title: string) {
  const normalizedTitle = normalizeBeninSearchTitle(title);
  if (category === 'benin') return isBeninArchiveTitle(title);
  if (category === 'gucci') return normalizedTitle.includes('gucci');
  if (category === 'hermes') return normalizedTitle.includes('hermes');
  if (category === 'lvmh') return normalizedTitle.includes('louis vuitton');
  if (category === 'prada') return normalizedTitle.includes('prada');
  return false;
}

export function isPriceAtLeastNativeAmount(
  item: Pick<ArchiveItem, 'priceValue'>,
  threshold: number,
) {
  const amount = Number(item.priceValue);
  return Number.isFinite(amount) && amount >= threshold;
}

export function isExcludedBeninTitle(title: string) {
  const normalizedTitle = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  return EXCLUDED_BENIN_TITLE_PHRASES.some((phrase) =>
    normalizedTitle.includes(phrase)
  ) || BENIN_BOOK_TITLE_PATTERN.test(normalizedTitle) ||
    BENIN_EXCLUDED_REGION_PATTERN.test(normalizedTitle);
}

type EbaySeller = {
  username?: string;
  feedbackPercentage?: string;
  feedbackScore?: number;
  sellerAccountType?: string;
};

type EbayItemLocation = {
  city?: string;
  stateOrProvince?: string;
  postalCode?: string;
  country?: string;
};

type EbayItemSummary = {
  itemId: string;
  title: string;
  price?: {
    value?: string;
    currency?: string;
  };
  image?: {
    imageUrl?: string;
  };
  itemWebUrl?: string;
  condition?: string;
  itemCreationDate?: string;
  buyingOptions?: string[];
  seller?: EbaySeller;
  qualifiedPrograms?: string[];
  topRatedBuyingExperience?: boolean;
  itemLocation?: EbayItemLocation;
};

type EbayLocalizedAspect = {
  localizedName?: string;
  localizedValues?: string[];
};

type EbayItemDetail = {
  categoryIdPath?: string;
  localizedAspects?: EbayLocalizedAspect[];
  bidCount?: number;
  currentBidPrice?: {
    value?: string;
    currency?: string;
  };
  seller?: EbaySeller;
  authenticityVerification?: unknown;
  addOnServices?: unknown[];
  itemLocation?: EbayItemLocation;
};

const EBAY_BOOKS_CATEGORY_ID = '267';

function isEbayBooksCategoryPath(categoryIdPath?: string) {
  return (categoryIdPath ?? '').split('|').includes(EBAY_BOOKS_CATEGORY_ID);
}

type MarketplaceConfig = {
  label: ArchiveMarketplace;
  marketplaceId: string;
  region?: 'WORLDWIDE';
};

type CollectedSummary = EbayItemSummary & {
  marketplace: ArchiveMarketplace;
  marketplaceId: string;
};

type EnrichableArchiveItem = ArchiveItem & {
  ebayItemId: string;
  ebayMarketplaceId: string;
};

const BENIN_MARKETPLACES: MarketplaceConfig[] = [
  {
    label: 'UK',
    marketplaceId: 'EBAY_GB',
  },
  {
    label: 'US',
    marketplaceId: 'EBAY_US',
  },
  {
    label: 'DE',
    marketplaceId: 'EBAY_DE',
  },
  {
    label: 'WORLDWIDE',
    marketplaceId: 'EBAY_GB',
    region: 'WORLDWIDE',
  },
];

const WORLDWIDE_ROTATION = [
  { marketplaceId: 'EBAY_FR', queries: ['Bronze du Bénin', 'Reine Idia'] },
  { marketplaceId: 'EBAY_IT', queries: ['Bronzo del Benin', 'Regina Idia'] },
  { marketplaceId: 'EBAY_ES', queries: ['Bronce de Benín', 'Reina Idia'] },
  { marketplaceId: 'EBAY_CA', queries: ['Benin bronze', 'Bronze du Bénin'] },
  { marketplaceId: 'EBAY_AU', queries: ['Benin bronze', 'Queen Idia'] },
];

 function normalizeSeller(
  seller?: EbaySeller
): ArchiveSeller | null {
  if (!seller) return null;

  return {
    username: seller.username ?? null,
    feedbackPercentage: seller.feedbackPercentage ?? null,
    feedbackScore: Number.isFinite(seller.feedbackScore)
      ? seller.feedbackScore!
      : null,
    sellerAccountType: seller.sellerAccountType ?? null,
  };
}

function normalizeLocation(
  location?: EbayItemLocation
): ArchiveLocation | null {
  if (!location) return null;

  const city =
    String(location.city ?? '').trim() || null;

  const stateOrProvince =
    String(location.stateOrProvince ?? '').trim() || null;

  const postalCode =
    String(location.postalCode ?? '').trim() || null;

  const country =
    String(location.country ?? '').trim() || null;

  if (
    !city &&
    !stateOrProvince &&
    !postalCode &&
    !country
  ) {
    return null;
  }

  return {
    city,
    stateOrProvince,
    postalCode,
    country,
  };
}

function normalizeAspects(
  aspects?: EbayLocalizedAspect[]
): ArchiveAspect[] {
  return (aspects ?? [])
    .map((aspect) => ({
      name: String(aspect.localizedName ?? '').trim(),
      values: (aspect.localizedValues ?? [])
        .map((value) => String(value).trim())
        .filter(Boolean),
    }))
    .filter(
      (aspect) =>
        aspect.name &&
        aspect.values.length
    );
}

async function getEbayAccessToken(
  clientId: string,
  clientSecret: string
) {
  const tokenResponse = await fetch(
    'https://api.ebay.com/identity/v1/oauth2/token',
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${clientId}:${clientSecret}`
        ).toString('base64')}`,
        'Content-Type':
          'application/x-www-form-urlencoded',
      },
      body:
        'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',
      cache: 'no-store',
    }
  );

  if (!tokenResponse.ok) {
    throw new Error(
      `eBay token request failed (${tokenResponse.status}).`
    );
  }

  const { access_token: accessToken } =
    (await tokenResponse.json()) as {
      access_token: string;
    };

  return accessToken;
}

async function fetchItemDetail(
  itemId: string,
  accessToken: string,
  marketplaceId = 'EBAY_US'
): Promise<EbayItemDetail | null> {
  const response = await fetch(
    `https://api.ebay.com/buy/browse/v1/item/${encodeURIComponent(
      itemId
    )}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'X-EBAY-C-MARKETPLACE-ID': marketplaceId,
      },
      cache: 'no-store',
    }
  );

  if (!response.ok) {
    console.warn(
      `eBay getItem failed for ${itemId} on ${marketplaceId} (${response.status}).`
    );

    return null;
  }

  return (await response.json()) as EbayItemDetail;
}

async function mapWithConcurrency<T, R>(
  values: T[],
  concurrency: number,
  mapper: (value: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(values.length);
  let cursor = 0;

  async function worker() {
    while (true) {
      const index = cursor++;

      if (index >= values.length) {
        return;
      }

      results[index] = await mapper(values[index]);
    }
  }

  await Promise.all(
    Array.from(
      {
        length: Math.min(
          concurrency,
          values.length
        ),
      },
      () => worker()
    )
  );

  return results;
}

async function searchMarketplace(
  query: string,
  buyingOption: 'AUCTION' | 'FIXED_PRICE',
  marketplace: MarketplaceConfig,
  accessToken: string,
  expandBronzeSearch = false
): Promise<EbayItemSummary[]> {
  const url = new URL(
    'https://api.ebay.com/buy/browse/v1/item_summary/search'
  );

  url.searchParams.set('q', query);
  url.searchParams.set('sort', 'newlyListed');
  const pageSize = expandBronzeSearch ? 200 : 50;
  url.searchParams.set('limit', String(pageSize));

  const filters = [
    `buyingOptions:{${buyingOption}}`,
  ];

  if (marketplace.region) {
    filters.push(
      `itemLocationRegion:${marketplace.region}`
    );
  }

  url.searchParams.set(
    'filter',
    filters.join(',')
  );

  const results: EbayItemSummary[] = [];
  const maxPages = expandBronzeSearch ? 3 : 1;
  for (let page = 0; page < maxPages; page++) {
    url.searchParams.set('offset', String(page * pageSize));
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'X-EBAY-C-MARKETPLACE-ID':
          marketplace.marketplaceId,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(
        `eBay ${buyingOption.toLowerCase()} search for ${
          marketplace.label
        } failed (${response.status}).`
      );
    }

    const payload = (await response.json()) as {
      itemSummaries?: EbayItemSummary[];
      next?: string;
      total?: number;
    };
    const items = payload.itemSummaries ?? [];
    results.push(...items);
    if (!expandBronzeSearch || !payload.next || items.length === 0) break;
  }
  return results;
}

function enrichArchiveItem(
  item: EnrichableArchiveItem,
  detail: EbayItemDetail | null
): ArchiveItem {
  if (!detail) {
    const {
      ebayItemId: _ebayItemId,
      ebayMarketplaceId: _ebayMarketplaceId,
      ...archiveItem
    } = item;

    return {
      ...archiveItem,
      bidCount: archiveItem.bidCount ?? null,
      currentBidPriceValue: archiveItem.currentBidPriceValue ?? null,
      currentBidPriceCurrency: archiveItem.currentBidPriceCurrency ?? null,
    };
  }

  const {
    ebayItemId: _ebayItemId,
    ebayMarketplaceId: _ebayMarketplaceId,
    ...archiveItem
  } = item;

  return {
    ...archiveItem,

    bidCount: Number.isFinite(detail.bidCount)
      ? detail.bidCount!
      : archiveItem.bidCount ?? null,
    currentBidPriceValue:
      detail.currentBidPrice?.value ?? archiveItem.currentBidPriceValue ?? null,
    currentBidPriceCurrency:
      detail.currentBidPrice?.currency ?? archiveItem.currentBidPriceCurrency ?? null,

    itemLocation:
      normalizeLocation(detail.itemLocation) ??
      archiveItem.itemLocation ??
      null,

    seller:
      normalizeSeller(detail.seller) ??
      archiveItem.seller,

    aspects:
      normalizeAspects(
        detail.localizedAspects
      ),

    authentication: {
      ...archiveItem.authentication,

      authenticityVerification:
        detail.authenticityVerification ??
        null,

      addOnServices:
        Array.isArray(
          detail.addOnServices
        )
          ? detail.addOnServices
          : [],
    },
  };
}

type UsdFxRateRow = {
  date?: string;
  base?: string;
  quote?: string;
  rate?: number;
};

type UsdFxSnapshot = {
  date: string | null;
  rates: Record<string, number>;
};

async function fetchUsdFxSnapshot(): Promise<UsdFxSnapshot> {
  try {
    const response = await fetch(
      'https://api.frankfurter.dev/v2/rates?base=USD',
      { cache: 'no-store' },
    );
    if (!response.ok) throw new Error(`FX request failed (${response.status}).`);

    const rows = await response.json() as UsdFxRateRow[];
    const rates: Record<string, number> = {};
    for (const row of rows) {
      const currency = String(row.quote ?? '').toUpperCase();
      const rate = Number(row.rate);
      if (currency && Number.isFinite(rate) && rate > 0) rates[currency] = rate;
    }
    if (!Object.keys(rates).length) throw new Error('FX response had no usable rates.');

    return { date: rows.find((row) => row.date)?.date ?? null, rates };
  } catch (error) {
    console.warn('Could not load archive FX rates; non-USD listings will be held from recommendations.', error);
    return { date: null, rates: {} };
  }
}

function addUsdEquivalent(item: ArchiveItem, fx: UsdFxSnapshot): ArchiveItem {
  const currentBid = Number(item.currentBidPriceValue);
  const useCurrentBid = item.buyingOptions.includes('AUCTION') &&
    Number.isFinite(currentBid) &&
    currentBid > 0;
  const amount = useCurrentBid ? currentBid : Number(item.priceValue);
  const currency = String(
    useCurrentBid ? item.currentBidPriceCurrency || item.priceCurrency : item.priceCurrency
  ).toUpperCase();
  if (!Number.isFinite(amount) || amount <= 0 || !currency) {
    return { ...item, priceUsdEquivalent: null, priceUsdRate: null, priceFxDate: fx.date };
  }

  const usdPerUnit = currency === 'USD'
    ? 1
    : (() => {
        const usdBaseQuoteRate = fx.rates[currency];
        return Number.isFinite(usdBaseQuoteRate) && usdBaseQuoteRate > 0
          ? 1 / usdBaseQuoteRate
          : null;
      })();

  return {
    ...item,
    priceUsdEquivalent: usdPerUnit == null ? null : Number((amount * usdPerUnit).toFixed(2)),
    priceUsdRate: usdPerUnit,
    priceFxDate: currency === 'USD' ? null : fx.date,
  };
}

export function needsArchiveDetailRefresh(item: ArchiveItem): boolean {
  return !item.detailFetchedAt || item.buyingOptions.includes('AUCTION');
}

export function reuseArchiveDetails(item: ArchiveItem, cached?: ArchiveItem): ArchiveItem {
  if (!cached?.detailFetchedAt) return item;
  return {
    ...item,
    detailFetchedAt: cached.detailFetchedAt,
    aspects: cached.aspects,
    authentication: {
      ...cached.authentication,
      qualifiedPrograms: item.authentication.qualifiedPrograms,
    },
    seller: item.seller ?? cached.seller,
    itemLocation: item.itemLocation ?? cached.itemLocation,
    bidCount: cached.bidCount,
    currentBidPriceValue: cached.currentBidPriceValue,
    currentBidPriceCurrency: cached.currentBidPriceCurrency,
  };
}

export type SearchDiscovery = { category: ArchiveCategory; marketplace: ArchiveMarketplace; item_id: string };

export async function fetchArchiveSamples(cachedItems: ArchiveItem[] = [], onDiscovered?: (items: SearchDiscovery[]) => void, observedAt = new Date()): Promise<
  Record<ActiveArchiveCategory, ArchiveItem[]>
> {
  const clientId = process.env.EBAY_CLIENT_ID;
  const clientSecret = process.env.EBAY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('eBay credentials are not configured.');
  }

  const cachedById = new Map<string, ArchiveItem>();
  // Input is newest first; retain the newest successful detail fetch for each listing.
  for (const item of cachedItems) {
    if (item.detailFetchedAt && !cachedById.has(item.id)) cachedById.set(item.id, item);
  }
  const detailRequests = new Map<string, Promise<EbayItemDetail | null>>();
  // At most 100 searches + 100 detail requests per hourly collection (4,800/day).
  let bronzeDetailCalls = 0;
  let designerDetailCalls = 0;
  const accessToken = await getEbayAccessToken(clientId, clientSecret);
  const samples = {} as Record<ActiveArchiveCategory, ArchiveItem[]>;

  const buyingOptions = ['AUCTION', 'FIXED_PRICE'] as const;
  const searchTasks: Array<{
    code: ActiveArchiveCategory;
    query: string;
    marketplace: MarketplaceConfig;
    buyingOption: typeof buyingOptions[number];
    rotating: boolean;
  }> = ARCHIVE_CATEGORIES.flatMap(({ code, queries }) =>
    queries.flatMap((query) =>
      BENIN_MARKETPLACES.flatMap((marketplace) =>
        buyingOptions.map((buyingOption) => ({
          code,
          query,
          marketplace,
          buyingOption,
          rotating: false,
        })),
      ),
    ),
  );

  const hour = Math.floor(observedAt.getTime() / 3_600_000);
  const { marketplaceId, queries } = WORLDWIDE_ROTATION[hour % WORLDWIDE_ROTATION.length];
  const worldwideMarket: MarketplaceConfig = { label: 'WORLDWIDE', marketplaceId };
  for (const query of queries) {
    for (const buyingOption of buyingOptions) {
      searchTasks.push({ code: 'benin', query, marketplace: worldwideMarket, buyingOption, rotating: true });
    }
  }

  // Keep the core archive available if the supplemental marketplace is down.
  const searchResults = await mapWithConcurrency(searchTasks, 10, async (task) => {
    try {
      const items = await searchMarketplace(
        task.query,
        task.buyingOption,
        task.marketplace,
        accessToken,
        !task.rotating && task.code === 'benin' && !isBeninHermesDesignerListing(task.query),
      );
      return { task, items };
    } catch (error) {
      if (!task.rotating) throw error;
      console.warn(`Supplemental eBay search failed on ${task.marketplace.marketplaceId}.`, error);
      return { task, items: [] };
    }
  });

  const summariesByCategory = new Map<
    ActiveArchiveCategory,
    Map<string, CollectedSummary>
  >();
  for (const { code } of ARCHIVE_CATEGORIES) {
    summariesByCategory.set(code, new Map());
  }

  for (const { task, items } of searchResults) {
    const summaries = summariesByCategory.get(task.code)!;
    for (const item of items) {
      const key = `${task.marketplace.label}:${item.itemId}`;
      const existing = summaries.get(key);
      const options = [
        ...new Set([
          ...(existing?.buyingOptions ?? []),
          ...(item.buyingOptions ?? []),
          task.buyingOption,
        ]),
      ];

      summaries.set(key, {
        ...(existing ?? {}),
        ...item,
        // Keep the existing source for a listing already found by the core search.
        ...(task.rotating ? existing : undefined),
        itemLocation: task.rotating
          ? existing?.itemLocation ?? item.itemLocation
          : item.itemLocation ?? existing?.itemLocation,
        marketplace: task.marketplace.label,
        marketplaceId: task.rotating && existing ? existing.marketplaceId : task.marketplace.marketplaceId,
        buyingOptions: options,
      });
    }
  }

  for (const { code } of ARCHIVE_CATEGORIES) {
    const candidates = [...(summariesByCategory.get(code)?.values() ?? [])]
      .filter(
        (item) =>
          isArchiveCategoryTitle(code, item.title) &&
          (code !== 'benin' || !isExcludedBeninTitle(item.title)) &&
          ((code === 'benin' && !isBeninHermesDesignerListing(item.title)) ||
            isPriceAtLeastNativeAmount(
              { priceValue: item.price?.value ?? null },
              1000,
            )),
      )
      .sort((a, b) => {
        const aDate = Date.parse(a.itemCreationDate ?? '');
        const bDate = Date.parse(b.itemCreationDate ?? '');
        return (Number.isFinite(bDate) ? bDate : 0) -
          (Number.isFinite(aDate) ? aDate : 0);
      });

    // Count qualifying search matches before the designer display/storage sample cap.
    onDiscovered?.(candidates.map(item => ({ category: code, marketplace: item.marketplace, item_id: item.itemId })));

    // Keep designer sampling unchanged while saving every qualifying bronze discovery.
    const marketplaceCounts = new Map<ArchiveMarketplace, number>();
    const selected = candidates.filter((item) => {
      // Bronzes have no storage cap. Benin Hermès listings retain the designer sample limit.
      if (code === 'benin' && !isBeninHermesDesignerListing(item.title)) return true;
      const count = marketplaceCounts.get(item.marketplace) ?? 0;
      if (count >= 20) return false;
      marketplaceCounts.set(item.marketplace, count + 1);
      return true;
    });

    const baseItems: EnrichableArchiveItem[] = selected.map((item) => ({
      id: `${item.marketplace}:${item.itemId}`,
      ebayItemId: item.itemId,
      ebayMarketplaceId: item.marketplaceId,
      title: item.title,
      priceValue: item.price?.value ?? null,
      priceCurrency: item.price?.currency ?? null,
      imageUrl: item.image?.imageUrl ?? null,
      itemWebUrl: item.itemWebUrl ?? null,
      condition: item.condition ?? null,
      itemCreationDate: item.itemCreationDate ?? null,
      buyingOptions: [...new Set(item.buyingOptions ?? [])],
      marketplace: item.marketplace ?? null,
      sourceMarketplaceId: item.marketplaceId,
      itemLocation: normalizeLocation(item.itemLocation),
      seller: normalizeSeller(item.seller),
      topRatedBuyingExperience: item.topRatedBuyingExperience ?? null,
      aspects: [],
      authentication: {
        qualifiedPrograms: [...new Set(item.qualifiedPrograms ?? [])],
        authenticityVerification: null,
        addOnServices: [],
      },
    }));

    samples[code] = (
      await mapWithConcurrency(baseItems, 16, async (freshItem) => {
        const item = { ...freshItem, ...reuseArchiveDetails(freshItem, cachedById.get(freshItem.id)) };
        if (!needsArchiveDetailRefresh(item)) return enrichArchiveItem(item, null);
        let detail: EbayItemDetail | null = null;
        try {
          const key = `${item.ebayMarketplaceId}:${item.ebayItemId}`;
          if (!detailRequests.has(key)) {
            const bronze = code === 'benin' && !isBeninHermesDesignerListing(item.title);
            const withinBudget = bronze ? bronzeDetailCalls < 60 : designerDetailCalls < 40;
            if (withinBudget) {
              if (bronze) bronzeDetailCalls++; else designerDetailCalls++;
              detailRequests.set(key, fetchItemDetail(item.ebayItemId, accessToken, item.ebayMarketplaceId));
            }
          }
          if (detailRequests.has(key)) detail = await detailRequests.get(key)!;
        } catch (error) {
          console.warn(`eBay item detail request failed for ${item.ebayItemId}.`, error);
        }
        if (code === 'benin' && detail && isEbayBooksCategoryPath(detail.categoryIdPath)) {
          return null;
        }
        if (item.detailFetchedAt) {
          // Cached metadata stays intact; only live auction fields are refreshed.
          return {
            ...enrichArchiveItem(item, null),
            bidCount: detail?.bidCount ?? item.bidCount ?? null,
            currentBidPriceValue: detail?.currentBidPrice?.value ?? item.currentBidPriceValue ?? null,
            currentBidPriceCurrency: detail?.currentBidPrice?.currency ?? item.currentBidPriceCurrency ?? null,
          };
        }
        return enrichArchiveItem(detail ? { ...item, detailFetchedAt: new Date().toISOString() } : item, detail);
      })
    ).filter((item): item is ArchiveItem => item !== null);
  }

  const fx = await fetchUsdFxSnapshot();
  for (const code of Object.keys(samples) as ActiveArchiveCategory[]) {
    samples[code] = samples[code]
      .map((item) => addUsdEquivalent(item, fx))
      .filter((item) =>
        (code === 'benin' && !isBeninHermesDesignerListing(item.title)) ||
        isPriceAtLeastNativeAmount(item, 1000),
      );
  }

  return samples;
}
