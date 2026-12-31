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

test('fixed clinic shots leave time for the distance based walk', () => {
  const seconds = ['achievement', 'lapse', 'title', 'silence', 'reveal', 'orbit']
    .reduce((total, key) => total + bblShots[key], 0);
  assert.ok(seconds >= 12 && seconds <= 15);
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

test('cinematic route prunes redundant grid corners on open stretches', () => {
  const source = readFileSync('public/episode-one/street-navigation.js', 'utf8');
  const makeNavigation = new Function(source.replace('export function', 'return function'))();
  const street = makeNavigation(1, 0, [], () => Infinity);
  const points = street.cinematicRoute({ x: 0, z: 0 }, { x: 8, z: -12 });
  assert.deepEqual(points, [{ x: 0, z: 0 }, { x: 8, z: -12 }]);
});

test('cinematic tracking camera damps smoothly without snapping when an obstacle crosses the shot', () => {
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
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    length() { return Math.hypot(this.x, this.y, this.z); }
  }
  const source = readFileSync('public/episode-one/bbl-cinematic.js', 'utf8').split('\n').slice(1).join('\n');
  const create = new Function('bblShots', 'createCinematic',
    source.replace('export function', 'return function'))(bblShots, createCinematic);
  const origin = new Vector(0, 0, 0), arrival = new Vector(0, 0, -40), inside = new Vector(8, 0, -40);
  const clinic = { side: 1, arrival, reveal: arrival, approach: arrival, threshold: inside,
    porch: inside, inside, lookout: new Vector(0, 4, -36), facade: inside, facadeWidth: 10, facadeHeight: 10 };
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) {
      elements.set(id, Object.assign(new EventTarget(), {
        textContent: 'Skip cinematic', focus() {}, toggleAttribute() {}, querySelector: get, style: {},
      }));
    }
    return elements.get(id);
  };
  let reach = 1;
  const cameraPos = new Vector(-6, 7.5, 15);
  const cinema = create({
    THREE: { Vector3: Vector, MathUtils: { clamp: (x, a, b) => Math.min(b, Math.max(a, x)), degToRad: d => d * Math.PI / 180, lerp: (a, b, t) => a + (b - a) * t } },
    root: { dataset: {}, querySelector: get, querySelectorAll: () => [] },
    camera: { position: cameraPos, fov: 50, aspect: 1.5, lookAt() {}, updateProjectionMatrix() {} },
    controls: { target: new Vector(0, 5, 0) },
    street: { cinematicClinic: () => clinic, cinematicRoute: () => [origin, arrival],
      cinematicCamera: () => reach, elevation: () => 0 },
    player: { height: 11, walkSpeed: 5, visibleModel: { position: origin, rotation: { y: Math.PI } },
      async switchPlayer() {}, clearInput() {}, poseForCinematic() {} },
    ground: 0, companion: () => null, reduced: () => false,
    lighting: { get: () => true, set() {} }, sound() {}, onReady() {},
  });
  cinema.start();
  // Advance past the achievement beat into the tracking shot (avoiding async wait by flushing microtasks).
  return Promise.resolve().then(() => {
    cinema.update(bblShots.achievement);
    cinema.update(0.016);
    const before = cameraPos.clone();
    // Suddenly report a full obstacle hit on the line of sight.
    reach = 0;
    cinema.update(0.016);
    const step = cameraPos.distanceTo(before);
    // Must damp gradually rather than teleporting straight onto the focus anchor.
    assert.ok(step < 2.5, `camera jumped too far on obstacle hit: ${step}`);
    assert.ok(cameraPos.distanceTo(origin) > 5, 'camera must not collapse onto Venus');
  });
});

