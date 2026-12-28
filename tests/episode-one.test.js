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

test('Profile modal retains the leopard frame for Venus embodiments and simplifies into a headerless customizer', () => {
  const menu = fs.readFileSync('app/one/VenusMenu.tsx', 'utf8');
  const menuCss = fs.readFileSync('app/one/VenusMenu.module.css', 'utf8');
  assert.equal(menu.match(/<Medallion /g).length, 2);
  assert.match(menu, /\/venus\/frame\.webp/);
  assert.doesNotMatch(menu, /role="tablist"|upgrades-tab|venus-upgrades|data-equip/);
  assert.doesNotMatch(menu, /<header>|players-dialog-title|<h2/);
  assert.match(menu, /<form method="dialog" className=\{s\.closeForm\}>/);
  assert.match(menuCss, /\.closeForm\s*\{[^}]*position:\s*fixed;[^}]*top:[^;]+;[^}]*right:[^;]+;[^}]*border:\s*0;[^}]*background:\s*none;/s);
  assert.match(menuCss, /\.pair\s*>\s*\.medal\s*\{[^}]*width:\s*min\(100%,\s*calc\(\(100%\s*-\s*var\(--gap\)\)\s*\*\s*0\.70\)\);/s);
  assert.match(menuCss, /\.character:not\(\[hidden\]\)\s*\{[^}]*justify-content:\s*safe center;/s);
  assert.match(menuCss, /\.menu \[role=status\]:empty\s*\{\s*display:\s*none;\s*\}/);
  assert.ok(fs.statSync('public/venus/frame.webp').size > 0);
  assert.ok(fs.statSync('public/leopard-fur.png').size > 0);
  assert.match(fs.readFileSync('public/episode-one/idia-player.js', 'utf8'), /\/leopard-fur\.png/);
});

