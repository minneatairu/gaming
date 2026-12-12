const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/episode-one/idia-sequence.js', 'utf8');
for (const [random, fit, name] of [[0.9, 'bronze', 'Idia(Q-1)'], [0.2, 'leopard', 'Idia(Q-2)']]) {
  test(`CUPIDs keep searching while ${name} loads and the scene keeps her fit on retry`, () => {
    const messages = [];
    let draws = 0;
    const context = vm.createContext({ requested: false, character: null, loading: true, phase: 'waiting', fit: undefined,
      Math: { random: () => draws++ === 0 ? random : 1 - random },
      console: { error() {} }, narrate: (...args) => messages.push(args),
      preload() { context.loading = true; }, enter() { throw new Error('Not loaded'); } });
    const start = source.indexOf('  function fail(error)');
    const end = source.indexOf('  function enter()', start);
    vm.runInContext(source.slice(start, end), context);
    const activeStart = source.indexOf('    get active()');
    const activeEnd = source.indexOf('    get phase()', activeStart);
    const sequence = vm.runInContext('({' + source.slice(activeStart, activeEnd) + '})', context);
    context.begin();
    assert.equal(context.phase, 'loading');
    assert.equal(sequence.active, false);
    assert.equal(messages[0][1], `Finding ${name}…`);
    assert.equal(context.fit, fit);
    context.fail(new Error('Network failed'));
    assert.equal(context.loading, false);
    // Selecting the scene again resets the current scene before calling begin.
    context.requested = false;
    context.begin();
    assert.equal(context.phase, 'loading');
    assert.equal(context.loading, true);
    assert.equal(messages.at(-1)[1], `Finding ${name}…`);
    assert.equal(context.fit, fit);
    assert.equal(draws, 1);
    context.phase = 'preparing';
    assert.equal(sequence.active, true);
  });
}

test('repeated Museum clicks show the relevant notice without restarting the entrance', () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf("        sceneMapButtons.forEach(button => {\n            button.addEventListener('click'");
  const end = episode.indexOf("        document.addEventListener('keydown'", start);
  let click;
  let expireNotice;
  const navigations = [];
  const context = vm.createContext({
    sceneMapButtons: [{ dataset: { episodeScene: 'idia' }, addEventListener(type, handler) { click = handler; } }],
    syncScenePause() {},
    idiaSequence: { phase: 'loading', displayName: 'Idia(Q-1)' },
    museumOpeningNotice: { hidden: true },
    setIdiaLabel(node, text) { node.textContent = text; },
    clearTimeout() { expireNotice = undefined; },
    setTimeout(handler, delay) {
      assert.equal(delay, 3000);
      expireNotice = handler;
      return 1;
    },
    closeRosterList() {},
    navigateEpisodeScene(destination) { navigations.push(destination); },
    updateSceneMap() {},
  });
  const messageStart = episode.indexOf('        let museumWaitTimer;');
  const messageEnd = episode.indexOf('        function updateSceneMap()', messageStart);
  vm.runInContext(episode.slice(messageStart, messageEnd) + episode.slice(start, end), context);
  click();
  assert.equal(context.museumOpeningNotice.hidden, false);
  assert.equal(context.museumOpeningNotice.textContent, 'Please Wait. The Museum is about to Open');
  context.idiaSequence.phase = 'entering';
  click();
  assert.equal(context.museumOpeningNotice.textContent, 'Idia(Q-1) is arriving. Please wait.');
  expireNotice();
  assert.equal(context.museumOpeningNotice.hidden, true);
  assert.deepEqual(navigations, []);
});