test('cinematic camera obstacle list excludes thin utility poles and stall posts', () => {
  const runtime = readFileSync('public/episode-one/igun-street.js', 'utf8');
  assert.match(runtime, /const cameraObstacles = buildCameraObstacles\(true\);/);
  assert.match(runtime, /const cinematicCameraObstacles = buildCameraObstacles\(false\);/);
  assert.match(runtime, /motion\.cameraCast\(start, end, cinematicCameraObstacles,/);
});

test('cinematic walk to the clinic tracks Venus head bone across front, profile, upper-body, and reveal shots', async () => {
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
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    length() { return Math.hypot(this.x, this.y, this.z); }
  }
  const source = readFileSync('public/episode-one/bbl-cinematic.js', 'utf8').split('\n').slice(1).join('\n');
  const create = new Function('bblShots', 'createCinematic',
    source.replace('export function', 'return function'))(bblShots, createCinematic);
  const origin = new Vector(0, 0, 0), arrival = new Vector(0, 0, -40), inside = new Vector(10, 0, -40);
  const clinic = { side: 1, arrival, reveal: arrival, approach: arrival, threshold: inside,
    porch: inside, inside, lookout: new Vector(0, 4, -36), facade: new Vector(12, 12, -40),
    facadeWidth: 16, facadeHeight: 24 };
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) {
      elements.set(id, Object.assign(new EventTarget(), {
        textContent: 'Skip Cinematic', focus() {}, toggleAttribute() {}, querySelector: get, style: {},
      }));
    }
    return elements.get(id);
  };
  const cameraPos = new Vector(), target = new Vector(), posed = origin.clone();
  const cinema = create({
    THREE: { Vector3: Vector, MathUtils: { clamp: (x, a, b) => Math.min(b, Math.max(a, x)), degToRad: d => d * Math.PI / 180, lerp: (a, b, t) => a + (b - a) * t } },
    root: { dataset: {}, querySelector: get, querySelectorAll: () => [] },
    camera: { position: cameraPos, fov: 50, aspect: 1.5, lookAt() {}, updateProjectionMatrix() {} },
    controls: { target },
    street: { cinematicClinic: () => clinic, cinematicRoute: () => [origin, arrival],
      cinematicCamera: () => 1, elevation: () => 0 },
    player: { height: 11, walkSpeed: 5, visibleModel: { position: origin, rotation: { y: Math.PI } },
      async switchPlayer() {}, clearInput() {},
      poseForCinematic(pos) { posed.copy(pos); },
      facePosition(out = new Vector()) { return out.copy({ x: posed.x, y: posed.y + 9.2, z: posed.z }); } },
    ground: 0, companion: () => null, reduced: () => false,
    lighting: { get: () => true, set() {} }, sound() {}, onReady() {},
  });
  cinema.start();
  await Promise.resolve();
  cinema.update(bblShots.achievement);
  // Route length is 40, walkSpeed is 5 -> duration is 8s. Sample all Venus beats.
  const sample = step => { cinema.update(step); return { p: cameraPos.clone(), t: target.clone(), z: posed.z }; };
  const opener = sample(0.32);      // t = 0.04 (waist-down stride opener, no feet close-up)
  const waist = sample(0.64);       // t = 0.12 (waist-down stride continuation)
  const front = sample(0.80);       // t = 0.22 (front 3/4 portrait with glasses)
  const earrings = sample(1.04);    // t = 0.35 (centered close side profile showing earrings)
  const earringsMid = sample(0.24); // t = 0.38 (still centered while walking forward)
  const behind = sample(0.72);      // t = 0.47 (mid-body from behind)
  const banglesStart = sample(0.56);// t = 0.54 (high-angle rear shot start for bangles)
  const banglesHigh = sample(0.64); // t = 0.62 (camera rises higher behind her back)
  const full = sample(0.64);        // t = 0.70 (full-body legs-to-head side 3/4 sweep)
  const reveal = sample(1.92);      // t = 0.94 (trailing full-figure clinic reveal)

  // Opening beat starts on Venus's waist/legs stride rather than a low feet close-up.
  assert.ok(opener.t.y >= 4.4 && opener.p.x < -8,
    `opening beat should skip feet and start on waist/legs stride, got target=${opener.t.y}, camX=${opener.p.x}`);
  assert.ok(waist.t.y >= 4.6 && waist.t.y <= 5.5 && waist.p.x < -8,
    `waist-down beat should frame waist/legs from open street side, got target=${waist.t.y}, camX=${waist.p.x}`);
  // Front portrait tracks slightly above the head bone (~9.2) and pulls back ahead of Venus so her glasses stay in frame.
  assert.ok(front.t.y > 9.6 && front.p.y > 9.9, `front portrait should frame glasses height, got target=${front.t.y}, cam=${front.p.y}`);
  assert.ok(front.p.z < -8.8 - 10, `front portrait should zoom out ahead of Venus, got z=${front.p.z}`);
  // Earrings profile pulls in close on the open street side and locks centered on her head without trailing lag.
  assert.ok(earrings.t.y > 8.6 && earrings.t.y < 9.2 && earrings.p.x < -6 && earrings.p.x > -8.5,
    `earrings profile should frame side of head closely, got targetY=${earrings.t.y}, camX=${earrings.p.x}`);
  assert.ok(Math.abs(earringsMid.t.z - earringsMid.z) < 0.05,
    `earrings profile should stay centered on Venus while walking, got drift=${earringsMid.t.z - earringsMid.z}`);
  // Mid-body rear shot trails behind Venus (+z since walking toward -z) at waist/back/shoulder height (~6.0–7.2).
  assert.ok(behind.t.y >= 6.0 && behind.t.y <= 7.2 && behind.p.z > -18.8 + 8.5,
    `behind beat should track mid-body/back from behind, got targetY=${behind.t.y}, camZ=${behind.p.z}`);
  // High-angle rear bangles shot rises significantly higher behind her back while aiming down at her wrists/back.
  assert.ok(banglesStart.p.z > banglesStart.z + 8 && banglesStart.p.y > behind.p.y + 3,
    `bangles rear shot should start elevated behind her back, got camY=${banglesStart.p.y}, behindY=${behind.p.y}`);
  assert.ok(banglesHigh.p.y > banglesStart.p.y + 2.5 && banglesHigh.p.z > banglesHigh.z + 8.5,
    `bangles rear shot should rise higher behind her back, got startY=${banglesStart.p.y}, highY=${banglesHigh.p.y}`);
  assert.ok(banglesHigh.t.y >= 5.4 && banglesHigh.t.y <= 6.5,
    `bangles rear shot should stay aimed at her wrists/bangles height, got targetY=${banglesHigh.t.y}`);
  // Full-body sweep pulls back on the open street side and centers on upper mid-body so heels-to-head stay in frame.
  assert.ok(full.p.x < -14 && full.t.y >= 5.8 && full.t.y <= 7.2,
    `full-body sweep should frame entire figure from open street side, got (${full.p.x}, ${full.t.y})`);
  // Reveal shot pulls behind Venus and pans focus toward the clinic facade (+x).
  assert.ok(reveal.p.z > -37.6 + 10, 'reveal shot should be behind Venus');
  assert.ok(reveal.t.x > 4, `reveal shot should pan focus toward clinic facade, got x=${reveal.t.x}`);
});

