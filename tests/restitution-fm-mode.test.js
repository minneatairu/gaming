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
