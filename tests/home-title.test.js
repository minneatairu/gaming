const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(file, imports, globals = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { ...globals, module, exports: module.exports, require: name => imports[name] ?? require(name) });
  return module.exports;
}

const episodeMainUrl = fs.readFileSync('app/one/EpisodeEntry.tsx', 'utf8')
  .match(/const baseUrl = '([^']+)'/)[1];

const gameButton = load('components/GameButton.tsx', {});
const readingMenu = load('components/venus-scene/ReadingMenu.tsx', {
  '../../public/episode-one/menu-navigation': {},
  './SceneInfoModal.module.css': { default: {} },
});
const howToPlayModal = load('components/venus-scene/HowToPlayModal.tsx', {
  '@/components/GameButton': gameButton,
  '@/app/one/PowerupsHud': { POWERUPS: [] },
  './ReadingMenu': readingMenu,
  './SceneInfoModal.module.css': { default: {} },
});
const sceneInfoModal = load('components/venus-scene/SceneInfoModal.tsx', {
  '@/components/GameButton': gameButton,
  './IgunStreetIRL': { default: () => null },
  './ArtistDiary': { default: () => null },
  './ReadingMenu': readingMenu,
  './SceneInfoModal.module.css': { default: {} },
});
const introCinematicModule = load('public/episode-one/intro-cinematic.js', {});
const introCinematicOverlay = load('app/one/IntroCinematicOverlay.tsx', {
  '../../public/episode-one/preferences': load('public/episode-one/preferences.js', {}),
  '../../public/episode-one/intro-cinematic': introCinematicModule,
});
const preferencesModule = load('public/episode-one/preferences.js', {});
const menuNavigationModule = load('public/episode-one/menu-navigation.js', {});
const gameMenu = load('components/GameMenu.tsx', {
  '../public/episode-one/preferences': preferencesModule,
  '../public/episode-one/menu-navigation': menuNavigationModule,
});
const sisterhoodModule = load('lib/sisterhood.ts', {});
const sisterhoodContextModule = load('app/one/SisterhoodMissionContext.tsx', {
  '@/lib/sisterhood': sisterhoodModule,
});
const usernameModule = load('app/one/username.ts', {});
const playerUsernameModule = load('app/one/PlayerUsername.tsx', { './username': usernameModule });
const auctionImports = {
  '@/components/GameButton': gameButton,
  '@/components/GameMenu': gameMenu,
  '@/components/venus-scene/GameSettings': { default: () => null },
  '@/components/venus-scene/HowToPlayModal': howToPlayModal,
  '@/components/venus-scene/SceneInfoModal': sceneInfoModal,
  '@/lib/sisterhood': sisterhoodModule,
  '../auctioneer/proceeds': load('app/auctioneer/proceeds.ts', {}),
  './Runway': { default: () => null },
  './titleStart': load('app/one/titleStart.ts', {}),
  './loadingScreenAssets': load('app/one/loadingScreenAssets.ts', {}),
  './LoadingScreen': load('app/one/LoadingScreen.tsx', {
    './loadingScreenAssets': load('app/one/loadingScreenAssets.ts', {}),
  }),
  './IntroCinematicOverlay': introCinematicOverlay,
  './CinematicLetterbox': load('app/one/CinematicLetterbox.tsx', {}),
  '../../public/episode-one/intro-cinematic': introCinematicModule,
  './SisterhoodMissionContext': sisterhoodContextModule,
  './MissionBriefing': load('app/one/MissionBriefing.tsx', {
    '@/components/GameButton': gameButton,
    '@/lib/sisterhood': sisterhoodModule,
    './counterAudio': { playMoneyCounterTick() {}, playMoneyCounterComplete() {} },
    './funding': load('app/one/funding.ts', {}),
    './SisterhoodMissionContext': sisterhoodContextModule,
    './PlayerUsername': playerUsernameModule,
    './username': usernameModule,
    './SisterhoodPortrait': load('app/one/SisterhoodPortrait.tsx', { '@/lib/sisterhood': sisterhoodModule }),
    './missionHints': load('app/one/missionHints.ts', {}),
  }),
  "../../public/episode-one/preferences": preferencesModule,
  './AuctionItem': load('app/one/AuctionItem.tsx', { '@/components/GameButton': gameButton,
    '../auctioneer/items.json': { default: require('../app/auctioneer/items.json') },
    '../auctioneer/proceeds': load('app/auctioneer/proceeds.ts', {}),
    '../auctioneer/useAuctioneer': {}, '../auctioneer/catalogue.module.css': {},
    './radioHistory': load('app/one/radioHistory.ts', {}),
    './RestitutionFmPlayer': { default: () => null },
    './restitutionFmScript': load('app/one/restitutionFmScript.ts', {}),
    './RestitutionRadioHud': load('app/one/RestitutionRadioHud.tsx', { './radioHistory': load('app/one/radioHistory.ts', {}), '../../public/episode-one/preferences': preferencesModule }),
  }),
  './PlayerUsername': playerUsernameModule,
  './username': usernameModule,
  './UsernameCreation': load('app/one/UsernameCreation.tsx', { './username': usernameModule }),
  './restitutionFmBronzeSelection': { createRestitutionFmBronzeSelection: () => ({ eligible: [], ineligible: [] }) },
  './restitutionFmBroadcastDirector': load('app/one/restitutionFmBroadcastDirector.ts', {
    './restitutionFmBronzeSelection': load('app/one/restitutionFmBronzeSelection.ts', {
      '../auctioneer/items.json': { default: require('../app/auctioneer/items.json') },
      './funding': load('app/one/funding.ts', {}),
    }),
  }),
  '../auctioneer/items.json': { default: require('../app/auctioneer/items.json') },
};

