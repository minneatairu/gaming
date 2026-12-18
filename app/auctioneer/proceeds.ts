type Price = { gameplayPriceUSD: number | null };
type Lot = Price & { object_name: string; price_id: string };
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0,
});

export function hasPrice(item: Price): item is { gameplayPriceUSD: number } {
  return item.gameplayPriceUSD !== null && Number.isSafeInteger(item.gameplayPriceUSD) && item.gameplayPriceUSD > 0;
}

export function proceedsUSD(item: Price) {
  if (!hasPrice(item)) throw new Error('Missing normalized auction price');
  return item.gameplayPriceUSD;
}

export function auctionPrice(item: Price) {
  return dollars.format(proceedsUSD(item));
}

export function auctionLine(item: Lot) {
  return item.object_name + '. ' + auctionPrice(item) + '.';
}

export function pickup(item: Lot) {
  return { id: item.price_id, name: item.object_name, price: auctionPrice(item), amount: proceedsUSD(item) };
}