test('cinematic walk cuts to the arriving cash vehicle without screech and cuts back to Venus', async () => {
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
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    length() { return Math.hypot(this.x, this.y, this.z); }
  }
  const source = readFileSync('public/episode-one/bbl-cinematic.js', 'utf8').split('\n').slice(1).join('\n');
  const create = new Function('bblShots', 'createCinematic',
    source.replace('export function', 'return function'))(bblShots, createCinematic);
  const origin = new Vector(0, 0, 0), arrival = new Vector(0, 0, -40), inside = new Vector(10, 0, -40);
  const clinic = { side: 1, arrival, reveal: arrival, approach: arrival, threshold: inside,
    porch: inside, inside, lookout: new Vector(0, 4, -36), facade: new Vector(12, 12, -40),
    facadeWidth: 16, facadeHeight: 24 };
  const elements = new Map(), cues = [];
  const get = id => {
    if (!elements.has(id)) {
      elements.set(id, Object.assign(new EventTarget(), {
        textContent: 'Skip Cinematic', focus() {}, toggleAttribute() {}, querySelector: get, style: {},
      }));
    }
    return elements.get(id);
  };
  const cameraPos = new Vector(), target = new Vector();
  const bay = { x: 30, y: 6, z: -100 };
  const cashArrival = () => ({
    parked: false, dir: 1, bay, position: { x: 16, y: 6, z: -70 }, update() {}, depart() {}, stop() {},
  });
  const cinema = create({
    THREE: { Vector3: Vector, MathUtils: { clamp: (x, a, b) => Math.min(b, Math.max(a, x)), degToRad: d => d * Math.PI / 180, lerp: (a, b, t) => a + (b - a) * t } },
    root: { dataset: {}, querySelector: get, querySelectorAll: () => [] },
    camera: { position: cameraPos, fov: 50, aspect: 1.5, lookAt() {}, updateProjectionMatrix() {} },
    controls: { target },
    street: { cinematicClinic: () => clinic, cinematicRoute: () => [origin, arrival],
      cinematicCamera: () => 1, elevation: () => 0 },
    player: { height: 11, walkSpeed: 5, visibleModel: { position: origin, rotation: { y: Math.PI } },
      async switchPlayer() {}, clearInput() {}, poseForCinematic() {} },
    ground: 0, companion: () => null, cashArrival, reduced: () => false,
    lighting: { get: () => true, set() {} }, sound: cue => cues.push(cue), onReady() {},
  });
  cinema.start();
  await Promise.resolve();
  cinema.update(bblShots.achievement);
  cinema.update(0.4); // t = 0.05 (stride)
  cinema.update(1.2); // t = 0.20 (front portrait)
  cinema.update(1.2); // t = 0.35 (earrings profile)
  cinema.update(1.2); // t = 0.50 (mid-body from behind)
  cinema.update(1.2); // t = 0.65 (full-body sweep)
  assert.ok(!cues.includes('screech'), 'screech must not fire during the walk');
  // Cut to the arriving vehicle (t = 0.78).
  cinema.update(1.04);
  assert.ok(!cues.includes('screech'), 'screech must not fire on the cash vehicle arrival cut');
  assert.ok(target.x > 18 && target.z < -70, `vehicle cut should frame the arriving vehicle, got (${target.x}, ${target.z})`);
  // Cut back to Venus for the clinic reveal (t = 0.92).
  cinema.update(1.12);
  assert.ok(cameraPos.z > -36.8 + 7, `must cut back behind Venus, got z=${cameraPos.z}`);
});

