const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const playerSource = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
const gumSource = fs.readFileSync('public/episode-one/bubble-gum.js', 'utf8');

function loadGumHelpers() {
  const start = playerSource.indexOf('export function measureGumBubble');
  const end = playerSource.indexOf('// Chromium and Firefox');
  const snippet = (gumSource.slice(gumSource.indexOf('export function findGumBone')) + playerSource.slice(start, end)).replace(/export\s+function/g, 'function');
  return new Function(`${snippet}; return { findGumBone, measureGumBubble, createIdleBubbleVariation };`)();
}

test('findGumBone locates the primary bone driving a skinned bubblegum mesh', () => {
  const { findGumBone } = loadGumHelpers();
  const bones = [{ name: 'head.x' }, { name: 'Bone.013' }, { name: 'Bone.014' }];
  const makeAttr = rows => ({
    count: rows.length,
    getX: i => rows[i][0],
    getY: i => rows[i][1],
    getZ: i => rows[i][2],
    getW: i => rows[i][3],
  });
  const mesh = {
    skeleton: { bones },
    geometry: {
      attributes: {
        skinIndex: makeAttr([[1, 0, 0, 0], [1, 2, 0, 0], [1, 0, 0, 0]]),
        skinWeight: makeAttr([[1, 0, 0, 0], [0.9, 0.1, 0, 0], [1, 0, 0, 0]]),
      },
    },
  };
  assert.equal(findGumBone(mesh), bones[1]);
  assert.equal(findGumBone({}), null);
});

test('idle gum pop triggers once per blown bubble and ignores flat chewing pulses', () => {
  const { measureGumBubble } = loadGumHelpers();
  const popPeakMatch = playerSource.match(/const GUM_POP_PEAK = ([0-9.]+);/);
  assert.ok(popPeakMatch, 'GUM_POP_PEAK constant should exist');
  const GUM_POP_PEAK = Number(popPeakMatch[1]);

  // Representative IDLE BUBBLE GUM keyframes for Bone.013 across two 3.5s loops.
  const cycle = [
    [0.0, [0.0037, 0.0037, 0.0037]],
    [0.833, [0.182, 0.0907, 0.0288]], // chew 1 peak (flattened)
    [1.333, [0.01, 0.0067, 0.0046]],  // chew 1 collapse
    [1.833, [0.1799, 0.0897, 0.0285]], // chew 2 peak (flattened)
    [2.333, [0.0047, 0.0047, 0.0047]], // chew 2 collapse
    [2.667, [0.2575, 0.2575, 0.2575]], // bubble inflate
    [3.0, [0.8302, 0.8302, 0.8302]],   // bubble peak
    [3.042, [0.0037, 0.0037, 0.0037]], // bubble pop
    [3.458, [0.0037, 0.0037, 0.0037]],
  ];

  const gumBlockStart = playerSource.indexOf('    const gumTarget = character.gumBone ?? character.gumMesh;');
  const gumBlockEnd = playerSource.indexOf('    // Reset visual-only offsets', gumBlockStart);
  const gumBlock = playerSource.slice(gumBlockStart, gumBlockEnd);

  const pops = [];
  const gumBone = { scale: { x: 0.0037, y: 0.0037, z: 0.0037 } };
  const idle = { time: 0, isRunning: () => true };
  const ctx = {
    character: { variant: 'B', gumMesh: { scale: { x: 1, y: 1, z: 1 } }, gumBone, idle },
    distance: 0,
    player: { ride: null },
    motion: { airborne: false },
    step: 0.04,
    gumPopped: false,
    bubblePeak: 0,
    gumClipTime: 0,
    gumIdleTime: 0,
    idleBubble: { apply() {} },
    GUM_POP_PEAK,
    measureGumBubble,
    isEncircled: () => false,
    onGumSound(kind) { if (kind === 'pop') pops.push(idle.time); },
  };
  const stepGum = vm.runInNewContext(`(function () {\n${gumBlock}\n})`, ctx);

  for (let loop = 0; loop < 2; loop++) {
    for (const [time, [x, y, z]] of cycle) {
      idle.time = time;
      gumBone.scale.x = x;
      gumBone.scale.y = y;
      gumBone.scale.z = z;
      stepGum();
    }
  }

  assert.deepEqual(pops, [3.042, 3.042]);
});

test('larger idle bubbles vary at inflation and restore the authored scale before the next frame', () => {
  const { createIdleBubbleVariation } = loadGumHelpers();
  const draws = [.2, .5, .9];
  const bubble = createIdleBubbleVariation(() => draws.shift());
  const scale = { x: .8, multiplyScalar(n) { this.x *= n; } };
  const target = { scale };
  bubble.apply(target, .1, true);
  assert.equal(scale.x, .8);
  bubble.apply(target, .8, true);
  assert.ok(Math.abs(scale.x - .8 * 1.65) < 1e-8);
  bubble.restore();
  assert.ok(Math.abs(scale.x - .8) < 1e-8);
  bubble.apply(target, .8, true);
  assert.ok(Math.abs(scale.x - .8) < 1e-8);
});
