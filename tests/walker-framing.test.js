const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const source = fs.readFileSync('public/episode-one/walker-framing.js', 'utf8').replaceAll('export function ', 'function ');
const api = vm.runInNewContext(source + '\n({ walkerFramingScale, setWalkerCameraLimits })');

test('Walker limits tilt during its appearance without changing zoom', () => {
  const controls = { minPolarAngle: 0, maxPolarAngle: Math.PI / 2, minDistance: 5, maxDistance: 80 };
  const saved = api.setWalkerCameraLimits(controls, true, null);
  assert.equal(controls.minPolarAngle, 80 * Math.PI / 180);
  assert.equal(controls.maxDistance, 80);
  assert.equal(controls.minDistance, 5);
  assert.equal(api.setWalkerCameraLimits(controls, true, saved), saved);
  controls.maxDistance = 100;
  assert.equal(api.setWalkerCameraLimits(controls, false, saved), null);
  assert.equal(controls.minPolarAngle, 0);
  assert.equal(controls.maxDistance, 100);
});

test('Walker limits preserve stricter existing camera constraints', () => {
  const controls = { minPolarAngle: 1.5, maxPolarAngle: Math.PI / 2, minDistance: 5, maxDistance: 25 };
  api.setWalkerCameraLimits(controls, true, null);
  assert.equal(controls.minPolarAngle, 1.5);
  assert.equal(controls.maxDistance, 25);
});

test('Walker framing is thirty-two percent smaller across distance, tilt and field of view', () => {
  for (const distance of [8, 20, 40, 80, 120]) {
    for (const elevation of [0, 5, 10]) {
      for (const fov of [35, 45, 60]) {
        const angle = elevation * Math.PI / 180;
        const params = { feetY: -8, feetZ: -distance, upY: Math.cos(angle), upZ: Math.sin(angle),
          height: 9, verticalFov: fov * Math.PI / 180, depth: distance };
        const scale = api.walkerFramingScale(params);
        if (scale > 0.68) {
          const originalScale = scale / 0.68;
          const topY = params.feetY + params.height * originalScale * params.upY;
          const topZ = params.feetZ + params.height * originalScale * params.upZ;
          if (topZ < 0) {
            const ndcY = topY / (-topZ * Math.tan(params.verticalFov / 2));
            assert.ok(Math.abs(ndcY - 1.02) < 1e-10);
          }
        }
        assert.ok(scale >= 0.68);
      }
    }
  }
});

test('Walker scale remains finite for an off-camera or degenerate model', () => {
  assert.equal(api.walkerFramingScale({ depth: -1, height: 9 }), 1);
  assert.equal(api.walkerFramingScale({ depth: 20, height: 0 }), 1);
});
