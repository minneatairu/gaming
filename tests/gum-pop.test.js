const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const playerSource = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');

function loadGumHelpers() {
  const start = playerSource.indexOf('export function findGumBone');
  const end = playerSource.indexOf('// Chromium and Firefox');
  const snippet = playerSource.slice(start, end).replace(/export\s+function/g, 'function');
  return new Function(`${snippet}; return { findGumBone, measureGumBubble };`)();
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
  const gumBlockEnd = playerSource.indexOf('    if (character.variant === \'Q\') {', gumBlockStart);
  const gumBlock = playerSource.slice(gumBlockStart, gumBlockEnd);

  const pops = [];
  const gumBone = { scale: { x: 0.0037, y: 0.0037, z: 0.0037 } };
  const idle = { time: 0, isRunning: () => true };
  const ctx = {
    character: { variant: 'B', gumMesh: { scale: { x: 1, y: 1, z: 1 } }, gumBone, idle },
    distance: 0,
    motion: { airborne: false },
    step: 0.04,
    gumPopped: false,
    bubblePeak: 0,
    gumClipTime: 0,
    gumIdleTime: 0,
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
