const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

const source = readFileSync('public/episode-one/cinematic.js', 'utf8');
const { createCinematic, bblShots } = new Function(
  source.replaceAll('export ', '') + '\nreturn { createCinematic, bblShots };',
)();

test('cinematic clock waits for a required asset and skip enters the final shot directly', () => {
  const observed = [];
  let loaded = false;
  const cinematic = createCinematic([
    { duration: 1, enter: () => observed.push('enter'), next: () => loaded },
    { duration: 4.5, enter: () => observed.push('lapse') },
    { duration: 0, enter: () => observed.push('summary') },
  ]);
  cinematic.start();
  cinematic.update(1);
  cinematic.update(1);
  assert.deepEqual(observed, ['enter']);
  loaded = true;
  cinematic.update(.1);
  assert.deepEqual(observed, ['enter', 'lapse']);
  cinematic.seek(2);
  cinematic.update(1);
  cinematic.update(1);
  assert.deepEqual(observed, ['enter', 'lapse', 'summary']);
});

test('default clinic shots run in the requested window before the summary', () => {
  const seconds = ['achievement', 'float', 'entry', 'lapse', 'title', 'silence', 'reveal', 'orbit']
    .reduce((total, key) => total + bblShots[key], 0);
  assert.ok(seconds >= 15 && seconds <= 25);
  assert.ok(bblShots.lapse >= 4 && bblShots.lapse <= 5);
  assert.ok(bblShots.tickStart > bblShots.tickEnd);
});

test('cinematic route uses street navigation to go around solid geometry', () => {
  const source = readFileSync('public/episode-one/street-navigation.js', 'utf8');
  const makeNavigation = new Function(source.replace('export function', 'return function'))();
  const street = makeNavigation(1, 0, [[-2, 2, 2, 6]], () => Infinity);
  const points = street.cinematicRoute({ x: 0, z: 0 }, { x: 0, z: -9 });
  assert.ok(points.some(({ x }) => Math.abs(x) > 2));
  assert.deepEqual(points.at(-1), { x: 0, z: -9 });
  for (const point of points) {
    const { x, z } = street.local(point);
    assert.ok(street.clear(x, z, .7));
  }
});

test('funded gameplay starts the cinematic when the completion event was missed', () => {
  const vm = require('node:vm');
  const runtime = readFileSync('public/episode-one.js', 'utf8');
  const start = runtime.indexOf('function animate() {');
  const loop = runtime.slice(start, runtime.indexOf('\n        }', start) + 10);
  let starts = 0;
  const context = {
    gameOver: false, requestAnimationFrame() {}, streetAudio: null,
    bblCinematic: null, startBblCinematic() {
      starts++;
      context.bblCinematic = { active: true, restoring: false, speed: 1, update() {} };
    },
    fundDialog: { open: false, dataset: { phase: 'decision' } },
    clock: { getDelta: () => 0.016 }, document: { hidden: false },
    idiaPlayer: { visibleModel: { position: {} } }, settings: { reduced: false },
    street: { advanceTraffic() {} }, renderEpisodeFrame() {},
  };
  vm.runInNewContext(loop, context);
  context.animate();
  context.animate();
  assert.equal(starts, 1);
});

test('the episode renders cinematic traffic without stepping any gameplay clocks', () => {
  const vm = require('node:vm');
  const runtime = readFileSync('public/episode-one.js', 'utf8');
  const start = runtime.indexOf('function animate() {');
  const loop = runtime.slice(start, runtime.indexOf('\n        }', start) + 10);
  const frames = [];
  const context = {
    gameOver: false, requestAnimationFrame() {}, streetAudio: null,
    bblCinematic: { active: true, speed: 7, update: dt => frames.push(['cinema', dt]) },
    clock: { getDelta: () => .025 },
    document: { hidden: false }, fundDialog: { open: false, dataset: { phase: 'personal' } },
    idiaPlayer: { visibleModel: { position: {} } }, settings: { reduced: false },
    street: { advanceTraffic: (dt, actor, guards, jams, reduced, film) => frames.push(['traffic', dt, film]) },
    renderEpisodeFrame: () => frames.push(['render']),
  };
  vm.runInNewContext(loop, context);
  context.animate();
  assert.deepEqual(frames, [['cinema', .025], ['traffic', .025 * 7, true], ['render']]);
  frames.length = 0;
  context.fundDialog.open = true;
  context.animate();
  assert.deepEqual(frames, [['render']]);
});

