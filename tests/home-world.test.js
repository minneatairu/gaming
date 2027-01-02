import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { EARRING_NAMES } from '../public/episode-one/home-names.js';
import { SOCIETY_PERMANENT_MEMBERS } from '../public/episode-one/society-presets.js';
import { doorLine } from '../public/episode-one/exit-door.js';
import { HOME, HOME_VIEW, MEMBERS, ROAM, STAGE, circleSpeed, edgeNear, holdNear, hoopLift, WALKERS, corner, createHomeAudio, entersDoor, passLevel, patrol, shoulder, silhouette } from '../public/episode-one/home-world.js';

const cast = () => WALKERS.map(spec => {
  const route = spec.route.map(corner), [[x, z], [nx, nz]] = route;
  return { x, z, route, next: 1, heading: Math.atan2(nx - x, nz - z), speed: 1.8 * spec.pace, turn: spec.turn, shoves: spec.color !== 0 };
});

test('walking into the door opens the way home; standing by it does not', () => {
  const at = { away: 0.3, aside: 0, facing: 1 };
  assert.equal(entersDoor(at), true);
  assert.equal(entersDoor({ ...at, away: 1.5 }), false, 'too far away');
  assert.equal(entersDoor({ ...at, aside: 1 }), false, 'beside the door');
  assert.equal(entersDoor({ ...at, facing: -1 }), false, 'her back to it');
  assert.equal(entersDoor({ ...at, foot: 3 }), false, 'up on the roof above it');
});

test('the nine patrols walk their routes as in Calabar, yielding to nobody', () => {
  const all = cast(), still = [{ x: HOME.x + 3, z: HOME.z + 9 }, { x: HOME.x - 3, z: HOME.z + 12 }], corners = all.map(() => new Set());
  assert.equal(all.length, 9);
  let closest = Infinity;
  for (let i = 0; i < 30 * 240; i++) all.forEach((one, n) => {
    const { x, z } = one;
    patrol(one, 1 / 30, still);
    corners[n].add(one.next);
    assert.ok(Math.hypot(one.x - HOME.x, one.z - HOME.z - 9) < HOME.reach - 2);
    assert.ok(one.z > HOME.z + 1.5, 'never through the way out');
    assert.ok(Math.hypot(one.x - x, one.z - z) < 0.4, 'nobody jumps');
    for (const her of still) closest = Math.min(closest, Math.hypot(one.x - her.x, one.z - her.z));
  });
  all.forEach((one, n) => assert.equal(corners[n].size, one.route.length, 'each gets round her whole route'));
  assert.ok(closest > 1.1, `those standing are gone round ${closest}`);
});

test('leopards stride right past the lens as Venus stands there', () => {
  const all = cast(), still = [];
  for (let i = 0; i < 160; i++) all.forEach(one => patrol(one, 1 / 20, still));
  let passes = 0;
  const before = new Set();
  for (let t = 0; t < 60; t += 1 / 20) {
    const yaw = HOME_VIEW.yaw + t * Math.PI / 30, s = Math.sin(yaw), c = Math.cos(yaw);
    all.forEach((one, n) => {
      patrol(one, 1 / 20, still);
      const dx = one.x - HOME.x + 4.72 * s, dz = one.z - HOME.z - 6.6 + 4.72 * c, ahead = dx * s + dz * c, aside = Math.abs(dx * c - dz * s);
      const seen = ahead > 0.1 && ahead < 3.6 && aside < ahead * 0.6 + 0.3;
      if (seen && !before.has(n)) passes++;
      if (seen) before.add(n); else before.delete(n);
    });
  }
  assert.ok(passes >= 7, `${passes} in a minute`);
});

test('only the yellow ones shoulder her out of their way', () => {
  const venus = { x: 0.5, z: 0 }, one = { x: 0, z: 0, heading: 0 };
  assert.equal(shoulder(one, venus), null);
  const push = shoulder({ ...one, shoves: true }, venus);
  assert.ok(Math.abs(push.x - 0.775) < 1e-9 && Math.abs(push.z) < 1e-9);
  assert.equal(shoulder({ ...one, shoves: true }, { x: 2, z: 0 }), null);
  assert.ok(Math.hypot(...Object.values(shoulder({ ...one, shoves: true }, { x: 0, z: 0 }))) > 1.2, 'even from on top of her');
});

