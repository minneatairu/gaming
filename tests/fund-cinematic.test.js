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
const society = loadTs('lib/society.ts');
const funding = loadTs('app/one/funding.ts');
const societyContext = loadTs('app/one/SocietyMissionContext.tsx', {
  '@/lib/society': society,
});
const societyPortrait = loadTs('app/one/SocietyPortrait.tsx', {
  '@/lib/society': society,
});
const gameButton = loadTs('components/GameButton.tsx', {});
const missionBriefingMod = loadTs('app/one/MissionBriefing.tsx', {
  '@/components/GameButton': gameButton,
  '@/lib/society': society,
  './counterAudio': { playMoneyCounterTick() {}, playMoneyCounterComplete() {} },
  './funding': funding,
  './SocietyMissionContext': societyContext,
  './SocietyPortrait': societyPortrait,
  './missionHints': loadTs('app/one/missionHints.ts'),
});
const MissionBriefing = missionBriefingMod.default;

function renderShot(mission, props = {}) {
  return renderToStaticMarkup(
    React.createElement(
      societyContext.SocietyMissionContext.Provider,
      { value: mission },
      React.createElement(MissionBriefing, {
        cinematic: true,
        reduced: true,
        playerCount: 42,
        mission,
        ...props,
      }),
    ),
  );
}

test('single funding mission shows the exact objective and only the selected beneficiaries for all five counts', () => {
  const allIds = society.SOCIETY_MEMBERS.map(m => m.id);

  for (let count = 1; count <= 5; count++) {
    // Test both Venus-excluded (when count < 5) and Venus-included sets
    const beneficiaryIds = [allIds[0], ...allIds.slice(1, count)];
    const mission = society.createSocietyMission({ beneficiaryIds });
    assert.equal(mission.playableLeaderId, 'society-venus', 'Venus remains playable even when excluded from beneficiaries');

    const html = renderShot(mission, { initialShot: 8, username: 'Unconditional_Guava' });
    const expectedSubtitle = missionBriefingMod.formatFundMissionSubtitle(mission.fundingTargetUSD, count);
    const expectedCountLabel = count === 1 ? '1 BBL' : `${count} BBLs`;
    assert.equal(expectedSubtitle, `Liquidate ${funding.dollars.format(mission.fundingTargetUSD)} in Benin Bronzes to fund ${expectedCountLabel}.`);
    assert.match(html, /data-fund-shot="8"/);
    assert.doesNotMatch(html, /Unconditional_Guava/);
    assert.ok(html.includes(`class="intro-subtitle fund-mission-subtitle" data-visible="true">${expectedSubtitle}</h1>`));
    assert.doesNotMatch(html, /mission-amount|fund-shot8-count/);
    if (count === 1) {
      assert.doesNotMatch(html, /1 BBLs/, 'singular 1 BBL must never read 1 BBLs');
    }

    // Selected 3D name anchors retain their permanent order.
    const memberIdsInOrder = [...html.matchAll(/data-member-id="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(memberIdsInOrder, Array.from(beneficiaryIds), 'only selected names appear in permanent order');
    const expectedLabels = ['VENU$', '$PENDA', 'CA$H', 'XCE$$IVE', 'ENV££'].slice(0, count);
    const renderedLabels = [...html.matchAll(/<li class="fund-mission-name" data-member-id="[^"]+">([^<]+)<\/li>/g)].map(m => m[1]);
    assert.deepEqual(renderedLabels, expectedLabels);
    assert.doesNotMatch(html, /society-portrait|profile-frame|<img/);

    // Strict Shot 8 exclusions: no unit cost, no progress bar, no checkboxes, no confirmation buttons
    assert.doesNotMatch(html, /role="progressbar"|type="checkbox"|Confirm|Continue/i);

    const rowHtml = html.slice(html.indexOf('<ol class="fund-mission-names"'), html.indexOf('</ol>'));
    assert.doesNotMatch(rowHtml, /<button|<input|tabindex/i, 'names must be non-interactive');
  }
});

test('Shot 8 temporary placeholders for the other members are individually distinguishable and drop-in replaceable by member.portrait', () => {
  const profiles = societyPortrait.TEMPORARY_PLACEHOLDER_PROFILES;
  const keys = ['society-spenda', 'society-cash', 'society-xcessive', 'society-bliss', 'society-desire', 'society-envy'];
  const crests = new Set(keys.map(k => profiles[k].crestPath));
  const bgTops = new Set(keys.map(k => profiles[k].bgTop));
  const marks = new Set(keys.map(k => profiles[k].indexMark));
  assert.equal(crests.size, 6, 'each temporary placeholder must have a distinct silhouette crest');
  assert.equal(bgTops.size, 6, 'each temporary placeholder must have a distinct backdrop tone');
  assert.equal(marks.size, 6, 'each temporary placeholder must have a distinct index mark');

  // Verify future portrait asset hook automatically replaces placeholder when member.portrait is populated
  const customSrc = societyPortrait.resolveMemberPortraitSrc({
    id: 'society-xcessive',
    displayName: 'XCE$$IVE',
    role: 'Member',
    portrait: '/assets/society-4-final.webp',
    isPlayableLeader: false,
  });
  assert.equal(customSrc, '/assets/society-4-final.webp');
});

test('support count follows the portraits and retains singular, plural, unavailable and fading states', () => {
  const mission = society.createSocietyMission({ beneficiaryIds: ['society-venus', 'society-cash'] });
  for (const count of [0, 1, 42, 12456]) {
    const html = renderShot(mission, { playerCount: count });
    assert.ok(html.indexOf('fund-mission-support') > html.indexOf('</ol>'));
    assert.ok(html.includes(`<strong>${count.toLocaleString('en-US')}</strong>`));
    assert.ok(html.includes(count === 1 ? 'player supports the BBL fund.' : 'players support the BBL fund.'));
    assert.doesNotMatch(html, /fund-shot9|Today, you are funding|To fund .*’s BBL|supports? the Society’s BBLs/);
  }
  assert.doesNotMatch(renderShot(mission, { playerCount: null }), /fund-mission-support/);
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

