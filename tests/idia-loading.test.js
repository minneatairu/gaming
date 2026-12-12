const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
test('Idia escort uses real scores and confirms a cart addition only after it succeeds', async () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        async function rateIdiaListing');
  const end = episode.indexOf('        function transitionWalkerAnimation', start);
  const exchange = { listing: { id: 'v1|23|0' }, stage: 'rating' };
  const item = { id: 'WORLDWIDE:v1|23|0', marketplace: 'WORLDWIDE', priceUsdEquivalent: 1500 };
  const scores = { [item.id]: 40 };
  let saved;
  const context = vm.createContext({
    idiaConversation: exchange,
    latestRecommendationFeed: { categories: [{ code: 'benin', dialogueItems: [item], idiaListingScores: scores }] },
    Math: { random: () => 0, round: Math.round, floor: Math.floor },
    addToVenusCart(listing, cupid, score) {
      assert.equal(listing, item);
      assert.equal(cupid, 'CUPID-IV');
      assert.equal(score, 80);
      return new Promise(resolve => { saved = resolve; });
    },
  });
  vm.runInContext(episode.slice(start, end), context);
  await context.rateIdiaListing(exchange);
  assert.equal(exchange.stage, 'filler');
  assert.equal(exchange.filler, 'Aaa!!!');
  assert.equal(exchange.reply, '★★ Not for the cart.');
  assert.equal(exchange.reaction, '????');
  scores[item.id] = 80;
  exchange.stage = 'rating';
  const pending = context.rateIdiaListing(exchange);
  assert.equal(exchange.stage, 'rating');
  saved(item);
  await pending;
  assert.equal(exchange.filler, 'Aaa!!!');
  assert.equal(exchange.reply, '★★★★ Just added to cart.');
  assert.equal(exchange.reaction, '');

  for (const [pick, expected] of [[0, 'Aaaaaa!!!!!!'], [0.5, 'Hmmmmmmm!'], [0.9, 'Uhhhhhhh!!!!!!!']]) {
    const rolls = [pick, 0.999, 0.999];
    context.Math.random = () => rolls.shift();
    assert.equal(context.randomIdiaCupidFiller(), expected);
  }
});

test('Idia(B) skips listings already read and requests the next API page', async () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        let idiaConversation = null;');
  const end = episode.indexOf('        function stopIdiaConversation', start);
  const offsets = [];
  const context = vm.createContext({
    URLSearchParams, AbortController,
    isIdiaFind: item => item.title.includes('Idia'),
    fetch(url) {
      const offset = new URLSearchParams(url.split('?')[1]).get('offset');
      offsets.push(offset);
      return Promise.resolve({ ok: true, json: async () => ({
        items: [{ id: '1', title: 'Queen Idia pendant' }, { id: '2', title: 'Iyoba Idia mask' }],
        pagination: { nextOffset: offset === '0' ? 24 : null },
      }) });
    },
  });
  vm.runInContext(episode.slice(start, end), context);
  const read = code => vm.runInContext(code, context);
  read("idiaReadListingIds.add('1'); idiaConversation = { search: new AbortController() }; loadIdiaListingPage(idiaConversation);");
  await new Promise(setImmediate);
  assert.equal(read("idiaConversation.listings.map(item => item.id).join(',')"), '2');
  read("idiaReadListingIds.add('2'); idiaSearchOffset = idiaConversation.nextOffset; loadIdiaListingPage(idiaConversation);");
  await new Promise(setImmediate);
  assert.deepEqual(offsets, ['0', '24']);
  assert.equal(read('idiaConversation.listings.length'), 0);
  assert.equal(read('idiaConversation.nextOffset'), null);
});