test('long-distance cinematic shots with vertical view offset never push the camera below ground', async () => {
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
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    length() { return Math.hypot(this.x, this.y, this.z); }
  }
  const source = readFileSync('public/episode-one/bbl-cinematic.js', 'utf8').split('\n').slice(1).join('\n');
  const create = new Function('bblShots', 'createCinematic',
    source.replace('export function', 'return function'))(bblShots, createCinematic);
  const ground = -6;
  const origin = new Vector(0, ground, 0), arrival = new Vector(0, ground, -650), inside = new Vector(52, ground, -650);
  const clinic = { side: 1, arrival, reveal: arrival, approach: arrival, threshold: inside,
    porch: inside, inside, lookout: new Vector(20, ground + 10, -640), facade: new Vector(52, ground + 16, -650),
    facadeWidth: 58, facadeHeight: 28 };
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) {
      elements.set(id, Object.assign(new EventTarget(), {
        textContent: 'Skip Cinematic', focus() {}, toggleAttribute() {}, querySelector: get, style: {},
      }));
    }
    return elements.get(id);
  };
  const cameraPos = new Vector(), target = new Vector();
  // Cash vehicle is still ~90 street metres (585 world units) away from the clinic bay.
  const bay = { x: 29.6, y: ground + 6.5, z: -700 };
  const car = { x: 15.6, y: ground + 6.5, z: -115 };
  const cashArrival = () => ({
    parked: false, dir: 1, bay, position: car, update() {}, depart() {}, stop() {},
  });
  const cinema = create({
    THREE: { Vector3: Vector, MathUtils: { clamp: (x, a, b) => Math.min(b, Math.max(a, x)), degToRad: d => d * Math.PI / 180, lerp: (a, b, t) => a + (b - a) * t } },
    root: { dataset: {}, querySelector: get, querySelectorAll: () => [] },
    camera: {
      position: cameraPos, fov: 53, aspect: 1.6,
      view: { enabled: true, fullHeight: 1000, offsetY: -100 },
      lookAt() {}, updateProjectionMatrix() {},
    },
    controls: { target },
    street: {
      cinematicClinic: () => clinic,
      cinematicRoute: () => [origin, arrival],
      cinematicCamera: (from, to) => {
        const floorY = ground + 1.5;
        if (to.y < floorY && to.y < from.y) return Math.max(0, (floorY - from.y) / (to.y - from.y));
        return 1;
      },
      elevation: () => 0,
    },
    player: { height: 11, walkSpeed: 65, visibleModel: { position: origin, rotation: { y: Math.PI } },
      async switchPlayer() {}, clearInput() {}, poseForCinematic() {} },
    ground, companion: () => null, cashArrival, reduced: () => false,
    lighting: { get: () => true, set() {} }, sound() {}, onReady() {},
  });
  cinema.start();
  await Promise.resolve();
  cinema.update(bblShots.achievement);
  // Route length is 650, walkSpeed is 65 -> 10s duration. Step through the entire walk including
  // Beat 6 (distant cash vehicle cut at t=0.73..0.84) and Beat 7 (clinic pan at t=0.84..1.0).
  let minY = Infinity;
  let carShotCameraDistance = Infinity;
  for (let i = 1; i <= 50; i++) {
    cinema.update(0.2);
    minY = Math.min(minY, cameraPos.y);
    const t = i / 50;
    if (t >= 0.76 && t < 0.85) {
      carShotCameraDistance = Math.min(carShotCameraDistance, cameraPos.distanceTo(new Vector(car.x, car.y, car.z)));
    }
  }
  assert.ok(minY >= ground + 1.8, `cinematic camera dropped too close to/below ground: minY=${minY} (ground=${ground})`);
  assert.ok(carShotCameraDistance < 80, `cash vehicle cut should frame the approaching vehicle closely, got dist=${carShotCameraDistance}`);
});

test('cinematicAvoidVehicle routes Venus smoothly around a blocking vehicle without entering walls', () => {
  const runtime = readFileSync('public/episode-one/igun-street.js', 'utf8');
  const pedStart = runtime.indexOf('  function pedRadius() {');
  const pedEnd = runtime.indexOf('  function pedOverlap(', pedStart);
  const avoidStart = runtime.indexOf('  function cinematicVehicleClearance(');
  const avoidEnd = runtime.indexOf('  function cinematicCamera(', avoidStart);
  const body = runtime.slice(pedStart, pedEnd) + '\n' + runtime.slice(avoidStart, avoidEnd);
  const scale = 6.5, entranceZ = -11;
  const traffic = [{ x: 0, z: 20, a: Math.PI, v: 0, width: 1.9, length: 4.1, remove: false }];
  // Simulate roadside stalls at |x| >= 5.5m.
  const navigation = { clear: (x) => Math.abs(x) < 5.5 };
  const makeAvoid = new Function('traffic', 'navigation', 'scale', 'entranceZ', 'player',
    body + '\nreturn { pedClearance, cinematicAvoidVehicle };');
  const { pedClearance, cinematicAvoidVehicle } = makeAvoid(traffic, navigation, scale, entranceZ, { x: 0, z: 0 });
  const heading = Math.PI; // Walking toward +Z in street coordinates (-Z in Three.js world)
  // Sample points approaching and passing straight through the parked bus at (0, 20).
  let prev = { x: 0, y: -6, z: (entranceZ - 14) * scale };
  let maxSideShift = 0;
  for (let z = 14; z <= 26; z += 0.5) {
    const nominal = { x: 0, y: -6, z: (entranceZ - z) * scale };
    const dodged = cinematicAvoidVehicle(nominal, heading, prev, false);
    const localX = dodged.x / scale;
    const localZ = entranceZ - dodged.z / scale;
    assert.ok(Math.abs(localX) < 5.5, `dodge pushed into roadside obstacle at x=${localX}`);
    const gap = pedClearance(traffic[0], traffic[0].x, traffic[0].z, traffic[0].a, localX, localZ);
    assert.ok(gap >= 0.4, `Venus clipped too close to blocking bus at z=${z}: gap=${gap}`);
    maxSideShift = Math.max(maxSideShift, Math.abs(localX));
    prev = dodged;
  }
  assert.ok(maxSideShift >= 1.8, `expected Venus to sidestep around bus width, maxSideShift=${maxSideShift}`);
});

