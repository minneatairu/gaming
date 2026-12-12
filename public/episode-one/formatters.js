export function extractDialoguePrices(text) {
            return [...new Set(String(text).match(/\$\d+(?:\.\d+)?k\b/gi) || [])];
        }


export function formatCartStarburstPrice(item) {
            const currentBid = Number(item?.currentBidPriceValue);
            const useCurrentBid = item?.buyingOptions?.includes('AUCTION') &&
                Number.isFinite(currentBid) && currentBid > 0;
            const amount = useCurrentBid ? currentBid : Number(item?.priceValue);
            const currency = String(
                useCurrentBid ? item?.currentBidPriceCurrency || item?.priceCurrency : item?.priceCurrency
            ).trim().toUpperCase();
            if (!Number.isFinite(amount) || amount < 1000) return null;

            const symbols = { USD: '$', GBP: '£', EUR: '€' };
            const symbol = symbols[currency] || currency + ' ';
            const label = amount >= 1000
                ? String(Math.ceil(amount / 1000)) + 'k'
                : String(Math.ceil(amount));
            return symbol + label;
        }
