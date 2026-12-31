const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

function tracker() {
  const source = fs.readFileSync('public/episode-one/auction-chances.js', 'utf8');
  return new Function(source.replace('export function', 'return function'))();
}

test('OFF mode uses the selected bronze pool with immediate eligibility', () => {
  const lots = Array.from({ length: 23 }, (_, index) => ({ id: `bronze-${index}` }));
  const ids = lots.slice(0, 16).map(item => item.id);
  const session = tracker()(lots, ids);
  assert.equal(session.valid.length, 16);
  assert.deepEqual(session.valid, lots.slice(0, 16));
  assert.equal(session.select('bronze-0').kind, 'collected');
  assert.equal(session.select('bronze-16').kind, 'wrong');
});

test('FM ON mode unlocks only announced bronzes and keeps prior announcements valid', () => {
  const lots = Array.from({ length: 23 }, (_, index) => ({ id: `bronze-${index}` }));
  const ids = lots.slice(0, 16).map(item => item.id);
  const session = tracker()(lots, ids, { progressive: true });
  assert.equal(session.isValid(ids[0]), false);
  assert.equal(session.select(ids[0]).kind, 'wrong');
  assert.equal(session.unlock(ids[1]), true);
  assert.equal(session.unlock(ids[2]), true);
  assert.equal(session.isValid(ids[1]), true);
  assert.equal(session.isValid(ids[2]), true);
  assert.equal(session.isValid(ids[3]), false);
  assert.equal(session.select(ids[1]).kind, 'collected');
  assert.equal(session.isValid(ids[2]), true);
  assert.equal(session.collectByCupid(ids[3]).kind, 'ignored');
});

test('switching FM during a session preserves collected objects and remaining chances', () => {
  const lots = Array.from({ length: 4 }, (_, index) => ({ id: `bronze-${index}` }));
  const ids = lots.slice(0, 3).map(item => item.id);
  const session = tracker()(lots, ids, { progressive: true });
  session.unlock(ids[0]);
  assert.equal(session.select(ids[0]).kind, 'collected');
  assert.equal(session.select(lots[3].id).kind, 'wrong');
  session.unlockAll();
  assert.deepEqual(session.unlockedIds(), [ids[1], ids[2]]);
  assert.equal(session.getChances(), 2);
  session.lockAll();
  assert.deepEqual(session.unlockedIds(), []);
  assert.equal(session.getChances(), 2);
  assert.equal(session.unlock(ids[1]), true);
  assert.deepEqual(session.unlockedIds(), [ids[1]]);
});

test('FM is off by default and the new speech endpoint is requested only in FM reads', () => {
  const preferences = fs.readFileSync('public/episode-one/preferences.js', 'utf8');
  const audio = fs.readFileSync('app/auctioneer/useAuctioneer.ts', 'utf8');
  assert.match(preferences, /restitutionFm:\s*false/);
  assert.match(audio, /request\.fm\s*\? await fetch\('\/api\/restitution-fm-speech'/);
  assert.match(audio, /: await fetch\('\/api\/auctioneer\?id='/);
});

test('Restitution FM controls render as toggle switches and vocal exertion Web Audio is removed', () => {
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(css, /\.scene-fm-toggle input\[role="switch"\]\s*\{[^}]*appearance:\s*none;[^}]*border-radius:\s*999px;/s);
  assert.match(css, /:is\(#scene-settings,\s*#title-scene-settings\)\s*\[role=switch\]\s*\{[^}]*appearance:\s*none;/s);
  assert.doesNotMatch(runtime, /character-vocal-exertion|createCharacterVocalExertion|venusVocal/);
  assert.equal(fs.existsSync('public/episode-one/character-vocal-exertion.js'), false);
});

test('Restitution FM audio controls expand smoothly below the Restitution FM row at minimap width with matching borderless styling', () => {
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  const radioHud = fs.readFileSync('app/one/RestitutionRadioHud.tsx', 'utf8');
  const fmPlayer = fs.readFileSync('app/one/RestitutionFmPlayer.tsx', 'utf8');
  const auctionItem = fs.readFileSync('app/one/AuctionItem.tsx', 'utf8');
  assert.match(radioHud, /<span className="radio-wordmark" data-tutorial-hud="radio">Restitution FM<\/span>/);
  assert.doesNotMatch(radioHud, /Auctioneer · FM off|Auctioneer, FM off|Auctioneer FM/);
  assert.match(auctionItem, /createPortal\(<RestitutionRadioHud[\s\S]*renderFmControls=\{fmEnabled \?/);
  assert.doesNotMatch(fmPlayer, /id="restitution-radio-hud"|OFF AIR|● LIVE/);
  assert.match(css, /\.radio-expanded-wrap\s*\{[^}]*display:\s*grid;[^}]*grid-template-rows:\s*0fr;[^}]*width:\s*100%;/s);
  assert.match(css, /\.radio-expanded-wrap\[data-open="true"\]\s*\{[^}]*grid-template-rows:\s*1fr;/s);
  assert.match(css, /\.fm-player-panel\s*\{[^}]*width:\s*100%;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.doesNotMatch(css, /#restitution-radio-hud\.fm-player|\.fm-player-expanded\s*\{[^}]*220px/s);
});

test('the Valid auction items sidebar list is not rendered on the front end', () => {
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.doesNotMatch(markup, /id="auction-targets"|Valid auction items/);
  assert.doesNotMatch(css, /#auction-targets/);
  assert.doesNotMatch(runtime, /getElementById\('auction-targets'\)/);
});