test('cinematic walk smoothly sidesteps around a car on the route and returns to the clinic path', async () => {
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
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    length() { return Math.hypot(this.x, this.y, this.z); }
  }
  const source = readFileSync('public/episode-one/bbl-cinematic.js', 'utf8').split('\n').slice(1).join('\n');
  const create = new Function('bblShots', 'createCinematic',
    source.replace('export function', 'return function'))(bblShots, createCinematic);
  const origin = new Vector(0, 0, 0), arrival = new Vector(0, 0, -100), inside = new Vector(10, 0, -100);
  const clinic = { side: 1, arrival, reveal: arrival, approach: arrival, threshold: inside,
    porch: inside, inside, lookout: new Vector(0, 4, -96), facade: new Vector(12, 12, -100),
    facadeWidth: 16, facadeHeight: 24 };
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) {
      elements.set(id, Object.assign(new EventTarget(), {
        textContent: 'Skip Cinematic', focus() {}, toggleAttribute() {}, querySelector: get, style: {},
      }));
    }
    return elements.get(id);
  };
  const carCenter = { x: 0, z: -50, halfX: 6, halfZ: 12 };
  const posed = [];
  const cinema = create({
    THREE: { Vector3: Vector, MathUtils: { clamp: (x, a, b) => Math.min(b, Math.max(a, x)), degToRad: d => d * Math.PI / 180, lerp: (a, b, t) => a + (b - a) * t } },
    root: { dataset: {}, querySelector: get, querySelectorAll: () => [] },
    camera: { position: new Vector(), fov: 50, aspect: 1.5, lookAt() {}, updateProjectionMatrix() {} },
    controls: { target: new Vector() },
    street: {
      cinematicClinic: () => clinic,
      cinematicRoute: () => [origin, arrival],
      cinematicCamera: () => 1,
      elevation: () => 0,
      cinematicAvoidVehicle: (point, _heading, _prev, hard) => {
        const margin = hard ? 2 : 10;
        if (Math.abs(point.x - carCenter.x) < carCenter.halfX + margin &&
            Math.abs(point.z - carCenter.z) < carCenter.halfZ + margin) {
          return { x: carCenter.x + carCenter.halfX + 4, y: point.y, z: point.z };
        }
        return point;
      },
    },
    player: { height: 11, walkSpeed: 10, visibleModel: { position: origin, rotation: { y: Math.PI } },
      async switchPlayer() {}, clearInput() {},
      poseForCinematic(pos, yawAngle) { posed.push({ x: pos.x, z: pos.z, yaw: yawAngle }); } },
    ground: 0, companion: () => null, reduced: () => false,
    lighting: { get: () => true, set() {} }, sound() {}, onReady() {},
  });
  cinema.start();
  await Promise.resolve();
  cinema.update(bblShots.achievement);
  // Walk full 100 units at speed 10 (10s total).
  for (let i = 0; i < 100; i++) cinema.update(0.1);
  // Venus must never enter the car footprint and must return near x=0 after passing.
  let maxDodgeX = 0;
  for (const frame of posed) {
    const insideCar = Math.abs(frame.x - carCenter.x) < carCenter.halfX &&
      Math.abs(frame.z - carCenter.z) < carCenter.halfZ;
    assert.equal(insideCar, false, `Venus walked through the car at (${frame.x}, ${frame.z})`);
    maxDodgeX = Math.max(maxDodgeX, Math.abs(frame.x));
  }
  assert.ok(maxDodgeX >= carCenter.halfX + 2, `expected Venus to step around car, maxDodgeX=${maxDodgeX}`);
  assert.ok(Math.abs(posed.at(-1).x) < 1.5, `expected Venus to return to route after passing, final x=${posed.at(-1).x}`);
});

