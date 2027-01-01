// Home: the white world behind one door on Igùn Street. An endless black-and-white floor,
// fog instead of walls, and the leopards, brought over from Calabar. This is what Venus and the
// society really are: leopards on two legs, which is why they want four. She is one as soon as she
// steps in, and her own earrings, with her name on them, say which.
//
// Home sits in the same space as the street, far beyond its compound walls, so Venus keeps
// her movement, clothes and camera. Only one of the two places is ever drawn.
import { createHomeSounds, nearestFew } from './home-sounds.js?v=soft-paws-v1';
import { createWalkFootsteps } from './walk-footsteps.js?v=vehicle-damage-v1';
import { createManners } from './home-manners.js?v=manners-v4';
import { STYLES, TEMPO, createDancer, danceAt } from './home-dance.js?v=legwork-v6';
import { CROWD, createCrowd, createCrowdShapes } from './home-crowd.js?v=crowd-v3';
import { createMusic } from './home-music.js?v=drums-v1';
import { createChant } from './home-chant.js?v=chant-v1';
import { createCompany, createOperator, shotAt } from './home-circle.js?v=routine-v1';
import { createExitDoor } from './exit-door.js?v=door-v1';
import { createGaze, createHeadTurn, LEOPARD_SHARES } from './home-gaze.js?v=home-leopard-v1';

export const HOME = { x: 600, z: 0, reach: 24 };
const CENTRE_Z = HOME.z + 9;
const TILE = 1.395; // Half as large again as Calabar's, whose camera stood further off.
// How far from the middle Venus may wander: from `soft` metres on she is slowed, and at `edge` she goes no further out.
// Beyond it the leopards still come and go in the mist, which is this much thicker for her out there.
export const ROAM = { soft: 7.5, edge: 11, mist: 1.3 };
// Calabar's own white haze, which thickens with the square of distance, for each street metre.
const HAZE = 0.018 / 0.15;
// Its camera too: off the grid of the floor, circling once a minute, through its own lens and tilted
// down as it was, so the floor opens out ahead. Its lens is longer than Calabar's, so that it can stand
// well back from her. It starts close, on the silver and the silhouettes, and the player zooms out at will.
export const HOME_VIEW = { yaw: -Math.atan2(18, 43), elevation: Math.atan2(11.25, 46.6), lift: 0.1, lens: 36, near: 0.6 };
const CLEAR_VIEW = 0.8; // The most haze there may be between the camera and Venus, as the haze thickens: it thins as she zooms out.
const HANDS_OFF = 5; // Seconds after the player last moved the view before it circles again.
const CIRCLE = Math.PI * 2 / 60;
/** How fast the view circles: easing in while she stands, and giving way as soon as she walks. */
export const circleSpeed = (now, moving, delta) => now + ((moving ? 0 : 1) - now) * (1 - Math.exp(-delta * (moving ? 6 : 0.9)));
const NEAR_DOOR = 18; // Metres from the door at which home starts to load.
// Calabar's nine patrols, in its units; one unit is 15 cm here. Yellow ones shoulder her out of their way.
const UNIT = 0.15;
const BLACK = 0x000000, YELLOW = 0xffff00, GREEN = 0x00ff66; // Calabar's own; the green was its player's.
export const WALKERS = [
  { color: BLACK, pace: 0.85, turn: 6, route: [[-70, -62], [70, -62], [70, 14], [-70, 14]] },
  { color: BLACK, pace: 1.1, turn: 7, route: [[-62, 8], [0, -58], [62, 8], [0, 28]] },
  { color: BLACK, pace: 0.95, turn: 5.5, route: [[-78, -28], [-35, -64], [35, -64], [78, -28], [35, 18], [-35, 18]] },
  { color: BLACK, pace: 0.75, turn: 5, route: [[78, 18], [48, -50], [-6, -68], [-78, -18], [-34, 26]] },
  { color: BLACK, pace: 1.05, turn: 7, route: [[-8, 24], [76, -54], [18, -68], [-76, -54]] },
  { color: BLACK, pace: 0.88, turn: 6, route: [[64, -68], [80, 2], [18, 30], [-62, 2], [-50, -60]] },
  { color: YELLOW, pace: 0.98, turn: 6.5, route: [[-42, -44], [0, -18], [42, -44], [0, -70]] },
  { color: YELLOW, pace: 0.9, turn: 6, route: [[-82, -12], [-52, -66], [6, -54], [-12, -8]] },
  { color: YELLOW, pace: 1.08, turn: 6.25, route: [[82, -12], [52, -66], [-6, -54], [12, -8]] },
];
const ARRIVAL = 6.6; // Metres from the way out to where she steps in.
const PROFILE = 2; // How far from the camera's line she is turned as she arrives, so her profile and an earring show as it circles.
const LENS = [18, 33]; // Where Calabar's camera stood among the routes, and ours stands as she steps in.
const LENS_BACK = 4.72; // Metres from her to the camera, over the ground.
/** A corner of a route, in street metres. Calabar's z runs the other way from the street's. */
export const corner = ([x, z]) => [
  HOME.x - LENS_BACK * Math.sin(HOME_VIEW.yaw) + (x - LENS[0]) * UNIT,
  HOME.z + ARRIVAL - LENS_BACK * Math.cos(HOME_VIEW.yaw) - (z - LENS[1]) * UNIT,
];
// The other society members, leopards too, in an earring and silver glasses. Two stroll right round Venus and two
// beyond her, in the same units, and all go round her wherever she stands.
export const MEMBERS = [
  { pace: 0.8, turn: 5, route: [[34, 2], [6, 23], [-26, -6], [6, -16]] },
  { pace: 0.92, turn: 5.5, route: [[32, 8], [14, -26], [-24, -4], [-12, -32]] },
  { pace: 0.74, turn: 4.5, route: [[44, -22], [-10, -38], [-34, 10], [-14, -12], [24, -11]] },
  { pace: 0.86, turn: 5, route: [[40, 24], [-12, 24], [-40, -24], [24, -12]] },
  { color: GREEN, pace: 0.96, turn: 5.5, route: [[26, -30], [34, 12], [-20, 6], [-16, -22]] },
];
const SHOVE = 8.5 * UNIT, STANDING_ROOM = 1.15;
// Three dancers hold the floor at the middle of home, a little to the side of where she steps in, facing her.
// Everybody walking goes round the whole of it. Each spot is metres to their left and ahead.
export const STAGE = { x: HOME.x + 0.9, z: HOME.z + 11.2, room: 2.9, facing: Math.PI + 0.75, spots: [[0, 0.75], [1.7, -0.45], [-1.7, -0.45]] };
const LEAD = 8; // Seconds the patrols have been walking when she steps in: she is seen clear for three, then they pass the lens.
const STRIDE = 12 * UNIT; // Metres a second a leopard covers at its clip's own pace.
const WALKER_HEIGHT = 1.9, WALKER_RADIUS = 0.72;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);

/**
 * How far an earring stands off the cheek, as the CUPIDs' do: each step lifts its lower edge out to the
 * side and lets it fall back flat. `step` counts footfalls.
 */
export const hoopLift = step => 0.52 * (1 - Math.cos(step * Math.PI * 2)) / 2;

/** Whether someone at `away` metres in front of a door, `aside` from its middle, is walking into it. */
export function entersDoor({ away, aside, facing, width = 1, foot = 0 }) {
  return away > -0.4 && away < 0.62 && Math.abs(aside) < width / 2 + 0.05 && facing > 0.5 && foot < 0.9;
}

/**
 * Turns everything `model` is wearing and made of into one flat shape, and returns the way back.
 * Done around each drawing of home, so her own materials are never changed.
 */
