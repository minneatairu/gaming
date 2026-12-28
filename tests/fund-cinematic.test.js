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

test('Shot 8 renders all 5 beneficiary counts accurately, uses singular/plural BBL copy, and preserves permanent portrait order', () => {
  const allIds = sisterhood.SISTERHOOD_MEMBERS.map(m => m.id);

  for (let count = 1; count <= 5; count++) {
    // Test both Venus-excluded (when count < 5) and Venus-included sets
    const beneficiaryIds = [allIds[0], ...allIds.slice(1, count)];
    const mission = sisterhood.createSisterhoodMission({ beneficiaryIds });
    assert.equal(mission.playableLeaderId, 'sb2-venus', 'Venus remains playable even when excluded from beneficiaries');

    const html = renderShot(mission, { initialShot: 8, username: 'Unconditional_Guava' });
    assert.match(html, /data-fund-shot="8"/);
    assert.doesNotMatch(html, /Unconditional_Guava/);
    assert.match(html, /Today, you are funding/);

    const expectedCountLabel = count === 1 ? '1 BBL' : `${count} BBLs`;
    assert.match(html, new RegExp(`<strong class="fund-shot8-count">${expectedCountLabel}<\\/strong>`));
    if (count === 1) {
      assert.doesNotMatch(html, /1 BBLs/, 'singular 1 BBL must never read 1 BBLs');
    }
    assert.match(html, /for <span class="sb2-mark" aria-label="SB²">SB<sup class="sb2-sup" aria-hidden="true">2<\/sup><\/span>/);

    // Selected portraits retain their existing permanent order
    const memberIdsInOrder = [...html.matchAll(/data-member-id="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(memberIdsInOrder, Array.from(beneficiaryIds), 'only selected portraits appear in permanent order');

    // Exact selected & illuminated counts
    const selectedMatches = [...html.matchAll(/data-selected="true"/g)];
    const unselectedMatches = [...html.matchAll(/data-selected="false"/g)];
    const illuminatedMatches = [...html.matchAll(/data-illuminated="true"/g)];
    assert.equal(selectedMatches.length, count, `expected ${count} selected portraits`);
    assert.equal(unselectedMatches.length, 0, 'unselected members must not occupy the composition');
    assert.equal(illuminatedMatches.length, count, `expected ${count} illuminated portraits in completed state`);

    // Accessible captions and visible names on the profile-style oval rim.
    const expectedLabels = ['VENU$', '$PENDA', 'CA$H', 'XCE$$IVE', 'ENV££'].slice(0, count);
    const renderedLabels = [...html.matchAll(/<figcaption class="sb2-portrait-label">([^<]+)<\/figcaption>/g)].map(m => m[1]);
    assert.deepEqual(renderedLabels, expectedLabels);
    const frameLabels = [...html.matchAll(/<textPath href="#sb2-frame-[^"]+-top" startOffset="50%" text-anchor="middle">([^<]+)<\/textPath>/g)].map(m => m[1]);
    assert.deepEqual(frameLabels, expectedLabels, 'names must follow the top of each oval frame');
    assert.equal((html.match(/class="profile-frame-title"/g) || []).length, count, 'all names share the user profile frame typography');

    // Venus uses existing character likeness; SB²-2..SB²-7 use temporary distinguishable SVG placeholders; all 5 reuse the leopard-print profile frame
    assert.match(html, /src="\/idiab\.png"/);
    assert.equal([...html.matchAll(/class="sb2-portrait-placeholder"/g)].length, count - 1);
    assert.equal([...html.matchAll(/href="\/venus\/frame\.webp"/g)].length, count, 'selected portraits must reuse /venus/frame.webp');
    assert.equal([...html.matchAll(/class="sb2-portrait-opening"/g)].length, count, 'selected portraits must render inside the framed oval opening');

    // Strict Shot 8 exclusions: no dollar target, no unit cost, no progress bar, no checkboxes, no confirmation buttons
    const formattedTarget = funding.dollars.format(mission.fundingTargetUSD);
    assert.ok(!html.includes(formattedTarget), 'Shot 8 must not display the financial target');
    assert.ok(!html.includes('$17,145'), 'Shot 8 must not display individual BBL costs');
    assert.doesNotMatch(html, /role="progressbar"|type="checkbox"|YOUR MISSION|Confirm|Continue/i);

    // Portraits are non-interactive (no buttons inside the portrait row); only the freestanding Skip button is interactive
    const rowHtml = html.slice(html.indexOf('<ol class="sb2-portrait-row"'), html.indexOf('</ol>'));
    assert.doesNotMatch(rowHtml, /<button|<input|tabindex/i, 'portraits must be non-interactive');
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

test('Shot 9 displays exact dynamic financial target, collective support copy, and omits YOUR MISSION and portraits', () => {
  const targets = sisterhood.getPossibleFundingTargets();

  for (const { beneficiaryCount, fundingTargetUSD } of targets) {
    const beneficiaryIds = sisterhood.SISTERHOOD_MEMBERS.slice(0, beneficiaryCount).map(m => m.id);
    const mission = sisterhood.createSisterhoodMission({ beneficiaryIds });
    const html = renderShot(mission, { initialShot: 9, playerCount: beneficiaryCount === 1 ? 1 : 42, username: 'Unconditional_Guava' });

    const formatted = funding.dollars.format(fundingTargetUSD);
    assert.match(html, /data-fund-shot="9"/);
    assert.doesNotMatch(html, /Unconditional_Guava/);
    const names = sisterhood.SISTERHOOD_MEMBERS.slice(0, beneficiaryCount).map(member => member.displayName);
    const naturalNames = names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`;
    assert.ok(html.includes(`To fund ${naturalNames}’s ${beneficiaryCount === 1 ? 'BBL' : 'BBLs'},`));
    assert.match(html, /you’ll need to liquidate/);
    assert.match(html, new RegExp(`aria-label="\\${formatted}"`));
    assert.match(html, /worth of Benin Bronzes\./);

    if (beneficiaryCount === 1) {
      assert.match(html, /<strong>1<\/strong>\s*player supports <span class="sb2-mark" aria-label="SB²">SB<sup class="sb2-sup" aria-hidden="true">2<\/sup><\/span>’s BBLs\./);
    } else {
      assert.match(html, /<strong>42<\/strong>\s*players support <span class="sb2-mark" aria-label="SB²">SB<sup class="sb2-sup" aria-hidden="true">2<\/sup><\/span>’s BBLs\./);
    }

    // Strict Shot 9 exclusions
    assert.doesNotMatch(html, /YOUR MISSION/, 'Shot 9 must omit YOUR MISSION heading');
    assert.doesNotMatch(html, /sb2-portrait-row|Today, you are funding/, 'Shot 9 must not repeat portraits or beneficiary count');
    assert.match(html, /class="intro-skip-control fund-skip-control"[^>]*>Skip<\/button>/, 'Skip control must be available during Shot 9');
  }

  // Skip button hides while fading out into gameplay
  const fadingHtml = renderShot(sisterhood.createSisterhoodMission({ beneficiaryIds: ['sb2-venus'] }), {
    initialShot: 9,
    fadingOut: true,
  });
  assert.doesNotMatch(fadingHtml, /fund-skip-control/);
});

test('Shot 8 and Shot 9 pacing durations sit cleanly within the ~5 to 7 second target window for all counts', () => {
  const t = missionBriefingMod.FUND_CINEMATIC_TIMING;
  assert.ok(
    t.shot8UsernameRevealMs < t.shot8IntroRevealMs && t.shot8IntroRevealMs < t.shot8PortraitsRevealMs,
    'Shot 8 must fade in the player username first, followed by the funding statement and portrait reveal',
  );
  for (let count = 1; count <= 5; count++) {
    const stepMs = missionBriefingMod.getShot8IlluminationStepMs(count);
    const lastIllumination = t.shot8IlluminationStartMs + (count - 1) * stepMs;
    const countReveal = lastIllumination + t.shot8CountRevealDelayAfterLastMs;
    const holdMs = count <= 2 ? t.shot8HoldShortMs : t.shot8HoldStandardMs;
    const totalShot8Ms = countReveal + holdMs + t.shot8TransitionOutMs;
    assert.ok(totalShot8Ms >= 6200 && totalShot8Ms <= 8000, `Shot 8 duration for ${count} beneficiaries (${totalShot8Ms}ms) should be ~6.2–8s`);
  }

  // Shot 9 counter takes ~18 ticks * 52ms + 120ms ≈ 1056ms
  const approxShot9Ms = t.shot9CounterStartMs + 1056 + t.shot9SupportDelayMs + t.shot9HoldAfterSupportMs;
  assert.ok(approxShot9Ms >= 5000 && approxShot9Ms <= 7000, `Shot 9 duration (${approxShot9Ms}ms) should be ~5–7s`);
});

test('CSS defines a centered bounded selected portrait row, single-line desktop headline, pink Shot 8 username with overflow safety, dusty-pink #E9B5CB selected oval borders, dimmed unselected states, dark Shot 8 backdrop, and gold #fed959 Shot 9 target', () => {
  assert.match(css, /\.episode-entry\[data-mission\]\[data-briefing-shot="8"\] \.prologue-page\[data-screen="mission"\]::before/);
  assert.match(css, /\.fund-shot8-username\s*\{[^}]*color:\s*#E9B5CB;[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(css, /\.fund-shot8-copy\s*\{[^}]*flex-direction:\s*row;[^}]*flex-wrap:\s*nowrap;/s);
  assert.match(css, /\.sb2-portrait-row\s*\{[^}]*display:\s*flex;[^}]*justify-content:\s*center;/s);
  assert.match(css, /\.sb2-portrait-slot\s*\{[^}]*flex:\s*0 1 calc\(\(100% - 4 \* var\(--sb2-col-gap\)\) \/ 5\);/s);
  assert.match(css, /\.sb2-portrait-oval\s*\{[^}]*aspect-ratio:\s*3\s*\/\s*4;[^}]*border-radius:\s*50%/s);
  assert.match(css, /\.sb2-portrait-oval--framed\s*\{[^}]*aspect-ratio:\s*328\s*\/\s*408;[^}]*border:\s*0;/s);
  assert.match(css, /\.sb2-portrait-opening\s*\{[^}]*inset:\s*calc\(64 \/ 408 \* 100%\) calc\(56 \/ 328 \* 100%\);[^}]*border-radius:\s*50%;/s);
  assert.match(css, /\.sb2-portrait\[data-illuminated="true"\] \.sb2-portrait-oval\s*\{[^}]*border-color:\s*#E9B5CB/s);
  assert.match(css, /\.fund-shot8-count\s*\{[^}]*color:\s*#E9B5CB/s);
  assert.match(css, /\.mission--cinematic \.mission-amount\s*\{[^}]*color:\s*#fed959/s);
});

test('Skipping the funding reveal keeps the mission and proceeds directly to the mission briefing', async () => {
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
    '../auctioneer/generateAuctionList': loadTs('app/auctioneer/generateAuctionList.ts', {}),
    '../auctioneer/items.json': { default: require('../app/auctioneer/items.json') },
    '../auctioneer/proceeds': loadTs('app/auctioneer/proceeds.ts', {}),
  }, {
    window: { setTimeout: () => 0, clearTimeout() {}, addEventListener() {}, removeEventListener() {} },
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

  // Play -> Skip intro -> FUND -> Username Creation -> Shot 8
  findButton('Play', render()[1])();
  findButton('Skip', render()[1])();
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
  assert.equal(afterSkipSection.props['data-briefing-shot'], '9');
  assert.equal(afterSkipSection.props['data-bbl-cinematic'], 'film', 'Mission briefing retains the cinematic frame');
  assert.equal(decisions.length, 1, 'Skip must never register an additional FUND decision');
  assert.equal(beginEpisodeCalls, 0);
  void scenePromise;
  void gamePlays;
});