test('Chapter I cinematic digital clock waits for overtime-lcd-pro font, advances 00:00:00 to 24:00:00, and holds before next shot', async () => {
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
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    length() { return Math.hypot(this.x, this.y, this.z); }
  }

  let resolveFont;
  const fontLoaded = new Promise(resolve => { resolveFont = resolve; });
  const fontRequests = [];
  const prevDocument = globalThis.document;
  globalThis.document = {
    fonts: {
      check: () => false,
      load(spec, sample) {
        fontRequests.push({ spec, sample });
        return fontLoaded;
      },
      ready: fontLoaded,
    },
  };

  try {
    const source = readFileSync('public/episode-one/bbl-cinematic.js', 'utf8').split('\n').slice(1).join('\n');
    const create = new Function('bblShots', 'createCinematic',
      source.replace('export function', 'return function'))(bblShots, createCinematic);
    const origin = new Vector(0, 0, 0), arrival = new Vector(0, 0, -10), inside = new Vector(10, 0, -10);
    const clinic = {
      side: 1, arrival, reveal: arrival, approach: arrival, threshold: inside,
      porch: inside, inside, lookout: new Vector(0, 4, -6), facade: new Vector(12, 12, -10),
      facadeWidth: 16, facadeHeight: 24,
    };
    const elements = new Map();
    const get = id => {
      if (!elements.has(id)) {
        const el = Object.assign(new EventTarget(), {
          textContent: 'Skip Cinematic',
          hidden: true,
          dataset: {},
          style: {},
          focus() {},
          toggleAttribute(name, force) { if (name === 'hidden') this.hidden = force; },
          querySelector: get,
        });
        elements.set(id, el);
      }
      return elements.get(id);
    };
    const clockEl = get('#bbl-clock');
    const readoutEl = get('[data-clock-readout]');
    const cells = Array.from({ length: 8 }, (_, idx) => ({ textContent: idx === 2 || idx === 5 ? ':' : '0' }));
    readoutEl.querySelectorAll = () => cells;

    const cinema = create({
      THREE: {
        Vector3: Vector,
        MathUtils: {
          clamp: (x, a, b) => Math.min(b, Math.max(a, x)),
          degToRad: d => d * Math.PI / 180,
          lerp: (a, b, t) => a + (b - a) * t,
        },
      },
      root: { dataset: {}, querySelector: get, querySelectorAll: () => [] },
      camera: { position: new Vector(0, 6, 8), fov: 50, aspect: 1.5, lookAt() {}, updateProjectionMatrix() {} },
      controls: { target: new Vector() },
      street: {
        cinematicClinic: () => clinic,
        cinematicRoute: () => [origin, arrival],
        cinematicCamera: () => 1,
        elevation: () => 0,
      },
      player: {
        height: 11, walkSpeed: 10,
        visibleModel: { position: origin, rotation: { y: Math.PI } },
        async switchPlayer() {}, clearInput() {}, poseForCinematic() {},
      },
      ground: 0, companion: () => null, reduced: () => false,
      lighting: { get: () => true, set() {} }, sound() {}, onReady() {},
    });

    cinema.start();
    assert.ok(fontRequests.some(r => r.spec.includes('overtime-lcd-pro')),
      'cinematic should preload overtime-lcd-pro font');
    await Promise.resolve();

    // Advance past achievement (2.4s), walk (1.0s), and wait (1.5s) to reach the clinic entrance prompt.
    cinema.update(bblShots.achievement);
    cinema.update(1.0);
    cinema.update(1.5);
    assert.equal(cinema.awaitingEntrance, true, 'Venus should wait at the clinic entrance for player confirmation');
    assert.equal(cinema.confirmEntrance(), true);
    cinema.update(0.016); // exits entrance wait gate into enterRoute
    cinema.update(1.0); // walks into clinic and enters clock font gate

    // While the font is still loading, the clock must stay paused at 00:00:00 and hidden from unstyled paint.
    cinema.update(0.3);
    assert.equal(clockEl.hidden, false);
    assert.equal(clockEl.dataset.time, '00:00:00');
    assert.equal(readoutEl.style.opacity, '0');

    // Finish loading the font and advance into the 24-hour count.
    resolveFont();
    await new Promise(resolve => setImmediate(resolve));
    cinema.update(0.016); // exits font gate into lapse
    assert.equal(readoutEl.style.opacity, '1');

    const readings = [];
    for (let i = 0; i < 45; i++) {
      cinema.update(0.1);
      readings.push({
        t: Number(((i + 1) * 0.1).toFixed(2)),
        time: cells.map(c => c.textContent).join(''),
        clockOpacity: clockEl.style.opacity,
      });
    }

    for (const r of readings) {
      assert.match(r.time, /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d|24:00:00$/, `invalid HH:MM:SS reading: ${r.time}`);
    }
    const mid = readings.find(r => r.t === 2.0);
    assert.notEqual(mid.time, '00:00:00');
    assert.notEqual(mid.time, '24:00:00');

    // Verify it reaches 24:00:00 and holds at full opacity before fading out into the reveal.
    const holdFrames = readings.filter(r => r.time === '24:00:00' && r.clockOpacity === '1');
    assert.ok(holdFrames.length >= 5, `expected a clear hold at 24:00:00 before fade-out, got ${holdFrames.length} frames`);

    // After the hold completes, it fades the clock out cleanly without showing 24 HOURS LATER.
    cinema.update(0.2);
    assert.ok(Number(clockEl.style.opacity) < 1, 'clock should begin fading out directly after holding at 24:00:00');
    cinema.update(0.3);
    assert.equal(clockEl.hidden, true, 'clock should hide once reveal begins');
  } finally {
    globalThis.document = prevDocument;
  }
});

