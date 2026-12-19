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

const smallNumbers = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const placeValues = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion'];

function speakGroup(value: number) {
  const words = [];
  if (value >= 100) words.push(smallNumbers[Math.floor(value / 100)] + ' hundred');
  const rest = value % 100;
  if (rest >= 20) {
    const units = rest % 10;
    words.push(tens[Math.floor(rest / 10)] + (units ? '-' + smallNumbers[units] : ''));
  } else if (rest) words.push(smallNumbers[rest]);
  return words.join(' ');
}

export function spokenAuctionLine(item: Lot) {
  const price = proceedsUSD(item);
  const groups = [];
  let value = price;
  for (let place = 0; value > 0; place++) {
    const group = value % 1000;
    if (group) groups.unshift([speakGroup(group), placeValues[place]].filter(Boolean).join(' '));
    value = Math.floor(value / 1000);
  }
  const currency = price === 1 ? 'US dollar' : 'US dollars';
  return item.object_name + '.\n\n' + groups.join(' ') + ' ' + currency + '.';
}

export function pickup(item: Lot) {
  return { id: item.price_id, name: item.object_name, price: auctionPrice(item), amount: proceedsUSD(item) };
}