test('Idia escort uses real scores and confirms a cart addition only after it succeeds', async () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        async function rateIdiaListing');
  const end = episode.indexOf('        const idiaRestBubble', start);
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

test('map destinations become interactive once the CUPIDs land', () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        function museumWaitMessage');
  const end = episode.indexOf("        sceneMapButtons.forEach(button => {\n            button.addEventListener('click'", start);
  const mapButton = { disabled: true };
  const context = vm.createContext({
    episodeStartedAt: 0,
    numGuards: 2,
    guards: [{ hasLanded: true }, { hasLanded: false }],
    sceneMapButtons: [mapButton],
    museumOpeningNotice: { hidden: true },
    idiaSequence: { phase: 'waiting' },
    museumGrwm: { active: false },
    currentMapDestination: 'wander',
    museumWithoutIdia: false,
  });
  vm.runInContext(episode.slice(start, end), context);
  context.updateSceneMap();
  assert.equal(mapButton.disabled, true);
  context.guards[1].hasLanded = true;
  context.updateSceneMap();
  assert.equal(mapButton.disabled, false);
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
    idiaSequence: { displayName: 'Idia(Q-2)' },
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
    context.openIdiaGallery(gallery);
    context.syncScenePause();
    assert.equal(context.viewingIdiaGallery, gallery);
    assert.equal(context.isPaused, false);
    assert.equal(context.pausePlayBtn.disabled, false);
  }
  assert.deepEqual(opened, [[true, 'Idia(Q-2)'], [true, 'Idia(B)']]);
});

