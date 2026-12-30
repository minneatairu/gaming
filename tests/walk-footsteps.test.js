import test from 'node:test';
import assert from 'node:assert/strict';
import { createWalkFootsteps } from '../public/episode-one/walk-footsteps.js';
import { createHeelClick } from '../public/episode-one/heel-click.js';

function rig() {
  const action = { time: 0, timeScale: 1, getClip: () => ({ duration: 1 }), getEffectiveTimeScale() { return this.timeScale; } };
  // Different from the usual 0/0.5 assumption. Each foot has a flat stance,
  // lifts, then lands at .25 / .75 of the clip respectively.
  const height = offset => {
    const phase = ((action.time - offset) % 1 + 1) % 1;
    return phase < 0.6 ? 0 : Math.sin((phase - 0.6) / 0.4 * Math.PI);
  };
  const feet = [0.25, 0.75].map((offset, i) => ({
    name: `foot.${i ? 'r' : 'l'}`, isBone: true,
    getWorldPosition(out) { out.y = height(offset); return out; },
  }));
  const model = { traverse(fn) { feet.forEach(fn); } };
  const mixer = { update() {} };
  const hits = [];
  const emit = createWalkFootsteps({ Vector3: class {} }, model, mixer, () => hits.push(action.time));
  function step(dt, enabled = true) {
    const before = action.time;
    action.time = ((action.time + dt * action.timeScale) % 1 + 1) % 1;
    emit(action, before, dt, enabled);
  }
  return { action, hits, step };
}

test('heel clicks follow measured landings, preserve the pose, and do not fire at arbitrary half cycles', () => {
  const { action, hits, step } = rig();
  step(0.1);
  assert.ok(Math.abs(action.time - 0.1) < 1e-8, 'calibration restores animation time');
  step(0.1);
  assert.equal(hits.length, 0);
  step(0.06);
  assert.equal(hits.length, 1);
  step(0.25);
  assert.equal(hits.length, 1, 'half-cycle boundary is not a contact');
  step(0.25);
  assert.equal(hits.length, 2);
});

test('independent phases, slow motion, reverse, idle, and frame stalls do not add stray strikes', () => {
  const a = rig(), b = rig();
  b.action.time = 0.5;
  b.action.timeScale = 0.5;
  a.step(0.26); b.step(0.26);
  assert.equal(a.hits.length, 1);
  assert.equal(b.hits.length, 0);
  b.step(0.26);
  assert.equal(b.hits.length, 1);
  a.step(0.5, false);
  assert.equal(a.hits.length, 1, 'idle/hidden actors are silent');
  a.step(2);
  assert.equal(a.hits.length, 1, 'no catch-up burst after a frame stall');
  a.action.time = 0.95; a.action.timeScale = -1;
  a.step(0.15);
  assert.equal(a.hits.length, 2, 'reverse walking follows animation contacts');
  a.action.timeScale = 0; a.step(0.1);
  assert.equal(a.hits.length, 2, 'frozen animation is silent');
});

test('each heel sound contains one impact and zero gain stays silent', () => {
  const sources = [];
  const ctx = {
    state: 'running', sampleRate: 8000,
    createBuffer(channels, count) { const data = new Float32Array(count); return { getChannelData: () => data }; },
    createBufferSource() { const source = { playbackRate: {}, connect() {}, start() { sources.push(this); } }; return source; },
  };
  const play = createHeelClick();
  play(ctx, {}, undefined, 0);
  assert.equal(sources.length, 0);
  play(ctx, {});
  assert.equal(sources.length, 1);
  const data = sources[0].buffer.getChannelData(0);
  const peak = values => Math.max(...values.map(Math.abs));
  assert.ok(peak(data.slice(480)) < peak(data.slice(0, 160)) * 0.1, 'no delayed secondary clack');
});

