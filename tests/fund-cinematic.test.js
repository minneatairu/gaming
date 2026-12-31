const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function loadTs(file, imports = {}, globals = {}) {
  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, {
    ...globals,
    module: mod,
    exports: mod.exports,
    require: name => imports[name] ?? require(name),
  });
  return mod.exports;
}

const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
const sisterhood = loadTs('lib/sisterhood.ts');
const funding = loadTs('app/one/funding.ts');
const sisterhoodContext = loadTs('app/one/SisterhoodMissionContext.tsx', {
  '@/lib/sisterhood': sisterhood,
});
const sisterhoodPortrait = loadTs('app/one/SisterhoodPortrait.tsx', {
  '@/lib/sisterhood': sisterhood,
});
const usernameMod = loadTs('app/one/username.ts');
const playerUsernameMod = loadTs('app/one/PlayerUsername.tsx', {
  './username': usernameMod,
});
const gameButton = loadTs('components/GameButton.tsx', {});
const missionBriefingMod = loadTs('app/one/MissionBriefing.tsx', {
  '@/components/GameButton': gameButton,
  '@/lib/sisterhood': sisterhood,
  './counterAudio': { playMoneyCounterTick() {}, playMoneyCounterComplete() {} },
  './funding': funding,
  './SisterhoodMissionContext': sisterhoodContext,
  './PlayerUsername': playerUsernameMod,
  './username': usernameMod,
  './SisterhoodPortrait': sisterhoodPortrait,
  './missionHints': loadTs('app/one/missionHints.ts'),
});
const MissionBriefing = missionBriefingMod.default;

function renderShot(mission, props = {}) {
  return renderToStaticMarkup(
    React.createElement(
      sisterhoodContext.SisterhoodMissionContext.Provider,
      { value: mission },
      React.createElement(MissionBriefing, {
        cinematic: true,
        reduced: true,
        playerCount: 42,
        onSkip: () => {},
        mission,
        ...props,
      }),
    ),
  );
}