test('Chapter I cinematic pauses at clinic entrance with [E] Enter Clinic prompt until player activates it', async () => {
  const { createBblCinematic: create } = await import('../public/episode-one/bbl-cinematic.js');
  const { bblShots } = await import('../public/episode-one/cinematic.js');

  class Vector {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    clone() { return new Vector(this.x, this.y, this.z); }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    lerp(v, t) {
      this.x += (v.x - this.x) * t;
      this.y += (v.y - this.y) * t;
      this.z += (v.z - this.z) * t;
      return this;
    }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  }

  const origin = new Vector(0, 0, 0);
  const arrival = new Vector(10, 0, -10);
  const threshold = new Vector(16, 0, -10);
  const inside = new Vector(20, 0, -10);
  const clinic = {
    side: 1, arrival, reveal: arrival, approach: arrival, threshold,
    porch: inside, inside, lookout: new Vector(0, 4, -6), facade: new Vector(16, 12, -10),
    door: threshold, doorWidth: 4, doorHeight: 10, facadeWidth: 16, facadeHeight: 24,
  };

  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) {
      const attrs = new Map();
      const el = Object.assign(new EventTarget(), {
        textContent: 'Skip Cinematic',
        hidden: true,
        dataset: {},
        style: {},
        focus() {},
        setAttribute(name, value) { attrs.set(name, String(value)); },
        getAttribute(name) { return attrs.get(name) ?? null; },
        removeAttribute(name) { attrs.delete(name); },
        toggleAttribute(name, force) { if (name === 'hidden') this.hidden = force; },
        querySelector: get,
      });
      elements.set(id, el);
    }
    return elements.get(id);
  };
  const promptEl = get('#world-interaction-prompt');

  const promptCalls = [];
  let promptHiddenCount = 0;
  let lastCandidate = null;
  const interactionPrompt = {
    update(payload) {
      promptCalls.push(payload);
      lastCandidate = payload.candidates?.[0] ?? null;
      return lastCandidate;
    },
    hide() {
      promptHiddenCount += 1;
      lastCandidate = null;
    },
  };

  const poses = [];
  const cinema = create({
    THREE: {
      Vector3: Vector,
      MathUtils: {
        clamp: (x, a, b) => Math.min(b, Math.max(a, x)),
        degToRad: d => d * Math.PI / 180,
        lerp: (a, b, t) => a + (b - a) * t,
      },
    },
    root: { dataset: {}, querySelector: get, querySelectorAll: () => [] },
    camera: { position: new Vector(0, 6, 8), fov: 50, aspect: 1.5, lookAt() {}, updateProjectionMatrix() {}, updateMatrixWorld() {} },
    controls: { target: new Vector() },
    street: {
      cinematicClinic: () => clinic,
      cinematicRoute: () => [origin, arrival],
      cinematicCamera: () => 1,
      elevation: () => 0,
    },
    player: {
      height: 11, walkSpeed: 10,
      visibleModel: { position: origin, rotation: { y: Math.PI } },
      async switchPlayer() {}, clearInput() {},
      poseForCinematic(pos, yaw, dt, visible, walking) {
        poses.push({ pos: pos.clone(), yaw, dt, visible, walking });
      },
    },
    ground: 0, companion: () => null, reduced: () => false,
    interactionPrompt,
    lighting: { get: () => true, set() {} }, sound() {}, onReady() {},
  });

  cinema.start();
  await Promise.resolve();

  // Walk down Igùn Street and complete arrival at clinic entrance.
  cinema.update(bblShots.achievement);
  cinema.update(1.5);
  cinema.update(0.7);

  // Venus must now be stopped at the clinic entrance awaiting player input.
  assert.equal(cinema.active, true, 'cinematic stays active so gameplay timers/CUPIDs remain disabled');
  assert.equal(cinema.awaitingEntrance, true);
  assert.equal(promptEl.getAttribute('data-cinematic-prompt'), 'true');
  assert.ok(lastCandidate, 'clinic entrance prompt candidate should be active');
  assert.equal(lastCandidate.key, 'E');
  assert.equal(lastCandidate.label, 'Enter Clinic');
  assert.equal(lastCandidate.id, 'clinic-entrance');
  assert.equal(poses.at(-1).walking, false, 'Venus automatic walking must stop at clinic entrance');

  // Waiting several seconds without player input must NOT automatically enter the clinic.
  const waitingStartPos = poses.at(-1).pos.clone();
  for (let i = 0; i < 10; i++) cinema.update(0.5);
  assert.equal(cinema.awaitingEntrance, true, 'must not auto-enter clinic without player input');
  assert.equal(poses.at(-1).walking, false);
  assert.ok(poses.at(-1).pos.distanceTo(waitingStartPos) < 0.01, 'Venus remains stationary while waiting');

  // Activating Enter Clinic via the reusable prompt trigger hides the prompt and resumes entering.
  const hidesBefore = promptHiddenCount;
  assert.equal(lastCandidate.onTrigger(), true);
  assert.equal(cinema.awaitingEntrance, false);
  assert.equal(promptEl.getAttribute('data-cinematic-prompt'), null);
  assert.ok(promptHiddenCount > hidesBefore, 'prompt must hide immediately on activation');

  // Advancing resumes walking into the clinic automatically.
  cinema.update(0.016);
  cinema.update(0.35);
  assert.equal(poses.at(-1).walking, true, 'Venus resumes walking into the clinic automatically');
  assert.ok(poses.at(-1).pos.x > arrival.x + 1, 'Venus moves past arrival toward the clinic doorway');
});