test('home stays light to download and the street waits while she is there', () => {
  const size = name => statSync(new URL(`../public/episode-one/${name}`, import.meta.url)).size;
  assert.ok(size('home-leopard.glb') < 200_000);
  assert.ok(size('home-guard.glb') < 200_000);
  assert.ok(size('home-air.mp3') < 1_000_000);
  const game = readFileSync(new URL('../public/episode-one.js', import.meta.url), 'utf8');
  const loop = game.slice(game.indexOf('pollTacticalMapGamepadTrigger();\n\n'));
  assert.ok(loop.indexOf('if (homeWorld?.inside) {') < loop.indexOf('chapterTimer.advance('), 'the clock waits');
  assert.ok(loop.indexOf('if (homeWorld?.inside) {') < loop.indexOf('street.advanceTraffic('), 'the traffic waits');
  assert.match(game, /if \(homeWorld\?\.inside\) homeWorld\.render\(renderer, camera\);\s+else street\.frame\(/);
});

test('at home she is one black shape, and everything of hers comes back', () => {
  const skin = {}, metal = {}, black = {};
  const nodes = [{ isMesh: true, material: skin }, { isMesh: true, material: metal }, { isSprite: true, visible: true }, { isSprite: true, visible: false }];
  const back = silhouette({ traverse: visit => nodes.forEach(visit) }, () => black);
  assert.deepEqual(nodes.map(n => n.isMesh ? n.material === black : n.visible), [true, true, false, false]);
  back();
  const glasses = { isMesh: true, name: 'glasses', visible: true };
  const on = silhouette({ traverse: visit => visit(glasses) }, () => black);
  assert.equal(glasses.visible, false, 'nobody wears glasses at home');
  on();
  assert.equal(glasses.visible, true);
  assert.ok(nodes[0].material === skin && nodes[1].material === metal);
  assert.deepEqual(nodes.slice(2).map(n => n.visible), [true, false]);
  assert.doesNotThrow(silhouette(null, () => black));
});

test('the members stroll round about Venus, and go round her', () => {
  assert.equal(MEMBERS.length, 5);
  assert.deepEqual(MEMBERS.map(({ color = 0 }) => color), [0, 0, 0, 0, 0x00ff66], "one in the green of Calabar's player");
  for (const at of [{ x: HOME.x, z: HOME.z + 6.6 }, { x: HOME.x + 4, z: HOME.z + 8 }]) for (const spec of MEMBERS) {
    const route = spec.route.map(corner), her = { x: route[0][0], z: route[0][1], route, next: 1, heading: 0, speed: 1.8 * spec.pace, turn: spec.turn };
    const corners = new Set();
    let near = Infinity, moved = 0;
    for (let i = 0; i < 30 * 90; i++) {
      const { x, z } = her;
      patrol(her, 1 / 30, [at]);
      corners.add(her.next);
      moved += Math.hypot(her.x - x, her.z - z);
      near = Math.min(near, Math.hypot(her.x - at.x, her.z - at.z));
      assert.ok(her.z > HOME.z + 1.5 && Math.hypot(her.x - HOME.x, her.z - HOME.z - 9) < HOME.reach - 2);
    }
    assert.equal(corners.size, route.length);
    assert.ok(near > 1.1, `never through her: ${near}`);
    assert.ok(moved > 90, 'always walking');
  }
});

test('home is seen as Calabar was: off the grid, and circling only while she stands', () => {
  assert.ok(Math.abs(HOME_VIEW.yaw + 0.396) < 0.01);
  let speed = 1;
  for (let i = 0; i < 20; i++) speed = circleSpeed(speed, true, 1 / 30);
  assert.ok(speed < 0.05, 'gives way when she walks');
  for (let i = 0; i < 30; i++) speed = circleSpeed(speed, false, 1 / 30);
  assert.ok(speed > 0.4 && speed < 0.8, 'and eases back in');
  for (let i = 0; i < 150; i++) speed = circleSpeed(speed, false, 1 / 30);
  assert.ok(speed > 0.95);
});

test('nothing on screen is shown over the white between home and the street', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
  const [css, game] = await Promise.all([read('app/one/episode-one.css'), read('public/episode-one.js')]);
  const hidden = css.match(/\[data-at-home\], \[data-crossing\]\) :is\(([^)]*)\) \{ visibility: hidden/)[1];
  const fades = game.match(/HOME_HIDES = `([^`]*)`/)[1].split(',').map(name => name.trim());
  assert.match(css, /\[data-crossing\] :is\(#home-exit, #home-dance\) \{ visibility: hidden/);
  assert.match(hidden, /#controls-container/, 'Esc still opens the pause menu');
  for (const name of fades) assert.ok(['#home-exit', '#home-dance'].includes(name) || hidden.includes(name), name);
});

test('home keeps the street camera, turned only by the hand, and can stand further back', async () => {
  const { createStreetPlayer } = await import('../public/episode-one/street-player.js');
  const motion = createStreetPlayer({
    player: {}, vehicles: () => [], cargoIndex: () => -1, humpHeight: () => 0, humpVehicleHeight: () => 0,
    pedRadius: () => 0.3, pedClearance: () => 9, clear: () => true, cameraObstacles: [], worldScale: 16,
  });
  motion.setActorHeight(2.2);
  motion.reset(0, 20, 0, 0);
  const street = motion.camera(1 / 30).distance;
  motion.stageCamera(HOME_VIEW);
  let before = motion.camera(1 / 30);
  assert.equal(before.lens, 36);
  const size = (distance, half) => 1 / (distance * half), half = Math.tan(before.lens * Math.PI / 360);
  assert.ok(Math.abs(size(before.distance, half) / size(street, 284 / 570) - 1 / HOME_VIEW.near) < 1e-6, 'it starts closer than the street');
  motion.zoom(-1000 * Math.log(HOME_VIEW.near));
  const whole = motion.camera(1 / 30);
  assert.ok(Math.abs(size(whole.distance, half) / size(street, 284 / 570) - 1) < 1e-6, 'and zoomed out she is as large as on the street');
  assert.ok(before.y > whole.y - whole.distance * 0.4 * Math.sin(0.237) + 0.1, 'up close it looks at her head, not her waist');
  assert.ok(Math.abs(before.pitch + 0.237) < 0.002, 'tilted down as Calabar was');
  motion.stageCamera(HOME_VIEW);
  assert.ok(Math.abs(motion.camera(1 / 30).distance - before.distance) < 1e-6, 'staging twice moves nothing');
  before = motion.camera(1 / 30);
  for (let i = 0; i < 180; i++) {
    motion.drag(4, 0);
    const now = motion.camera(1 / 30);
    assert.ok(Math.abs(Math.atan2(Math.sin(now.yaw - before.yaw), Math.cos(now.yaw - before.yaw)) + 0.036) < 1e-6);
    assert.ok(Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z) < 0.9, 'it never jumps');
    before = now;
  }
  motion.shove(0.3, -0.2);
  const shoved = motion.camera(1 / 30);
  assert.ok(Math.abs(shoved.x - before.x - 0.3) < 1e-6 && Math.abs(shoved.z - before.z + 0.2) < 1e-6, 'the view goes with her');
  motion.zoom(1e5);
  assert.ok(motion.camera(1 / 30).distance > 15);
  motion.stageCamera(null);
  const back = motion.camera(1 / 30);
  assert.equal(back.lens, undefined);
  assert.ok(Math.abs(back.distance - street) < 1e-6);
  motion.zoom(1e5);
  assert.ok(motion.camera(1 / 30).distance < 4.8, 'the street keeps its own limit');
});

test('Venus and the members wear silver glasses, and nobody stands guard', () => {
  const source = readFileSync(new URL('../public/episode-one/home-world.js', import.meta.url), 'utf8');
  assert.equal(source.match(/shape: guardSource/g).length, 4, 'she, they, the dancers and the crowd');
  assert.doesNotMatch(source, /placeGuards|moveGuard/);
  const file = readFileSync(new URL('../public/episode-one/home-guard.glb', import.meta.url));
  const { nodes } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  for (const name of ['Shades', 'Body', 'Head', 'Neck', 'Spine2']) assert.ok(nodes.some(node => node.name === name), name);
});

test('she is a leopard from the moment she steps in, and Venus again outside', () => {
  const source = readFileSync(new URL('../public/episode-one/home-world.js', import.meta.url), 'utf8');
  const render = source.slice(source.indexOf('render(renderer, camera)'));
  assert.match(render, /if \(seen && herself\) seen\.visible = false;/);
  assert.match(render, /finally \{\s*if \(seen\) seen\.visible = true;/);
  assert.doesNotMatch(source, /changing\(/);
});

test('the guards share the leopards\' bones, so everyone can borrow their stillness', () => {
  const bones = name => {
    const file = readFileSync(new URL(`../public/episode-one/${name}.glb`, import.meta.url));
    const { nodes, animations } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
    return { names: new Set(nodes.map(node => node.name)), moved: animations[0].channels.filter(c => c.target.path === 'rotation').map(c => nodes[c.target.node].name) };
  };
  const leopard = bones('home-leopard'), guard = bones('home-guard');
  // Round behind, as the CUPIDs are: the bones that swung their tails have nothing left to do.
  for (const { moved } of [leopard, guard]) assert.ok(!moved.some(bone => /^prefix/.test(bone)));
  for (const bone of ['Hips', 'Spine2', 'Neck', 'Head', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'])
    assert.ok(leopard.names.has(bone) && guard.moved.includes(bone), bone);
});

test('at home she only walks, and makes no sound a leopard would not', () => {
  const read = path => readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8');
  assert.match(read('episode-one/idia-player.js'), /motion\.cameraStaged\) \{ jumpRequested = keyboardJump = mantleRequested = seatRequested = false; held\.delete\('shift'\)/);
  const game = read('episode-one.js');
  for (const sound of ['function playHeelClick', 'const playGum', 'const playBangles'])
    assert.match(game.slice(game.indexOf(sound), game.indexOf(sound) + 260), /!homeWorld\?\.inside/, sound);
});

test('the floor is Calabar\'s painted one, and the doorway\'s tiles never fall below black', () => {
  const source = readFileSync(new URL('../public/episode-one/home-world.js', import.meta.url), 'utf8');
  assert.match(source, /return clamp\(0\.5 - 0\.5 \* wave\.x \* wave\.y, 0\.0, 1\.0\);/);
  const floor = source.slice(source.indexOf('function buildFloor'), source.indexOf('async function load()'));
  assert.match(floor, /CanvasTexture/);
  assert.doesNotMatch(floor, /onBeforeCompile/);
});

test('the leopards wear the CUPIDs\' own earring: whole on Venus, and lighter, with her own name, on each member', () => {
  const file = new URL('../public/episode-one/home-earring.glb', import.meta.url), data = readFileSync(file);
  const { nodes, meshes, accessors } = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
  assert.ok(statSync(file).size < 700_000);
  assert.ok(!data.includes('meshopt'), 'the game has no decoder for packed files');
  const made = name => meshes[nodes.find(node => node.name === name).mesh].primitives[0];
  const pieces = name => accessors[made(name).indices].count / 3;
  assert.equal(pieces('whole'), 25000);
  assert.equal(EARRING_NAMES.length, MEMBERS.length);
  assert.equal(new Set(EARRING_NAMES).size, MEMBERS.length);
  const sisters = SOCIETY_PERMANENT_MEMBERS.filter(one => !one.isPlayableLeader).map(one => one.displayName);
  for (const name of sisters) assert.ok(EARRING_NAMES.some(one => one.toUpperCase() === name), name);
  assert.equal(EARRING_NAMES[MEMBERS.findIndex(({ color }) => color === 0x00ff66)], 'Env££', 'the green one is envy');
  assert.equal(EARRING_NAMES.filter(name => !name).length, 1, 'one wears a plain hoop');
  assert.equal(nodes.length, 2 + sisters.length, 'and no name is kept that nobody wears');
  for (const name of EARRING_NAMES.filter(Boolean)) {
    assert.ok(pieces('hoop') + pieces(name) <= 10500, `${name}: run tools/name-earrings.mjs`);
    const { min, max } = accessors[made(name).attributes.POSITION];
    assert.ok(max[2] / 32767 > .36 && min[2] / 32767 < -.36, `${name} is held by the hoop on both sides`);
  }
  for (const mesh of meshes) assert.ok('NORMAL' in mesh.primitives[0].attributes, 'with its own smooth shading');
});

test('the way out is a plain line, with no sign, no door and no light of its own', () => {
  const read = name => readFileSync(new URL(`../public/episode-one/${name}`, import.meta.url), 'utf8');
  assert.doesNotMatch(read('exit-door.js'), /CanvasTexture|transparent: true|AdditiveBlending/);
  assert.equal(read('home-world.js').match(/buildDoor\(\{ width: door/g).length, 1, 'only the street has a doorway');
});

test('one line draws the doorway, from the floor up, over and down', () => {
  const line = doorLine({ width: 1.9, height: 2.35 });
  assert.deepEqual(line[0], [-0.95, 0]);
  assert.deepEqual(line.at(-1), [0.95, 0]);
  assert.ok(Math.abs(Math.max(...line.map(([, y]) => y)) - 2.35) < 1e-9);
  for (const [x, y] of line) assert.ok(Math.abs(x) <= 0.95 + 1e-9 && y >= 0);
  line.forEach(([x, y], n) => { const [a, b] = line.at(-1 - n); assert.ok(Math.abs(x + a) < 1e-9 && Math.abs(y - b) < 1e-9, 'even on both sides'); });
});

test('an earring lies flat as each foot lands and only ever lifts away from the cheek', () => {
  for (const step of [0, 1, 2]) assert.ok(Math.abs(hoopLift(step)) < 1e-9);
  for (let step = 0; step < 2; step += 0.05) assert.ok(hoopLift(step) >= 0 && hoopLift(step) < 0.56, 'never into her, never past the CUPIDs\'');
  assert.ok(hoopLift(0.5) > 0.45);
});

test("the members' visor turns with the head, as the face behind them does", () => {
  const data = readFileSync(new URL('../public/episode-one/home-guard.glb', import.meta.url)), length = data.readUInt32LE(12);
  const { nodes, meshes, accessors, bufferViews, skins } = JSON.parse(data.subarray(20, 20 + length));
  // The rim closes the visor onto the face, and is the face's own black.
  for (const name of ['Shades', 'Rim']) {
    const glasses = nodes.find(node => node.name === name), { JOINTS_0 } = meshes[glasses.mesh].primitives[0].attributes;
    const { bufferView, byteOffset = 0, count } = accessors[JOINTS_0], view = bufferViews[bufferView];
    const head = skins[glasses.skin].joints.findIndex(joint => nodes[joint].name === 'Head');
    for (let i = 0; i < count; i++) assert.equal(data[28 + length + (view.byteOffset ?? 0) + byteOffset + i * view.byteStride], head);
  }
});

test('two leopards passing close are heard across home, one rumble at a time', async t => {
  assert.ok(passLevel(0) <= 0.3 && passLevel(12) > 0.2, 'hardly softer from afar');
  const played = [], real = globalThis.fetch;
  t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = async url => ({ ok: true, arrayBuffer: async () => url });
  const param = () => ({ value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} });
  const node = over => ({ connect: to => to, disconnect() {}, gain: param(), frequency: param(), pan: param(), ...over });
  const context = {
    state: 'running', currentTime: 10, decodeAudioData: async url => ({ duration: 4, url }),
    createGain: () => node(), createBiquadFilter: () => node(), createStereoPanner: () => node(),
    createBufferSource: () => node({ start() { played.push(this); }, stop(at) { this.ends = at; } }),
  };
  const audio = createHomeAudio(() => ({ context, output: node(), level: 0.65, enabled: true }));
  assert.equal(audio.pass(9, 0), false, 'nothing before it has loaded');
  audio.load();
  for (let i = 0; i < 3; i++) { audio.update(1, true); await new Promise(resolve => setImmediate(resolve)); }
  const rumbles = () => played.filter(({ buffer }) => /turn/.test(buffer.url));
  assert.equal(audio.pass(9, 0.2), true);
  context.currentTime += 0.5;
  assert.equal(audio.pass(3, 0), false, 'not twice in a moment');
  context.currentTime += 1;
  assert.equal(audio.pass(11, 0), true);
  assert.equal(rumbles().length, 2);
  assert.ok(rumbles()[0].ends < context.currentTime + 0.5, 'the last one gives way');
});

test('home ends softly: she slows toward the edge, slides along it and turns back freely', () => {
  const middle = { x: HOME.x, z: HOME.z + 9 }, out = at => Math.hypot(at.x - middle.x, at.z - middle.z);
  const walk = (at, heading, seconds) => {
    for (let i = 0; i < seconds * 60; i++) {
      const to = { x: at.x + Math.sin(heading) * 1.8 / 60, z: at.z + Math.cos(heading) * 1.8 / 60 }, back = holdNear(at, to);
      at = { x: to.x + (back?.x ?? 0), z: to.z + (back?.z ?? 0) };
      assert.ok(out(at) <= ROAM.edge + 1e-6);
    }
    return at;
  };
  for (let heading = 0; heading < Math.PI * 2; heading += 0.4) {
    const first = walk(middle, heading, 3);
    assert.ok(Math.abs(out(first) - 5.4) < 1e-6, 'free in the middle');
    const edge = walk(first, heading, 20);
    assert.ok(out(edge) > ROAM.edge - 0.6);
    const along = walk(edge, heading + 1.2, 3);
    assert.ok(Math.hypot(along.x - edge.x, along.z - edge.z) > 3, 'along the edge');
    const home = walk(edge, heading + Math.PI, 2);
    assert.ok(Math.abs(out(edge) - out(home) - 3.6) < 1e-6, 'straight back');
  }
  assert.ok(out(HOME) < ROAM.edge - 1, 'the way out is inside');
  assert.ok(edgeNear({ x: HOME.x, z: HOME.z }) < 0.5, 'the way out stays within easy reach');
});

test('the silver at home is polished: a light glides over it, and it stands out of the mist', () => {
  const source = readFileSync(new URL('../public/episode-one/home-world.js', import.meta.url), 'utf8');
  assert.match(source, /polish\(jewel, /);
  assert.match(source, /polish\(mirror, /);
  // Two materials cloned from one would otherwise share whichever shader was made first.
  assert.match(source, /customProgramCacheKey = \(\) => 'home-visor'/);
  const [, every, mist] = source.match(/SHEEN = \{ every: ([\d.]+), mist: ([\d.]+) \}/).map(Number);
  assert.ok(every > 4 && mist > 0.3 && mist < 1, 'slow, and still in the mist');
});

test('she is seen clear as she arrives, and then the leopards begin to pass the lens', () => {
  const lead = Number(readFileSync(new URL('../public/episode-one/home-world.js', import.meta.url), 'utf8').match(/const LEAD = (\d+)/)[1]);
  const venus = { x: HOME.x, z: HOME.z + 6.6 }, crossed = [];
  for (const spec of [...MEMBERS, ...WALKERS]) {
    const route = spec.route.map(corner), [[x, z], [nx, nz]] = route;
    const one = { x, z, route, next: 1, heading: Math.atan2(nx - x, nz - z), speed: 1.8 * spec.pace, turn: spec.turn };
    for (let i = 0; i < lead * 20; i++) patrol(one, 1 / 20, [STAGE]);
    for (let t = 0; t < 15; t += 1 / 30) {
      patrol(one, 1 / 30, [STAGE]);
      const yaw = HOME_VIEW.yaw + t * Math.PI / 30, dx = Math.sin(yaw), dz = Math.cos(yaw), ox = venus.x - one.x, oz = venus.z - one.z;
      const back = ox * dx + oz * dz;
      if (back > 0.6 && back < 3.1 && Math.abs(ox * dz - oz * dx) < 0.6) { crossed.push(t); break; }
    }
  }
  assert.ok(Math.min(...crossed) > 2.4, `${crossed}`);
  assert.ok(crossed.length >= 2);
});
