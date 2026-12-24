const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const scene = fs.readFileSync('public/episode-one.js', 'utf8');

test('CUPID-II shares the regular child model', () => {
  const config = fs.readFileSync('components/venus-scene/sceneContent.ts', 'utf8');
  assert.match(config, /name: 'CUPID-II', type: 'child'/);
  assert.doesNotMatch(config, /name: 'CUPID-I'|code: 'CUPID-I'/);
  assert.doesNotMatch(scene, /mothership|heeler\.glb|isMother/i);
  assert.doesNotMatch(scene, /gucci|triggerLVPattern|marketQuotes|getCupidStockTrend|episode-soundtrack/i);
});

test('Profile modal retains the leopard frame for Venus embodiments and removes Power-ups and tabs', () => {
  const menu = fs.readFileSync('app/one/VenusMenu.tsx', 'utf8');
  assert.equal(menu.match(/<Medallion /g).length, 2);
  assert.match(menu, /\/venus\/frame\.webp/);
  assert.doesNotMatch(menu, /role="tablist"|upgrades-tab|venus-upgrades|data-equip/);
  assert.ok(fs.statSync('public/venus/frame.webp').size > 0);
  assert.ok(fs.statSync('public/leopard-fur.png').size > 0);
  assert.match(fs.readFileSync('public/episode-one/idia-player.js', 'utf8'), /\/leopard-fur\.png/);
});

