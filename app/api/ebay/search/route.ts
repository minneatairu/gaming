import { NextResponse } from 'next/server';

import { isBeninArchiveTitle, isExcludedBeninTitle, isIyobaIdiaListingTitle } from '@/lib/server/ebay-archive';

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
};

const EBAY_TOKEN_URL = 'https://api.ebay.com/identity/v1/oauth2/token';
const EBAY_SEARCH_URL = 'https://api.ebay.com/buy/browse/v1/item_summary/search';

const getEbayAccessToken = async () => {
  const clientId = process.env.EBAY_CLIENT_ID;
  const clientSecret = process.env.EBAY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      'Missing eBay API credentials. Set EBAY_CLIENT_ID and EBAY_CLIENT_SECRET.'
    );
  }

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  const response = await fetch(EBAY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',
    cache: 'no-store',
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Unable to get eBay access token: ${details}`);
  }

  const data = (await response.json()) as { access_token: string };
  return data.access_token;
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const q = searchParams.get('q')?.trim();
  const idiaOnly = searchParams.get('subject') === 'idia';
  const limitParam = searchParams.get('limit');
  const offsetParam = searchParams.get('offset');

  // Marketplace can be:
  // US
  // UK / GB
  // DE
  // WORLDWIDE
  //
  // Defaults to US so existing requests continue to work.
  const marketplaceParam =
    searchParams.get('marketplace')?.trim().toUpperCase() ?? 'US';

  const limit = Number.parseInt(limitParam ?? '12', 10);
  const offset = Number.parseInt(offsetParam ?? '0', 10);

  const marketplaceConfig = {
    US: {
      marketplaceId: 'EBAY_US',
      region: null,
    },

    UK: {
      marketplaceId: 'EBAY_GB',
      region: null,
    },

    GB: {
      marketplaceId: 'EBAY_GB',
      region: null,
    },

    DE: {
      marketplaceId: 'EBAY_DE',
      region: null,
    },

    WORLDWIDE: {
      marketplaceId: 'EBAY_GB',
      region: 'WORLDWIDE',
    },
  } as const;

  const marketplace =
    marketplaceConfig[
      marketplaceParam as keyof typeof marketplaceConfig
    ];

  if (!marketplace) {
    return NextResponse.json(
      {
        error:
          'Invalid marketplace. Use US, UK (or GB), DE, or WORLDWIDE.',
      },
      { status: 400 }
    );
  }

  if (!q) {
    return NextResponse.json(
      { error: 'Missing query parameter q.' },
      { status: 400 }
    );
  }

  if (
    Number.isNaN(limit) ||
    Number.isNaN(offset) ||
    limit < 1 ||
    limit > 200 ||
    offset < 0
  ) {
    return NextResponse.json(
      {
        error:
          'Invalid pagination params. Use limit between 1 and 200, and offset >= 0.',
      },
      { status: 400 }
    );
  }

  try {
    const accessToken = await getEbayAccessToken();

    const searchUrl = new URL(EBAY_SEARCH_URL);

    const refinement = q.replace(/\bbenin\s+bronze\b/ig, '').trim();
    const isQueenIdiaSearch = /\bqueen\s+idia\b/i.test(q);
    const bronzeQuery = refinement ? `Benin bronze ${refinement}` : 'Benin bronze';
    searchUrl.searchParams.set('q', isQueenIdiaSearch ? q : bronzeQuery);
    searchUrl.searchParams.set('limit', String(limit));
    searchUrl.searchParams.set('offset', String(offset));

    // For the worldwide CUPID, use the GB marketplace
    // while allowing item locations worldwide.
    if (marketplace.region) {
      searchUrl.searchParams.set(
        'filter',
        `itemLocationRegion:${marketplace.region}`
      );
    }

    const response = await fetch(searchUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'X-EBAY-C-MARKETPLACE-ID': marketplace.marketplaceId,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      const details = await response.text();
      throw new Error(`eBay search failed: ${details}`);
    }

    const data = (await response.json()) as {
      itemSummaries?: EbayItemSummary[];
      total?: number;
      limit?: number;
      offset?: number;
    };

    const resolvedLimit = data.limit ?? limit;
    const resolvedOffset = data.offset ?? offset;
    const total = data.total ?? 0;

    const nextOffset =
      resolvedOffset + resolvedLimit < total
        ? resolvedOffset + resolvedLimit
        : null;

    const previousOffset =
      resolvedOffset - resolvedLimit >= 0
        ? resolvedOffset - resolvedLimit
        : null;

    const itemSummaries = (data.itemSummaries ?? []).filter(
      (item) =>
        (idiaOnly ? isIyobaIdiaListingTitle(item.title) : isBeninArchiveTitle(item.title)) &&
        !isExcludedBeninTitle(item.title)
    );

    return NextResponse.json({
      marketplace: {
        requested: marketplaceParam,
        marketplaceId: marketplace.marketplaceId,
        region: marketplace.region,
      },

      items: itemSummaries.map((item) => ({
        id: item.itemId,
        title: item.title,
        priceValue: item.price?.value ?? null,
        priceCurrency: item.price?.currency ?? null,
        imageUrl: item.image?.imageUrl ?? null,
        itemWebUrl: item.itemWebUrl ?? null,
        condition: item.condition ?? null,
      })),

      pagination: {
        total,
        limit: resolvedLimit,
        offset: resolvedOffset,
        nextOffset,
        previousOffset,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown error';

    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}