test('skipping still equips quadruped Venus before acknowledging mission completion', async () => {
  class Vector {
    constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
    clone() { return new Vector(this.x, this.y, this.z); }
    copy(point) { Object.assign(this, point); return this; }
    add(point) {
      return this.copy({ x: this.x + point.x, y: this.y + point.y, z: this.z + point.z });
    }
    sub(point) { return this.add(new Vector(-point.x, -point.y, -point.z)); }
    lerp(point, t) {
      return this.add(new Vector((point.x - this.x) * t, (point.y - this.y) * t, (point.z - this.z) * t));
    }
    distanceTo(point) { return this.clone().sub(point).length(); }
    length() { return Math.hypot(this.x, this.y, this.z); }
  }
  const source = readFileSync('public/episode-one/bbl-cinematic.js', 'utf8').split('\n').slice(1).join('\n');
  const create = new Function('bblShots', 'createCinematic',
    source.replace('export function', 'return function'))(bblShots, createCinematic);
  const origin = new Vector(), arrival = new Vector(10, 0, 0), inside = new Vector(18, 0, 0);
  const clinic = { side: 1, arrival, reveal: arrival, approach: arrival, threshold: inside,
    porch: inside, inside, lookout: new Vector(0, 4, 4) };
  const elements = new Map(), events = [];
  const get = id => {
    if (!elements.has(id)) {
      elements.set(id, Object.assign(new EventTarget(), {
        textContent: 'Skip cinematic', focus() {}, toggleAttribute() {}, querySelector: get,
      }));
    }
    return elements.get(id);
  };
  let variant = 'Q';
  const cinema = create({
    THREE: { Vector3: Vector, MathUtils: { clamp: (x, a, b) => Math.min(b, Math.max(a, x)) } },
    root: { dataset: {}, querySelector: get, querySelectorAll: () => [] },
    camera: { position: new Vector(0, 6, 8), lookAt() {} },
    controls: { target: new Vector() },
    street: { cinematicClinic: () => clinic, cinematicRoute: () => [origin, arrival],
      cinematicCamera: () => 1, elevation: () => 0 },
    player: { height: 11, visibleModel: { position: origin, rotation: { y: 0 } },
      async switchPlayer(next) { variant = next; events.push(next); },
      clearInput() {}, poseForCinematic(_point, _yaw, _delta, visible) {
        if (visible) events.push('visible ' + variant);
      } },
    ground: 0, companion: () => null, reduced: () => false,
    lighting: { get: () => true, set() {} }, sound() {},
    onReady() { events.push('summary'); },
  });
  cinema.start();
  assert.equal(cinema.active, true);
  get('#bbl-skip').dispatchEvent(new Event('click'));
  for (let i = 0; i < 4; i++) {
    await Promise.resolve();
    cinema.update(.1);
  }
  cinema.update(.1);
  assert.deepEqual(events, ['B', 'Q', 'visible Q', 'summary']);
});


test('clinic cinematic geometry initializes with finite facade and door coordinates', () => {
  const runtime = readFileSync('public/episode-one/igun-street.js', 'utf8');
  const start = runtime.indexOf('  function cinematicClinic() {');
  const body = runtime.slice(start, runtime.indexOf('\n  function cinematicTrafficHeight', start));
  const clinic = { side: 1, z: 100, h: 5, d: 8,
    cinematicEntrance: { front: 8, recess: 9, z: 100, y: .27, inside: 11, width: 2, height: 2.5 } };
  const create = new Function('clinic', 'scale', 'groundLevel', 'entranceZ', 'navigation', 'clinicSignPoint',
    body + '; return cinematicClinic();');
  const result = create(clinic, 6.5, -6, 0, { clear: () => true }, [8, 4.5, 100]);
  assert.equal(result.facade.y, -6 + 2.5 * 6.5);
  for (const point of ['facade', 'threshold', 'inside', 'door', 'lookout']) {
    assert.ok(Object.values(result[point]).every(Number.isFinite), point);
  }
});