test('Power-ups HUD sits at bottom-center with compact icon slots, clearance, and How to Play details', () => {
  const experience = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  assert.match(experience, /<PowerupsHud \/>/);

  const hud = fs.readFileSync('app/one/PowerupsHud.tsx', 'utf8');
  assert.match(hud, /id="powerups-hud"/);
  assert.match(hud, /\/idiab3\.png/);
  assert.match(hud, /\/mothercupid\.png/);
  assert.match(hud, /powerup-fabric/);
  assert.match(hud, /role="tooltip"/);
  assert.match(hud, /data-powerup-timer/);

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /#episode-stats\[hidden\]\s*~\s*:is\([^)]*#powerups-hud[^)]*\)/);
  assert.match(css, /#powerups-hud\s*\{[^}]*left:\s*50%[^}]*bottom:[^}]*transform:\s*translateX\(-50%\)/s);
  assert.match(css, /\.powerup-slot\[data-state="locked"\]/);
  assert.match(css, /\.powerup-slot\[data-state="available"\]/);
  assert.match(css, /\.powerup-slot\[data-state="active"\]/);
  assert.match(css, /\.powerup-slot\[data-state="exhausted"\]/);

  const notices = fs.readFileSync('public/episode-one/notifications.js', 'utf8');
  assert.match(notices, /#powerups-hud/);

  const howToPlay = fs.readFileSync('components/venus-scene/HowToPlayModal.tsx', 'utf8');
  assert.match(howToPlay, /<h2>Power-ups<\/h2>/);
  assert.match(howToPlay, /Activate power-ups/);
});

test('About modal contains only the four statement paragraphs and no gameplay tips or controls', () => {
  const entry = fs.readFileSync('app/one/EpisodeEntry.tsx', 'utf8');
  const body = entry.split('<SceneInfoModal>')[1].split('</SceneInfoModal>')[0];
  assert.equal(body.match(/<p>/g).length, 4);
  assert.match(body, /<strong>BBL: Igún Street<\/strong>/);
  assert.match(body, /the right to decide its fate\.<\/p>/);
  assert.doesNotMatch(body, /<img|<h2|<table/);

  const aboutModal = fs.readFileSync('components/venus-scene/SceneInfoModal.tsx', 'utf8');
  assert.doesNotMatch(aboutModal, /Igùn Str\.|IgunStreetIRL|'Tips'|'Controls'|Chapter 2 — Quadruped Venus|role="tablist"/);

  const howToPlay = fs.readFileSync('components/venus-scene/HowToPlayModal.tsx', 'utf8');
  assert.match(howToPlay, /id="how-to-play-modal"/);
  assert.match(howToPlay, /const tabs = \['Tips', 'Controls'\];/);
  assert.match(howToPlay, /Chapter 2 — Quadruped Venus/);
  assert.match(howToPlay, /Quadruped hop \/ mid-air flip/);
});

test('the map retains runtime without the listing readout or museum photo', () => {
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  assert.match(markup, /id="episode-timecode"/);
  assert.match(markup, /id="episode-scene-map"/);
  assert.doesNotMatch(markup + scene, /cupid-listing-id|walker-exit-background|recordListingRead/);
});

test('desktop and mobile checkerboards alternate cream and black without a palette draw', () => {
  const vm = require('node:vm');
  const source = fs.readFileSync('public/episode-one/scene-look.js', 'utf8').replaceAll('export ', '');
  const colors = [];
  const ctx = { fillRect() { colors.push(this.fillStyle); } };
  const createFloor = vm.runInNewContext(source + '\ncreateCheckerboardMaterial', {
    document: { createElement: () => ({ getContext: () => ctx }) },
    Math: { random: () => assert.fail('unexpected palette draw') },
  });
  const THREE = {
    CanvasTexture: class { repeat = { set() {} }; },
    MeshBasicMaterial: class {},
  };
  for (const scale of [1, 0.1]) {
    colors.length = 0;
    createFloor(THREE, 240 * scale, scale);
    assert.equal(colors.length, 64);
    colors.forEach((color, i) => assert.equal(color, (Math.floor(i / 8) + i) % 2 ? '#050505' : '#efe7da'));
  }
});

test('elapsed-time counter is standalone at top-center in MM:SS using overtime-lcd-pro', () => {
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const statsBlock = markup.slice(markup.indexOf('<aside id="episode-stats"'), markup.indexOf('</aside>') + 8);
  assert.doesNotMatch(statsBlock, /id="episode-timecode"|<dt>Runtime<\/dt>/,
    'elapsed-time counter must be removed from the mini map panel');
  assert.match(markup, /<div id="episode-timecode"[^>]*>00:00<\/div>/);

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /#episode-timecode\s*\{[^}]*left:\s*50%[^}]*transform:\s*translateX\(-50%\)[^}]*font-family:\s*"overtime-lcd-pro",\s*sans-serif/s);

  const vm = require('node:vm');
  const start = scene.indexOf('function updateEpisodeTimecode() {');
  const fnSource = scene.slice(start, scene.indexOf('\n        }', start) + 10);
  const el = { textContent: '00:00' };
  const ctx = {
    exploring: false,
    episodeTimecode: el,
    sceneEntry: { getAttribute: () => 'false' },
    episodeStartedAt: 10,
    sceneTime: 10,
    displayedEpisodeSeconds: -1,
    refreshCupidStepCounts() {},
    syncCupidStepCounts() {},
    window: { setInterval() {} },
    document: { getElementById: () => null },
    showGoal() {},
  };
  vm.runInNewContext(fnSource, ctx);
  ctx.updateEpisodeTimecode();
  assert.equal(el.textContent, '00:00');
  ctx.sceneTime = 75;
  ctx.updateEpisodeTimecode();
  assert.equal(el.textContent, '01:05');
  ctx.sceneTime = 3919;
  ctx.updateEpisodeTimecode();
  assert.equal(el.textContent, '65:09');
});

test('in-game toolbar keeps all four buttons in order and routes Help to How to Play', () => {
  const controls = fs.readFileSync('components/venus-scene/SceneControls.tsx', 'utf8');
  const ids = [...controls.matchAll(/id="(players-btn|info-btn|pause-play-btn|settings-btn)"/g)].map(m => m[1]);
  assert.deepEqual(ids, ['players-btn', 'info-btn', 'pause-play-btn', 'settings-btn']);
  assert.match(controls, /id="info-btn"[^>]*aria-controls="how-to-play-modal"[^>]*aria-label="How to Play"/);
  assert.match(scene, /const howToPlayModal = document\.getElementById\('how-to-play-modal'\);/);
  assert.match(scene, /openGameplayModal\(howToPlayModal\)/);

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(
    css,
    /#controls-container\s*\{[^}]*top:\s*auto;[^}]*right:\s*calc\(12px[^;]*\);[^}]*bottom:\s*calc\(12px/s,
    'menu icons bar must be anchored at the bottom right',
  );
  assert.match(
    css,
    /#episode-stats\s*\{[^}]*position:\s*fixed;[^}]*left:\s*calc\(12px[^;]*\);[^}]*bottom:\s*calc\(12px/s,
    'minimap panel must be anchored at the bottom left',
  );
  assert.match(
    css,
    /\.game-notices\s*\{[^}]*left:\s*calc\(12px[^;]*\);[^}]*top:\s*0;[^}]*bottom:\s*auto;/s,
    'notifications feed must be anchored on the top left',
  );
});