export function silhouette(model, shade) {
  const changed = [];
  model?.traverse(node => {
    if (node.isMesh && /glasses/i.test(`${node.name} ${node.parent?.name}`)) { // Her own stay on the street; at home she has the society's.
      changed.push([node, 'visible', node.visible]);
      node.visible = false;
    } else if (node.isMesh) {
      changed.push([node, 'material', node.material]);
      node.material = shade(node);
    } else if (node.isSprite && node.visible) { // The sparkle on her jewellery.
      changed.push([node, 'visible', true]);
      node.visible = false;
    }
  });
  return () => { for (const [node, key, was] of changed) node[key] = was; };
}

/**
 * One patroller's frame, as Calabar moves them: straight from corner to corner at her own pace, yielding to
 * nobody, neither Venus nor each other nor the camera, so they stride right past the lens. Only whoever
 * is in `standing` is gone round. Positions are in street metres.
 */
export function patrol(walker, delta, standing = []) {
  const [toX, toZ] = walker.route[walker.next], dx = toX - walker.x, dz = toZ - walker.z;
  const away = Math.hypot(dx, dz), travel = walker.speed * delta, fromX = walker.x, fromZ = walker.z;
  if (away <= Math.max(travel, 0.015)) {
    walker.x = toX; walker.z = toZ;
    walker.next = (walker.next + 1) % walker.route.length;
  } else {
    walker.x += dx / away * travel;
    walker.z += dz / away * travel;
  }
  for (const { x, z, room = STANDING_ROOM } of standing) {
    const ox = walker.x - x, oz = walker.z - z, gap = Math.hypot(ox, oz);
    if (gap >= room) continue;
    // A corner she stands on counts as reached.
    if (Math.hypot(toX - x, toZ - z) < room) walker.next = (walker.route.findIndex(([cx, cz]) => cx === toX && cz === toZ) + 1) % walker.route.length;
    // Round the side she is already on, and never stuck behind anyone.
    const angle = gap > 1e-4 ? Math.atan2(ox, oz) : walker.heading + Math.PI, side = Math.sin(walker.heading - angle) < 0 ? -1 : 1;
    const along = angle + side * travel / room;
    walker.x = x + Math.sin(along) * room;
    walker.z = z + Math.cos(along) * room;
  }
  const wentX = walker.x - fromX, wentZ = walker.z - fromZ;
  if (Math.hypot(wentX, wentZ) > 1e-4) {
    const heading = Math.atan2(wentX, wentZ), most = walker.turn * delta;
    walker.heading += clamp(Math.atan2(Math.sin(heading - walker.heading), Math.cos(heading - walker.heading)), -most, most);
  }
  return walker;
}

/** Patrols `quick` times as fast, turning no faster for it, and is eased out of the way, never thrown, when the floor is taken wider. */
export function stride(one, delta, standing, quick = 1) {
  const { x, z, turn } = one, most = one.speed * delta * quick * 1.4;
  one.turn = turn / quick;
  patrol(one, delta * quick, standing);
  one.turn = turn;
  const dx = one.x - x, dz = one.z - z, went = Math.hypot(dx, dz);
  if (went > most) { one.x = x + dx / went * most; one.z = z + dz / went * most; }
}
const turnBy = (one, heading, most) => {
  const off = Math.atan2(Math.sin(heading - one.heading), Math.cos(heading - one.heading));
  one.heading += clamp(off * 4, -2.4, 2.4) * most;
  return Math.abs(off);
};
/** Gives `everyone` a place round the dance, going round in the order they already stand, so that few cross. */
export function frontRow(everyone, centre) {
  const round = one => Math.atan2(one.x - centre.x, one.z - centre.z), order = [...everyone].sort((a, b) => round(a) - round(b));
  order.forEach((one, n) => {
    const angle = round(order[0]) + n * Math.PI * 2 / order.length;
    one.watching = { x: centre.x + Math.sin(angle) * CROWD.front, z: centre.z + Math.cos(angle) * CROWD.front };
  });
}
/** One frame of somebody in the front row: she walks to her place, briskly if it is far, turns to the dance and stays. */
export function takePlace(one, delta, centre, standing) {
  const { watching } = one, left = Math.hypot(watching.x - one.x, watching.z - one.z);
  const want = left > (one.go < 0.05 ? 0.3 : 0.06) ? clamp(left / 0.8, 0.3, 1) : 0;
  one.go += (want - one.go) * (1 - Math.exp(-delta * 5));
  one.quick = (one.quick ?? 1) + ((left > 1.5 ? 1.5 : 1) - (one.quick ?? 1)) * (1 - Math.exp(-delta * 3));
  if (want) {
    // Round the dancers by the shorter way, never up against their floor.
    const now = Math.atan2(one.x - centre.x, one.z - centre.z), there = Math.atan2(watching.x - centre.x, watching.z - centre.z);
    const off = Math.atan2(Math.sin(there - now), Math.cos(there - now)), angle = now + clamp(off, -0.6, 0.6), out = Math.hypot(watching.x - centre.x, watching.z - centre.z);
    const to = [centre.x + Math.sin(angle) * out, centre.z + Math.cos(angle) * out];
    const step = { ...one, route: [to, to], next: 0 };
    stride(step, delta * one.go, standing, one.quick);
    Object.assign(one, { x: step.x, z: step.z, heading: step.heading });
  } else {
    turnBy(one, Math.atan2(centre.x - one.x, centre.z - one.z), delta);
    if (one.go < 0.01) one.go = 0;
  }
}
/** One frame of a patroller after a dance: she lingers, turns on the spot to where she is bound, and only then walks on. */
export function walkOn(walker, delta, standing) {
  walker.quick = 1 + ((walker.quick ?? 1) - 1) * Math.exp(-delta * 3);
  if (walker.linger > 0) { walker.linger -= delta; walker.go *= Math.exp(-delta * 5); return; }
  if (walker.turning) {
    const [x, z] = walker.route[walker.next];
    walker.go += (0.35 - walker.go) * (1 - Math.exp(-delta * 5));
    if (turnBy(walker, Math.atan2(x - walker.x, z - walker.z), delta) > 0.3) return;
    walker.turning = false;
  }
  walker.go += (1 - walker.go) * (1 - Math.exp(-delta * 3.5));
  if (walker.go > 0.995) walker.go = 1;
  stride(walker, delta * walker.go, standing, walker.quick);
}

