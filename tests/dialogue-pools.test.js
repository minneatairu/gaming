const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = readFileSync('public/episode-one/dialogue-templates.js', 'utf8')
  .replace('export const COMIC_SYMBOLS', 'const COMIC_SYMBOLS')
  .replace('export function createDialogueSelector(', 'globalThis.createDialogueSelector = function (');
const sandbox = {};
vm.runInNewContext(source, sandbox);
const createDialogueSelector = sandbox.createDialogueSelector;

function item(id, title = 'Benin Bronze Royal Plaque', priceValue = null) {
  return {
    id,
    title,
    marketplace: id.startsWith('UK') ? 'UK' : 'US',
    priceValue,
    priceCurrency: priceValue ? 'USD' : null,
    buyingOptions: ['FIXED_PRICE'],
  };
}

function makeFeed(items, recommendations = [], code = 'benin') {
  return {
    categories: [{
      code,
      observedAt: '2026-10-02T20:00:00.000Z',
      dialogueItems: items,
      recommendations,
      changes: [],
    }],
  };
}

function makeStorage() {
  const data = new Map();
  return {
    getItem(key) { return data.get(key) ?? null; },
    setItem(key, value) { data.set(key, value); },
  };
}

test('dialogue can select eligible listings that are not recommendations', () => {
  const ordinary = item('UK-ordinary');
  const select = createDialogueSelector({ random: () => 0.99, storage: makeStorage() });
  const exchange = select(makeFeed([ordinary]));
  assert.equal(exchange.item.id, ordinary.id);
  assert.equal(exchange.isRecommendation, false);
  assert.equal(exchange.recommendationScore, null);
  assert.ok(exchange.lines.every((entry) => !/recommend|saving this for venus/i.test(entry.text)));
});

test('dialogue uses each listing once and waits for an unseen listing', () => {
  const items = [item('UK-1'), item('UK-2'), item('UK-3'), item('UK-4')];
  const select = createDialogueSelector({ random: () => 0.99, storage: makeStorage() });
  const ids = Array.from({ length: items.length }, () => select(makeFeed(items)).item.id);
  assert.equal(new Set(ids).size, items.length);
  assert.equal(select(makeFeed(items))?.exhausted, true);

  const newItem = item('UK-5');
  const next = select(makeFeed([...items, newItem]));
  assert.equal(next.item.id, newItem.id);
});

test('dialogue skips saved and previously seen listings', () => {
  const storage = makeStorage();
  storage.setItem('venus-dialogue-memory-v9', JSON.stringify({
    listings: { 'UK-seen': { count: 1 } },
    titles: {},
    sellers: {},
    cycles: {},
  }));
  const select = createDialogueSelector({ random: () => 0.99, storage });
  const feed = makeFeed([
    item('UK-seen'),
    item('UK-saved'),
    item('UK-cloud-seen'),
    item('UK-new'),
  ]);
  feed.savedItemIds = ['UK-saved'];
  feed.sharedSeenItemIds = ['UK-cloud-seen', 'UK-seen'];

  const exchange = select(feed);
  assert.equal(exchange.item.id, 'UK-new');
  assert.equal(select(feed)?.exhausted, true);
});

test('Benin dialogue excludes titles containing Yoruba, Igbo, or Ashanti', () => {
  for (const region of ['Yoruba', 'Igbo', 'Ashanti']) {
    const select = createDialogueSelector({ random: () => 0.99, storage: makeStorage() });
    const exchange = select(makeFeed([
      item(`UK-${region}`, `Benin Bronze ${region} Figure`),
    ]));
    assert.equal(exchange, null);
  }
});

test('a ranked recommendation is identified in dialogue and keeps its score', () => {
  const recommended = item('UK-rec');
  const select = createDialogueSelector({ random: () => 0.99, storage: makeStorage() });
  const exchange = select(makeFeed([recommended], [{ item: recommended, score: 82 }]));
  assert.equal(exchange.isRecommendation, true);
  assert.equal(exchange.recommendationScore, 82);
  assert.ok(exchange.lines.some((entry) => /added to cart|adding to cart/i.test(entry.text)));
});