test('pause menu orders Resume, Restart Chapter, About, Return to Title and keeps game paused when opening About', () => {
  const settingsMarkup = fs.readFileSync('components/venus-scene/GameSettings.tsx', 'utf8');
  const pauseBlock = settingsMarkup.split('<div id="pause-actions">')[1].split('</div>')[0];
  const pauseIds = [...pauseBlock.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(pauseIds, ['resume-game', 'restart-chapter', 'pause-about', 'return-to-title']);

  const vm = require('node:vm');
  const source = fs.readFileSync('public/episode-one/settings.js', 'utf8')
    .replace(/import .*?;\n/, '')
    .replace('export function setupSettings', 'function setupSettings');

  const listeners = new Map();
  const makeDialog = id => ({
    id,
    open: false,
    showModal() { this.open = true; },
    close() {
      this.open = false;
      (listeners.get(id) ?? []).forEach(fn => fn());
    },
    addEventListener(type, fn) {
      if (type === 'close') {
        listeners.set(id, [...(listeners.get(id) ?? []), fn]);
      }
    },
    focus() {},
  });

  const infoModal = makeDialog('info-modal');
  const introReplay = makeDialog('intro-replay');
  const pauseBtn = { onclick: null };
  const settingsBtn = { onclick: null };
  const actions = { hidden: false };
  const options = { hidden: true };
  const title = { textContent: 'Paused' };
  const focusable = () => ({ onclick: null, focus() {} });
  const buttons = {
    '#resume-game': focusable(),
    '#restart-chapter': focusable(),
    '#pause-about': focusable(),
    '#return-to-title': focusable(),
    '#settings-back': focusable(),
    '#settings-reset': focusable(),
    '[aria-selected=true]': focusable(),
  };
  const fullscreen = { name: 'fullscreen', type: 'checkbox', checked: false, disabled: false, onchange: null };
  const dialog = {
    open: false,
    showModal() { this.open = true; },
    close() { this.open = false; },
    querySelector(sel) {
      if (sel === '#pause-actions') return actions;
      if (sel === '#settings-options') return options;
      if (sel === '[role=status]') return { textContent: '' };
      if (sel === '[name=fullscreen]') return fullscreen;
      if (sel === 'h2') return title;
      return buttons[sel] ?? null;
    },
    querySelectorAll() { return []; },
  };
  const pauseLog = [];
  let restarted = false;
  let returnedToTitle = false;

  const ctx = {
    defaults: {},
    savePreferences() {},
    document: {
      fullscreenElement: null,
      fullscreenEnabled: true,
      addEventListener() {},
      querySelector() { return { focus() {} }; },
      getElementById(id) {
        if (id === 'scene-settings') return dialog;
        if (id === 'info-modal') return infoModal;
        if (id === 'intro-replay') return introReplay;
        if (id === 'pause-play-btn') return pauseBtn;
        if (id === 'settings-btn') return settingsBtn;
        return null;
      },
    },
  };
  vm.runInNewContext(source, ctx);
  ctx.setupSettings({}, () => {}, paused => pauseLog.push(paused), {
    onOpenAbout: () => infoModal.showModal(),
    onRestartChapter: () => { restarted = true; },
    onReturnToTitle: () => { returnedToTitle = true; },
  });

  // Open Pause Menu -> paused
  pauseBtn.onclick();
  assert.equal(dialog.open, true);
  assert.equal(actions.hidden, false);
  assert.equal(pauseLog.at(-1), true);

  // Open About from Pause Menu -> stays paused, does NOT unpause
  buttons['#pause-about'].onclick();
  assert.equal(dialog.open, false);
  assert.equal(infoModal.open, true);
  assert.equal(pauseLog.includes(false), false, 'opening About from Pause must keep gameplay paused');

  // Close About -> returns to Pause Menu, STILL paused
  infoModal.close();
  assert.equal(infoModal.open, false);
  assert.equal(dialog.open, true);
  assert.equal(actions.hidden, false);
  assert.equal(pauseLog.includes(false), false, 'closing About must return to Pause Menu without resuming gameplay');

  // Resume -> unpauses
  buttons['#resume-game'].onclick();
  assert.equal(dialog.open, false);
  assert.equal(pauseLog.at(-1), false);

  // Restart Chapter & Return to Title callbacks fire
  pauseBtn.onclick();
  buttons['#restart-chapter'].onclick();
  assert.equal(restarted, true);
  pauseBtn.onclick();
  buttons['#return-to-title'].onclick();
  assert.equal(returnedToTitle, true);
});

test('all gameplay modals (How to Play, About, Profile, Settings) pause gameplay and timers', () => {
  assert.match(scene, /document\.getElementById\('players-dialog'\)\?\.open/);
  assert.match(scene, /document\.getElementById\('how-to-play-modal'\)\?\.open/);
  assert.match(scene, /document\.getElementById\('info-modal'\)\?\.open/);
});

test('Chapter I completion displays results screen with live stats and opt-in certificate before Chapter II', () => {
  const ts = require('typescript');
  const vm = require('node:vm');
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');

  function loadTs(file, imports = {}) {
    const mod = { exports: {} };
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    vm.runInNewContext(code, { module: mod, exports: mod.exports, require: name => imports[name] ?? require(name) });
    return mod.exports;
  }

  const gameButton = loadTs('components/GameButton.tsx');
  const funding = loadTs('app/one/funding.ts');
  const prefs = loadTs('public/episode-one/preferences.js');
  const resultsMod = loadTs('app/one/ChapterResults.tsx', {
    '@/components/GameButton': gameButton,
    '../../public/episode-one/preferences': prefs,
    './funding': funding,
  });

  assert.equal(resultsMod.formatChapterElapsed(0), '00:00');
  assert.equal(resultsMod.formatChapterElapsed(125), '02:05');

  const html = renderToStaticMarkup(React.createElement(resultsMod.default, {
    stats: {
      bronzesLiquidated: 4,
      totalProceedsUSD: 42500,
      elapsedSeconds: 125,
      incorrectSelections: 2,
    },
    onContinueChapterTwo() {},
    onViewCertificate() {},
  }));
  assert.match(html, /CHAPTER I/);
  assert.match(html, /LIQUIDATION COMPLETE/);
  assert.match(html, /Bronzes liquidated.*4/);
  assert.match(html, /Total proceeds \(USD\)/);
  assert.match(html, /Time elapsed.*02:05/);
  assert.match(html, /Incorrect selections.*2/);
  assert.match(html, /CONTINUE TO CHAPTER II.*END &amp; VIEW BBL CERTIFICATE/);

  // Verify VenusFund shows results (not certificate) when cinematic finishes, and routes both actions.
  const venusFund = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
  assert.match(venusFund, /setEnding\("results"\)/);
  assert.doesNotMatch(venusFund, /setEnding\("summary"\)/);
  assert.match(venusFund, /onContinueChapterTwo=\{continueToChapterTwo\}/);
  assert.match(venusFund, /onViewCertificate=\{\(\) => setEnding\("certificate"\)\}/);
  assert.match(venusFund, /choice: "INVEST"/);

  // Verify episode-one.js tracks Chapter I incorrect selections and elapsed time and passes them on completion.
  assert.match(scene, /chapterOneIncorrectSelections \+= 1;/);
  assert.match(scene, /chapterOneElapsedSeconds = episodeStartedAt === null/);
  assert.match(scene, /new CustomEvent\('bbl-completion-ready'/);
  assert.match(scene, /selectedIdia = 'Q';/);
});

test('Epilogue skip label, Bureau certificate fit & download, and CUPID seated rest mode on BBL funding', () => {
  const experience = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const venusFund = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');

  // 1. Skip Cinematic -> Skip Epilogue
  assert.match(experience, /id="bbl-skip">Skip Epilogue</);
  assert.doesNotMatch(experience, /Skip Cinematic/);

  // 2. Bureau of Unconditional Repatriation
  assert.match(venusFund, /Bureau of Unconditional Repatriation/);
  assert.doesNotMatch(venusFund, /Ministry of Unconditional Repatriation/);

  // 3. Certificate sized to fit viewport without scrolling
  assert.match(css, /#fund-decision > \[data-screen="certificate"\]\s*\{[^}]*height:\s*100dvh;[^}]*overflow:\s*hidden;/s);

  // 4. Certificate download helper & button
  assert.match(venusFund, /id="download-bbl-certificate"/);
  assert.match(venusFund, /Download Certificate/);
  const ts = require('typescript');
  const certDownloadSrc = fs.readFileSync('app/one/certificateDownload.ts', 'utf8');
  const certExports = {};
  new Function('exports', 'require', ts.transpileModule(certDownloadSrc, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText)(certExports, () => ({ usd: v => `$${v}` }));
  assert.equal(certExports.certificateFilename('Unconditional_Mango'), 'bbl-certificate-unconditional-mango.png');
  assert.equal(certExports.certificateFilename('  '), 'bbl-certificate-player.png');
  assert.match(certDownloadSrc, /Bureau of Unconditional Repatriation/);
  assert.doesNotMatch(certDownloadSrc, /Ministry of Unconditional Repatriation/);

  // 5. CUPIDs switch into keke-CUPID seated rest mode when BBL is funded
  assert.match(scene, /enterRestMode\(instant = false\)/);
  assert.match(scene, /this\.sitIdleAction\.setLoop\(THREE\.LoopRepeat, Infinity\)/);
  assert.match(scene, /guard\.enterRestMode\(settings\.reduced\)/);
  assert.match(scene, /guard\.state === 'resting'\) guard\.mixer\?\.update\(delta\)/);
});

test('persistent gameplay HUD sits directly over the game environment without backgrounds, borders, or card containers', () => {
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');

  const framelessSelectors = [
    /#controls-container\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
    /#controls-container\s+\[data-game-button\]::before,\s*#controls-container\s+\[data-game-button\]::after\s*\{[^}]*content:\s*none;[^}]*display:\s*none;/s,
    /#episode-stats\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
    /#episode-timecode\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
    /#powerups-hud\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
    /\.venus-fund,\s*\.auction-item\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
    /#auction-targets\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
    /#auction-chances\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
  ];

  for (const pattern of framelessSelectors) {
    assert.match(css, pattern);
  }
});

test('remaining-chances indicator is a 3-segment GTA-style bar under the minimap that depletes right-to-left with a brief flash', () => {
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const statsBlock = markup.slice(markup.indexOf('<aside id="episode-stats"'), markup.indexOf('</aside>') + 8);
  assert.match(statsBlock, /id="episode-scene-map".*id="auction-chances"/s,
    'chances bar must sit directly underneath the minimap inside #episode-stats');
  assert.match(statsBlock, /className="chance-segment"/);
  assert.doesNotMatch(statsBlock, /♥/, 'heart glyphs must be replaced by horizontal bar segments');

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /#auction-chances\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);[^}]*width:\s*100%;/s);
  assert.match(css, /#auction-chances \.chance-segment\s*\{[^}]*height:\s*7px;[^}]*background:\s*#d48c9e;/s);
  assert.match(css, /#auction-chances \.chance-segment\[data-lost\]\s*\{[^}]*background:\s*#3e3c40;/s);
  assert.match(css, /#auction-chances \.chance-segment\[data-depleting\]\s*\{[^}]*animation:\s*chance-segment-deplete/s);
  assert.match(css, /@keyframes chance-segment-deplete\s*\{/);

  const vm = require('node:vm');
  const start = scene.indexOf('const chanceFlashTimers = new WeakMap();');
  const end = scene.indexOf('function showAuctionTargets()');
  const fnSource = scene.slice(start, end);

  const makeMarker = () => {
    const attrs = new Set();
    return {
      offsetWidth: 40,
      hasAttribute: name => attrs.has(name),
      setAttribute: name => attrs.add(name),
      removeAttribute: name => attrs.delete(name),
      toggleAttribute: (name, force) => {
        if (force) attrs.add(name);
        else attrs.delete(name);
      },
    };
  };
  const markers = [makeMarker(), makeMarker(), makeMarker()];
  const pendingTimers = new Map();
  let nextTimerId = 1;
  let ariaLabel = '';
  const ctx = {
    chanceIndicator: {
      children: markers,
      setAttribute(name, value) { if (name === 'aria-label') ariaLabel = value; },
    },
    window: {
      setTimeout(fn) { const id = nextTimerId++; pendingTimers.set(id, fn); return id; },
      clearTimeout(id) { pendingTimers.delete(id); },
    },
  };
  vm.runInNewContext(fnSource + '\nthis.renderChances = renderChances;', ctx);

  // First miss: rightmost segment (index 2) flashes and depletes.
  ctx.renderChances(2);
  assert.equal(ariaLabel, '2 chances left');
  assert.deepEqual(markers.map(m => m.hasAttribute('data-lost')), [false, false, true]);
  assert.deepEqual(markers.map(m => m.hasAttribute('data-depleting')), [false, false, true]);

  // Flash finishes and clears data-depleting while keeping data-lost.
  for (const fn of [...pendingTimers.values()]) fn();
  pendingTimers.clear();
  assert.deepEqual(markers.map(m => m.hasAttribute('data-lost')), [false, false, true]);
  assert.deepEqual(markers.map(m => m.hasAttribute('data-depleting')), [false, false, false]);

  // Second miss: middle segment (index 1) flashes and depletes.
  ctx.renderChances(1);
  assert.equal(ariaLabel, '1 chance left');
  assert.deepEqual(markers.map(m => m.hasAttribute('data-lost')), [false, true, true]);
  assert.deepEqual(markers.map(m => m.hasAttribute('data-depleting')), [false, true, false]);

  // Reset restores all three segments without flash.
  ctx.renderChances(3);
  assert.equal(ariaLabel, '3 chances left');
  assert.deepEqual(markers.map(m => m.hasAttribute('data-lost')), [false, false, false]);
  assert.deepEqual(markers.map(m => m.hasAttribute('data-depleting')), [false, false, false]);
});