test('Escape closes Idia(B)’s gallery without reaching her walking controls', () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const overlay = episode.indexOf("document.getElementById('cupid-id-overlay')?.addEventListener('click'");
  const start = episode.indexOf("document.addEventListener('keydown'", overlay);
  const end = episode.indexOf('setInterval(', start);
  const calls = [];
  let escape;
  const context = vm.createContext({
    activeCupidCardGuardId: null,
    viewingIdiaGallery: 'Idia(B)',
    document: { addEventListener(type, listener) { escape = listener; } },
    closeCupidIdCard() { calls.push('close'); context.viewingIdiaGallery = false; },
  });
  vm.runInContext(episode.slice(start, end), context);
  const event = {
    key: 'Escape',
    preventDefault() { calls.push('prevent default'); },
    stopPropagation() { calls.push('stop propagation'); },
  };
  escape(event);
  assert.deepEqual(calls, ['prevent default', 'stop propagation', 'close']);
  calls.length = 0;
  escape(event);
  assert.deepEqual(calls, []);
});

test('opening either Idia gallery leaves playback running and exposes the gallery', () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const pause = episode.indexOf('        function syncScenePause()');
  const open = episode.indexOf('        function openIdiaGallery(gallery)');
  const idiaGallery = Symbol('Idia(Q)');
  const idiaPlayerGallery = Symbol('Idia(B)');
  const opened = [];
  const context = vm.createContext({
    idiaGallery, idiaPlayerGallery, idiaIdCamera: null, activeCupidCardGuardId: null,
    idiaName: () => context.variant,
    manuallyPaused: false, isPaused: false, pausePlayBtn: {},
    updateCupidFindGallery() {}, refreshBeninArchive() {},
    showCupidIdOverlay(photosOnly, name) { opened.push([photosOnly, name]); },
  });
  vm.runInContext(
    episode.slice(pause, episode.indexOf('        pausePlayBtn.addEventListener', pause)) +
    episode.slice(open, episode.indexOf('        function updateIdiaIdCard', open)),
    context,
  );
  for (const gallery of [idiaGallery, idiaPlayerGallery]) {
    context.variant = gallery.description;
    context.openIdiaGallery(gallery);
    context.syncScenePause();
    assert.equal(context.viewingIdiaGallery, gallery);
    assert.equal(context.isPaused, false);
    assert.equal(context.pausePlayBtn.disabled, false);
  }
  assert.deepEqual(opened, [[true, 'Idia(Q)'], [true, 'Idia(B)']]);
});

test('Idia’s bubble tail turns from left to right as she crosses the screen', () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        function updateIdiaBubbleTail()');
  const end = episode.indexOf('        function loadIdiaListingPage(', start);
  const angles = [];
  const bubble = {
    classList: { contains: () => true },
    getBoundingClientRect: () => ({ left: 400, bottom: 200, width: 200 }),
    style: { setProperty(name, value) { assert.equal(name, '--idia-tail-angle'); angles.push(parseFloat(value)); } },
  };
  const context = vm.createContext({
    idiaAttentionBubble: null, idiaListingBubble: bubble, sceneTime: 1, nextIdiaTailUpdateAt: 0,
    PLAYER_HEIGHT: 11, idiaTailTarget: { set() {} },
    idiaPlayer: { visibleModel: { localToWorld: () => ({ project: () => ({ x: context.projectedX, y: 0.3, z: 0 }) }) } },
    camera: { updateMatrixWorld() {} },
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 700 }) } },
    projectedX: -0.5,
  });
  vm.runInContext(episode.slice(start, end), context);
  context.updateIdiaBubbleTail();
  context.sceneTime = 2;
  context.projectedX = 0.5;
  context.updateIdiaBubbleTail();
  const originalAngle = Math.atan2(55, -38);
  assert.ok(angles[0] + originalAngle > Math.PI / 2);
  assert.ok(angles[1] + originalAngle < Math.PI / 2);
});