/** Between 0, in the open, and 1, at the edge of where she may wander. */
export function edgeNear({ x, z }) {
  const t = clamp((Math.hypot(x - HOME.x, z - CENTRE_Z) - ROAM.soft) / (ROAM.edge - ROAM.soft), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * What to take back of her move from `from` to `to`, or null. Only what leads outward is held, so that she
 * slides along the edge, and turning back is free.
 */
export function holdNear(from, to) {
  const dx = to.x - HOME.x, dz = to.z - CENTRE_Z, out = Math.hypot(dx, dz);
  if (out <= ROAM.soft) return null;
  const was = Math.hypot(from.x - HOME.x, from.z - CENTRE_Z);
  const back = Math.max(Math.max(0, out - was) * edgeNear(to), out - ROAM.edge);
  return back > 0 ? { x: -dx / out * back, z: -dz / out * back } : null;
}

/** How far a patroller who shoulders past `venus` moves her, or null. Only the yellow ones do. */
export function shoulder(walker, venus) {
  if (!walker.shoves) return null;
  const dx = venus.x - walker.x, dz = venus.z - walker.z, gap = Math.hypot(dx, dz);
  if (gap >= SHOVE) return null;
  const nx = gap > 1e-3 ? dx / gap : Math.sin(walker.heading), nz = gap > 1e-3 ? dz / gap : Math.cos(walker.heading);
  return { x: nx * (SHOVE - gap), z: nz * (SHOVE - gap) };
}

// Home's checkerboard. `cell` counts squares. Averaged over each pixel's own footprint, so the squares
// stay clean into the distance.
const CHECKER = `
float checker(vec2 cell) {
  vec2 w = max(fwidth(cell), 0.0001);
  vec2 wave = 2.0 * (abs(fract((cell - 0.5 * w) * 0.5) - 0.5) - abs(fract((cell + 0.5 * w) * 0.5) - 0.5)) / w;
  // Rounding can land a hair below black, which has no screen colour and shows as speckles.
  return clamp(0.5 - 0.5 * wave.x * wave.y, 0.0, 1.0);
}`;

// What shows through a doorway is worked out per pixel from the eye: the floor of the other
// place, at its true perspective. It costs one rectangle, not a second world.
const DOORWAY_VERTEX = `varying vec3 at; varying vec2 vUv;
void main() { vec4 p = modelMatrix * vec4(position, 1.0); at = p.xyz; vUv = uv; gl_Position = projectionMatrix * viewMatrix * p; }`;
const DOORWAY_FRAGMENT = `varying vec3 at; varying vec2 vUv;
uniform vec3 origin; uniform float tile; uniform float haze;${CHECKER}
void main() {
  vec3 ray = normalize(at - cameraPosition);
  vec3 color = vec3(1.0);
  if (ray.y < -0.0005) {
    float t = (origin.y - at.y) / ray.y;
    vec2 cell = (at.xz + ray.xz * t - origin.xz) / tile;
    float check = checker(cell);
    float fog = 1.0 - exp(-t * t * haze * haze);
    color = mix(vec3(check), color, fog);
  }
  gl_FragColor = vec4(color, 1.0);
}`;
const SPILL_FRAGMENT = `varying vec2 vUv; uniform float strength;
void main() {
  float out_ = vUv.y, half_ = 0.2 + out_ * 0.24, edge = 0.03 + out_ * 0.12;
  float beam = 1.0 - smoothstep(half_ - edge, half_ + edge, abs(vUv.x - 0.5));
  gl_FragColor = vec4(vec3(1.0, 0.985, 0.96) * beam * pow(1.0 - out_, 1.6) * strength, 1.0);
}`;

const CLOSE = 16 * UNIT; // How near two patrollers pass for it to be heard.
/** How loud the rumble is of two patrollers passing each other `distance` metres from Venus. */
export const passLevel = distance => 0.3 / (1 + (distance / 22) ** 2);

/** The sound of home: its open-air bed, and a low rumble when two walkers pass close. */
export function createHomeAudio(getAudio) {
  let files = null, buffers = null, bed = null, next = 0;
  let rumble = null;
  const voices = new Set();
  const load = () => {
    files ??= Promise.all(['/episode-one/home-air.mp3', '/episode-one/home-turn.mp3'].map(async url => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return response.arrayBuffer();
    })).catch(error => { console.error('Home sounds failed to load', error); return null; });
  };
  function decode(context) {
    if (buffers || !files) return buffers?.ready;
    buffers = {};
    files.then(async data => {
      if (!data) return;
      [buffers.air, buffers.turn] = await Promise.all(data.map(file => context.decodeAudioData(file)));
      buffers.ready = true;
    }).catch(error => console.error('Home sounds failed to decode', error));
    return false;
  }
  function stop(seconds = 0.4) {
    if (!bed) return;
    const { gain, context } = bed;
    gain.gain.setTargetAtTime(0, context.currentTime, seconds / 3);
    for (const voice of voices) { try { voice.stop(context.currentTime + seconds); } catch { /* Already ended. */ } }
    voices.clear();
    bed = rumble = null;
  }
  return {
    load, stop,
    // `near` is 1 at home, and a little above 0 beside the door on the street.
    update(near, inside) {
      const { context, output, level, enabled } = getAudio();
      if (!enabled || !context || !output || context.state !== 'running') return;
      if (near <= 0.001) { stop(); return; }
      if (!decode(context)) return;
      if (bed && bed.output !== output) stop();
      if (!bed) {
        const filter = context.createBiquadFilter(), gain = context.createGain();
        filter.type = 'lowpass'; filter.frequency.value = inside ? 16000 : 700; gain.gain.value = 0;
        filter.connect(gain).connect(output);
        bed = { filter, gain, context, output };
        next = context.currentTime;
      }
      // The recording overlaps itself as it repeats, so the join is never heard.
      if (context.currentTime > next - 0.5) {
        const source = context.createBufferSource(), fade = context.createGain();
        const start = Math.max(context.currentTime, next), end = start + buffers.air.duration;
        source.buffer = buffers.air;
        fade.gain.setValueAtTime(0, start);
        fade.gain.linearRampToValueAtTime(1, start + 3);
        fade.gain.setValueAtTime(1, end - 3);
        fade.gain.linearRampToValueAtTime(0, end);
        source.connect(fade).connect(bed.filter);
        source.start(start);
        voices.add(source);
        source.onended = () => { voices.delete(source); fade.disconnect(); };
        next = end - 3;
      }
      bed.gain.gain.setTargetAtTime(level * near * 2, context.currentTime, 0.25);
      bed.filter.frequency.setTargetAtTime(inside ? 16000 : 700, context.currentTime, 0.2);
    },
    // As in Calabar it carries across the whole of home, only a little softer from afar. A new one takes
    // over from the last, and never within a moment of it. Returns whether it was heard.
    pass(distance, side) {
      const { context, output, level, enabled } = getAudio();
      if (!enabled || !buffers?.ready || !bed || context.state !== 'running') return false;
      const now = context.currentTime;
      if (rumble && now - rumble.since < 0.9) return false;
      if (rumble) { rumble.gain.gain.setTargetAtTime(0, now, 0.05); rumble.source.stop(now + 0.3); }
      const source = context.createBufferSource(), gain = context.createGain(), pan = context.createStereoPanner?.();
      source.buffer = buffers.turn;
      gain.gain.value = level * passLevel(distance);
      rumble = { source, gain, since: now };
      source.connect(gain);
      if (pan) { pan.pan.value = clamp(side, -0.7, 0.7); gain.connect(pan).connect(output); }
      else gain.connect(output);
      source.start();
      voices.add(source);
      source.onended = () => { voices.delete(source); gain.disconnect(); pan?.disconnect(); };
      return true;
    },
  };
}

export function createHomeWorld({
  THREE, loader, cloneModel, scene, world, street, groundLevel, envMap, veil, getAudio,
  getPlayer, still = () => false, canEnter = () => true, onCross = () => {}, onVeil = () => {},
}) {
  const K = street.scale, door = street.homeDoor;
  if (!door) return null;
  const at = (x, y, z) => new THREE.Vector3(x * K, groundLevel + y * K, (street.entranceZ - z) * K);
  const silver = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, emissive: 0x6c7078, metalness: 1, roughness: 0.3, envMap, envMapIntensity: 1.3, fog: false });

  // Local +z faces out of the doorway, towards whoever is about to walk in.
  function buildDoor({ width, height, position, yaw }) {
    const group = new THREE.Group();
    group.position.copy(position);
    group.rotation.y = yaw;
    const material = new THREE.ShaderMaterial({
      vertexShader: DOORWAY_VERTEX, fragmentShader: DOORWAY_FRAGMENT,
      uniforms: { origin: { value: position.clone() }, tile: { value: TILE * K }, haze: { value: HAZE / K } },
    });
    const opening = new THREE.Mesh(new THREE.PlaneGeometry(width * K, height * K), material);
    opening.position.y = height * K / 2;
    group.add(opening);
    const rail = 0.035 * K;
    const bar = (w, h, x, y) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.09 * K), silver);
      mesh.position.set(x, y, 0.02 * K);
      group.add(mesh);
    };
    for (const side of [-1, 1]) bar(rail, (height + 0.035) * K, side * (width * K + rail) / 2, (height + 0.035) * K / 2);
    bar(width * K + rail * 2, rail, 0, height * K + rail / 2);
    world.add(group);
    return group;
  }

  buildDoor({ width: door.width, height: door.height,
    position: at(door.x - door.side * 0.07, door.y, door.z), yaw: -door.side * Math.PI / 2 });
  // The light it throws: across the veranda, then on over the pavement below.
  [[door.y + 0.012, 0, door.depth], [0.02, door.depth + 0.05, 2.6]].forEach(([y, from, length], index) => {
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(door.width * (index ? 4.6 : 2.5) * K, length * K),
      new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vUv; void main() { vUv = vec2(uv.x, 1.0 - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: SPILL_FRAGMENT, uniforms: { strength: { value: index ? 0.6 : 0.8 } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      }));
    spill.rotation.set(-Math.PI / 2, 0, 0);
    const holder = new THREE.Group();
    holder.position.copy(at(door.x - door.side * (from + length / 2), y, door.z));
    holder.rotation.y = -door.side * Math.PI / 2;
    spill.material.side = THREE.DoubleSide;
    holder.add(spill);
    world.add(holder);
  });

  const place = new THREE.Group();
  place.visible = false;
  world.add(place);
  let ready = null, leopard = null, herself = null, walkers = [], mixers = [], members = [], dancers = [], company = null, shapes = null, beat = 0, dancing = false, routine = null, joined = 0, framing = 0, danced = 0, taken = 0, shotTime = 0, groundShade = null, exit = null;
  const contacts = [];
  const audio = createHomeAudio(getAudio);
  const sounds = createHomeSounds(getAudio);
  let footfalls = null, landed = false, landing = 0;
  const white = new THREE.Color(0xffffff);

  function buildFloor() {
    // Calabar's own floor: one small painted square of four tiles, repeated.
    const canvas = document.createElement('canvas'), paint = canvas.getContext('2d');
    canvas.width = canvas.height = 128;
    paint.fillStyle = '#ffffff'; paint.fillRect(0, 0, 128, 128);
    paint.fillStyle = '#000000'; paint.fillRect(64, 0, 64, 64); paint.fillRect(0, 64, 64, 64);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 16;
    map.repeat.set(70, 70);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(140 * TILE * K, 140 * TILE * K), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.copy(at(HOME.x, 0, CENTRE_Z));
    place.add(floor);
  }
  async function load() {
    buildFloor();
    exit = createExitDoor({ THREE, width: 1.9 * K, height: 2.35 * K, line: 0.02 * K, haze: HAZE / K });
    exit.door.position.copy(at(HOME.x, 0, HOME.z));
    place.add(exit.door);
    audio.load();
    chant.load(); music.load();
    const source = await loader.loadAsync('/episode-one/home-leopard.glb?v=round-v4');
    const shade = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.ShaderMaterial({
      uniforms: { haze: { value: HAZE / K } },
      vertexShader: 'varying vec2 vUv; varying float off; uniform float haze; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); off = length(p.xyz) * haze; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec2 vUv; varying float off; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.0), 0.34 * pow(max(0.0, 1.0 - d), 1.4) * exp(-off * off)); }',
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    shade.rotation.x = -Math.PI / 2;
    groundShade = shade;
    leopard = source;
    walkers = WALKERS.map((spec, index) => {
      const model = new THREE.Group(), body = cloneModel(source.scene);
      const material = new THREE.MeshBasicMaterial({ color: spec.color, toneMapped: false });
      body.traverse(node => { if (node.isMesh) { node.material = material; node.castShadow = node.receiveShadow = false; node.frustumCulled = false; } });
      model.add(body);
      const mixer = new THREE.AnimationMixer(body);
      const gaitClip = mixer.clipAction(source.animations[0]).play();
      mixer.update(index * 0.37);
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(body, true);
      const size = WALKER_HEIGHT * K / (bounds.max.y - bounds.min.y);
      body.scale.multiplyScalar(size);
      body.position.y -= bounds.min.y * size;
      // They share one walk, so the first is measured for when its feet land, and serves them all.
      if (!index) {
        const strike = createWalkFootsteps(THREE, body, mixer, () => { landed = true; });
        footfalls = (time, advance) => { landed = false; strike(gaitClip, time, advance); return landed; };
        // When in the walk a foot first lands, which her earrings keep time with.
        const { duration } = gaitClip.getClip();
        for (let i = 0; i < 96; i++) if (footfalls(duration * i / 96, duration / 96)) { landing = duration * (i + 1) / 96; break; }
      }
      const shadow = shade.clone();
      shadow.scale.set(0.75 * K, 1.25 * K, 1);
      shadow.position.y = 0.025 * K;
      model.add(shadow);
      place.add(model);
      mixers.push(mixer);
      const route = spec.route.map(corner), shoves = spec.color === YELLOW;
      const [x, z] = route[0];
      // The black ones are only shapes to her, as they were in Calabar: they pass through one another.
      if (shoves) contacts.push({ model, bodyRadius: WALKER_RADIUS * K, bodyHeight: WALKER_HEIGHT * K, state: 'walking' });
      return { x, z, route, next: 1, heading: Math.atan2(route[1][0] - x, route[1][1] - z),
        speed: STRIDE * spec.pace, pace: spec.pace, turn: spec.turn, shoves, model, gaitClip, go: 1, quick: 1, face: createHeadTurn(THREE, model, LEOPARD_SHARES), yaw: 0, pitch: 0 };
    });
  }
  // Everything worth looking at, and how much it draws each of them. `who` does not look at herself.
  let seeable = [];
  function gatherSights() {
    seeable = [];
    const add = (id, at, pull) => seeable.push({ id, at, pull });
    if (herself) add('venus', herself.face.head.getWorldPosition(new THREE.Vector3()), { venus: 0, member: 2.6 });
    dancers.forEach((dancer, index) => add(`dancer${index}`, dancer.head.getWorldPosition(new THREE.Vector3()), { venus: company?.ringed ? 4.5 : 2.4, member: 1.6 }));
    members.forEach((member, index) => add(`member${index}`, member.face.head.getWorldPosition(new THREE.Vector3()), { venus: 1, member: 1.1 }));
    walkers.forEach((walker, index) => add(`walker${index}`, walker.model.position.clone().setY(walker.model.position.y + 1.2 * K), { venus: 1.5, member: 1 }));
  }
  const sights = who => seeable.filter(({ id }) => id !== who).map(({ id, at, pull }) => ({ id, at, pull: pull[who.replace(/\d+$/, '')] }));

  // A leopard who looks about her, still or walking. Both shapes share the walk and the stillness, as their bones have the same names.
  function createLeopard(stand, { shape = leopard, color = BLACK, hoops, size = 0.34, whole = false, near = false, ...gaze }) {
    const model = new THREE.Group(), body = cloneModel(shape.scene), skin = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    // The dancers take less of the mist, so their legs read from across the floor.
    if (near) {
      skin.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix', 'fogFactor *= 0.45;\n\tgl_FragColor.rgb = mix')); };
      skin.customProgramCacheKey = () => 'home-dancer';
    }
    body.traverse(node => {
      if (!node.isMesh) return;
      node.material = /shades/i.test(node.name) ? shield() : skin;
      node.castShadow = node.receiveShadow = node.frustumCulled = false;
    });
    model.add(body);
    const mixer = new THREE.AnimationMixer(body);
    const walk = mixer.clipAction(leopard.animations[0]).play();
    mixer.update(0);
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(body, true), fit = WALKER_HEIGHT * K / (bounds.max.y - bounds.min.y);
    body.scale.multiplyScalar(fit);
    body.position.y -= bounds.min.y * fit;
    const shadow = groundShade.clone();
    shadow.scale.set(0.75 * K, 1.25 * K, 1);
    shadow.position.y = 0.025 * K;
    model.add(shadow);
    place.add(model);
    const face = createHeadTurn(THREE, model, LEOPARD_SHARES);
    model.updateMatrixWorld(true);
    // The CUPIDs' own earrings, with Venus's name on them, one to a cheek. Each lies flat against the head and goes wherever it goes.
    const jewels = hoops.map(side => {
      const hinge = new THREE.Group(), hoop = earrings.getObjectByName(whole ? 'whole' : 'light').clone();
      const swing = new THREE.Group();
      hoop.material = jewel;
      swing.add(hoop);
      hinge.position.set(side * (0.29 + size * 0.08), 0.31, -0.14).multiplyScalar(K).add(model.worldToLocal(face.head.getWorldPosition(new THREE.Vector3())));
      hinge.scale.setScalar(size * K);
      // Lifted about its top, along the cheek, with the name outward on either side.
      swing.rotation.set(0, side > 0 ? 0 : Math.PI, 0, 'ZYX');
      hinge.add(swing);
      model.add(hinge);
      hinge.updateMatrixWorld(true);
      face.head.attach(hinge);
      return { side, hoop: swing, lift: 0 };
    });
    const idle = mixer.clipAction(stand).play();
    return { model, body, mixer, walk, idle, face, gaze: createGaze(gaze), jewels };
  }
  let earrings = null;
  // What makes silver look polished where all the light is soft and white: deep darks beside the lights, a band of
  // light with a dark edge that glides over its curves as it moves, and less of the mist than anything else takes.
  // On the smooth visor the band bends with the curve; through an earring's grooves it crosses the hoop and the name.
  const SHEEN = { every: 5.5, mist: 0.55 };
  const shine = { value: 0 };
  function polish(material, { deep, over, lit, wash, wide, before }) {
    material.onBeforeCompile = shader => {
      shader.uniforms.shine = shine;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vPhase; varying vec3 vOver;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvOver = position;\nvPhase = (modelMatrix[3].x + modelMatrix[3].z) * ${(0.05 / K).toFixed(5)};`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPhase; varying vec3 vOver; uniform float shine;')
        .replace('#include <opaque_fragment>', `outgoingLight = pow(max(outgoingLight, 0.0), vec3(${deep.toFixed(2)})) * 1.12;
  float across = ${over} - (fract(shine + vPhase) * 4.0 - 2.0);
  outgoingLight *= 1.0 - 0.5 * exp(-pow((across - 0.24) / 0.14, 2.0));
  outgoingLight += (outgoingLight * ${lit.toFixed(2)} + vec3(${wash.toFixed(2)})) * exp(-pow(across / ${wide.toFixed(2)}, 2.0));
  #include <opaque_fragment>`)
        .replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix', `fogFactor *= ${SHEEN.mist.toFixed(2)};\n\tgl_FragColor.rgb = mix`));
      before?.(shader);
    };
  }
  const jewel = silver.clone();
  jewel.fog = true;
  jewel.emissive.setHex(0x1c1e22); // Darker between the lights, so its grooves show.
  jewel.roughness = 0.24;
  polish(jewel, { deep: 1.95, lit: 3.4, wash: 0.1, wide: 0.2, over: 'dot(vec2(vOver.z, vOver.y + 0.5), vec2(1.7, 1.05)) + normal.x * 0.1' });
  // Standing and turning to see, for everyone but the walkers. `steps` is how much of her is walking.
  function look(one, id, delta, steps, pace, bid = null) {
    const { model, mixer, walk, idle, face, gaze } = one;
    one.rig?.restore();
    face.restore();
    walk.setEffectiveWeight(steps).setEffectiveTimeScale(pace);
    idle.setEffectiveWeight(1 - steps);
    mixer.update(delta);
    model.updateMatrixWorld(true);
    gaze.update(delta, sights(id).map(({ id, at, pull }) => {
      const to = face.toward(at);
      return { id, pull, yaw: to.yaw, pitch: to.pitch, away: to.away / K };
    }));
    // What her manners ask of her head comes before whatever else she would look at.
    const amount = bid?.amount ?? 0, yaw = gaze.yaw + ((bid?.yaw ?? 0) - gaze.yaw) * amount, pitch = gaze.pitch + ((bid?.pitch ?? 0) - gaze.pitch) * amount;
    face.apply(yaw, pitch, -yaw * 0.1);
    if (one.rig && joined) one.rig.blend(danceAt(beat, { calm: still(), set: company.set }), ease(joined));
    // With her head turned they rest on her shoulder, and stand off a little more.
    const rest = 0.08 + Math.abs(yaw) * 0.36, lift = Math.max(rest, hoopLift((walk.time - landing) / walk.getClip().duration * 2) * steps);
    for (const ring of one.jewels) {
      ring.lift += (lift - ring.lift) * (1 - Math.exp(-delta * 18));
      ring.hoop.rotation.z = ring.side * ring.lift;
    }
  }
  async function loadEveryone() {
    const [guardSource, earringSource] = await Promise.all([loader.loadAsync('/episode-one/home-guard.glb?v=visor-v7'),
      loader.loadAsync('/episode-one/home-earring.glb?v=cupid-hoops-v1'), load()]);
    earrings = earringSource.scene;
    const still = guardSource.animations[0], own = new Set();
    leopard.scene.traverse(({ name }) => own.add(name));
    // The heights of their hips are their own.
    const stand = new THREE.AnimationClip('stand', still.duration, still.tracks.filter(({ name }) => {
      const [bone, what] = name.split('.');
      return what === 'quaternion' && own.has(bone);
    }));
    // The patrollers stand like that too when they stop for a dance.
    walkers.forEach((walker, index) => { walker.idle = mixers[index].clipAction(stand).play().setEffectiveWeight(0); });
    // Venus in the same glasses as her society, and two great earrings.
    herself = { ...createLeopard(stand, { shape: guardSource, hoops: [-1, 1], size: 0.56, whole: true, reach: 0.9, up: 0.4, down: 0.35 }), pace: 0, was: null };
    herself.walk.setEffectiveWeight(0);
    herself.mixer.update(0);
    herself.rig = createDancer(THREE, herself.model, K);
    herself.model.visible = false;
    dancers = STAGE.spots.map(([left, ahead]) => {
      const { model, face, mixer, walk, idle } = createLeopard(stand, { shape: guardSource, hoops: [], near: true });
      // Only how she stands is taken from the clip; her dancing is worked out.
      walk.stop();
      idle.setEffectiveWeight(1);
      mixer.update(0);
      const s = Math.sin(STAGE.facing), c = Math.cos(STAGE.facing);
      model.position.copy(at(STAGE.x + left * c + ahead * s, 0, STAGE.z - left * s + ahead * c));
      model.rotation.y = Math.PI - STAGE.facing;
      contacts.push({ model, bodyRadius: WALKER_RADIUS * K, bodyHeight: WALKER_HEIGHT * K, state: 'dancing' });
      return { model, head: face.head, rig: createDancer(THREE, model, K) };
    });
    company = createCompany({ stage: STAGE, stance: dancers[0].rig.stance });
    shapes = createCrowdShapes({ THREE, K, make: () => {
      const sitter = createLeopard(stand, { shape: guardSource, hoops: [] }), red = new THREE.MeshBasicMaterial({ color: 0xff0000, toneMapped: false });
      // How much of a drawing is her, how much her glasses, and how high on them.
      const glass = new THREE.MeshBasicMaterial({ toneMapped: false });
      glass.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHigh = (position.y - 0.06) / 0.3;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <opaque_fragment>', 'gl_FragColor = vec4(1.0, 1.0, clamp(vHigh, 0.0, 1.0), 1.0);');
      };
      sitter.model.removeFromParent();
      sitter.model.traverse(node => { if (node.isMesh) { if (!node.isSkinnedMesh) node.visible = false; else node.material = /shades/i.test(node.name) ? glass : red; } });
      sitter.model.position.set(0, 0, 0); sitter.model.rotation.set(0, 0, 0);
      return { model: sitter.model, done: () => { red.dispose(); glass.dispose(); }, pose: step => {
        sitter.walk.setEffectiveWeight(step === null ? 0 : 1); sitter.idle.setEffectiveWeight(step === null ? 1 : 0);
        sitter.walk.time = (step ?? 0) * sitter.walk.getClip().duration;
        sitter.mixer.update(0);
      } };
    } });
    place.add(shapes.group);
    // Each member wears one earring, smaller and of fewer pieces, and glasses.
    members = MEMBERS.map((spec, index) => {
      const made = createLeopard(stand, { shape: guardSource, color: spec.color, hoops: [index % 2 ? 1 : -1], reach: 0.9, pace: 0.7 + index * 0.06 });
      made.walk.time = index * 0.31;
      contacts.push({ model: made.model, bodyRadius: WALKER_RADIUS * K, bodyHeight: WALKER_HEIGHT * K, state: 'walking' });
      const route = spec.route.map(corner);
      return { ...made, pace: spec.pace, turn: spec.turn, speed: STRIDE * spec.pace, route };
    });
  }
  // Their mirrored glasses, in the silver of the earrings.
  let mirror = null;
  function shield() {
    if (mirror) return mirror;
    mirror = jewel.clone(); // Its own shader, by the cache key below.
    mirror.customProgramCacheKey = () => 'home-visor';
    mirror.roughness = 0.1;
    // All round them is white, which a plain mirror would only repeat. As chrome does, theirs holds a horizon:
    // pale sky deepening upward, and dark floor below. It bows across the shield and slides with the view.
    polish(mirror, { deep: 1.55, lit: 0.5, wash: 0.7, wide: 0.11, over: 'dot(reflect(-normalize(vViewPosition), normal), vec3(0.62, 0.74, 0.26))', before: shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vShield;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShield = vec2(position.x, (position.y - 0.06) / 0.3);');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vShield;')
        .replace('outgoingLight = pow(', `float above = vShield.y + 0.3 - vShield.x * vShield.x * 0.35 + normal.x * 0.35;
  float sky = mix(1.0, 0.7, smoothstep(0.0, 1.3, above)), ground = mix(0.4, 0.85, smoothstep(0.0, 0.9, -above));
  outgoingLight *= mix(ground, sky, smoothstep(-0.05, 0.05, above));
  outgoingLight = pow(`);
    } });
    return mirror;
  }
  const startLoading = () => {
    if (ready) return;
    ready = { done: false };
    loadEveryone().catch(error => console.error('Home failed to load', error)).then(() => { ready.done = true; });
  };

  let circling = 1, lastSeen = null, kept = null;
  let inside = false, crossing = null, armed = true, eye = null, hush = 1;
  const closePairs = new Set();
  const local = position => ({ x: position.x / K, z: street.entranceZ - position.z / K });
  function setInside(next) {
    inside = next;
    street.setAway(next ? { x: HOME.x, z: CENTRE_Z, reach: HOME.reach } : null);
    place.visible = next;
    if (next) gather();
    armed = false;
    getPlayer().stageCamera?.(next ? HOME_VIEW : null);
    circling = 1;
    if (!next) { music.stop(); chant.stop(); }
    lastSeen = kept = null;
    if (next) getPlayer().relocate({ x: HOME.x, z: HOME.z + ARRIVAL, heading: HOME_VIEW.yaw + PROFILE, yaw: HOME_VIEW.yaw });
    else if (!still() && getPlayer().leapFrom) getPlayer().leapFrom({ x: door.x, z: door.z, heading: -door.side * Math.PI / 2 });
    else getPlayer().relocate({ x: door.x - door.side * 2.6, z: door.z, heading: -door.side * Math.PI / 2 });
    onCross(next);
  }
  // The dancers' floor, wherever they have taken it.
  const floor = { x: STAGE.x, z: STAGE.z, room: STAGE.room };
  const manners = createManners({ patrol, stage: floor }), music = createMusic(getAudio, TEMPO), operator = createOperator(), crowd = createCrowd(), chant = createChant(getAudio);
  // Where a sound comes from, left to right, as the camera faces.
  const right = new THREE.Vector3(), toward = new THREE.Vector3();
  function sideOf(position) {
    if (!eye) return 0;
    right.setFromMatrixColumn(eye.matrixWorld, 0);
    toward.copy(position).sub(eye.position);
    return toward.dot(right) / (toward.length() || 1);
  }
  function moveMember(member, index, delta, venus, heard) {
    const { model } = member;
    model.position.copy(at(member.x, 0, member.z));
    model.rotation.y = Math.PI - member.heading;
    const pace = member.pace * Math.max(0.45, member.go) * (member.watching ? member.quick : 1);
    if (heard && member.go > 0.3 && footfalls?.(member.walk.time, delta * pace))
      sounds.paw(Math.hypot(member.x - venus.x, member.z - venus.z), sideOf(model.position));
    look(member, `member${index}`, delta, member.go, pace, member.bid);
  }
  // She goes wherever Venus is walked, in her own shape.
  function moveHerself(delta, venus) {
    if (!herself) return;
    const { model } = herself, player = getPlayer().visibleModel;
    const went = herself.was && delta ? Math.hypot(venus.x - herself.was.x, venus.z - herself.was.z) / delta : 0;
    herself.was = venus;
    herself.pace += (Math.min(went, 6) / STRIDE - herself.pace) * Math.min(1, delta * 9);
    const steps = clamp(herself.pace * 1.6, 0, 1), pace = Math.max(0.35, herself.pace);
    if (player) { model.position.copy(player.position); model.rotation.y = player.rotation.y; }
    model.visible = true;
    if (steps > 0.3 && footfalls?.(herself.walk.time, delta * pace)) sounds.paw(0.5, 0);
    look(herself, 'venus', delta, steps, pace);
  }
  // Everyone is back where she began each time Venus comes home.
  function gather() {
    for (const member of members) member.gaze.reset();
    beat = joined = framing = taken = shotTime = danced = 0;
    crowd.reset();
    for (const one of [...walkers, ...members]) Object.assign(one, { watching: null, go: 1, quick: 1, linger: 0, turning: false });
    dancing = false;
    routine = null;
    company?.reset();
    Object.assign(floor, { x: STAGE.x, z: STAGE.z, room: STAGE.room });
    manners.reset(members);
    if (herself) { herself.pace = 0; herself.was = null; herself.gaze.reset(); herself.model.visible = false; }
    for (const walker of [...walkers, ...members]) {
      const [first, second] = walker.route;
      Object.assign(walker, { x: first[0], z: first[1], next: 1, heading: Math.atan2(second[0] - first[0], second[1] - first[1]) });
      for (let i = 0; i < LEAD * 20; i++) patrol(walker, 1 / 20, [STAGE]);
    }
  }
  function moveDancers(delta, venus) {
    if (!dancers.length) return;
    beat += delta * TEMPO / 60;
    company.update(beat, delta, venus, { calm: still(), wide: dancing });
    Object.assign(floor, company.floor);
    let nearest = dancers[0], away = Infinity;
    company.dancers.forEach(({ x, z, heading, pose }, n) => {
      const dancer = dancers[n], off = Math.hypot(x - venus.x, z - venus.z);
      dancer.model.position.copy(at(x, 0, z));
      dancer.model.rotation.y = Math.PI - heading;
      dancer.rig.pose(pose);
      if (off < away) { away = off; nearest = dancer; }
    });
    music.update(beat, company.ringed ? 0 : Math.hypot(venus.x - STAGE.x, venus.z - STAGE.z), company.ringed ? 0 : sideOf(nearest.model.position));
  }
  /** Whether she is near enough to dance with them. */
  const canDance = () => Boolean(inside && !crossing && herself?.rig && lastSeen && Math.hypot(lastSeen.x - company.centre.x, lastSeen.z - company.centre.z) < 5 &&
    (company.ringed || (still() && Math.hypot(lastSeen.x - STAGE.x, lastSeen.z - STAGE.z) < 4.2)));
  // While they ring her, the camera comes in behind her shoulder and goes slowly round inside the ring.
  function takeCamera(player, moving, delta) {
    if (moving || !canDance()) dancing = false;
    company?.set.pick(dancing ? routine : null, beat); // Without her they dance as they like.
    joined = clamp(joined + (dancing ? 1 : -1) * delta * 2, 0, 1);
    const held = Boolean(company?.ringed) && !still();
    taken = clamp(taken + (held ? 0.55 : -0.8) * delta, 0, 1);
    framing += ((dancing ? 1 : 0) - framing) * (1 - Math.exp(-delta * 1.6));
    shotTime = taken ? shotTime + delta : 0;
    const shot = shotAt(shotTime, framing);
    if (taken) {
      // It moves with her once she dances. Until then it only feels what the others are dancing.
      const carried = operator.update(beat, danceAt(beat, { set: company.set }), 0.45 + 0.55 * ease(framing), delta);
      const way = Math.PI - player.visibleModel.rotation.y, s = Math.sin(way), c = Math.cos(way), { aside, ahead } = carried;
      Object.assign(shot, carried, { x: -c * aside + s * ahead, z: s * aside + c * ahead });
    } else operator.reset();
    player.stageShot?.(taken ? shot : null, ease(taken));
    return held ? shot.turn : 0;
  }
  // Once she has danced a little, word gets round: everyone walking about takes the front row and the rest come out of the mist.
  const facing = new THREE.Vector3();
  function moveCrowd(delta, venus) {
    danced = dancing ? danced + delta : 0;
    if (danced > 0.25 && !crowd.open) {
      crowd.start(company.centre);
      frontRow([...walkers, ...members], crowd.centre);
    } else if (!dancing && crowd.open) {
      crowd.stop();
      for (const member of members) member.watching = null;
      // They go back to their rounds one after another.
      for (const walker of walkers) Object.assign(walker, { watching: null, linger: 0.3 + Math.random() * 2.7, turning: true });
    }
    eye?.getWorldDirection(facing);
    crowd.update(delta, venus, eye && local(eye.position), eye && Math.atan2(facing.x, -facing.z), [...walkers, ...members]);
    chant.update(crowd.watchers.length / CROWD.count, crowd.open);
  }
  // Whoever is in the middle of looking about or greeting finishes that first.
  const atDance = member => member.watching && !manners.act?.who.includes(member);
  // A patroller's head stays as she walks; while she stands at a dance it follows Venus and nods to the drum.
  const venusHead = new THREE.Vector3();
  function poseWalker(walker, index, delta, advance) {
    const { face, go } = walker, stands = walker.idle ? 1 - go : 0;
    face.restore();
    walker.gaitClip.setEffectiveWeight(1 - stands);
    walker.idle?.setEffectiveWeight(stands);
    mixers[index].update(advance);
    let yaw = 0, pitch = 0;
    if (walker.watching && herself) {
      walker.model.updateMatrixWorld(true);
      const to = face.toward(herself.face.head.getWorldPosition(venusHead));
      yaw = clamp(to.yaw, -0.7, 0.7) * stands;
      pitch = (clamp(to.pitch, -0.3, 0.3) + (still() ? 0 : 0.07 * Math.cos((beat + index * 0.03) * Math.PI * 2))) * stands;
    }
    const t = 1 - Math.exp(-delta * 7);
    walker.yaw += (yaw - walker.yaw) * t;
    walker.pitch += (pitch - walker.pitch) * t;
    if (Math.abs(walker.yaw) + Math.abs(walker.pitch) > 0.002) face.apply(walker.yaw, walker.pitch, -walker.yaw * 0.1);
  }
  function moveWalkers(delta, venus) {
    const near = new Set();
    moveDancers(delta, venus);
    gatherSights();
    moveHerself(delta, venus);
    const heard = nearestFew([...walkers, ...members].map(walker => Math.hypot(walker.x - venus.x, walker.z - venus.z)));
    moveCrowd(delta, venus);
    const here = members.filter(atDance);
    for (const member of here) {
      if (member.bid) member.bid = member.bid.amount > 0.01 ? { ...member.bid, amount: member.bid.amount * Math.exp(-delta * 5) } : null;
      takePlace(member, delta, crowd.centre, [floor]);
    }
    manners.update(members.filter(member => !here.includes(member)), delta, venus, eye && local(eye.position));
    // Calabar's leopards yield to nobody who walks, but go round a member who has stopped.
    const stopped = [floor, ...members.filter(member => member.go < 0.3)];
    walkers.forEach((walker, index) => {
      if (walker.watching) takePlace(walker, delta, crowd.centre, [floor]);
      else if (walker.go < 1 || walker.linger > 0 || walker.turning) walkOn(walker, delta, stopped);
      else stride(walker, delta, stopped);
      const shove = shoulder(walker, venus);
      if (shove) getPlayer().shove?.(shove.x, shove.z);
      walker.model.position.copy(at(walker.x, 0, walker.z));
      walker.model.rotation.y = Math.PI - walker.heading;
      const advance = delta * walker.pace * walker.quick * Math.max(0.45, walker.go);
      if (heard.has(index) && walker.go > 0.3 && footfalls?.(walker.gaitClip.time, advance))
        sounds.paw(Math.hypot(walker.x - venus.x, walker.z - venus.z), sideOf(walker.model.position));
      poseWalker(walker, index, delta, advance);
      for (let other = 0; other < index; other++) {
        const gap = Math.hypot(walkers[other].x - walker.x, walkers[other].z - walker.z);
        if (gap > CLOSE) continue;
        const pair = `${other}:${index}`;
        near.add(pair);
        // Side by side in the front row they only stand.
        if (!closePairs.has(pair) && walker.go === 1 && walkers[other].go === 1 && !walker.watching) audio.pass(Math.hypot(walker.x - venus.x, walker.z - venus.z), sideOf(walker.model.position));
      }
    });
    members.forEach((member, index) => moveMember(member, index, delta, venus, heard.has(walkers.length + index)));
    closePairs.clear();
    for (const pair of near) closePairs.add(pair);
  }

  // What she wears is drawn in different ways, so each keeps its own black.
  const shades = new Map();
  const shade = node => {
    const kind = node.isInstancedMesh ? 'instanced' : node.isSkinnedMesh ? 'skinned' : 'plain';
    if (!shades.has(kind)) shades.set(kind, new THREE.MeshBasicMaterial({ color: BLACK, side: THREE.DoubleSide, toneMapped: false }));
    return shades.get(kind);
  };
  const hidden = [];
  const haze = new THREE.FogExp2(0xffffff, HAZE / K);
  const clearHaze = (camera, venus) => Math.min(HAZE, CLEAR_VIEW / Math.max(1, camera.position.distanceTo(venus.position) / K)) / K;
  return {
    get inside() { return inside; },
    get crossing() { return crossing !== null; },
    door, walkers: contacts,
    get members() { return members; },
    get dancers() { return dancers; },
    get company() { return company; },
    get crowd() { return crowd; },
    get chant() { return chant; },
    get canDance() { return canDance(); },
    get dancing() { return dancing; },
    /** Venus joins the dance, or leaves it. */
    dance(on = !dancing) { dancing = on && canDance(); return dancing; },
    /** The styles there are, which of them is being danced, and a way to choose one, which also has Venus join in. */
    styles: STYLES,
    get style() { return company ? company.set.at(beat).style : 0; },
    /** The moves she picked, in order, or null while every style is danced in its turn. */
    get routine() { return routine; },
    danceStyle(style) {
      if (!STYLES[style] || !canDance()) return false;
      dancing = true;
      routine = [style];
      company.set.pick(routine, beat, style);
      return true;
    },
    /** Adds a move to her routine and goes into it, or takes it out again. */
    danceMove(style) {
      if (!STYLES[style] || !canDance()) return false;
      const out = dancing && routine?.includes(style);
      routine = out ? routine.filter(move => move !== style) : routine?.includes(style) ? routine : [...routine ?? [], style];
      if (!routine.length) routine = null;
      dancing = true;
      company.set.pick(routine, beat, out ? undefined : style);
      return true;
    },
    /** Every style in its turn, as the dancers do by themselves. */
    danceAll() {
      if (!canDance()) return false;
      dancing = true;
      routine = null;
      company.set.pick(null, beat);
      return true;
    },
    /** What a member is doing besides walking, if anything. */
    get act() { return manners.act; },
    /** Venus as she is at home. */
    get herself() { return herself; },
    /** How much of the street is still heard: it is breathed in at the door and let go again after. */
    get streetLevel() { return hush; },
    /** Takes her straight back to the street from anywhere at home. */
    leave() {
      if (!inside || crossing) return false;
      crossing = { time: 0, to: false };
      return true;
    },
    /** Runs every frame of play, on the street and at home. */
    update(delta) {
      const player = getPlayer(), model = player?.visibleModel, step = Math.min(delta, 0.1);
      const venus = model ? local(model.position) : null;
      let near = inside ? 1 : 0;
      if (venus && inside) {
        moveWalkers(step, venus);
        shine.value = (shine.value + step / SHEEN.every) % 1;
        const moving = lastSeen !== null && Math.hypot(venus.x - lastSeen.x, venus.z - lastSeen.z) > 0.05 * step;
        lastSeen = venus;
        const back = holdNear(kept ?? venus, venus);
        if (back) player.shove?.(back.x, back.z);
        kept = back ? { x: venus.x + back.x, z: venus.z + back.z } : venus;
        circling = circleSpeed(circling, moving, step);
        const turn = takeCamera(player, moving, step);
        if (!still() && !moving) player.driftCamera?.((turn || CIRCLE) * circling * step, turn ? 2 : HANDS_OFF);
        const away = Math.abs(venus.z - HOME.z), toward = Math.cos(Math.PI - model.rotation.y) * Math.sign(HOME.z - venus.z || 1);
        if (away > 1.3) armed = true;
        if (armed && !crossing && entersDoor({ away, aside: venus.x - HOME.x, facing: toward, width: exit ? exit.width / K : door.width })) crossing = { time: 0, to: false };
      } else if (venus) {
        const out = (door.x - venus.x) * door.side, aside = venus.z - door.z, distance = Math.hypot(out, aside);
        if (distance < NEAR_DOOR) { startLoading(); sounds.prepare(); }
        near = 0.16 * clamp(1 - distance / 7, 0, 1);
        if (distance > 1.5) armed = true;
        const facing = Math.sin(Math.PI - model.rotation.y) * door.side;
        if (armed && !crossing && canEnter() &&
            entersDoor({ away: out, aside, facing, width: door.width, foot: player.footHeight - door.y })) crossing = { time: 0, to: true };
      }
      audio.update(near, inside);
      if (!crossing) { hush = 1; return; }
      if (!crossing.heard) { crossing.heard = true; sounds.cross(crossing.to ? 'draw' : 'pull'); }
      // White fills the screen, the places change behind it, and it clears.
      if (!crossing.time) onVeil(true);
      crossing.time += step;
      if (!crossing.swapped) {
        veil.style.opacity = ease(clamp(crossing.time / 0.45, 0, 1));
        if (crossing.to) hush = 1 - ease(clamp(crossing.time / 0.5, 0, 1));
        if (crossing.time >= 0.5 && (!crossing.to || ready?.done || crossing.time > 4)) {
          setInside(crossing.to);
          if (!crossing.to) sounds.leave();
          sounds.cross(crossing.to ? 'bloom' : 'drop');
          crossing.swapped = true;
          crossing.time = 0;
        }
      } else {
        // On the way out it clears quickly, for her leap, and nothing else is shown until she has landed.
        const leaping = !crossing.to && player.leaping;
        crossing.quick ||= leaping;
        veil.style.opacity = 1 - ease(clamp((crossing.time - (crossing.quick ? 0.15 : 0.12)) / (crossing.quick ? 0.35 : 0.9), 0, 1));
        if (!crossing.to) hush = ease(clamp(crossing.time, 0, 1));
        if (crossing.time > 1.05 && !leaping) { crossing = null; veil.style.opacity = 0; onVeil(false); }
      }
    },
    /** Draws home in place of the street. Everything left on the street is skipped. */
    render(renderer, camera) {
      eye = camera;
      if (shapes) {
        shapes.draw(renderer);
        shapes.show(crowd.watchers, { place: (x, z) => at(x, 0, z), camera, beat, shine: shine.value, still: still() });
      }
      const fog = scene.fog, background = scene.background;
      for (const child of world.children) {
        if (child === place || !child.visible || child.position.x > HOME.x * K / 2 ||
            (!child.position.x && !child.position.z)) continue;
        child.visible = false;
        hidden.push(child);
      }
      // Only the leopard is seen here. Should she still be loading, Venus stands in as a plain black shape.
      const seen = getPlayer()?.visibleModel, restore = herself ? () => {} : silhouette(seen, shade);
      if (seen && herself) seen.visible = false;
      scene.background = white;
      haze.density = (seen ? clearHaze(camera, seen) : HAZE / K) * (kept ? 1 + (ROAM.mist - 1) * edgeNear(kept) : 1);
      scene.fog = haze;
      try { renderer.render(scene, camera); } finally {
        if (seen) seen.visible = true;
        restore();
        scene.background = background;
        scene.fog = fog;
        for (const child of hidden) child.visible = true;
        hidden.length = 0;
      }
    },
    stopAudio: () => { audio.stop(0.1); chant.stop(0.1); music.stop(0.1); },
  };
}