test('a broad-pool listing is not saved to Venus just because its price is high', () => {
  const ordinary = item('UK-pricey', 'Benin Bronze Royal Plaque', '2500');
  const select = createDialogueSelector({ random: () => 0.99, storage: makeStorage() });
  const exchange = select(makeFeed([ordinary]));
  assert.ok(exchange.lines.every((entry) => !/saving this for venus/i.test(entry.text)));
});


test('Prada listings are assigned to CUPID-IV and designer names use full spelling', () => {
  const storage = makeStorage();
  const select = createDialogueSelector({ random: () => 0.99, storage });
  const prada = item('WW-PRADA-1', 'Prada Vintage Bag', '1500');
  prada.marketplace = 'WORLDWIDE';
  const exchange = select(makeFeed([prada], [], 'prada'));
  assert.equal(exchange.assignedCupid, 3);
  assert.ok(exchange.lines.some((entry) => /Prada/.test(entry.text)));
  assert.ok(exchange.lines.every((entry) => !/Cuggi|"H"/.test(entry.text)));
});

test('Gucci and Hermes designer listings keep their full names and assigned Cupids', () => {
  const gucci = item('US-GUCCI-1', 'Gucci Leather Bag', '1500');
  const gucciExchange = createDialogueSelector({ random: () => 0.99, storage: makeStorage() })(makeFeed([gucci], [], 'gucci'));
  assert.equal(gucciExchange.assignedCupid, 1);
  assert.ok(gucciExchange.lines.some((entry) => /Gucci/.test(entry.text)));

  const hermes = item('DE-HERMES-1', 'Hermes Kelly Bag', '1500');
  const hermesExchange = createDialogueSelector({ random: () => 0.99, storage: makeStorage() })(makeFeed([hermes], [], 'hermes'));
  assert.equal(hermesExchange.assignedCupid, 2);
  assert.ok(hermesExchange.lines.some((entry) => /Hermes/.test(entry.text)));
});

function mixedFeed(bronzeCount = 40) {
  const bronzeFeed = makeFeed(Array.from({ length: bronzeCount }, (_, i) => item(`UK-bronze-${i}`, 'Benin Bronze Royal Plaque', '800')));
  const designers = Array.from({ length: 30 }, (_, i) => item(`US-gucci-${i}`, 'Gucci Vintage Bag', '1500'));
  bronzeFeed.categories.push(makeFeed(designers, designers.map((listing) => ({ item: listing, score: 90 })), 'gucci').categories[0]);
  return bronzeFeed;
}

test('designer distractions follow three or four consecutive native-price bronzes below 1000', () => {
  for (const [randomValue, interval] of [[0, 3], [0.99, 4]]) {
    const storage = makeStorage();
    let select = createDialogueSelector({ random: () => randomValue, storage });
    const feed = mixedFeed();
    for (let i = 0; i < interval; i += 1) {
      assert.notEqual(select(feed).kind, 'brandWatch');
    }
    assert.equal(select(feed).kind, 'brandWatch');
    assert.notEqual(select(feed).kind, 'brandWatch');
  }
});

test('bronze exhaustion allows distractions and new bronze listings regain priority', () => {
  const select = createDialogueSelector({ random: () => 0.99, storage: makeStorage() });
  const feed = mixedFeed(2);
  assert.equal(select(feed).beninListingsExhausted, false);
  assert.equal(select(feed).beninListingsExhausted, false);
  const distracted = select(feed);
  assert.equal(distracted.beninListingsExhausted, true);
  assert.equal(distracted.kind, 'brandWatch');
  feed.categories[0].dialogueItems.push(item('UK-new-arrival'));
  const resumed = select(feed);
  assert.equal(resumed.item.id, 'UK-new-arrival');
  assert.equal(resumed.beninListingsExhausted, false);
});