test('Chapter I digital clock and completion results display cinematically over the scene without card borders or stat dividers', () => {
  const layout = readFileSync('app/layout.tsx', 'utf8');
  assert.match(layout, /https:\/\/use\.typekit\.net\/lfo3wly\.css/);

  const markup = readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  assert.match(markup, /id="bbl-clock"/);
  assert.match(markup, /data-clock-readout/);
  assert.doesNotMatch(markup, /data-hour-hand|data-minute-hand|bbl-time-title|24 HOURS LATER/i);

  const resultsMarkup = readFileSync('app/one/ChapterResults.tsx', 'utf8');
  assert.doesNotMatch(resultsMarkup, /data-panel-surface="glass"/);
  assert.doesNotMatch(resultsMarkup, /chapter-results-rule/);

  const css = readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /font-family:\s*"overtime-lcd-pro",\s*sans-serif/);
  assert.match(css, /font-weight:\s*700/);
  assert.match(css, /font-style:\s*normal/);
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /#bbl-clock\s*\{[^}]*background:\s*transparent/s);
  assert.doesNotMatch(css, /#bbl-clock\s*\{[^}]*background:\s*#000/s);
  assert.match(css, /#fund-decision\[data-cinematic-overlay\]::backdrop\s*\{[^}]*background:\s*transparent/s);
  assert.match(css, /\.chapter-results\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent/s);
  assert.match(css, /\.chapter-results-eyebrow,\s*\.chapter-question-eyebrow\s*\{[^}]*color:\s*var\(--episode-title-color,\s*#10b981\);/s);
  assert.match(css, /\.chapter-results-eyebrow\s*\{[^}]*text-shadow:\s*none;/s);
  assert.match(css, /\.chapter-results-title\s*\{[^}]*text-shadow:\s*none;/s);
  assert.match(css, /\.chapter-results-row\s+dt\s*\{[^}]*text-shadow:\s*none;/s);
  assert.match(css, /\.chapter-results-row\s+dd\s*\{[^}]*text-shadow:\s*none;/s);
  assert.match(css, /\.chapter-results-row--proceeds\s+dd\s*\{[^}]*color:\s*#fffff0;[^}]*text-shadow:\s*none;/s);
  assert.match(css, /\.chapter-results-row--proceeds\[data-settled="true"\]\s+dd\s*\{[^}]*text-shadow:\s*none;/s);
  assert.match(css, /\.chapter-results-time\s*\{[^}]*font-family:\s*inherit;/s);
  assert.match(css, /\.chapter-results-option\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(css, /\.chapter-results-option\[data-selected="true"\]\s*\{[^}]*color:\s*#fed959;/s);
  assert.match(css, /\.chapter-results-option\[data-selected="false"\]\s*\{[^}]*color:\s*#faf4e8;/s);
  assert.match(css, /\.chapter-results-chevron\s*\{[^}]*right:\s*calc\(100%\s*\+\s*0\.5rem\);[^}]*color:\s*#fed959;/s);
  assert.match(css, /\.chapter-question-prompt\s*\{[^}]*color:\s*var\(--episode-title-color,\s*#10b981\);[^}]*-webkit-text-stroke:\s*1\.2px\s+#000;[^}]*paint-order:\s*stroke\s+fill;[^}]*var\(--episode-title-shadow\);/s);
  assert.match(css, /\.title-screen-meta\s*\{[^}]*inset:\s*auto\s+max\(16px,\s*env\(safe-area-inset-right\)\)\s+max\(18px,\s*env\(safe-area-inset-bottom\)\)\s+max\(16px,\s*env\(safe-area-inset-left\)\);/s);
  assert.match(css, /\.chapter-results-row\s*\{[^}]*border:\s*0;/s);
  assert.doesNotMatch(css, /\.chapter-results-rule\s*\{/);
  assert.match(css, /\.world-prompt\[data-cinematic-prompt="true"\],\s*\.world-prompt\[data-kind="clinic"\]\s*\{[^}]*font-size:\s*clamp\(1\.38rem/s);
  assert.match(css, /\.world-prompt\[data-kind="clinic"\]\s+\.world-prompt-key\s*\{[^}]*min-width:\s*42px;[^}]*height:\s*42px;/s);
});