test('Idia clicks open the DNA panel or gallery for the selected character', () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        function cupidAtPointer(event)');
  const end = episode.indexOf('        const rosterToggleButton', start);
  const enterStart = episode.indexOf('            onEnter: () => {', episode.indexOf('const idiaSequence = createIdiaSequence'));
  const enterEnd = episode.indexOf('            onWorkout:', enterStart);
  const listeners = {};
  const questionListeners = {};
  const openGalleries = [];
  let paparazziCues = 0;
  const idiaPlayerGallery = Symbol('Idia(B)');
  const idiaGallery = Symbol('Idia(Q)');
  const suffix = {};
  const alternateCaption = {};
  let randomCaption = 0;
  const panel = {
    ariaHidden: 'true',
    dataset: {},
    addEventListener(type, listener) { listeners[type] = listener; },
  };
  const question = {
    open: false,
    close() { this.open = false; },
    addEventListener(type, listener) { questionListeners[type] = listener; },
  };
  const press = { pointerId: 1, clientX: 50, clientY: 50 };
  const createModel = () => {
    const mesh = { isMesh: true };
    return { traverseVisible: visit => visit(mesh), worldToLocal: center => center };
  };
  const context = vm.createContext({
    idiaDnaOverlay: panel,
    idiaPaparazziCue: null,
    interruptIdiaPaparazziForDna() {},
    idiaJoinDialog: question,
    idiaJoinAnswered: false,
    idiaJoinDismissed: false,
    idiaJoinPending: false,
    queueIdiaPaparazzi: () => paparazziCues++,
    hideMuseumWaitNotice() {},
    episodeStartedAt: 0,
    idiaGallery,
    idiaPlayerGallery,
    Math: { floor: Math.floor, random: () => randomCaption },
    sessionFindsByGallery: new Map(),
    THREE: {
      Vector3: class {},
      Box3: class {
        setFromObject() { return this; }
        getCenter(center) { return center; }
      },
    },
    idiaPlayer: {
      atHQ: false,
      presenting: true,
      entranceCameraActive: true,
      visibleModel: createModel(),
    },
    idiaSequence: { active: false, displayName: 'Idia(Q-2)', visibleModel: createModel() },
    sceneEntry: { dataset: { renderMode: 'full' }, getAttribute: () => 'false' },
    isInfoModalOpen: () => false,
    museumGrwm: { blocksCharacterSelection: false },
    isLaughterEffectsTakeoverActive: () => false,
    guards: [],
    camera: { layers: { mask: 1 } },
    cupidPointer: { set() {} },
    cupidRaycaster: {
      layers: {},
      setFromCamera() {},
      intersectObjects: meshes => meshes.map(object => ({ object })),
    },
    window: { addEventListener(type, listener) { listeners[type] = listener; } },
    document: {
      addEventListener(type, listener) { listeners[type] = listener; },
      getElementById: () => alternateCaption,
      querySelector: () => suffix,
    },
    sceneCanvas: {
      addEventListener(type, listener) { listeners[type] = listener; },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    },
    movedFromCupidPress: () => false,
    openIdiaGallery: gallery => openGalleries.push(gallery),
    playSpeechBubbleSound() {},
  });
  vm.runInContext(episode.slice(start, end), context);
  const clickIdia = () => {
    context.cupidPress = { id: press.pointerId };
    listeners.pointerup(press);
  };
  clickIdia();
  assert.equal(panel.ariaHidden, 'true');
  context.idiaPlayer.entranceCameraActive = false;
  clickIdia();
  assert.equal(panel.ariaHidden, 'false');
  assert.equal(panel.dataset.subject, 'B');
  assert.equal(suffix.textContent, '(B)');
  assert.equal(alternateCaption.textContent, 'Leopard + Idia');
  assert.deepEqual(openGalleries, []);
  listeners.click({ target: {} });
  assert.equal(panel.ariaHidden, 'true');
  randomCaption = 0.5;
  clickIdia();
  assert.equal(alternateCaption.textContent, 'Ẹkpẹn + Idia');
  listeners.click({ target: panel });
  assert.equal(panel.ariaHidden, 'true');
  clickIdia();
  const escape = {
    key: 'Escape',
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() { this.propagationStopped = true; },
  };
  listeners.keydown(escape);
  assert.equal(panel.ariaHidden, 'true');
  assert.equal(escape.propagationStopped, true);
  clickIdia();
  listeners['venus-scene-change']();
  assert.equal(panel.ariaHidden, 'true');
  context.idiaPlayer.presenting = false;
  context.idiaPlayer.atHQ = true;
  clickIdia();
  assert.equal(panel.ariaHidden, 'true');
  assert.deepEqual(openGalleries, [idiaPlayerGallery]);
  context.idiaSequence.active = true;
  randomCaption = 0.99;
  context.idiaPlayer.visibleModel = null;
  context.idiaPlayer.active = false;
  const { onEnter } = vm.runInContext(`({${episode.slice(enterStart, enterEnd)}})`, context);
  onEnter();
  assert.equal(context.idiaJoinPending, true);
  context.idiaJoinPending = false;
  question.open = true;
  const backdrop = { closest: () => null };
  questionListeners.click({ ...press, detail: 1, target: { closest: () => ({}) } });
  questionListeners.click({ ...press, clientX: 150, detail: 1, target: backdrop });
  assert.equal(question.open, true);
  assert.equal(context.idiaJoinDismissed, false);
  questionListeners.click({ ...press, detail: 1, target: backdrop });
  assert.equal(question.open, false);
  assert.equal(context.idiaJoinDismissed, true);
  assert.equal(paparazziCues, 1);
  assert.equal(panel.ariaHidden, 'false');
  assert.equal(panel.dataset.subject, 'Q');
  assert.equal(suffix.textContent, '(Q-2)');
  assert.equal(alternateCaption.textContent, 'Part leopard. Part Idia.');
  listeners.click();
  onEnter();
  assert.equal(context.idiaJoinPending, false);
  assert.equal(paparazziCues, 2);
  context.sessionFindsByGallery.set(idiaGallery, [{ id: 'first-find' }]);
  clickIdia();
  assert.equal(panel.ariaHidden, 'true');
  assert.deepEqual(openGalleries, [idiaPlayerGallery, idiaGallery]);
});