test('Benin-themed Hermes scarves count as designer distractions', () => {
  const feed = makeFeed([
    item('UK-bronze'),
    item('UK-scarf', 'Hermes Tresor Royal du Benin Scarf', '1200'),
  ]);
  const select = createDialogueSelector({ random: () => 0.99, storage: makeStorage() });
  assert.equal(select(feed).item.id, 'UK-bronze');
  const scarf = select(feed);
  assert.equal(scarf.kind, 'brandWatch');
  assert.equal(scarf.beninListingsExhausted, true);
});

test('full exhaustion retains the bronze exhaustion status', () => {
  const select = createDialogueSelector({ random: () => 0.99, storage: makeStorage() });
  const feed = makeFeed([item('UK-only')]);
  select(feed);
  const exhausted = select(feed);
  assert.equal(exhausted.exhausted, true);
  assert.equal(exhausted.beninListingsExhausted, true);
});

test('availability checks do not consume listings or advance the low-price streak', () => {
  const select = createDialogueSelector({ random: () => 0 });
  const feed = mixedFeed(5);
  for (let i = 0; i < 30; i++) select(feed, { statusOnly: true });
  for (let i = 0; i < 3; i++) assert.notEqual(select(feed).kind, 'brandWatch');
  const distraction = select(feed);
  assert.equal(distraction.kind, 'brandWatch');
  assert.equal(distraction.distractionReason, 'low-price-bronze-streak');
  assert.notEqual(select(feed).kind, 'brandWatch');
});

test('dialogue ignores browser history storage and never reads or writes it', () => {
  const storage = { getItem() { throw new Error('Browser read'); }, setItem() { throw new Error('Browser write'); } };
  const feed = makeFeed([item('UK-fresh')]);
  const select = createDialogueSelector({ random: () => 0.99, storage });
  assert.equal(select(feed).item.id, 'UK-fresh');
  const reload = createDialogueSelector({ random: () => 0.99, storage });
  feed.sharedSeenItemIds = ['UK-fresh'];
  assert.equal(reload(feed)?.exhausted, true);
});

test('designer title matching preserves ordinary letters and normalises accented Hermès', () => {
  const api = vm.runInNewContext(source + '\n({isBrandWatchCandidate,titleIsBeninSearchCandidate})', {});
  for (const [brand, title] of [
    ['lvmh', 'Louis Vuitton Bag'], ['gucci', 'GUCCI handbag'],
    ['hermes', 'Hermès Birkin'], ['hermes', 'Hermes Kelly'], ['prada', 'Prada bag'],
  ]) {
    assert.equal(api.isBrandWatchCandidate(item('new', title, '1500'), brand), true, title);
    assert.equal(api.isBrandWatchCandidate(item('cheap', title, '999'), brand), false, title);
  }
  assert.equal(api.isBrandWatchCandidate(item('unrelated', 'Benin Bronze Plaque', '1500'), 'gucci'), false);
  assert.equal(api.titleIsBeninSearchCandidate(item('royal', 'Hermès Trésor Royal du Bénin')), true);
});

test('native-price streak resets on expensive or unknown bronzes and survives feed refreshes', () => {
  for (const breakingPrice of ['1000', '1500', null, '', 'unknown']) {
    const select = createDialogueSelector({ random: () => 0 });
    const feed = mixedFeed(0);
    let sequence = 0;
    const bronze = price => {
      const listing = item(`UK-${sequence++}`, 'Benin Bronze Plaque', price);
      listing.priceCurrency = 'GBP';
      feed.categories[0].dialogueItems = [listing];
      return select(feed);
    };
    bronze('900'); bronze('999'); bronze(breakingPrice);
    assert.notEqual(bronze('800').kind, 'brandWatch');
    assert.notEqual(bronze('800').kind, 'brandWatch');
    assert.notEqual(bronze('800').kind, 'brandWatch');
    const result = bronze('800');
    assert.equal(result.kind, 'brandWatch', String(breakingPrice));
    assert.equal(result.distractionReason, 'low-price-bronze-streak');
  }
});