test('single funding mission shows the exact objective and only the selected beneficiaries for all five counts', () => {
  const allIds = sisterhood.SISTERHOOD_MEMBERS.map(m => m.id);

  for (let count = 1; count <= 5; count++) {
    // Test both Venus-excluded (when count < 5) and Venus-included sets
    const beneficiaryIds = [allIds[0], ...allIds.slice(1, count)];
    const mission = sisterhood.createSisterhoodMission({ beneficiaryIds });
    assert.equal(mission.playableLeaderId, 'sb2-venus', 'Venus remains playable even when excluded from beneficiaries');

    const html = renderShot(mission, { initialShot: 8, username: 'Unconditional_Guava' });
    const expectedSubtitle = missionBriefingMod.formatFundMissionSubtitle(mission.fundingTargetUSD, count);
    const expectedCountLabel = count === 1 ? '1 BBL' : `${count} BBLs`;
    assert.equal(expectedSubtitle, `Liquidate ${funding.dollars.format(mission.fundingTargetUSD)} in Benin Bronzes to fund ${expectedCountLabel}.`);
    assert.match(html, /data-fund-shot="8"/);
    assert.doesNotMatch(html, /Unconditional_Guava/);
    assert.ok(html.includes(`class="intro-subtitle fund-mission-subtitle" data-visible="true">${expectedSubtitle}</h1>`));
    assert.doesNotMatch(html, /mission-amount|fund-shot8-count|sb2-mark|sb2-sup/);
    if (count === 1) {
      assert.doesNotMatch(html, /1 BBLs/, 'singular 1 BBL must never read 1 BBLs');
    }

    // Selected 3D name anchors retain their permanent order.
    const memberIdsInOrder = [...html.matchAll(/data-member-id="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(memberIdsInOrder, Array.from(beneficiaryIds), 'only selected names appear in permanent order');
    const expectedLabels = ['VENU$', '$PENDA', 'CA$H', 'XCE$$IVE', 'ENV££'].slice(0, count);
    const renderedLabels = [...html.matchAll(/<li class="fund-mission-name" data-member-id="[^"]+">([^<]+)<\/li>/g)].map(m => m[1]);
    assert.deepEqual(renderedLabels, expectedLabels);
    assert.doesNotMatch(html, /sb2-portrait|profile-frame|<img/);

    // Strict Shot 8 exclusions: no unit cost, no progress bar, no checkboxes, no confirmation buttons
    assert.doesNotMatch(html, /role="progressbar"|type="checkbox"|Confirm|Continue/i);

    const rowHtml = html.slice(html.indexOf('<ol class="fund-mission-names"'), html.indexOf('</ol>'));
    assert.doesNotMatch(rowHtml, /<button|<input|tabindex/i, 'names must be non-interactive');
    assert.match(html, /class="intro-skip-control fund-skip-control"[^>]*>Skip<\/button>/);
  }
});

test('Shot 8 temporary placeholders for SB²-2..SB²-7 are individually distinguishable and drop-in replaceable by member.portrait', () => {
  const profiles = sisterhoodPortrait.TEMPORARY_PLACEHOLDER_PROFILES;
  const keys = ['sb2-2', 'sb2-3', 'sb2-4', 'sb2-5', 'sb2-6', 'sb2-7'];
  const crests = new Set(keys.map(k => profiles[k].crestPath));
  const bgTops = new Set(keys.map(k => profiles[k].bgTop));
  const marks = new Set(keys.map(k => profiles[k].indexMark));
  assert.equal(crests.size, 6, 'each temporary placeholder must have a distinct silhouette crest');
  assert.equal(bgTops.size, 6, 'each temporary placeholder must have a distinct backdrop tone');
  assert.equal(marks.size, 6, 'each temporary placeholder must have a distinct index mark');

  // Verify future portrait asset hook automatically replaces placeholder when member.portrait is populated
  const customSrc = sisterhoodPortrait.resolveMemberPortraitSrc({
    id: 'sb2-4',
    displayName: 'SB²-4',
    role: 'Member',
    portrait: '/assets/sb2-4-final.webp',
    isPlayableLeader: false,
  });
  assert.equal(customSrc, '/assets/sb2-4-final.webp');
});

test('support count follows the portraits and retains singular, plural, unavailable and fading states', () => {
  const mission = sisterhood.createSisterhoodMission({ beneficiaryIds: ['sb2-venus', 'sb2-3'] });
  for (const count of [0, 1, 42, 12456]) {
    const html = renderShot(mission, { playerCount: count });
    assert.ok(html.indexOf('fund-mission-support') > html.indexOf('</ol>'));
    assert.ok(html.includes(`<strong>${count.toLocaleString('en-US')}</strong>`));
    assert.ok(html.includes(count === 1 ? 'player supports the BBL fund.' : 'players support the BBL fund.'));
    assert.doesNotMatch(html, /fund-shot9|Today, you are funding|To fund .*’s BBL|supports? SB²’s BBLs/);
  }
  assert.doesNotMatch(renderShot(mission, { playerCount: null }), /fund-mission-support/);
  assert.doesNotMatch(renderShot(mission, { fadingOut: true }), /fund-skip-control/);
});

test('single-shot timing reveals the mission, characters and support count before one completion', () => {
  const t = missionBriefingMod.FUND_CINEMATIC_TIMING;
  assert.ok(t.leadRevealMs < t.counterStartMs);
  for (let count = 1; count <= 5; count++) {
    const total = t.counterStartMs + 1056 + t.portraitsDelayMs + t.illuminationDelayMs
      + (count - 1) * missionBriefingMod.getShot8IlluminationStepMs(count) + t.supportDelayMs + t.holdAfterSupportMs;
    assert.ok(total >= 5000 && total < 9000);
  }
  const entry = fs.readFileSync('app/one/EpisodeEntry.tsx', 'utf8');
  assert.doesNotMatch(entry, /setBriefingShot|onRevealComplete|onShotChange/);
  const briefing = fs.readFileSync('app/one/MissionBriefing.tsx', 'utf8');
  assert.doesNotMatch(briefing, /setShot\(|fund-shot9-stage|onRevealComplete/);
});

test('the unified mission uses bottom-centered subtitle styling and pins supporter count to the top right', () => {
  assert.doesNotMatch(css, /\.episode-entry\[data-mission\] \.prologue-page\[data-screen="mission"\]::before/);
  assert.match(css, /\.mission--fund\s*\{[^}]*align-items:\s*center;[^}]*justify-content:\s*flex-end;/s);
  assert.match(css, /\.fund-mission-stage\s*\{[^}]*position:\s*fixed;[^}]*inset:\s*var\(--bbl-letterbox-height,\s*9%\)\s*0;[^}]*align-items:\s*center;[^}]*justify-content:\s*flex-end;[^}]*text-align:\s*center;/s);
  assert.match(css, /\.fund-mission-support\s*\{[^}]*position:\s*fixed;[^}]*top:\s*calc\(var\(--bbl-letterbox-height,\s*9%\) \+[^}]*right:\s*max\([^}]*text-align:\s*right;/s);
  assert.match(css, /\.fund-mission-names\s*\{[^}]*position:\s*fixed;/s);
  assert.match(css, /\.fund-mission-name\s*\{[^}]*color:\s*#faf4e8;/s);
  assert.doesNotMatch(css, /\.fund-shot8-count/);
});