test('Power-ups HUD sits vertically at center-right with input hints, clearance, and How to Play details', () => {
  const experience = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  assert.match(experience, /<PowerupsHud \/>/);
  assert.match(experience, /<MissionGuidance \/>/);

  const hud = fs.readFileSync('app/one/PowerupsHud.tsx', 'utf8');
  assert.match(hud, /id="powerups-hud"/);
  assert.match(hud, /aria-orientation="vertical"/);
  assert.match(hud, /data-powerup-input/);
  assert.match(hud, /\/idiab3\.png/);
  assert.match(hud, /\/mothercupid\.png/);
  assert.match(hud, /powerup-fabric/);
  assert.match(hud, /role="tooltip"/);
  assert.match(hud, /data-powerup-timer/);

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /#episode-stats\[hidden\]\s*~\s*:is\([^)]*#powerups-hud[^)]*#mission-guidance[^)]*\)/);
  assert.match(css, /#powerups-hud\s*\{[^}]*top:\s*50%[^}]*right:[^}]*transform:\s*translateY\(-50%\)[^}]*flex-direction:\s*column/s);
  assert.match(css, /\.powerup-slot\[data-state="locked"\]/);
  assert.match(css, /\.powerup-slot\[data-state="available"\]/);
  assert.match(css, /\.powerup-slot\[data-state="active"\]/);
  assert.match(css, /\.powerup-slot\[data-state="exhausted"\]/);

  const notices = fs.readFileSync('public/episode-one/notifications.js', 'utf8');
  assert.match(notices, /#powerups-hud/);
  assert.match(notices, /#mission-guidance/);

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

test('Chapter I countdown is standalone at top-center in MM:SS using overtime-lcd-pro', async () => {
  const { createChapterTimer, renderChapterTimer } = await import('../public/episode-one/chapter-timer.js');
  const chapterTimer = createChapterTimer();
  chapterTimer.start();
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const statsBlock = markup.slice(markup.indexOf('<aside id="episode-stats"'), markup.indexOf('</aside>') + 8);
  assert.doesNotMatch(statsBlock, /id="episode-timecode"|<dt>Runtime<\/dt>/,
    'elapsed-time counter must be removed from the mini map panel');
  assert.match(markup, /<div id="episode-timecode"[^>]*>10:00<\/div>/);

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /#episode-timecode\s*\{[^}]*left:\s*50%[^}]*transform:\s*translateX\(-50%\)[^}]*font-family:\s*"overtime-lcd-pro",\s*sans-serif/s);

  const vm = require('node:vm');
  const start = scene.indexOf('function updateEpisodeTimecode() {');
  const fnSource = scene.slice(start, scene.indexOf('\n        }', start) + 10);
  const el = { textContent: '10:00', dataset: {}, setAttribute() {} };
  const ctx = {
    exploring: false, chapterTimer, renderChapterTimer, gameOver: false, bblCinematic: null, fundDialog: { dataset: { phase: 'personal' } },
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
  assert.equal(el.textContent, '10:00');
  ctx.sceneTime = 75;
  chapterTimer.advance(65);
  ctx.updateEpisodeTimecode();
  assert.equal(el.textContent, '08:55');
  assert.equal(el.dataset.elapsedSeconds, '65');
  ctx.fundDialog.dataset.phase = 'factory';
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
  const menuNavSource = fs.readFileSync('public/episode-one/menu-navigation.js', 'utf8')
    .replace(/^export\s+/gm, '');
  const source = fs.readFileSync('public/episode-one/settings.js', 'utf8')
    .replace(/^import[\s\S]*?;\n/gm, '')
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
  vm.runInNewContext(`${menuNavSource}\n${source}`, ctx);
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
  assert.match(html, /<dt>Total proceeds<\/dt>/);
  assert.doesNotMatch(html, /Total proceeds \(USD\)/);
  assert.match(html, /Time elapsed.*02:05/);
  assert.match(html, /Failed attempts.*2/);
  assert.doesNotMatch(html, /Incorrect selections/);
  assert.match(html, /CONTINUE TO CHAPTER II.*END &amp; VIEW BBL CERTIFICATE/);
  assert.match(html, /class="chapter-results-option"[^>]*data-selected="true"/);
  assert.match(html, /class="chapter-results-option"[^>]*data-selected="false"/);
  assert.match(html, /class="chapter-results-chevron"/);
  assert.doesNotMatch(html, /chapter-results-rule|data-panel-surface="glass"|game-button/);

  const resultsSource = fs.readFileSync('app/one/ChapterResults.tsx', 'utf8');
  assert.doesNotMatch(resultsSource, /GameButton/);
  assert.match(resultsSource, /navigator\.getGamepads/);
  assert.match(resultsSource, /playSelect\(\)/);
  assert.match(resultsSource, /playConfirm\(\)/);

  const introOverlayMarkup = fs.readFileSync('app/one/IntroCinematicOverlay.tsx', 'utf8');
  assert.match(introOverlayMarkup, /prologue-kicker intro-year-kicker[\s\S]*200 YEARS LATER/);
  assert.doesNotMatch(introOverlayMarkup, /THE YEAR IS/i);

  // Verify VenusFund shows results when cinematic finishes, transitions to the centered Chapter II question
  // when clicking Continue to Chapter II, and launches Chapter II (INVEST) from that screen.
  const venusFund = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
  assert.match(venusFund, /setEnding\("results"\)/);
  assert.match(venusFund, /setEnding\("question"\)/);
  assert.match(venusFund, /Why stop at one BBL when you can build a BBL factory\?/);
  assert.match(venusFund, /data-cinematic-overlay=/);
  assert.doesNotMatch(venusFund, /setEnding\("summary"\)/);
  assert.match(venusFund, /onContinueChapterTwo=\{continueToChapterTwo\}/);
  assert.match(venusFund, /onViewCertificate=\{requestCertificateName\}/);
  assert.match(venusFund, /choice: "INVEST"/);

  // Verify episode-one.js tracks Chapter I incorrect selections and elapsed time and passes them on completion.
  assert.match(scene, /chapterOneIncorrectSelections \+= 1;/);
  assert.match(scene, /chapterOneElapsedSeconds = Math\.floor\(chapterTimer\.elapsed\)/);
  assert.match(scene, /new CustomEvent\('bbl-completion-ready'/);
  assert.match(scene, /selectedIdia = 'Q';/);
});

test('Epilogue text-only skip, Bureau certificate fit & numbering, centered Game Over button, and CUPID seated rest mode on BBL funding', () => {
  const experience = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const venusFund = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
  const layout = fs.readFileSync('app/layout.tsx', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');

  // 1. Skip Epilogue is text-only with transparent background and no shadow
  assert.match(experience, /<button type="button" id="bbl-skip">Skip Epilogue<\/button>/);
  assert.doesNotMatch(experience, /Skip Cinematic/);
  assert.match(css, /#bbl-skip\s*\{[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;[^}]*text-shadow:\s*none;/s);

  // 2. Bureau of Unconditional Repatriation & Download Certificate removed
  assert.match(venusFund, /Bureau of Unconditional Repatriation/);
  assert.doesNotMatch(venusFund, /Ministry of Unconditional Repatriation/);
  assert.doesNotMatch(venusFund, /id="download-bbl-certificate"/);
  assert.doesNotMatch(venusFund, /Download Certificate/);

  // 3. Certificate sized to fit viewport without scrolling & displays top-right Special Elite certificate number
  assert.match(css, /#fund-decision > \[data-screen="certificate"\]\s*\{[^}]*height:\s*100dvh;[^}]*overflow:\s*hidden;/s);
  assert.match(layout, /fonts\.googleapis\.com\/css2\?family=Special\+Elite&display=swap/);
  assert.match(venusFund, /className="cert-number"/);
  assert.match(venusFund, /fetch\("\/api\/certificates"/);
  assert.match(css, /\.fund-certificate \.cert-number\s*\{[^}]*position:\s*absolute;[^}]*font-family:\s*"Special Elite"/s);

  // 4. Game Over "Try Again" button is centered on screen
  assert.match(css, /#auction-game-over\[open\]\s*\{[^}]*margin:\s*auto;[^}]*align-items:\s*center;[^}]*justify-content:\s*center;/s);
  assert.match(css, /\.auction-game-over-actions\s*\{[^}]*display:\s*flex;[^}]*justify-content:\s*center;/s);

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
    /#episode-stats\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;[^}]*text-shadow:\s*none;/s,
    /#episode-timecode\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
    /#powerups-hud\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
    /\.venus-fund,\s*\.auction-item\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
    /#auction-targets\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
    /#auction-chances\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
    /#game-population\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*backdrop-filter:\s*none;/s,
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

test('minimap renders cached 2D Igùn Street cartography aligned 1:1 with live entity markers', async () => {
  const path = require('node:path');
  const { pathToFileURL } = require('node:url');
  const cartography = await import(pathToFileURL(path.resolve('public/episode-one/minimap-cartography.js')).href);
  const streetNav = await import(pathToFileURL(path.resolve('public/episode-one/street-navigation.js')).href);
  const nav = streetNav.createStreetNavigation(1, 0, [], () => 1);

  // 1. Coordinate projection must match street-navigation.js 1:1 and span 0-100% edge-to-edge.
  const testPoints = [
    { x: 0, z: 0 },
    { x: -19.4, z: -30 },
    { x: 22.0, z: 151 },
    { x: 11.4, z: 62.5 },
    { x: -14.2, z: 18.8 },
  ];
  for (const pt of testPoints) {
    const projected = cartography.projectStreetPoint(pt.x, pt.z, cartography.DEFAULT_MAP_BOUNDS, 100, 100);
    const liveActor = nav.mapPosition({ x: pt.x, z: -pt.z });
    const liveVehicle = nav.vehicleMarker({ x: pt.x, z: pt.z, a: 0 });
    assert.ok(Math.abs(projected.x - liveActor.left) < 1e-9, `actor x mismatch for (${pt.x}, ${pt.z})`);
    assert.ok(Math.abs(projected.y - liveActor.top) < 1e-9, `actor y mismatch for (${pt.x}, ${pt.z})`);
    assert.ok(Math.abs(projected.x - liveVehicle.left) < 1e-9, `vehicle x mismatch for (${pt.x}, ${pt.z})`);
    assert.ok(Math.abs(projected.y - liveVehicle.top) < 1e-9, `vehicle y mismatch for (${pt.x}, ${pt.z})`);
  }
  assert.ok(Math.abs(cartography.projectStreetPoint(-19.4, 0, cartography.DEFAULT_MAP_BOUNDS, 100, 100).x - 0) < 1e-9);
  assert.ok(Math.abs(cartography.projectStreetPoint(22.0, 0, cartography.DEFAULT_MAP_BOUNDS, 100, 100).x - 100) < 1e-9);

  // 2. igun-street.js exports live 3D mapGeometry and episode-one.js attaches it.
  const streetSrc = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  assert.match(streetSrc, /const mapGeometry = \{/);
  for (const key of ['bounds', 'roads', 'sidewalks', 'houses', 'stalls', 'umbrellas', 'arch', 'clinic', 'parkingBays', 'trees']) {
    assert.match(streetSrc, new RegExp(`\\b${key}\\b`), `igun-street.js mapGeometry must include ${key}`);
  }
  assert.match(scene, /attachMinimapCartography\(sceneMap,\s*street\.mapGeometry\)/);
  assert.match(scene, /minimapCartography\.redraw\(\)/);

  // 3. Markup uses the cartographic canvas and preserves clinic and live entity trackers without a Home icon.
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  assert.match(markup, /id="episode-map-canvas"/);
  assert.doesNotMatch(markup, /episode-map-main-street/);
  assert.doesNotMatch(markup, /episode-map-entrance/);
  assert.doesNotMatch(markup, /episode-map-home/);
  for (const id of ['episode-map-clinic', 'map-vehicle-tracker', 'map-walking-tracker', 'map-idia-player-marker', 'map-cupid-tracker']) {
    assert.match(markup, new RegExp(`id="${id}"`), `minimap must preserve #${id}`);
  }

  // 3b. Minimap uses a portrait aspect ratio, transparent background (no black card behind the map),
  // full width matching the bottom indicator, zero shadows behind markers/text, charcoal buildings/stalls,
  // lighter gray roads, dusty-pink clinic footprint with ringless white cross, and a smaller Venus arrow.
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /#episode-scene-map\s*\{[^}]*width:\s*100%;[^}]*aspect-ratio:\s*2\s*\/\s*3;[^}]*background:\s*transparent;[^}]*text-shadow:\s*none;/s);
  assert.match(css, /#episode-map-clinic\s*\{\s*filter:\s*none;\s*\}/);
  assert.match(css, /\.episode-map-clinic-icon\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(css, /\.episode-map-clinic-icon svg\s*\{[^}]*width:\s*8px;[^}]*height:\s*8px;[^}]*filter:\s*none;/s);
  assert.match(css, /\.episode-map-clinic-label\s*\{[^}]*color:\s*#D58EAC;[^}]*text-shadow:\s*none;/s);
  assert.match(css, /\.episode-map-vehicle\s*\{[^}]*filter:\s*none;/s);
  assert.match(css, /\.episode-map-dot\s*\{[^}]*box-shadow:\s*none;/s);
  assert.match(css, /button\.episode-map-dot::after\s*\{[^}]*box-shadow:\s*none;/s);
  assert.match(css, /\.episode-map-dot:is\(\.idia,\s*\.idia-player\)\s*\{[^}]*box-shadow:\s*none;[^}]*filter:\s*none;/s);
  assert.match(css, /\.episode-map-dot\.idia-player\s*\{\s*width:\s*11px;\s*height:\s*11px;/);

  const cartoSrc = fs.readFileSync('public/episode-one/minimap-cartography.js', 'utf8');
  assert.doesNotMatch(cartoSrc, /IGÙN ST|labelHalo|strokeText/);
  assert.match(cartoSrc, /mapBackground:\s*'#191410'/);
  assert.match(cartoSrc, /roadFill:\s*'#50443A'/);
  assert.match(cartoSrc, /roadCenter:\s*'rgba\(193, 184, 168, 0\.25\)'/);
  assert.match(cartoSrc, /sidewalkFill:\s*'#3D3027'/);
  assert.match(cartoSrc, /buildingFill:\s*'#30251E'/);
  assert.match(cartoSrc, /clinicFill:\s*'#D58EAC'/);
  assert.match(cartoSrc, /stallFill:\s*'#30251E'/);
  assert.match(cartoSrc, /archPierFill:\s*'#C46243'/);
  assert.match(cartoSrc, /archSpan:\s*'#D97B59'/);
  assert.match(cartoSrc, /archLabel:\s*'#E08A68'/);
  assert.doesNotMatch(cartoSrc, /#1f8a66|#16b783|#4e6c5b|#8b919b|#4a4e57|#2f3238/);

  // 4. Static cartography draws filled shapes and caches its offscreen bitmap across identical draws.
  const ops = { fillRect: 0, strokeRect: 0, fill: 0, arc: 0, stroke: 0, fillText: 0, drawImage: 0 };
  const makeCtx = () => ({
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    clearRect() {},
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    rect() {},
    roundRect() {},
    fill() { ops.fill += 1; },
    stroke() { ops.stroke += 1; },
    fillRect() { ops.fillRect += 1; },
    strokeRect() { ops.strokeRect += 1; },
    arc() { ops.arc += 1; },
    setLineDash() {},
    strokeText() {},
    fillText() { ops.fillText += 1; },
    setTransform() {},
    drawImage() { ops.drawImage += 1; },
  });

  const sampleGeometry = {
    bounds: cartography.DEFAULT_MAP_BOUNDS,
    mainRoadSouth: -10,
    mainRoadNorth: 138,
    roads: [{ left: -5.4, near: -10, right: 5.4, far: 138 }],
    sidewalks: [{ left: -8.6, near: -4, right: -5.4, far: 136 }],
    houses: [{ x: 13.5, z: 48, w: 8, d: 11, side: 1, verandaDepth: 1.5, color: '#A97772', isClinic: true, isHeritageCorner: false }],
    stalls: [{ left: -8.4, near: 20, right: -5.6, far: 25, side: -1, kind: 'intact', isSalon: true }],
    umbrellas: [{ x: -8.2, z: -6.2, r: 2.35, colors: ['#c2413b', '#f4e6d0'] }],
    arch: { inner: 6.0, outer: 7.5, depth: 1.35, humpWidth: 6.0, humpHalf: 0.9 },
    clinic: { x: 13.5, z: 48, side: 1 },
    parkingBays: [[-24, 30, -21, 36]],
    trees: [{ x: -24, z: 12 }],
  };

  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, 'canvas');
      const ctx = makeCtx();
      return { width: 0, height: 0, getContext: () => ctx };
    },
  };
  try {
    const cache = cartography.createMinimapCartographyCache(sampleGeometry);
    const targetCtx = makeCtx();
    const targetCanvas = { width: 0, height: 0, getContext: () => targetCtx };

    assert.equal(cache.renderTo(targetCanvas, 176, 264, 2), true);
    const firstFillRects = ops.fillRect;
    // 1 espresso background + 1 sidewalk + 1 road + 1 house + 1 stall + 1 threshold + 2 arch piers = 8 flat filled rectangles.
    assert.equal(firstFillRects, 8, 'simplified cartography should draw only clean flat polygons without curbs, parking bays, or minor architectural details');
    assert.equal(ops.strokeRect, 0, 'simplified cartography must omit unnecessary rectangle outlines');
    assert.equal(ops.fill, 1, 'cartography should fill only the umbrella arc');
    assert.equal(ops.arc, 1, 'simplified cartography should omit decorative trees and parasol hub dots');
    assert.equal(ops.stroke, 2, 'simplified cartography should stroke only the centerline and entrance arch');
    assert.equal(ops.fillText, 1, 'portrait map should keep only the GATE label and omit the IGÙN ST label');
    assert.equal(ops.drawImage, 1);

    // Second render at identical size/DPR reuses the cached offscreen canvas without redrawing static geometry.
    assert.equal(cache.renderTo(targetCanvas, 176, 264, 2), true);
    assert.equal(ops.fillRect, firstFillRects, 'cached bitmap should prevent redundant static geometry redraws');
    assert.equal(ops.drawImage, 2);

    // Resizing triggers a fresh cache rasterization.
    assert.equal(cache.renderTo(targetCanvas, 120, 180, 2), true);
    assert.ok(ops.fillRect > firstFillRects, 'resizing the minimap should re-rasterize the cached bitmap');
  } finally {
    globalThis.document = prevDoc;
  }
});

test('minimap scrolls smoothly around Venus along both axes, clamps at bounds, clips off-screen markers, caches zoomed bitmap, and preserves full overview when expanded', async () => {
  const path = require('node:path');
  const { pathToFileURL } = require('node:url');
  const cartography = await import(pathToFileURL(path.resolve('public/episode-one/minimap-cartography.js')).href);
  const bounds = cartography.DEFAULT_MAP_BOUNDS;

  const controller = cartography.createMinimapViewportController({ bounds });
  controller.setSize(176, 264);

  // 1. Interior position centers Venus at (50%, 50%) on a zoomed slice of Igùn Street.
  const midView = controller.update(1.5, 52, 0.016, { snap: true });
  assert.ok(midView.spanX < bounds.east - bounds.west, 'compact minimap must zoom horizontally');
  assert.ok(midView.spanZ < bounds.north - bounds.south, 'compact minimap must zoom vertically');
  const centeredVenus = controller.project(1.5, 52);
  assert.ok(Math.abs(centeredVenus.left - 50) < 1e-6, 'Venus should be centered horizontally in interior');
  assert.ok(Math.abs(centeredVenus.top - 50) < 1e-6, 'Venus should be centered vertically in interior');
  assert.equal(centeredVenus.visible, true);

  // 2. Markers outside the zoomed viewport are marked invisible for clipping.
  const farNorth = controller.project(0, 145, 8);
  assert.equal(farNorth.visible, false, 'markers far north of viewport should be clipped');
  const farSouth = controller.project(0, -25, 8);
  assert.equal(farSouth.visible, false, 'markers far south of viewport should be clipped');

  // 3. Smooth interpolation advances gradually along both axes without jumping.
  const step1 = controller.update(4.5, 60, 0.016);
  assert.ok(step1.centerX > 1.5 && step1.centerX < 4.5, 'X scroll should interpolate smoothly');
  assert.ok(step1.centerZ > 52 && step1.centerZ < 60, 'Z scroll should interpolate smoothly');

  // 4. Viewport clamps strictly inside map bounds at all four corners (no empty margins).
  for (const [tx, tz] of [
    [-25, -40],
    [30, -40],
    [-25, 160],
    [30, 160],
  ]) {
    const clamped = controller.update(tx, tz, 0.016, { snap: true });
    assert.ok(clamped.west >= bounds.west - 1e-9, `west bound breached: ${clamped.west}`);
    assert.ok(clamped.east <= bounds.east + 1e-9, `east bound breached: ${clamped.east}`);
    assert.ok(clamped.south >= bounds.south - 1e-9, `south bound breached: ${clamped.south}`);
    assert.ok(clamped.north <= bounds.north + 1e-9, `north bound breached: ${clamped.north}`);
  }

  // 5. Expanded mode restores the complete street overview; collapsing returns to zoomed follow view.
  const expandedView = controller.setExpanded(true);
  assert.equal(controller.expanded, true);
  assert.equal(expandedView.west, bounds.west);
  assert.equal(expandedView.east, bounds.east);
  assert.equal(expandedView.south, bounds.south);
  assert.equal(expandedView.north, bounds.north);
  assert.equal(controller.project(0, 145).visible, true, 'expanded overview should show the entire street');

  const compactAgain = controller.setExpanded(false);
  assert.equal(controller.expanded, false);
  assert.ok(compactAgain.spanZ < bounds.north - bounds.south, 'collapsing should restore zoomed viewport');

  // 6. Scrolling blits from a single cached zoomed offscreen bitmap with zero per-frame geometry redraws.
  let fillRects = 0;
  const drawCalls = [];
  const makeCtx = () => ({
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'alphabetic',
    clearRect() {}, save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
    fill() {}, stroke() {}, setLineDash() {}, fillText() {}, setTransform() {}, arc() {},
    fillRect() { fillRects += 1; },
    drawImage(...args) { drawCalls.push(args); },
  });
  const sampleGeometry = {
    bounds,
    mainRoadSouth: -10,
    mainRoadNorth: 138,
    roads: [{ left: -5.4, near: -10, right: 5.4, far: 138 }],
    sidewalks: [{ left: -8.6, near: -4, right: -5.4, far: 136 }],
    houses: [{ x: 13.5, z: 48, w: 8, d: 11, side: 1, isClinic: true }],
    stalls: [],
    umbrellas: [],
    arch: { inner: 6.0, outer: 7.5, depth: 1.35, humpWidth: 6.0, humpHalf: 0.9 },
  };
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement() {
      const ctx = makeCtx();
      return { width: 0, height: 0, getContext: () => ctx };
    },
  };
  try {
    const cache = cartography.createMinimapCartographyCache(sampleGeometry);
    const targetCanvas = { width: 0, height: 0, getContext: () => makeCtx() };
    const vpA = cartography.computeClampedViewport(0, 20, bounds);
    const vpB = cartography.computeClampedViewport(3, 80, bounds);
    assert.equal(cache.renderTo(targetCanvas, 176, 264, 2, vpA), true);
    const afterFirstRaster = fillRects;
    assert.ok(afterFirstRaster > 0);
    assert.equal(cache.renderTo(targetCanvas, 176, 264, 2, vpB), true);
    assert.equal(fillRects, afterFirstRaster, 'scrolling to a new viewport must reuse the cached offscreen bitmap');
    assert.equal(drawCalls.length, 2);
    assert.equal(drawCalls[0].length, 9, 'zoomed viewport render should use 9-arg cropped drawImage');
    assert.notEqual(drawCalls[0][2], drawCalls[1][2], 'scrolling along Z should shift crop source Y');
    assert.notEqual(drawCalls[0][1], drawCalls[1][1], 'scrolling along X should shift crop source X');
  } finally {
    globalThis.document = prevDoc;
  }

  // 7. CSS clips overflowing markers at the minimap edge and disables transition lag while scrolling.
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /#episode-scene-map\s*\{[^}]*overflow:\s*hidden;/s);
  assert.match(css, /#episode-scene-map\[data-scrolling\]\s*:is\([^)]*\.episode-map-dot[^)]*\.episode-map-vehicle[^)]*#episode-map-clinic\)\s*\{\s*transition:\s*none;\s*\}/s);
});

test('gameplay HUD omits player aliases above minimap and places the disclaimer beneath BBL fund with live counts in the expanded map', () => {
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const statsBlock = markup.slice(markup.indexOf('<aside id="episode-stats"'), markup.indexOf('</aside>') + 8);
  assert.doesNotMatch(statsBlock, /EpisodePlayerUsername|episode-player-username/);
  assert.match(statsBlock, /<div role="group" id="episode-scene-map"/);
  assert.match(statsBlock, /id="auction-chances"/);
  assert.doesNotMatch(statsBlock, /id="game-population"|data-online|data-npcs|traffic-count|Players|CUPIDs|Vehicles/);

  const hudBlock = markup.slice(markup.indexOf('<div id="episode-hud">'), markup.indexOf('<div id="bbl-cinematic"'));
  assert.doesNotMatch(hudBlock, /id="game-population"|data-online|data-npcs/);
  assert.match(hudBlock, /<VenusFund \/>\s*<p className="game-disclaimer">/);
  assert.match(hudBlock, /Unconditionally Yours is a commentary/);
  assert.match(hudBlock, /on anti-repatriation discourse\./);
  const mapBlock = markup.slice(markup.indexOf('<dialog id="tactical-map-dialog"'));
  assert.match(mapBlock, /id="game-population"[\s\S]*data-npcs=""[\s\S]*data-online=""/);
  assert.equal((markup.match(/id="game-population"/g) || []).length, 1, 'one unchanged population panel owns the live tracking');

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /\.game-disclaimer\s*\{[^}]*color:\s*#d4cec5;[^}]*text-align:\s*right;[^}]*background:\s*none;[^}]*animation:\s*none;/s);
  assert.match(css, /\.game-disclaimer span\s*\{[^}]*display:\s*block;[^}]*white-space:\s*nowrap;/s);
  assert.match(css, /\.episode-online-dot\s*\{[^}]*border-radius:\s*50%;[^}]*background:\s*#16b783;/s);
  assert.match(css, /#episode-scene-map\s*\{[^}]*margin:\s*0;/s);
  assert.doesNotMatch(css, /#traffic-count/);

  const notices = fs.readFileSync('public/episode-one/notifications.js', 'utf8');
  assert.match(notices, /#game-population/);
});




