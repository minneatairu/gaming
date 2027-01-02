import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BROADER } from '../public/episode-one/venus-arms.js';
import { muscle } from '../public/episode-one/venus-muscle.js';

const around = s => Array.from({ length: 72 }, (_, i) => muscle(s, i / 72 * Math.PI * 2));
const most = s => Math.max(...around(s)), mean = s => around(s).reduce((a, b) => a + b) / 72;

test('her arms are full at the shoulder, upper arm and forearm, and slim at the elbow and wrist', () => {
  assert.ok(most(-.28) > .02 && mean(-.13) > .012 && mean(.06) > .008);
  assert.ok(mean(0) < mean(-.13) && mean(0) < mean(.06), 'her elbow is narrower than either');
  assert.ok(mean(-.13) > mean(.06), 'her upper arm gains more than her forearm');
  assert.ok(most(.275) < .001, 'her wrist still fits her hand');
  assert.equal(most(-.43), 0);
});

test('no muscle sinks her arm in, and none has an edge', () => {
  for (let s = -.43; s < .28; s += .002) around(s).forEach((more, i, list) => {
    assert.ok(more > -.004, `${s}: ${more}`);
    assert.ok(Math.abs(more - list[(i + 1) % 72]) < .003 && Math.abs(muscle(s + .002, i / 72 * Math.PI * 2) - more) < .0015);
  });
});

test('her own shoulders are swelled before her new arms are fitted to them', () => {
  assert.match(fs.readFileSync('tools/bake-venus.mjs', 'utf8'), /muscle\.buildShoulders\(THREE, body\);\n\s+forearms\.rebuildArms/);
});

test('her shoulders are only a little broader', () => {
  assert.ok(BROADER > .01 && BROADER < .03); // Each side; she was .17 from her middle to her shoulder joint.
});
