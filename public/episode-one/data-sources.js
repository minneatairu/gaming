// Network access for the scene. Both endpoints are server-side proxies; the Benin
// archive endpoint reads Supabase and never asks eBay on a visitor's behalf.
export async function loadMarketQuotes() {
    const response = await fetch('/api/market-quotes', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Market quote request failed (${response.status})`);
    return response.json();
}

export async function loadRecommendationFeed() {
    const [response, cartResponse] = await Promise.all([
        fetch('/api/recommendations', { cache: 'no-store' }),
        fetch('/api/venus-cart?history=all', { cache: 'no-store' }).catch(() => null),
    ]);
    if (!response.ok) throw new Error(`Recommendation feed request failed (${response.status})`);

    const feed = await response.json();
    let savedItemIds = [];
    if (cartResponse?.ok) {
        const cart = await cartResponse.json().catch(() => ({}));
        savedItemIds = Array.isArray(cart.items)
            ? cart.items.map((item) => String(item?.id || '')).filter(Boolean)
            : [];
    }
    const dialogueItemIds = [...new Set(
        (feed.categories || [])
            .flatMap((category) => category.dialogueItems || [])
            .map((item) => String(item?.id || ''))
            .filter(Boolean)
    )];
    const sharedSeenItemIds = [];
    for (let offset = 0; offset < dialogueItemIds.length; offset += 500) {
        const itemIds = dialogueItemIds.slice(offset, offset + 500);
        try {
            const historyResponse = await fetch('/api/dialogue-history', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'check', itemIds }),
                cache: 'no-store',
            });
            if (!historyResponse.ok) {
                console.error('Shared dialogue history is unavailable.', historyResponse.status);
                break;
            }
            const history = await historyResponse.json();
            if (Array.isArray(history.seenItemIds)) {
                sharedSeenItemIds.push(...history.seenItemIds.map(String));
            }
        } catch (error) {
            console.error('Could not load shared dialogue history.', error);
            break;
        }
    }
    return { ...feed, savedItemIds, sharedSeenItemIds };
}

export async function markDialogueListingHeard(itemId) {
    if (!itemId) throw new Error('This listing has no archive ID.');
    const response = await fetch('/api/dialogue-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'claim', itemId: String(itemId) }),
        cache: 'no-store',
    });
    if (!response.ok) {
        throw new Error(`Could not update shared dialogue history (${response.status}).`);
    }
    return response.json();
}

export async function loadDesireIndex() {
    const response = await fetch('/api/desire-index', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Desire index request failed (${response.status})`);
    return response.json();
}


export function announceVenusCartItemAdded(item) {
    window.dispatchEvent(new CustomEvent('venus-cart-item-added', { detail: item }));
}

export async function addToVenusCart(item, addedBy, cupidRating, { deferEvent = false } = {}) {
    if (!item?.id) throw new Error('This listing has no archive ID.');
    const amount = Number(item.priceValue);
    const usdEquivalent = item.priceUsdEquivalent != null && Number.isFinite(Number(item.priceUsdEquivalent))
        ? Number(item.priceUsdEquivalent)
        : String(item.priceCurrency || '').toUpperCase() === 'USD' && Number.isFinite(amount)
            ? amount
            : null;
    if (usdEquivalent == null || usdEquivalent < 1000) {
        throw new Error('Only listings worth at least $1,000 USD equivalent can be added.');
    }
    const response = await fetch('/api/venus-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: item.id, addedBy, cupidRating }),
    });
    if (!response.ok) throw new Error(`Could not save listing (${response.status}).`);
    const result = await response.json();
    if (result.alreadySaved) return null;
    if (!deferEvent) announceVenusCartItemAdded(result.item);
    return result.item;
}
