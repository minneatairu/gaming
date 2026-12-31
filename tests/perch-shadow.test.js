import test from 'node:test';
import assert from 'node:assert/strict';
import { drapePatch } from '../public/episode-one/perch-shadow.js';
import { createIdiaShadowFollow } from '../public/episode-one/idia-shadow-follow.js';

const points = (sample, options) => {
  const out = new Float32Array(72000), count = drapePatch(sample, 0, 0, out, options), found = [];
  for (let i = 0; i < count; i += 3) found.push([out[i], out[i + 1], out[i + 2]]);
  return found;
};

test('the shadow patch stops at the edge of a roof and leaves flat ground alone', () => {
  assert.equal(points(() => null).length, 0);
  const roof = points((u, w) => (u <= .33 ? 2 + u * .2 : null));
  const reach = Math.max(...roof.map(p => p[0]));
  assert.ok(reach <= .33 && reach > .33 - 1 / 64 - 1e-6, `reached ${reach}`);
  for (const [u, y] of roof) assert.ok(Math.abs(y - 2 - u * .2) < 1e-5, 'follows the slope');
});

test('the shadow patch covers both steps without bridging the riser', () => {
  const steps = points(u => (u < .1 ? .2 : .5));
  assert.ok(steps.some(p => p[1] < .3) && steps.some(p => p[1] > .4));
  for (let i = 0; i < steps.length; i += 3) {
    const y = steps.slice(i, i + 3).map(p => p[1]);
    assert.ok(Math.max(...y) - Math.min(...y) < 1e-6);
  }
});

test('the shadow patch never writes past its buffer', () => {
  const out = new Float32Array(90);
  assert.equal(drapePatch(() => 1, 0, 0, out), 90);
});

test('shadow coverage closes in on her and widens again without her', () => {
  const vec = (x, y, z) => ({ x, y, z,
    clone() { return vec(this.x, this.y, this.z); },
    copy(v) { Object.assign(this, { x: v.x, y: v.y, z: v.z }); return this; },
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; },
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; } });
  const camera = { left: -65, right: 65, top: 65, bottom: -65, updates: 0, updateProjectionMatrix() { this.updates++; } };
  const light = { position: vec(26, 48, 22), target: { position: vec(0, 0, 0), updateMatrixWorld() {} }, shadow: { camera } };
  const follow = createIdiaShadowFollow(light, { close: 36, lift: 5 });
  follow.update(vec(1, 0, 0)); follow.update(vec(2, 0, 0));
  assert.deepEqual([camera.left, camera.right, camera.updates], [-36, 36, 1]);
  assert.equal(light.target.position.y, 5);
  follow.update(null);
  assert.deepEqual([camera.bottom, camera.top, light.position.y], [-65, 65, 48]);
});
