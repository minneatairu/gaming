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
  '@/components/venus-scene/HowToPlayModal': howToPlayModal,
  '@/components/venus-scene/SceneInfoModal': sceneInfoModal,
  '@/lib/sisterhood': sisterhoodModule,
  '../auctioneer/proceeds': load('app/auctioneer/proceeds.ts', {}),
  './Runway': { default: () => null },
  './titleStart': load('app/one/titleStart.ts', {}),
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
    './RestitutionRadioHud': load('app/one/RestitutionRadioHud.tsx', { './radioHistory': load('app/one/radioHistory.ts', {}), '../../public/episode-one/preferences': preferencesModule }),
  }),
  './PlayerUsername': playerUsernameModule,
  './username': usernameModule,
  './UsernameCreation': load('app/one/UsernameCreation.tsx', { './username': usernameModule }),
  '../auctioneer/generateAuctionList': load('app/auctioneer/generateAuctionList.ts', {}),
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
  assert.equal(load('app/layout.tsx', { './globals.css': {}, './game-button.css': {}, '@/components/ButtonSounds': {} }).metadata.title, 'Unconditionally');
  assert.equal(home.default, episode.default);
  const html = renderToStaticMarkup(React.createElement(home.default));
  assert.match(html, /episode-entry-scene/);
  assert.match(html, /<h1 class="intro-title" aria-label="Unconditionally Yours"><span>Unconditionally Yours<\/span><\/h1>/);
  assert.match(html, /<button[^>]*id="title-play"[^>]*class="title-start-prompt"[^>]*data-revealed="false"[^>]*>PRESS ANY KEY TO START<\/button>/);
  assert.match(html, /<nav class="title-footer-links" aria-label="Game information"[^>]*>[\s\S]*id="title-how-to-play"[^>]*class="title-footer-link"[^>]*>How to Play<\/button>[\s\S]*id="title-about"[^>]*class="title-footer-link"[^>]*>About<\/button>[\s\S]*<\/nav>/);
  assert.doesNotMatch(html, /class="title-menu"/);
  assert.doesNotMatch(html, /title-menu-primary|title-menu-secondary/);
  assert.match(html, /© 2027 Minne Atairu/);
  assert.match(html, /v0\.5\.0 · ALPHA/);
  assert.match(html, /id="how-to-play-modal"/);
  assert.match(html, /id="info-modal"/);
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
});

test('only the two NEPA transition clips are shipped as audio assets', () => {
  const clips = /\.(mp3|wav|m4a|flac|ogg|aac|opus)\b/i;
  assert.deepEqual(fs.readdirSync('public', { recursive: true }).filter(file => clips.test(file)).sort(), [
    'episode-one/nepa-off.mp3', 'episode-one/nepa-on.mp3',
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
  const Entry = load('app/one/EpisodeEntry.tsx', {
    ...auctionImports,
    '@/components/GameMenu': gameMenuWithHooks,
    react: hooks,
    './IntroCinematicOverlay': overlayWithHooks,
    './username': usernameStoreModule,
    './UsernameCreation': usernameCreationWithHooks,
    '@/lib/title-theme': load('lib/title-theme.ts', {}),
    '../../public/episode-one/character-shadow': load('public/episode-one/character-shadow.js', {}),
  }, {
    window: { setTimeout: () => 0, clearTimeout() {}, addEventListener() {}, removeEventListener() {} },
    document: { getElementById: id => (id === 'info-modal' ? info : null) },
    AbortController, AbortSignal, crypto: require('node:crypto'),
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

  // Clicking the start prompt launches the in-engine opening cinematic (Act 1: 2097 zero-portal) with letterbox bars active.
  findButton('PRESS ANY KEY TO START')();
  const [cinematicScene, cinematicSection] = render();
  assert.equal(cinematicScene.props['data-intro-cinematic'], 'true');
  assert.equal(cinematicScene.props['aria-hidden'], true);
  assert.equal(cinematicSection.props['data-cinematic'], 'true');
  assert.equal(cinematicSection.props['data-bbl-cinematic'], 'film', 'opening cinematic must activate shared bbl-letterbox bars');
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
  assert.match(renderToStaticMarkup(outcome), /class="mission-amount mission-amount--cinematic".*aria-label="You \+ 11" aria-live="polite".*Visitors have chosen to HOLD/);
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
  assert.match(missionHtml, />Liquidate<\/span>/);
  assert.doesNotMatch(missionHtml, /Unconditional_Guava/);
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
  const begin = findButton('Replay Intro', React.createElement(React.Fragment, null, renderedAfterStart[4].props.children));
  assert.ok(begin, 'Replay Intro button should appear inside About modal during gameplay');
  begin();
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