test('home renders Episode One with its stylesheet, title, pulsing start prompt, and bottom links', () => {
  const entry = load('app/one/EpisodeEntry.tsx', {
    ...auctionImports,
    '@/lib/title-theme': load('lib/title-theme.ts', {}),
    '../../public/episode-one/character-shadow': load('public/episode-one/character-shadow.js', {}),
  });
  const episode = load('app/one/page.tsx', { './EpisodeEntry': entry, './EpisodeExperience': { default: () => null } });
  const home = load('app/page.tsx', { './one/page': episode, './one/episode-one.css': {} });
  assert.equal(home.metadata.title, undefined);
  assert.equal(load('app/layout.tsx', { './globals.css': {}, './game-button.css': {}, '@/components/ButtonSounds': {} }).metadata.title, 'The Home Leopards');
  assert.equal(home.default, episode.default);
  const html = renderToStaticMarkup(React.createElement(home.default));
  assert.match(html, /episode-entry-scene/);
  assert.match(
    html,
    /<h1 class="intro-title" aria-label="The Home Leopards"><span class="intro-title-line intro-title-line--top">The Home<\/span><span class="intro-title-line intro-title-line--bottom">Leopards<\/span><\/h1>/,
  );
  assert.doesNotMatch(html, /intro-title-subtitle/);
  assert.match(html, /<button[^>]*id="title-play"[^>]*class="title-start-prompt"[^>]*data-revealed="false"[^>]*>PRESS ANY KEY TO START<\/button>/);
  assert.doesNotMatch(html, /title-byline|by Minne Atairu/);
  assert.match(html, /<nav class="title-footer-links" aria-label="Game information"[^>]*>[\s\S]*id="title-how-to-play"[^>]*class="title-footer-link"[^>]*>How to Play<\/button>[\s\S]*id="title-about"[^>]*class="title-footer-link"[^>]*>About<\/button>[\s\S]*<\/nav>/);
  assert.doesNotMatch(html, /class="title-menu"/);
  assert.doesNotMatch(html, /title-menu-primary|title-menu-secondary/);
  assert.doesNotMatch(html, /© 2027 Minne Atairu/);
  assert.doesNotMatch(html, /v0\.5\.0 · ALPHA/);
  assert.match(html, /id="how-to-play-modal"/);
  assert.match(html, /id="info-modal"/);
  assert.match(html, /id="about-tab-overview"[^>]*aria-selected="true"/);
  for (const section of ['society', 'location', 'history', 'diary']) {
    assert.match(html, new RegExp('id="about-tab-' + section + '"[^>]*aria-selected="false"'));
  }
  assert.doesNotMatch(html, /BENIN CITY, 2097/);
  assert.doesNotMatch(html, /id="replay-intro"/);
  assert.doesNotMatch(html, /Opponents of repatriation/);
  assert.doesNotMatch(html, /episode-entry-portrait/);
  assert.doesNotMatch(html, /optimized/i);
});

