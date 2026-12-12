// Pure listing and market value formatters used by Episode One dialogue and reactions.
export function formatMarketPercentage(value) {
            const rounded = Number(value.toFixed(2));
            if (rounded === 0) return '0.00%';
            return `${rounded > 0 ? '+' : ''}${rounded.toFixed(2)}%`;
        }


export function formatMarketPrice(value) {
            const hasSubCentPrecision = Math.abs(value - Number(value.toFixed(2))) > 1e-8;
            return `$${value.toFixed(hasSubCentPrecision ? 4 : 2)}`;
        }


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