test('gallery counts its own finds and keeps revealed titles when new finds arrive', () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        let galleryMarketplace');
  const end = episode.indexOf('        function updateCupidIdCard', start);
  const elements = new Map();
  const createElement = () => ({
    children: [], dataset: {}, attributes: {}, classList: { toggle() {} },
    append(...children) { this.children.push(...children); },
    replaceChildren(fragment) { this.children = fragment.children; },
    querySelectorAll() { return this.children.map(tile => tile.children[0]).filter(button => button.attributes['aria-expanded'] === 'true'); },
    contains() { return false; },
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(type, handler) { this[type] = handler; },
    cloneNode() { return createElement(); },
  });
  const context = vm.createContext({
    idiaGallery: Symbol('Idia(Q)'), idiaPlayerGallery: Symbol('Idia(B)'),
    viewingIdiaGallery: false, sessionFindsByGallery: new Map(),
    setIdiaLabel(node, text) { node.textContent = text; },
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, createElement());
        return elements.get(id);
      },
      createElement, createDocumentFragment: createElement,
    },
  });
  vm.runInContext(episode.slice(start, end), context);
  const title = () => elements.get('cupid-id-photos-title').textContent;
  const empty = 'Yet to identify Benin Bronzes during your session';
  for (const gallery of [context.idiaGallery, context.idiaPlayerGallery]) {
    context.updateCupidFindGallery(gallery);
    assert.equal(title(), "Yet to identify Iyoba Idia's in this session");
  }
  context.updateCupidFindGallery('US', 'CUPID-II');
  assert.equal(title(), empty);
  assert.equal(elements.get('cupid-id-gallery-status').hidden, true);
  const listingTitle = 'Antique Benin Bronze Head with Crown and Necklace';
  context.recordSessionFind('US', { id: 'one', title: listingTitle, imageUrl: 'https://example.com/one.jpg' });
  context.recordSessionFind('US', { id: 'one' });
  context.updateCupidFindGallery('US', 'CUPID-II');
  assert.equal(title(), 'CUPID-II’s finds during your session');
  assert.equal(elements.get('cupid-id-gallery-count').textContent, '1');
  const gallery = elements.get('cupid-id-gallery');
  const cubeCaption = button => button.children[0].children.find(child => child.className === 'cupid-gallery-caption');
  const [button] = gallery.children[0].children;
  const caption = cubeCaption(button);
  assert.equal(caption.attributes['aria-hidden'], 'true');
  button.click();
  assert.equal(caption.attributes['aria-hidden'], 'false');
  assert.equal(caption.children.length, 4);
  caption.children.forEach((face, index) => {
    assert.equal(face.children[0].textContent, 'ANTIQUE BENIN BRONZE…');
    assert.equal(face.attributes['aria-hidden'], index === 0 ? undefined : 'true');
  });
  assert.equal(button.attributes['aria-label'], listingTitle);
  assert.equal(button.attributes['aria-expanded'], 'true');
  const exactLengthTitle = 'Vintage Benin Bronze Head';
  assert.equal(exactLengthTitle.length, 25);
  context.recordSessionFind('US', { id: 'two', title: exactLengthTitle, imageUrl: 'https://example.com/two.jpg' });
  context.updateCupidFindGallery('US', 'CUPID-II');
  const newCaption = cubeCaption(gallery.children[0].children[0]);
  assert.equal(newCaption.attributes['aria-hidden'], 'true');
  assert.equal(newCaption.children[0].children[0].textContent, exactLengthTitle.toUpperCase());
  const [updatedButton] = gallery.children[1].children;
  const updatedCaption = cubeCaption(updatedButton);
  assert.equal(updatedCaption.attributes['aria-hidden'], 'false');
  updatedButton.click();
  assert.equal(updatedCaption.attributes['aria-hidden'], 'true');
  context.updateCupidFindGallery('UK', 'CUPID-I');
  assert.equal(title(), empty);
  context.recordSessionFind('UK', { id: 'three', title: 'Benin Bronze Head' });
  context.updateCupidFindGallery('UK', 'CUPID-I');
  assert.equal(title(), 'CUPID-I’s finds during your session');
});