test('title start helpers detect controllers and protect About and How to Play navigation', () => {
  const { detectControllerKind, getTitleStartPrompt, isTitleStartKey, shouldIgnoreTitleStartTarget } = auctionImports['./titleStart'];
  assert.equal(getTitleStartPrompt(detectControllerKind([])), 'PRESS ANY KEY TO START');
  assert.equal(getTitleStartPrompt(detectControllerKind([{ connected: true, id: 'Xbox Wireless Controller (STANDARD GAMEPAD)' }])), 'PRESS A TO START');
  assert.equal(getTitleStartPrompt(detectControllerKind([{ connected: true, id: 'DualSense Wireless Controller (054c-0ce6)' }])), 'PRESS ✕ TO START');
  assert.equal(getTitleStartPrompt(detectControllerKind([{ connected: true, id: 'Nintendo Switch Pro Controller' }])), 'PRESS A TO START');
  assert.equal(getTitleStartPrompt(detectControllerKind([{ connected: false, id: 'Xbox Wireless Controller' }])), 'PRESS ANY KEY TO START');

  // Regular keys start the game; navigation/modifier/system keys do not.
  assert.equal(isTitleStartKey({ key: ' ', code: 'Space', ctrlKey: false, metaKey: false, altKey: false, repeat: false, defaultPrevented: false }), true);
  assert.equal(isTitleStartKey({ key: 'Enter', code: 'Enter', ctrlKey: false, metaKey: false, altKey: false, repeat: false, defaultPrevented: false }), true);
  assert.equal(isTitleStartKey({ key: 'a', code: 'KeyA', ctrlKey: false, metaKey: false, altKey: false, repeat: false, defaultPrevented: false }), true);
  assert.equal(isTitleStartKey({ key: 'Tab', code: 'Tab', ctrlKey: false, metaKey: false, altKey: false, repeat: false, defaultPrevented: false }), false);
  assert.equal(isTitleStartKey({ key: 'Escape', code: 'Escape', ctrlKey: false, metaKey: false, altKey: false, repeat: false, defaultPrevented: false }), false);
  assert.equal(isTitleStartKey({ key: 'Shift', code: 'ShiftLeft', ctrlKey: false, metaKey: false, altKey: false, repeat: false, defaultPrevented: false }), false);
  assert.equal(isTitleStartKey({ key: 'r', code: 'KeyR', ctrlKey: false, metaKey: true, altKey: false, repeat: false, defaultPrevented: false }), false);

  // Focusing or interacting with footer links or dialogs never starts gameplay.
  const footerLink = { closest: selector => (selector.includes('.title-footer-links') ? {} : null) };
  const startPrompt = { closest: () => null };
  assert.equal(shouldIgnoreTitleStartTarget(footerLink, null), true);
  assert.equal(shouldIgnoreTitleStartTarget(null, footerLink), true);
  assert.equal(shouldIgnoreTitleStartTarget(startPrompt, startPrompt), false);

  const { computeMatchedLineFontSize } = auctionImports['./titleStart'];
  assert.equal(computeMatchedLineFontSize(900, 300, 100), 300);
  assert.equal(Math.round(computeMatchedLineFontSize(825, 300, 100)), 275);
  assert.equal(computeMatchedLineFontSize(0, 300, 100), null);
  assert.equal(computeMatchedLineFontSize(900, 0, 100), null);

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  const bottomRule = css.match(/\.intro-title-line--bottom\s*\{[^}]*\}/);
  assert.ok(bottomRule, 'bottom title line CSS rule must exist');
  assert.match(bottomRule[0], /font-size:\s*var\(--intro-title-bottom-size/);
  assert.doesNotMatch(bottomRule[0], /scaleX|letter-spacing/);
});

test('loading screen displays only a smooth blinking LOADING... label centered in the bottom letterbox bar over the uninterrupted walking-leg scene', () => {
  const {
    LOADING_MIN_DISPLAY_MS,
    LOADING_FADE_IN_MS,
    LOADING_FADE_OUT_MS,
  } = auctionImports['./loadingScreenAssets'];
  const LoadingScreen = auctionImports['./LoadingScreen'].default;
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  const entry = fs.readFileSync('app/one/EpisodeEntry.tsx', 'utf8');

  assert.equal(LOADING_MIN_DISPLAY_MS, 2500);
  assert.equal(LOADING_FADE_IN_MS, 300);
  assert.equal(LOADING_FADE_OUT_MS, 500);

  const html = renderToStaticMarkup(React.createElement(LoadingScreen));
  assert.match(html, /class="loading-screen"/);
  assert.match(html, /class="loading-bar-slot"[^>]*><span class="loading-label">Starting The Home Leopards<\/span><\/div>/);
  assert.doesNotMatch(html, /LOADING\.\.\.|loading-slides|loading-slide|loading-scrim|loading-tip|loading-spinner|loading-brand-logo|<img|<svg|role="progressbar"/);

  // The loading label fades only after the continuous runway has exited.
  assert.match(entry, /<Runway visible=\{!cinematicPrepared\} exiting=\{runwayExiting\} onExit=\{handleRunwayExit\}/);
  assert.match(css, /\.episode-entry\[data-leaving\]:not\(\[data-leaving="loading"\]\) > \.runway\s*\{/);
  assert.match(css, /\.episode-entry\[data-leaving="cinematic"\] > \.prologue-page\[data-screen="loading"\]\s*\{\s*animation:\s*loading-fade-out 500ms ease-in-out forwards;\s*\}/);
  assert.match(css, /animation:\s*loading-fade-in 300ms ease-out both/);
  assert.doesNotMatch(css, /\.episode-entry\[data-loading="true"\]::before/);
  assert.match(css, /\.loading-bar-slot\s*\{[^}]*inset:\s*auto 0 0 0;[^}]*height:\s*var\(--bbl-letterbox-height,\s*9%\);[^}]*display:\s*flex;[^}]*align-items:\s*center;[^}]*justify-content:\s*center;/s);
  assert.match(css, /\.loading-label\s*\{[^}]*color:\s*#faf4e8;[^}]*font-size:\s*clamp\(0\.85rem,\s*min\(1\.45vw,\s*2\.2dvh\),\s*1\.15rem\);[^}]*font-weight:\s*900;[^}]*letter-spacing:\s*0\.08em;[^}]*text-transform:\s*none;/s);
  assert.match(css, /@keyframes loading-text-blink\s*\{\s*0%,\s*100%\s*\{\s*opacity:\s*0\.96;\s*\}\s*50%\s*\{\s*opacity:\s*0\.24;\s*\}\s*\}/);
  assert.match(css, /\.loading-screen:not\(\[data-reduced\]\) \.loading-label\s*\{\s*animation:\s*loading-text-blink 2\.6s ease-in-out infinite;\s*\}/);
});

