const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync('public/episode-one/street-audio.js', 'utf8');
const createStreetAudio = new Function(source.replace('export function', 'return function'))();

function fixture() {
  const sources = [],
    pans = [];
  const param = () => ({
    value: 0,
    setTargetAtTime(value) {
      assert.ok(Number.isFinite(value));
      this.value = value;
    },
    setValueAtTime(value) {
      this.value = value;
    },
    linearRampToValueAtTime(value) {
      this.value = value;
    },
    exponentialRampToValueAtTime(value) {
      this.value = value;
    },
  });
  function node() {
    return {
      gain: param(),
      threshold: param(),
      ratio: param(),
      frequency: param(),
      Q: param(),
      pan: param(),
      connect() {},
      disconnect() {},
      addEventListener() {},
      start() {
        sources.push(this);
      },
      stop(t = ctx.currentTime) {
        this.end = t;
      },
    };
  }
  const ctx = {
    currentTime: 0,
    sampleRate: 8000,
    createBuffer: (_, size) => ({ getChannelData: () => new Float32Array(size) }),
    createGain: node,
    createBiquadFilter: node,
    createDynamicsCompressor: node,
    createBufferSource: node,
    createOscillator: node,
    createStereoPanner() {
      const p = node();
      pans.push(p.pan);
      return p;
    },
  };
  const audio = createStreetAudio(ctx, node());
  const data = {
    traffic: [],
    cam: { x: 0, y: 1, z: 6, yaw: 0 },
    nepa: false,
    street: 1,
    lamps: [[3, 5, 6]],
    stallLights: [],
    volume: 0.65,
    ambience: 0.65,
    activity: false,
    clock: 0,
  };
  function tick(dt = 0.1) {
    ctx.currentTime += dt;
    data.clock += dt;
    audio.update(data);
  }
  return { sources, pans, data, tick, audio };
}

const bus = { x: 5, z: 6, type: 'bus', pitch: 240, v: 1, rate: 6, state: 'entering' };

test('engines accelerate, indicators repeat and parked vehicles with lights off go silent', () => {
  const { sources, data, tick } = fixture();
  const v = { ...bus };
  data.traffic.push(v);
  tick();
  const motor = sources.find((s) => s.type === 'sawtooth');
  const initial = motor.frequency.value;
  const clicks = () => sources.filter((s) => s.buffer && !s.loop).length;
  assert.equal(clicks(), 1);
  v.v = 6;
  tick();
  assert.ok(motor.frequency.value > initial);
  assert.equal(clicks(), 1);
  tick(0.4);
  assert.equal(clicks(), 2);
  Object.assign(v, { state: 'parked', lightsOff: true });
  tick();
  assert.ok(motor.end > data.clock);
});

test('only nine nearby motors run and horns follow the camera within range', () => {
  const { sources, pans, data, tick, audio } = fixture();
  data.traffic = Array.from({ length: 12 }, (_, i) => ({ ...bus, x: i, state: 'cruise' }));
  tick();
  assert.equal(sources.filter((s) => s.loop).length, 9);
  const count = sources.length;
  audio.horn({ ...bus, x: 100 });
  assert.equal(sources.length, count);
  audio.horn(bus, true);
  const pan = pans.at(-1);
  assert.ok(pan.value > 0);
  data.cam.yaw = Math.PI;
  tick();
  assert.ok(pan.value < 0);
  audio.shutdown();
  assert.ok(sources.every((s) => s.end <= data.clock));
  const stopped = sources.length;
  tick();
  audio.horn(bus);
  assert.equal(sources.length, stopped);
});

test('workshops sound nearby and NEPA switches power with two transition clicks', () => {
  const { sources, data, tick } = fixture();
  tick();
  assert.equal(sources.length, 4);
  data.activity = true;
  tick();
  assert.ok(sources.some((s) => s.frequency.value > 650));
  data.nepa = true;
  tick();
  tick();
  data.nepa = false;
  tick();
  assert.equal(sources.filter((s) => s.buffer).length, 2);
});

test('a small generator is heard only while its engine turns, and only the nearest two', () => {
  const { sources, data, tick } = fixture();
  tick();
  const quiet = sources.length;
  data.generators = [0, 4, 8].map((z) => ({ x: 6.5, y: 0.2, z, seed: 0.3, engine: 0 }));
  tick();
  assert.equal(sources.length, quiet);
  for (const unit of data.generators) unit.engine = 1;
  tick();
  const running = sources.length;
  assert.equal(running - quiet, 10);
  for (const unit of data.generators) unit.engine = 0;
  tick();
  assert.ok(sources.slice(quiet).every((s) => s.end > 0));
});
