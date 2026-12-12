const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const ts = require('typescript');
const source = ts.transpileModule(fs.readFileSync('lib/server/ebay-archive.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const moduleObject = { exports: {} };
vm.runInNewContext(source, { module: moduleObject, exports: moduleObject.exports, console, process: { env: {} } });
const { needsArchiveDetailRefresh, reuseArchiveDetails } = moduleObject.exports;
const fresh = { id: 'UK:item', priceValue: '2000', buyingOptions: ['FIXED_PRICE'], aspects: [],
  seller: null, itemLocation: null, authentication: { qualifiedPrograms: ['fresh-program'] } };
const cached = { ...fresh, priceValue: '1000', detailFetchedAt: '2026-10-09T00:00:00Z',
  aspects: [{ name: 'Material', values: ['Bronze'] }], seller: { username: 'seller' },
  itemLocation: { country: 'GB' }, authentication: { qualifiedPrograms: [], authenticityVerification: { enabled: true } },
  bidCount: 2, currentBidPriceValue: '1500', currentBidPriceCurrency: 'GBP' };

test('known fixed-price listings reuse stable details while retaining fresh search prices', () => {
  const merged = reuseArchiveDetails(fresh, cached);
  assert.equal(needsArchiveDetailRefresh(merged), false);
  assert.equal(merged.priceValue, '2000');
  assert.equal(merged.aspects, cached.aspects);
  assert.equal(merged.seller, cached.seller);
  assert.equal(merged.itemLocation, cached.itemLocation);
  assert.equal(merged.authentication.authenticityVerification, cached.authentication.authenticityVerification);
  assert.equal(merged.authentication.qualifiedPrograms, fresh.authentication.qualifiedPrograms);
});

test('auctions refresh even when metadata is already saved', () => {
  const auction = reuseArchiveDetails({ ...fresh, buyingOptions: ['AUCTION'] }, cached);
  assert.equal(needsArchiveDetailRefresh(auction), true);
  assert.equal(auction.aspects, cached.aspects);
  assert.equal(auction.bidCount, 2);
});

test('new listings and previous failed lookups still require an initial detail request', () => {
  assert.equal(needsArchiveDetailRefresh(fresh), true);
  assert.equal(needsArchiveDetailRefresh(reuseArchiveDetails(fresh, { ...cached, detailFetchedAt: undefined })), true);
  assert.equal(needsArchiveDetailRefresh(reuseArchiveDetails({ ...fresh, buyingOptions: ['FIXED_PRICE'] }, { ...cached, buyingOptions: ['AUCTION'] })), false);
});