test('slower devices wait for assets and the runway exit without a second minimum timer', async () => {
  const state = [];
  let cursor;
  const effects = [];
  const hooks = {
    useCallback: callback => callback,
    useId: () => ':slow:',
    useLayoutEffect(effect) { effects.push(effect); },
    useRef: initial => state[cursor++] ??= { current: initial ?? null },
    useEffect(effect) { effects.push(effect); },
    useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [state[index], value => { state[index] = typeof value === 'function' ? value(state[index]) : value; }];
    },
  };
  const overlayHooks = {
    useCallback: callback => callback,
    useId: () => ':slow:',
    useLayoutEffect() {},
    useRef: initial => ({ current: initial ?? null }),
    useEffect() {},
    useState: initial => [initial, () => {}],
  };
  let resolveReady;
  const slowReady = new Promise(resolve => { resolveReady = resolve; });
  const fakeSceneModule = {
    ready: slowReady,
    beginEpisode() {},
    startIntroCinematic() {},
    skipIntroCinematic() {},
    stopIntroCinematic() {},
    subscribeIntroCinematic() { return () => {}; },
  };
  const timeouts = [];
  let timerId = 1;
  const Entry = load('app/one/EpisodeEntry.tsx', {
    ...auctionImports,
    react: hooks,
    './LoadingScreen': load('app/one/LoadingScreen.tsx', {
      react: overlayHooks,
      './loadingScreenAssets': auctionImports['./loadingScreenAssets'],
    }),
    './IntroCinematicOverlay': load('app/one/IntroCinematicOverlay.tsx', {
      react: overlayHooks,
      '../../public/episode-one/preferences': preferencesModule,
      '../../public/episode-one/intro-cinematic': introCinematicModule,
    }),
    [episodeMainUrl]: fakeSceneModule,
    '@/lib/title-theme': load('lib/title-theme.ts', {}),
    '../../public/episode-one/character-shadow': load('public/episode-one/character-shadow.js', {}),
  }, {
    window: {
      location: { search: '', hash: '', hostname: 'localhost', pathname: '/', href: 'http://localhost:3000/' },
      setTimeout: (fn, delay) => {
        const id = timerId++;
        timeouts.push({ id, fn, delay, cleared: false });
        return id;
      },
      clearTimeout: id => {
        const t = timeouts.find(item => item.id === id);
        if (t) t.cleared = true;
      },
      setInterval: () => 0,
      clearInterval() {},
      addEventListener() {},
      removeEventListener() {},
    },
    document: { getElementById: () => null },
    AbortController, AbortSignal, URLSearchParams, crypto: require('node:crypto'),
    localStorage: { getItem: () => null, setItem() {} },
    fetch: async () => ({ ok: true, json: async () => ({ plays: 1 }) }),
  }).default;

  function render() {
    cursor = 0;
    effects.length = 0;
    return Entry({ children: React.createElement('main') }).props.children;
  }
  function findPlay(element = render()[1]) {
    if (!React.isValidElement(element)) return;
    if (element.type === 'button' && element.props.id === 'title-play') return element.props.onClick;
    for (const child of React.Children.toArray(element.props.children)) {
      const found = findPlay(child);
      if (found) return found;
    }
  }

  render();
  effects.forEach(effect => effect());
  findPlay()();
  render();
  effects.forEach(effect => effect());

  const minTimers = timeouts.filter(t => t.delay === 2500);
  assert.equal(minTimers.length, 1);

  // 2.5s elapses BEFORE assets finish: loading screen must stay active.
  minTimers[0].fn();
  render();
  effects.forEach(effect => effect());
  const [, stillLoading] = render();
  assert.equal(stillLoading.props['data-loading'], 'true');
  assert.equal(stillLoading.props['data-cinematic-ready'], undefined);

  // Finishing the asset load cues the walk offscreen.
  resolveReady();
  await new Promise(resolve => setImmediate(resolve));
  render();
  effects.forEach(effect => effect());
  const [, exiting] = render();
  assert.equal(exiting.props['data-cinematic-ready'], undefined);
  const runway = React.Children.toArray(exiting.props.children).find(child => child.props?.exiting);
  assert.ok(runway, 'asset readiness cues the leg to walk off');
  runway.props.onExit();
  const [, prepared] = render();
  assert.equal(prepared.props['data-cinematic-ready'], 'true');
  effects.forEach(effect => effect());
  const [, cinematic] = render();
  assert.equal(cinematic.props['data-cinematic'], 'true');
  assert.equal(timeouts.filter(t => t.delay === 2500).length, 1, 'must never add a second 2.5s delay after slow loading finishes');
});

test("only the title-start cue, two NEPA clips, the sounds and chant of home and the diary's pages are shipped as audio assets", () => {
  const clips = /\.(mp3|wav|m4a|flac|ogg|aac|opus)\b/i;
  assert.deepEqual(fs.readdirSync('public', { recursive: true }).filter(file => clips.test(file)).sort(), [
    'episode-one/diary/cover.mp3', 'episode-one/diary/page-1.mp3', 'episode-one/diary/page-2.mp3', 'episode-one/diary/page-3.mp3',
    'episode-one/home-air.mp3', 'episode-one/home-chant-few.mp3', 'episode-one/home-chant.mp3', 'episode-one/home-music.mp3', 'episode-one/home-turn.mp3',
    'episode-one/leopard.mp3', 'episode-one/nepa-off.mp3', 'episode-one/nepa-on.mp3',
  ]);
  for (const path of ['public/episode-one.js', 'app/one/EpisodeExperience.tsx']) {
    assert.doesNotMatch(fs.readFileSync(path, 'utf8'), clips);
  }
});

