// Run node scripts/normalize-auction.cjs to regenerate, or append --check for CI.
const fs = require('node:fs');
const path = require('node:path');
const snapshot = require('./auction-usd-v1.json');

function normalize(item) {
  const { amount, currency, price_id } = item;
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Missing or invalid amount for ' + price_id);
  if (!Object.hasOwn(snapshot.rates, currency)) throw new Error('Unknown currency for ' + price_id + ': ' + currency);
  const rate = snapshot.rates[currency];
  const gameplayPriceUSD = rate.archiveOnly ? null : Math.round(amount * rate.usdPerUnit);
  if (!rate.archiveOnly && (!Number.isSafeInteger(gameplayPriceUSD) || gameplayPriceUSD < 1)) {
    throw new Error('Invalid USD price for ' + price_id);
  }
  return { ...item, gameplayPriceUSD, gameplayPriceVersion: snapshot.version };
}

if (require.main === module) {
  const file = path.join(__dirname, '../app/auctioneer/items.json');
  const original = fs.readFileSync(file, 'utf8');
  const result = JSON.stringify(JSON.parse(original).map(normalize), null, 2) + '\n';
  if (result !== original) {
    if (process.argv.includes('--check')) throw new Error('Regenerate auction prices with node scripts/normalize-auction.cjs');
    fs.writeFileSync(file, result);
  }
}

module.exports = { normalize };