test('a stationary foot rig never clicks even if a walk action is selected', () => {
  let strikes = 0;
  const action = { time: 0.3, getClip: () => ({ duration: 1 }) };
  const foot = { name: 'foot.l', isBone: true, getWorldPosition(out) { out.y = 2; return out; } };
  const emit = createWalkFootsteps({ Vector3: class {} }, { traverse(fn) { fn(foot); } }, { update() {} }, () => strikes++);
  emit(action, 0.1, 0.2);
  emit(action, 0.7, 0.4);
  assert.equal(strikes, 0);
});

test('footstep synthesizer varies acoustics across materials and pressure while caching lightweight buffers', () => {
  let buffersCreated = 0;
  const plays = [];
  const ctx = {
    state: 'running',
    sampleRate: 16000,
    currentTime: 10,
    createBuffer(_ch, count) {
      buffersCreated += 1;
      const data = new Float32Array(count);
      return { length: count, getChannelData: () => data };
    },
    createGain() {
      return { gain: { value: 1 }, connect() {}, disconnect() {} };
    },
    createBufferSource() {
      const source = {
        playbackRate: { value: 1 },
        gainNode: null,
        startedAt: null,
        connect(dest) { if (dest?.gain) this.gainNode = dest; return dest; },
        disconnect() {},
        start(when = 0) { this.startedAt = when; plays.push(this); },
      };
      return source;
    },
  };
  const dest = {};
  const play = createHeelClick();

  // Ground walk vs Bus hollow metal roof vs Keke vinyl canopy vs Heavy two-foot landing vs Jump push-off.
  play(ctx, dest, undefined, 1, { material: 'ground', action: 'walk', pressure: 0.48 });
  play(ctx, dest, undefined, 1, { material: 'bus', action: 'walk', pressure: 0.50 });
  play(ctx, dest, undefined, 1, { material: 'keke', action: 'walk', pressure: 0.50 });
  play(ctx, dest, undefined, 1, { material: 'bus', action: 'jump', pressure: 0.56 });
  play(ctx, dest, undefined, 1, { material: 'bus', action: 'land', pressure: 1.18, twoFoot: true });

  // 4 single strikes + 2 staggered sources for the two-foot landing = 6 total sources.
  assert.equal(plays.length, 6);
  const [groundWalk, busWalk, kekeWalk, busJump, busLand1, busLand2] = plays;

  // Bus roof has a longer resonant hollow tail than solid stone ground.
  const rms = arr => Math.sqrt(arr.reduce((s, v) => s + v * v, 0) / Math.max(1, arr.length));
  const groundTail = rms(groundWalk.buffer.getChannelData(0).slice(800, 2200));
  const busTail = rms(busWalk.buffer.getChannelData(0).slice(800, 2200));
  assert.ok(busTail > groundTail * 2, `Expected resonant bus roof tail (${busTail}) > 2x ground tail (${groundTail})`);

  // Keke canopy and bus roof produce distinct buffers from ground, and jump push-off uses a shorter buffer.
  assert.notEqual(busWalk.buffer, groundWalk.buffer);
  assert.notEqual(kekeWalk.buffer, busWalk.buffer);
  assert.ok(busJump.buffer.length < busWalk.buffer.length, 'Expected jump push-off buffer to be shorter than walk');

  // Heavy landing hits louder and pitches slightly lower than a gentle walk.
  assert.ok(busLand1.gainNode.gain.value > groundWalk.gainNode.gain.value * 1.25);
  assert.ok(busLand1.playbackRate.value < groundWalk.playbackRate.value);

  // Two-foot landing schedules the second heel slightly after currentTime with reduced follow-through gain.
  assert.ok(busLand2.startedAt > ctx.currentTime + 0.015 && busLand2.startedAt < ctx.currentTime + 0.045);
  assert.ok(busLand2.gainNode.gain.value < busLand1.gainNode.gain.value);

  // Repeated steps on the same material/tier reuse the 4-slot pre-baked cache without infinite allocations.
  const beforeReuse = buffersCreated;
  for (let i = 0; i < 12; i++) {
    play(ctx, dest, undefined, 1, { material: 'step', action: 'ascend', pressure: 0.54 });
  }
  assert.equal(buffersCreated - beforeReuse, 4, 'Expected exactly 4 cached round-robin variants per material+tier');
});