test('Play launches the in-engine cinematic, Skip lands on freestanding FUND/HOLD, HOLD hides scene without auction, and FUND starts gameplay', async () => {
  const submissions = [];
  let visitor;
  const rememberedChoice = JSON.stringify({ choice: 'FUND', savedAt: Date.now() });
  const game = React.createElement('main');
  const state = [];
  let cursor;
  const effects = [];
  const hooks = {
    useCallback: callback => callback,
    useId: () => ':intro:',
    useLayoutEffect(effect) { effects.push(effect); },
    useRef: initial => state[cursor++] ??= { current: initial ?? null },
    useEffect(effect) { effects.push(effect); },
    useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [state[index], value => { state[index] = typeof value === 'function' ? value(state[index]) : value; }];
    },
  };
  const overlayHooks = {
    useCallback: callback => callback,
    useId: () => ':intro:',
    useLayoutEffect() {},
    useRef: initial => ({ current: initial ?? null }),
    useEffect() {},
    useState: initial => [initial, () => {}],
  };
  const overlayWithHooks = load('app/one/IntroCinematicOverlay.tsx', {
    react: overlayHooks,
    '../../public/episode-one/preferences': preferencesModule,
    '../../public/episode-one/intro-cinematic': introCinematicModule,
  });
  const gameMenuWithHooks = load('components/GameMenu.tsx', {
    react: overlayHooks,
    '../public/episode-one/preferences': preferencesModule,
    '../public/episode-one/menu-navigation': menuNavigationModule,
  });
  let assignedUsername = null;
  const info = { open: true, close() { this.open = false; } };
  const usernameStoreModule = load('app/one/username.ts', {}, {
    localStorage: {
      getItem: key => key === 'unconditional-username' ? assignedUsername : null,
      setItem: (key, value) => {
        if (key === 'unconditional-username') assignedUsername = value;
        else assert.fail('unexpected username cache write');
      },
    },
  });
  const usernameCreationWithHooks = load('app/one/UsernameCreation.tsx', {
    react: overlayHooks,
    './username': usernameStoreModule,
  });
  const loadingScreenWithHooks = load('app/one/LoadingScreen.tsx', {
    react: overlayHooks,
    './loadingScreenAssets': auctionImports['./loadingScreenAssets'],
  });
  let resolveSceneReady;
  const fakeSceneReady = new Promise(resolve => { resolveSceneReady = resolve; });
  let beginEpisodeCalls = 0;
  let introCinematicStarts = 0;
  const fakeSceneModule = {
    ready: fakeSceneReady,
    beginEpisode() { beginEpisodeCalls += 1; },
    startIntroCinematic() { introCinematicStarts += 1; },
    skipIntroCinematic() {},
    stopIntroCinematic() {},
    subscribeIntroCinematic() { return () => {}; },
  };
  const scheduledTimeouts = [];
  let nextTimerId = 1;
  const Entry = load('app/one/EpisodeEntry.tsx', {
    ...auctionImports,
    '@/components/GameMenu': gameMenuWithHooks,
    react: hooks,
    './LoadingScreen': loadingScreenWithHooks,
    './IntroCinematicOverlay': overlayWithHooks,
    './username': usernameStoreModule,
    './UsernameCreation': usernameCreationWithHooks,
    [episodeMainUrl]: fakeSceneModule,
    '@/lib/title-theme': load('lib/title-theme.ts', {}),
    '../../public/episode-one/character-shadow': load('public/episode-one/character-shadow.js', {}),
  }, {
    window: {
      location: { search: '', hash: '', hostname: 'localhost', pathname: '/', href: 'http://localhost:3000/' },
      setTimeout: (fn, delay) => {
        const id = nextTimerId++;
        scheduledTimeouts.push({ id, fn, delay, cleared: false });
        return id;
      },
      clearTimeout: id => {
        const entry = scheduledTimeouts.find(t => t.id === id);
        if (entry) entry.cleared = true;
      },
      setInterval: () => 0,
      clearInterval() {},
      addEventListener() {},
      removeEventListener() {},
    },
    document: { getElementById: id => (id === 'info-modal' ? info : null) },
    AbortController, AbortSignal, URLSearchParams, crypto: require('node:crypto'),
    localStorage: {
      getItem: key => key === 'bbl-intro-visitor' ? visitor : key === 'unconditional-username' ? assignedUsername : rememberedChoice,
      setItem: (key, value) => {
        if (key === 'bbl-intro-visitor') visitor = value;
        else if (key === 'unconditional-username') assignedUsername = value;
        else assert.fail('unexpected intro cache write');
      },
    },
    fetch: async (url, options) => {
      if (url === '/api/game-plays') return { ok: true, json: async () => ({ plays: 23 }) };
      submissions.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ hold: 12, fund: 1 }) };
    },
  }).default;

  function render() {
    cursor = 0;
    effects.length = 0;
    return Entry({ children: game }).props.children;
  }
  function textOf(node) {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(textOf).join('');
    if (React.isValidElement(node)) return textOf(node.props.children);
    return '';
  }
  function findButton(label, element = render()[1]) {
    if (!React.isValidElement(element)) return;
    if (element.type === gameButton.default && (element.props['aria-label'] ?? textOf(element.props.children)).trim() === label) {
      return element.props.onClick;
    }
    if (element.type === 'button' && (element.props['aria-label'] ?? textOf(element.props.children)).trim() === label) {
      return element.props.onClick;
    }
    if (typeof element.type === 'function') return findButton(label, element.type(element.props));
    for (const child of React.Children.toArray(element.props.children)) {
      const click = findButton(label, child);
      if (click) return click;
    }
  }

  render();
  effects.forEach(effect => effect());
  const titleSection = render()[1];
  assert.equal(titleSection.props['data-bbl-cinematic'], undefined, 'title screen must not activate letterbox bars');
  const titleHtml = renderToStaticMarkup(titleSection);
  assert.doesNotMatch(titleHtml, /role="progressbar"/);
  assert.match(titleHtml, /bbl-letterbox bbl-letterbox-top/);
  assert.match(titleHtml, /bbl-letterbox bbl-letterbox-bottom/);

  // Clicking the start prompt enters the seamless loading screen with letterbox bars active and Runway uninterrupted.
  findButton('PRESS ANY KEY TO START')();
  const [loadingScene, loadingSection] = render();
  effects.forEach(effect => effect());
  assert.equal(loadingSection.props['data-loading'], 'true');
  assert.equal(loadingSection.props['data-bbl-cinematic'], 'film', 'loading screen must animate and hold the shared letterbox bars');
  assert.equal(loadingScene.props['data-preloading'], true);
  assert.equal(loadingScene.props['data-intro-cinematic'], undefined);
  assert.equal(loadingScene.props['aria-hidden'], true);
  assert.equal(loadingScene.props.children.props.value.length, 0, 'auctioneer must not activate during loading');
  assert.equal(beginEpisodeCalls, 0, 'gameplay must not start during loading');
  assert.equal(introCinematicStarts, 0, 'opening cinematic must wait until assets finish loading');
  const minDisplayTimer = scheduledTimeouts.find(t => !t.cleared && t.delay === 2500);
  assert.ok(minDisplayTimer, 'loading screen must schedule the 2.5s minimum display duration timer once visible');
  const loadingChildren = React.Children.toArray(loadingSection.props.children);
  assert.ok(
    loadingChildren.some(child => React.isValidElement(child) && child.type === auctionImports['./Runway'].default && child.props.visible === true),
    'Runway walking-leg animation must stay mounted and visible across title and loading',
  );
  const loadingHtml = renderToStaticMarkup(loadingSection);
  assert.match(loadingHtml, /class="loading-screen"/);
  assert.match(loadingHtml, /class="loading-bar-slot"[^>]*><span class="loading-label">Starting The Home Leopards<\/span><\/div>/);
  assert.doesNotMatch(loadingHtml, /LOADING\.\.\.|loading-brand-logo|loading-slides|loading-tip|loading-spinner|Bookmark Benin Bronzes|role="progressbar"/);

  // Even when assets finish early (fast device), the loading screen remains visible until the 2.5s minimum elapses.
  resolveSceneReady();
  await new Promise(resolve => setImmediate(resolve));
  render();
  effects.forEach(effect => effect());
  const [, stillLoadingSection] = render();
  assert.equal(stillLoadingSection.props['data-loading'], 'true', 'fast asset load must wait for the 2.5s minimum display duration');
  assert.equal(stillLoadingSection.props['data-cinematic-ready'], undefined);

  // The runway clears the frame before the opening cinematic starts.
  minDisplayTimer.fn();
  render();
  effects.forEach(effect => effect());
  const [, runwayExitSection] = render();
  const exitingRunway = React.Children.toArray(runwayExitSection.props.children).find(child => child.props?.exiting);
  assert.ok(exitingRunway);
  assert.equal(introCinematicStarts, 0, 'the shot waits for the leg to exit');
  exitingRunway.props.onExit();
  const [preparedScene, preparedSection] = render();
  assert.equal(preparedSection.props['data-cinematic-ready'], 'true', 'opening cinematic must be prepared before loading fade-out starts');
  assert.equal(preparedScene.props['data-intro-cinematic'], 'true');
  effects.forEach(effect => effect());
  const [cinematicScene, cinematicSection] = render();
  assert.equal(cinematicScene.props['data-intro-cinematic'], 'true');
  assert.equal(cinematicScene.props['aria-hidden'], true);
  assert.equal(cinematicSection.props['data-cinematic'], 'true');
  assert.equal(cinematicSection.props['data-bbl-cinematic'], 'film', 'opening cinematic must activate shared bbl-letterbox bars');
  assert.equal(introCinematicStarts, 1, 'opening cinematic starts once and continues seamlessly across the handoff');
  const openingHtml = renderToStaticMarkup(cinematicSection);
  assert.match(openingHtml, /200 YEARS LATER/);
  assert.match(openingHtml, /2097/);
  assert.doesNotMatch(openingHtml, /All looted Benin Bronzes/);
  assert.match(openingHtml, /class="intro-year-portal"/);
  assert.match(openingHtml, /class="intro-skip-control"/);
  assert.doesNotMatch(openingHtml, /role="progressbar"|Previous slide|Continue/);

  // Clicking Skip takes the player directly to Shot 7 (FUND / HOLD decision, not gameplay!) with letterboxing retained.
  findButton('Skip')();
  const [decisionScene, decisionSection] = render();
  assert.equal(decisionScene.props['aria-hidden'], true);
  assert.equal(decisionScene.props.children.props.value.length, 0);
  assert.equal(decisionSection.props['data-bbl-cinematic'], 'film', 'FUND/HOLD decision shot must retain letterboxing');
  const decisionHtml = renderToStaticMarkup(decisionSection);
  assert.match(decisionHtml, /Will U fund their <strong>BBLs<\/strong>[\s\S]*or hold the Benin Bronzes[\s\S]*in the <strong>West\?<\/strong>/);
  assert.match(decisionHtml, /intro-decision-option[^>]*data-selected="false"[\s\S]*FUND/);
  assert.match(decisionHtml, /intro-decision-option[^>]*data-selected="false"[\s\S]*HOLD/);
  assert.doesNotMatch(decisionHtml, /data-selected="true"/, 'neither FUND nor HOLD may be selected before interaction');
  assert.doesNotMatch(decisionHtml, /intro-skip-control/);

  // Choosing HOLD hides the scene without creating an auction and retains letterbox bars throughout HOLD.
  const hold = findButton('HOLD');
  await Promise.all([hold(), hold()]);
  const [inactive, outcome] = render();
  assert.equal(inactive.props.children.props.children, game);
  assert.equal(inactive.props['data-preloading'], true);
  assert.equal(inactive.props['data-intro-cinematic'], undefined);
  assert.equal(inactive.props['aria-hidden'], true);
  assert.equal(inactive.props.children.props.value.length, 0);
  assert.equal(inactive.props['data-mission-beneficiaries'], undefined, 'HOLD must not initiate a funding mission');
  assert.equal(inactive.props['data-funding-target'], undefined, 'HOLD must not calculate a funding target');
  assert.equal(outcome.props['data-bbl-cinematic'], 'film', 'HOLD outcome sequence must retain letterboxing');
  const holdHtml = renderToStaticMarkup(outcome);
  assert.match(holdHtml, /class="intro-subtitle hold-statement" data-visible="true" aria-live="polite">You &amp; 11 have chosen to keep the Benin Bronzes in the West rather than let the rightful owners determine their fate\.<\/h1>/);
  assert.match(holdHtml, /class="game-menu-option intro-decision-option hold-reconsider"[\s\S]*Reconsider/);
  assert.doesNotMatch(holdHtml, /mission-amount|You \+|hold-visitor-count|other visitors have chosen to HOLD/);
  assert.equal(assignedUsername, null);

  // Reconsider returns directly to the FUND / HOLD decision shot while maintaining letterboxing.
  findButton('Reconsider')();
  const [, reconsideredSection] = render();
  assert.equal(reconsideredSection.props['data-bbl-cinematic'], 'film', 'Reconsider must maintain letterboxing on return to FUND/HOLD');
  await findButton('FUND')();
  assert.deepEqual(submissions, [{ visitor, choice: 'HOLD' }, { visitor, choice: 'FUND' }]);
  // FUND starts with the five-member funding reveal before the mission briefing.
  assert.equal(assignedUsername, null);
  const [missionScene, missionSection] = render();
  const assignedBeneficiaries = missionScene.props['data-mission-beneficiaries'];
  const assignedTarget = Number(missionScene.props['data-funding-target']);
  assert.equal(missionSection.props['data-briefing-shot'], '8');
  assert.ok(assignedBeneficiaries?.split(',').includes('sb2-venus'));
  assert.ok(sisterhoodModule.getPossibleFundingTargets().some(entry => entry.fundingTargetUSD === assignedTarget));
  const missionHtml = renderToStaticMarkup(missionSection);
  assert.match(missionHtml, /class="intro-subtitle fund-mission-subtitle"[^>]*>Liquidate \$[0-9,]+ in Benin Bronzes to fund \d+ BBLs?\.<\/h1>/);
  assert.doesNotMatch(missionHtml, /mission-amount|fund-shot8-count|Unconditional_Guava/);
  assert.match(missionHtml, /fund-mission-names/);

  const [scene, exiting] = render();
  assert.equal(scene.props.children.props.children, game);
  const auction = scene.props.children.props.value;
  assert.equal(auction.length, 15);
  assert.equal(new Set(auction.map(item => item.price_id)).size, 15);
  assert.ok(auction.every((item, i) => item.price_category !== auction[i - 1]?.price_category));
  assert.equal(scene.props['aria-hidden'], true);
  assert.equal(scene.props['data-idia'], 'B');
  assert.equal(scene.props['data-preloading'], undefined);
  assert.equal(exiting.props['data-mission'], true);

  const target = {};
  exiting.props.onAnimationEnd({ target, currentTarget: target, animationName: 'episode-entry-exit' });
  const [activeScene, panel, replay] = render();
  assert.equal(activeScene.props.children.props.value, auction);
  assert.equal(activeScene.props['aria-hidden'], undefined);
  assert.equal(panel, false);

  // Replay Intro starts the in-engine cinematic in replay mode with letterbox bars active and exits cleanly back to gameplay.
  const renderedAfterStart = render();
  activeScene.ref.current = { focus() {} };
  replay.ref.current = { showModal() { this.open = true; }, close() { this.open = false; } };
  effects.forEach(effect => effect());
  const about = renderedAfterStart[4];
  assert.match(renderToStaticMarkup(about), /id="replay-intro"[^>]*>Replay Intro/);
  about.props.onReplay();
  assert.equal(info.open, false);
  const replayDialog = render()[2];
  assert.equal(replayDialog.props['data-cinematic'], 'true');
  const replayHtml = renderToStaticMarkup(replayDialog);
  assert.match(replayHtml, /data-bbl-cinematic="film"/);
  assert.match(replayHtml, /bbl-letterbox bbl-letterbox-top/);
  assert.match(replayHtml, /2097/);
  assert.doesNotMatch(replayHtml, /intro-decision-options/);
  const exitReplayBtn = findButton('Exit Replay', replayDialog);
  assert.ok(exitReplayBtn);
  exitReplayBtn();
  assert.equal(replay.ref.current.open, false);
  const afterReplayScene = render()[0];
  assert.equal(afterReplayScene.props.children.props.value, auction);
  assert.equal(afterReplayScene.props['data-mission-beneficiaries'], assignedBeneficiaries, 'Replay Intro must not rerandomize SB² beneficiaries');
  assert.equal(Number(afterReplayScene.props['data-funding-target']), assignedTarget, 'Replay Intro must not alter funding target');
  assert.equal(submissions.length, 2);
});