test('auction current bids count toward the native-price streak', () => {
  const select = createDialogueSelector({random: () => 0});
  const feed = mixedFeed(0);
  for (let i = 0; i < 3; i++) {
    const listing = item(`UK-auction-${i}`, 'Benin Bronze Plaque', '2000');
    Object.assign(listing, {buyingOptions: ['AUCTION'], currentBidPriceValue: '950', currentBidPriceCurrency: 'EUR'});
    feed.categories[0].dialogueItems = [listing];
    assert.notEqual(select(feed).kind, 'brandWatch');
  }
  feed.categories[0].dialogueItems = [item('UK-next', 'Benin Bronze Plaque', '800')];
  assert.equal(select(feed).distractionReason, 'low-price-bronze-streak');
});

test('when designers are unavailable, bronzes continue until an eligible designer arrives', () => {
  const select = createDialogueSelector({ random: () => 0 });
  const feed = mixedFeed(8);
  const designers = feed.categories.pop();
  for (let i = 0; i < 5; i++) assert.notEqual(select(feed).kind, 'brandWatch');
  feed.categories.push(designers);
  assert.equal(select(feed).distractionReason, 'low-price-bronze-streak');
});

test('Worldwide bronze locations use the item location or say Not listed', () => {
  const bronze = {
    ...item('WORLDWIDE-location'),
    marketplace: 'WORLDWIDE',
    itemLocation: { city: 'Paris', country: 'FR' },
  };
  for (const [roll, question] of [[0, 'Location?'], [0.5, 'Where is it?'], [0.9, 'Where did you find it?']]) {
    const select = createDialogueSelector({ random: () => roll });
    const location = select(makeFeed([bronze]));
    assert.equal(location.lines[1].text, question);
    assert.equal(location.lines[2].text, 'Paris, France');
    assert.notEqual(location.lines[1].speaker, location.lines[2].speaker);
    const missing = createDialogueSelector({ random: () => roll })(makeFeed([{ ...bronze, itemLocation: { country: 'Worldwide' } }]));
    assert.equal(missing.lines[2].text, 'Not listed');
  }
});

test('Bronze age answers repeat only the production period or precolonial label', () => {
  const select = createDialogueSelector({ random: () => 0.9 });
  const dated = { ...item('UK-period'), marketplace: null,
    aspects: [{ name: 'Time Period Manufactured', values: ['17th century'] }] };
  const exchange = select(makeFeed([dated]));
  assert.equal(exchange.lines[1].text, 'Production date?');
  assert.equal(exchange.lines[2].text, '17th century');
  assert.equal(exchange.lines[2].asksVintageDate, undefined);

  const claimed = { ...item('UK-claim', 'Precolonial Benin Bronze Plaque'), marketplace: null };
  const claim = createDialogueSelector({ random: () => 0.9 })(makeFeed([claimed]));
  assert.equal(claim.lines[1].text, 'Is it precolonial?');
  assert.equal(claim.lines[2].text, 'Precolonial');
});

test('Bronze age questions skip listing dates and descriptions of replica style', () => {
  const select = createDialogueSelector({ random: () => 0 });
  const bronze = {
    ...item('UK-replica', 'Benin Bronze Plaque Precolonial Style Replica', '2000'),
    marketplace: null,
    itemCreationDate: '2026-10-02T20:00:00.000Z',
    aspects: [{ name: 'Listing Date', values: ['2026'] }, { name: 'Model Year', values: ['1900'] }],
  };
  const exchange = select(makeFeed([bronze]));
  assert.equal(exchange.lines[1].text, 'Location?');
  assert.equal(exchange.lines[2].text, 'Not listed');
});