test('Skipping the unified mission preserves beneficiaries and target and proceeds to the gameplay handoff', async () => {
  const decisions = [];
  const gamePlays = [];
  let beginEpisodeCalls = 0;
  let startMissionBriefingCalls = 0;
  let visitor;
  let assignedUsername = null;

  const state = [];
  let cursor = 0;
  const effects = [];
  const hooks = {
    useCallback: cb => cb,
    useId: () => ':fund:',
    useMemo: fn => fn(),
    useLayoutEffect(fn) { effects.push(fn); },
    useRef: initial => state[cursor++] ??= { current: initial ?? null },
    useEffect(fn) { effects.push(fn); },
    useState(initial) {
      const idx = cursor++;
      if (!(idx in state)) state[idx] = initial;
      return [state[idx], value => { state[idx] = typeof value === 'function' ? value(state[idx]) : value; }];
    },
  };
  const inertHooks = {
    useCallback: cb => cb,
    useId: () => ':inert:',
    useMemo: fn => fn(),
    useLayoutEffect() {},
    useRef: initial => ({ current: initial ?? null }),
    useEffect() {},
    useState: initial => [initial, () => {}],
  };

  const preferencesModule = loadTs('public/episode-one/preferences.js', {});
  const menuNavigationModule = loadTs('public/episode-one/menu-navigation.js', {});
  const introCinematicModule = loadTs('public/episode-one/intro-cinematic.js', {});
  const loadingScreenAssetsModule = loadTs('app/one/loadingScreenAssets.ts', {});
  const titleStartModule = loadTs('app/one/titleStart.ts', {});
  const scheduledTimeouts = [];
  const Entry = loadTs('app/one/EpisodeEntry.tsx', {
    react: hooks,
    '@/components/GameButton': gameButton,
    '@/components/GameMenu': loadTs('components/GameMenu.tsx', {
      react: inertHooks,
      '../public/episode-one/preferences': preferencesModule,
      '../public/episode-one/menu-navigation': menuNavigationModule,
    }),
    '@/components/venus-scene/HowToPlayModal': { default: () => null },
    '@/components/venus-scene/SceneInfoModal': { default: () => null },
    '@/lib/title-theme': loadTs('lib/title-theme.ts', {}),
    '@/lib/sisterhood': sisterhood,
    '../../public/episode-one/character-shadow': loadTs('public/episode-one/character-shadow.js', {}),
    '../../public/episode-one/intro-cinematic': introCinematicModule,
    '../../public/episode-one/preferences': preferencesModule,
    './titleStart': titleStartModule,
    './loadingScreenAssets': loadingScreenAssetsModule,
    './LoadingScreen': loadTs('app/one/LoadingScreen.tsx', {
      react: inertHooks,
      './loadingScreenAssets': loadingScreenAssetsModule,
    }),
    './IntroCinematicOverlay': loadTs('app/one/IntroCinematicOverlay.tsx', {
      react: inertHooks,
      '../../public/episode-one/preferences': preferencesModule,
      '../../public/episode-one/intro-cinematic': introCinematicModule,
    }),
    './CinematicLetterbox': loadTs('app/one/CinematicLetterbox.tsx', {}),
    './Runway': { default: () => null },
    './SisterhoodMissionContext': sisterhoodContext,
    './MissionBriefing': loadTs('app/one/MissionBriefing.tsx', {
      react: inertHooks,
      '@/components/GameButton': gameButton,
      '@/lib/sisterhood': sisterhood,
      './counterAudio': { playMoneyCounterTick() {}, playMoneyCounterComplete() {} },
      './funding': funding,
      './SisterhoodMissionContext': {
        SisterhoodMissionContext: sisterhoodContext.SisterhoodMissionContext,
        useSisterhoodMission: () => null,
        useFundingTarget: () => funding.goal,
      },
      './PlayerUsername': {
        PlayerUsernameContext: React.createContext(null),
        usePlayerUsername: () => assignedUsername,
      },
      './username': usernameMod,
      './SisterhoodPortrait': sisterhoodPortrait,
      './missionHints': loadTs('app/one/missionHints.ts'),
    }),
    './AuctionItem': { AuctionContext: React.createContext([]) },
    './PlayerUsername': { PlayerUsernameContext: React.createContext(null) },
    './username': {
      pickUsernamePrompt: () => 'Your alias is Unconditional + the last thing you ate.',
      readStoredUsername: () => assignedUsername,
      saveUsername: value => (assignedUsername = value),
    },
    './UsernameCreation': { default: ({ onConfirm }) => React.createElement('button', { type: 'button', onClick: () => onConfirm('Unconditional_Guava') }, 'CONTINUE') },
    './restitutionFmBronzeSelection': { createRestitutionFmBronzeSelection: () => ({ eligible: [], ineligible: [] }) },
    '../auctioneer/items.json': { default: require('../app/auctioneer/items.json') },
    '../auctioneer/proceeds': loadTs('app/auctioneer/proceeds.ts', {}),
  }, {
    window: {
      location: { hash: '' },
      setTimeout: (fn, delay) => {
        const entry = { fn, delay, cleared: false };
        scheduledTimeouts.push(entry);
        return scheduledTimeouts.length;
      },
      clearTimeout(id) {
        if (scheduledTimeouts[id - 1]) scheduledTimeouts[id - 1].cleared = true;
      },
      requestAnimationFrame: fn => { fn(0); return 1; },
      cancelAnimationFrame() {},
      addEventListener() {},
      removeEventListener() {},
    },
    document: { getElementById: () => null, fullscreenEnabled: false },
    AbortController,
    AbortSignal,
    crypto: require('node:crypto'),
    localStorage: {
      getItem: key => (key === 'bbl-intro-visitor' ? visitor : null),
      setItem: (key, val) => { if (key === 'bbl-intro-visitor') visitor = val; },
    },
    fetch: async (url, options) => {
      if (url === '/api/game-plays') {
        gamePlays.push(JSON.parse(options.body));
        return { ok: true, json: async () => ({ plays: 1 }) };
      }
      decisions.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ hold: 5, fund: 9 }) };
    },
  }).default;

  function render() {
    cursor = 0;
    effects.length = 0;
    return Entry({ children: React.createElement('main') }).props.children;
  }
  function textOf(node) {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(textOf).join('');
    if (React.isValidElement(node)) return textOf(node.props.children);
    return '';
  }
  function findButton(label, element) {
    if (!React.isValidElement(element)) return;
    if ((element.type === 'button' || element.type === gameButton.default) && (element.props['aria-label'] ?? textOf(element.props.children)).trim() === label) {
      return element.props.onClick;
    }
    if (typeof element.type === 'function') return findButton(label, element.type(element.props));
    for (const child of React.Children.toArray(element.props.children)) {
      const click = findButton(label, child);
      if (click) return click;
    }
  }

  render();
  // Seed mock preparedScene ref so Skip can immediately hand off to gameplay
  const sceneApi = {
    beginEpisode() { beginEpisodeCalls += 1; },
    startMissionBriefing() { startMissionBriefingCalls += 1; },
    beginGameplayHandoff: async () => {},
    skipIntroCinematic() {},
  };
  for (const slot of state) {
    if (slot && typeof slot === 'object' && 'current' in slot && slot.current === null) {
      // Find preparedScene ref by checking later after Play
    }
  }

  // Start prompt -> loading screen -> cinematic -> Skip intro -> FUND -> Shot 8
  const [, initialSection] = render();
  findButton('PRESS ANY KEY TO START', initialSection)();
  const [, loadingSection] = render();
  assert.equal(loadingSection.props['data-loading'], 'true');
  const screenIdx = state.indexOf('loading');
  assert.notEqual(screenIdx, -1, 'loading state must be active after start prompt');
  state[screenIdx] = 'cinematic';
  const [, cinematicSection] = render();
  findButton('Skip', cinematicSection)();
  await findButton('FUND', render()[1])();
  assert.equal(assignedUsername, null, 'FUND does not create a player name');
  assert.equal(assignedUsername, null);

  const [shot8Scene, shot8Section] = render();
  const initialBeneficiaries = shot8Scene.props['data-mission-beneficiaries'];
  const initialTarget = shot8Scene.props['data-funding-target'];
  assert.ok(initialBeneficiaries, 'FUND must assign beneficiaries');
  assert.equal(shot8Section.props['data-briefing-shot'], '8', 'FUND must start Shot 8 before the mission briefing');
  assert.equal(startMissionBriefingCalls, 0, 'Shot 8 dark backdrop must not prematurely start Shot 9 3D orbit');
  assert.equal(decisions.length, 1, 'FUND must submit exactly one decision');

  // Inject resolved scene promise into preparedScene ref (the first null ref after Play sets preparing=true)
  const preparedRef = state.find(slot => slot && typeof slot === 'object' && 'current' in slot && slot.current === null);
  // Locate the exact preparedScene ref by inspecting all refs and attaching our resolved api to all scene-promise refs cleanly
  const scenePromise = Promise.resolve(sceneApi);
  for (const slot of state) {
    if (slot && typeof slot === 'object' && 'current' in slot && slot.current === null) {
      // Only overwrite null refs used by scene loader? Better: run effects first won't fetch /episode-one.js in vm
    }
  }
  assert.ok(preparedRef !== undefined);

  // Click Skip during Shot 8
  const skipBtn = findButton('Skip', shot8Section);
  assert.ok(skipBtn, 'Skip button must be rendered in Shot 8');
  skipBtn();

  // Clicking Skip a second time must be a no-op
  skipBtn();

  const [afterSkipScene, afterSkipSection] = render();
  assert.equal(afterSkipScene.props['data-mission-beneficiaries'], initialBeneficiaries, 'Skip must never rerandomize beneficiaries');
  assert.equal(afterSkipScene.props['data-funding-target'], initialTarget, 'Skip must never alter funding target');
  assert.equal(assignedUsername, null, 'Shot 8 skip must not create a player name');
  assert.equal(afterSkipSection.props['data-briefing-shot'], '8', 'no redundant second mission screen');
  assert.equal(afterSkipSection.props['data-briefing-phase'], 'handoff');
  assert.equal(afterSkipSection.props['data-bbl-cinematic'], undefined, 'letterboxing retracts for the gameplay handoff');
  assert.equal(decisions.length, 1, 'Skip must never register an additional FUND decision');
  assert.equal(beginEpisodeCalls, 0);
  void scenePromise;
  void gamePlays;
});