test('DNA centering pans without changing how far Idia is from the camera', () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        const idiaDnaCenter');
  const end = episode.indexOf('        function openIdiaDnaPanel', start);
  class Vector {
    constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
    copy(vector) { return Object.assign(this, vector); }
    add({ x, y, z }) { return this.copy(new Vector(this.x + x, this.y + y, this.z + z)); }
    sub({ x, y, z }) { return this.add(new Vector(-x, -y, -z)); }
    projectOnPlane({ x, y, z }) {
      const depth = this.x * x + this.y * y + this.z * z;
      return this.sub(new Vector(x * depth, y * depth, z * depth));
    }
  }
  const position = new Vector(1, 2, 10);
  const target = new Vector(1, 2, 0);
  const center = new Vector(0, 0, 0);
  const modelPosition = new Vector(4, 5, 7);
  const context = vm.createContext({
    THREE: { Vector3: Vector },
    idiaDnaFocus: { center, model: { visible: true, localToWorld: point => point.add(modelPosition) } },
    camera: { position, getWorldDirection: vector => vector.copy(new Vector(0, 0, -1)) },
    controls: { target },
  });
  vm.runInContext(episode.slice(start, end), context);
  context.centerIdiaDnaSubject();
  assert.deepEqual(position, new Vector(4, 5, 10));
  assert.deepEqual(target, new Vector(4, 5, 0));
  modelPosition.copy(new Vector(-2, 6, 8));
  context.centerIdiaDnaSubject();
  assert.deepEqual(position, new Vector(-2, 6, 10));
  assert.deepEqual(target, new Vector(-2, 6, 0));
});

test('DNA framing hides the other Idia and Museum Cupids in both renders', () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        function renderEpisodeFrame(delta)');
  const end = episode.indexOf('        function renderEpisodeLayers()', start);
  const idiaQ = { visible: true };
  const idiaB = { visible: true };
  const cupid = { visible: true };
  const halo = { visible: true };
  const hiddenCupid = { visible: false };
  const rendered = [];
  const centered = [];
  const context = vm.createContext({
    idiaDnaFocus: idiaB,
    idiaDnaOverlay: { dataset: { subject: 'B' } },
    guards: [{ model: cupid, haloGroup: halo }, { model: hiddenCupid }],
    inMuseum: true,
    sceneRoot: { classList: { contains: name => name === 'idia-scene-active' && context.inMuseum } },
    idiaPlayer: { presenting: false, visibleModel: idiaB },
    idiaSequence: { get visibleModel() { return idiaQ.visible ? idiaQ : null; } },
    museumGrwm: { active: false },
    sceneEntry: { dataset: { renderMode: 'full' } },
    performance: { now: () => 100 },
    centerIdiaDnaSubject: () => centered.push(context.idiaDnaFocus),
    renderEpisodeLayers: () => rendered.push(['scene', idiaQ.visible, idiaB.visible, cupid.visible, halo.visible]),
    updateCameraFeeds: () => rendered.push(['feeds', idiaQ.visible, idiaB.visible, cupid.visible, halo.visible]),
  });
  vm.runInContext(episode.slice(start, end), context);
  context.renderEpisodeFrame(0.016);
  assert.equal(idiaQ.visible, true);
  assert.equal(cupid.visible, true);
  assert.equal(halo.visible, true);
  assert.equal(hiddenCupid.visible, false);
  context.idiaDnaOverlay.dataset.subject = 'Q';
  context.idiaDnaFocus = idiaQ;
  context.renderEpisodeFrame(0.016);
  assert.equal(idiaB.visible, true);
  context.inMuseum = false;
  context.renderEpisodeFrame(0.016);
  delete context.idiaDnaOverlay.dataset.subject;
  context.idiaDnaFocus = null;
  context.inMuseum = true;
  context.renderEpisodeFrame(0.016);
  assert.deepEqual(centered, [idiaB, idiaQ, idiaQ]);
  assert.deepEqual(rendered, [
    ['scene', false, true, false, false], ['feeds', false, true, false, false],
    ['scene', true, false, false, false], ['feeds', true, false, false, false],
    ['scene', true, false, true, true], ['feeds', true, false, true, true],
    ['scene', true, true, true, true], ['feeds', true, true, true, true],
  ]);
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