test('mission amount advances in thousands and stops at the configured goal', () => {
  const { nextAmount, default: Mission } = auctionImports['./MissionBriefing'];
  const { goal } = load('app/one/funding.ts', {});
  let amount = 0;
  for (let n = 1; n <= 17; n++) {
    amount = nextAmount(amount);
    assert.equal(amount, n * 1000);
  }
  assert.equal(nextAmount(amount), goal);
  assert.equal(nextAmount(goal), goal);
  const html = renderToStaticMarkup(React.createElement(Mission, { playerCount: 42, playCount: 1234, reduced: true }));
  assert.match(html, /<strong>42<\/strong>\s*players support the BBL\./);
  assert.match(html, /1,234 games started/);
  assert.match(renderToStaticMarkup(React.createElement(Mission, { playCount: 0 })), /0 games started/);
  assert.match(renderToStaticMarkup(React.createElement(Mission, { playCount: 'unavailable' })), /Play count unavailable/);
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(Mission, { replay: true, playCount: 1234 })), /games started/);
  assert.doesNotMatch(html, /mission-flare|<button/);
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(Mission)), /players support/);
});

test('walking-leg loading screen avoids main-thread, WebGL, and resize glitches before the 3D scene enters', () => {
  const runwaySrc = fs.readFileSync('public/episode-one/runway.js', 'utf8');
  const episodeSrc = fs.readFileSync('public/episode-one.js', 'utf8');
  const streetSrc = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const entrySrc = fs.readFileSync('app/one/EpisodeEntry.tsx', 'utf8');

  // Runway guards against no-op ResizeObserver clears, clamps delta spikes, and clears the viewport generously.
  assert.match(runwaySrc, /if \(w === lastWidth && h === lastHeight && pixelRatio === lastPixelRatio\) return;/);
  assert.match(runwaySrc, /Math\.min\(clock\.getDelta\(\),\s*1 \/ 30\)/);
  assert.match(runwaySrc, /camera\.right \+ player\.height \* \.65/);

  // Main scene defers heavy first-frame render, Recast navmesh build, and collection passenger skinning while loading covers the screen.
  assert.match(episodeSrc, /function isLoadingScreenCovering\(\)/);
  assert.match(episodeSrc, /if \(isLoadingScreenCovering\(\)\) \{\s*frameOpeningVista\(\);\s*return;\s*\}/);
  assert.match(episodeSrc, /function ensureNavigationReady\(\)/);
  assert.match(episodeSrc, /function ensureCollectionPassengers\(\)/);
  assert.match(episodeSrc, /sliceBudgetMs:\s*4/);

  // Igùn Street slices both initial and font-loaded vehicle lettering across animation frames.
  assert.match(streetSrc, /function\* renderVehicleLetteringAsync\(\)/);
  assert.match(streetSrc, /yield\* renderVehicleLetteringAsync\(\);/);
  assert.match(streetSrc, /for \(const runTask of tasks\) \{\s*await waitNextFrame\(\);/);

  // Opening zero-portal holds its solid 0 until the loading backdrop clears into the live cinematic.
  assert.match(entrySrc, /sceneReady=\{sceneReady && showingCinematic\}/);
});

