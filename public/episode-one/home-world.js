// Home: the white world behind one door on Igùn Street. An endless black-and-white floor,
// fog instead of walls, and the society's four-legged walkers, brought over from Calabar.
//
// Home sits in the same space as the street, far beyond its compound walls, so Venus keeps
// her movement, clothes and camera. Only one of the two places is ever drawn.
import { createHomeSounds, nearestFew, stepLevel } from './home-sounds.js?v=soft-paws-v1';
import { createWalkFootsteps } from './walk-footsteps.js?v=vehicle-damage-v1';
import { createBangles } from './bangles.js?v=blue-signs-v1';
import { PLACES, aboard, boarding, createClimber, onGiant, updateClimber } from './home-climbers.js?v=living-gaze-v1';
import { createVenusClimb } from './venus-climb.js?v=living-gaze-v1';
import { createGaze, createHeadTurn } from './home-gaze.js?v=living-gaze-v1';
import { BOW_SLOPE, GIANT_SCALE, bowDip, createGiant, landings } from './home-giant.js?v=living-gaze-v1';

export const HOME = { x: 600, z: 0, reach: 24 };
const CENTRE_Z = HOME.z + 9;
const TILE = 0.93;
// Calabar's own white haze, which thickens with the square of distance, for each street metre.
const HAZE = 0.018 / 0.15;
// Its camera too: off the grid of the floor, low, and circling once a minute. It stands only a little
// further back than on the street, so Venus looks the size she is.
export const HOME_VIEW = { yaw: Math.atan2(18, 43), elevation: 0.12, distance: 4.3, lift: 0.5 };
export const RIDING_DISTANCE = 7; // Far enough back, once she is on the giant, to take in everyone aboard.
const CLEAR_VIEW = 0.6; // The most haze there may be between the camera and Venus, as the haze thickens: it thins as she zooms out.
const HANDS_OFF = 5; // Seconds after the player last moved the view before it circles again.
const CIRCLE = Math.PI * 2 / 60;
/** How fast the view circles: easing in while she stands, and giving way as soon as she walks. */
export const circleSpeed = (now, moving, delta) => now + ((moving ? 0 : 1) - now) * (1 - Math.exp(-delta * (moving ? 6 : 0.9)));
const NEAR_DOOR = 18; // Metres from the door at which home starts to load.
// Calabar's own patrol routes, in its units; one unit is 15 cm here.
const UNIT = 0.15;
const BLACK = 0x000000, YELLOW = 0xffff00;
export const WALKERS = [
  { color: BLACK, pace: 0.85, turn: 6, route: [[-70, -62], [70, -62], [70, 14], [-70, 14]] },
  { color: BLACK, pace: 0.95, turn: 5.5, route: [[-78, -28], [-35, -64], [35, -64], [78, -28], [35, 18], [-35, 18]] },
  { color: BLACK, pace: 1.05, turn: 7, route: [[-76, -54], [-8, 24], [76, -54], [18, -68]] },
  { color: BLACK, pace: 0.88, turn: 6, route: [[64, -68], [80, 2], [18, 30], [-62, 2], [-50, -60]] },
  { color: YELLOW, pace: 0.98, turn: 6.5, route: [[-42, -44], [0, -18], [42, -44], [0, -70]] },
  { color: YELLOW, pace: 0.9, turn: 6, route: [[-82, -12], [-52, -66], [6, -54], [-12, -8]] },
  { color: YELLOW, pace: 1.08, turn: 6.25, route: [[82, -12], [52, -66], [-6, -54], [12, -8]] },
];
// The other society members, talking in a loose ring a short walk from the door: [x, z] from its middle,
// how far each looks away from that middle, and how fast she idles.
const GATHERING = { x: HOME.x + 4.9, z: CENTRE_Z + 0.4 };
export const MEMBERS = [
  { spot: [-1.25, -0.35], glance: 0.25, pace: 0.92 },
  { spot: [0.25, -1.2], glance: -0.3, pace: 1.06 },
  { spot: [1.3, 0.3], glance: 0.2, pace: 0.86 },
  { spot: [-0.2, 1.2], glance: -0.15, pace: 1 },
].map(({ spot: [x, z], ...rest }) => ({ ...rest, x: GATHERING.x + x, z: GATHERING.z + z, heading: Math.atan2(-x, -z) + rest.glance }));
const WALK_PACE = 1.17; // How fast her feet pass beneath her, in the units of her own model.
const WALKER_HEIGHT = 1.9, WALKER_RADIUS = 0.72;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);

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
    if (node.isMesh && /glasses/i.test(`${node.name} ${node.parent?.name}`)) { // Nobody wears them at home.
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

/** A member turns to Venus when she comes near, in small steps, and back to the others when she goes. */
export function turnMember(member, delta, venus) {
  const near = venus ? Math.hypot(venus.x - member.x, venus.z - member.z) : Infinity;
  member.greeting = Boolean(member.noticed) || near < (member.greeting ? 6 : 4.8);
  const want = member.greeting ? Math.atan2(venus.x - member.x, venus.z - member.z) : member.rest;
  const turn = Math.atan2(Math.sin(want - member.heading), Math.cos(want - member.heading));
  // She shifts her feet only for a real turn, and stops once she faces the right way.
  if (Math.abs(turn) > 0.35) member.turning = true;
  else if (Math.abs(turn) < 0.04) member.turning = false;
  if (member.turning) member.heading += clamp(turn * 2.2, -1.5, 1.5) * delta;
  member.steps += ((member.turning ? 0.45 : 0) - member.steps) * Math.min(1, delta * 6);
  return member;
}

/** One walker's stroll for a frame. Positions are in street metres; `venus` may be null, and `standing` is whoever to go round. */
export function strollWalker(walker, delta, walkers, venus, standing = []) {
  const target = walker.route[walker.next];
  let dx = target[0] - walker.x, dz = target[1] - walker.z;
  const away = Math.hypot(dx, dz);
  walker.trek = (walker.trek || 0) + delta;
  // Someone may be standing on a corner of the route, so no corner is waited for forever.
  if (away < 0.5 || walker.trek > 25) { walker.next = (walker.next + 1) % walker.route.length; walker.trek = 0; }
  walker.rested = Math.max(0, walker.rested - delta);
  let heading = Math.atan2(dx, dz), speed = walker.speed;
  const near = venus ? Math.hypot(venus.x - walker.x, venus.z - walker.z) : Infinity;
  // They stop and look at her for a while, then wander on around her.
  // Never in front of the camera, though: there they just walk on.
  const inTheWay = standing.some(place => place.view && Math.hypot(place.x - walker.x, place.z - walker.z) < place.room);
  if (near < 3 && !walker.rested && !inTheWay) {
    walker.watched += delta;
    heading = Math.atan2(venus.x - walker.x, venus.z - walker.z);
    speed = 0;
    if (walker.watched > 5) { walker.watched = 0; walker.rested = 9; }
  } else if (near > 4) walker.watched = 0;
  const turn = Math.atan2(Math.sin(heading - walker.heading), Math.cos(heading - walker.heading));
  const most = (speed ? walker.turn * 0.45 : 1.8) * delta;
  walker.heading += clamp(turn, -most, most);
  walker.gait += ((speed ? 1 : 0) - walker.gait) * Math.min(1, delta * 6);
  if (!speed) return walker;
  dx = Math.sin(walker.heading) * speed;
  dz = Math.cos(walker.heading) * speed;
  const avoid = (x, z, room) => {
    const ox = walker.x - x, oz = walker.z - z, gap = Math.hypot(ox, oz);
    if (gap >= room || gap < 1e-4) return;
    const push = (room - gap) / room * 5;
    dx += ox / gap * push; dz += oz / gap * push;
  };
  for (const other of walkers) if (other !== walker) avoid(other.x, other.z, 3.2);
  for (const person of standing) avoid(person.x, person.z, person.room ?? 2.2);
  if (venus) avoid(venus.x, venus.z, 2.2);
  walker.x += dx * delta;
  walker.z += dz * delta;
  return walker;
}

// Home's checkerboard, its lines bent into slow waves as if the floor were rolling. Only the pattern
// bends: the ground stays level underfoot. `cell` counts squares. Averaged over each pixel's own
// footprint, so the squares stay clean into the distance.
const CHECKER = `
vec2 rolling(vec2 c) {
  return c + vec2(0.68 * sin(c.y * 0.82) + 0.34 * sin(c.x * 0.45 + c.y * 0.37 + 1.3),
                  0.68 * sin(c.x * 0.71 + 0.9) + 0.34 * sin(c.y * 0.49 - c.x * 0.33));
}
float checker(vec2 cell) {
  vec2 w = max(fwidth(cell), 0.0001);
  vec2 wave = 2.0 * (abs(fract((cell - 0.5 * w) * 0.5) - 0.5) - abs(fract((cell + 0.5 * w) * 0.5) - 0.5)) / w;
  return 0.5 - 0.5 * wave.x * wave.y;
}`;

// What shows through a doorway is worked out per pixel from the eye: the floor of the other
// place, at its true perspective. It costs one rectangle, not a second world.
const DOORWAY_VERTEX = `varying vec3 at; varying vec2 vUv;
void main() { vec4 p = modelMatrix * vec4(position, 1.0); at = p.xyz; vUv = uv; gl_Position = projectionMatrix * viewMatrix * p; }`;
const DOORWAY_FRAGMENT = `varying vec3 at; varying vec2 vUv;
uniform vec3 origin; uniform vec3 into; uniform float tile; uniform float night; uniform float haze;${CHECKER}
void main() {
  vec3 ray = normalize(at - cameraPosition);
  vec3 color = mix(vec3(1.0), vec3(0.012, 0.014, 0.03), night);
  if (ray.y < -0.0005) {
    float t = (origin.y - at.y) / ray.y;
    vec2 cell = (at.xz + ray.xz * t - origin.xz) / tile;
    float check = checker(night > 0.5 ? cell : rolling(cell)); // The street's own slabs are straight.
    float fog = mix(1.0 - exp(-t * t * haze * haze), 1.0 - exp(-t / (tile * 7.0)), night);
    vec3 floorColor = mix(vec3(check), mix(vec3(0.02), vec3(0.3, 0.2, 0.11), check), night);
    color = mix(floorColor, color, fog);
  }
  // The street's lamps, far off down the road.
  vec2 look = vec2(atan(dot(ray, vec3(-into.z, 0.0, into.x)), abs(dot(ray, into))), ray.y);
  float lamps = 0.0;
  for (int i = 0; i < 5; i++) {
    float n = float(i) - 2.0;
    vec2 d = look - vec2(n * 0.19 + n * n * 0.02, 0.05 + abs(n) * 0.035);
    lamps += exp(-dot(d, d) * 2600.0) + 0.22 * exp(-dot(d, d) * 160.0);
  }
  color += vec3(1.0, 0.68, 0.34) * lamps * night;
  // Seen from inside, the dark doorway sinks into home's haze too, but less, so the way out can be found.
  float off = distance(at, cameraPosition) * haze * 0.55;
  gl_FragColor = vec4(mix(color, vec3(1.0), (1.0 - exp(-off * off)) * night), 1.0);
}`;
const SPILL_FRAGMENT = `varying vec2 vUv; uniform float strength;
void main() {
  float out_ = vUv.y, half_ = 0.2 + out_ * 0.24, edge = 0.03 + out_ * 0.12;
  float beam = 1.0 - smoothstep(half_ - edge, half_ + edge, abs(vUv.x - 0.5));
  gl_FragColor = vec4(vec3(1.0, 0.985, 0.96) * beam * pow(1.0 - out_, 1.6) * strength, 1.0);
}`;

/** The sound of home: its open-air bed, and a low rumble when two walkers pass close. */
function createHomeAudio(getAudio) {
  let files = null, buffers = null, bed = null, next = 0;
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
    bed = null;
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
    pass(distance, side) {
      const { context, output, level, enabled } = getAudio();
      if (!enabled || !buffers?.ready || !bed || context.state !== 'running') return;
      const source = context.createBufferSource(), gain = context.createGain(), pan = context.createStereoPanner?.();
      source.buffer = buffers.turn;
      gain.gain.value = level * 0.16 / (1 + (distance / 6) ** 2);
      source.connect(gain);
      if (pan) { pan.pan.value = clamp(side, -0.7, 0.7); gain.connect(pan).connect(output); }
      else gain.connect(output);
      source.start();
      voices.add(source);
      source.onended = () => { voices.delete(source); gain.disconnect(); pan?.disconnect(); };
    },
  };
}

export function createHomeWorld({
  THREE, loader, cloneModel, scene, world, street, groundLevel, envMap, veil, getAudio,
  getPlayer, still = () => false, canEnter = () => true, onCross = () => {}, onVeil = () => {}, onHeel = () => {},
}) {
  const K = street.scale, door = street.homeDoor;
  if (!door) return null;
  const at = (x, y, z) => new THREE.Vector3(x * K, groundLevel + y * K, (street.entranceZ - z) * K);
  const silver = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, emissive: 0x6c7078, metalness: 1, roughness: 0.3, envMap, envMapIntensity: 1.3, fog: false });

  // Local +z faces out of the doorway, towards whoever is about to walk in.
  function buildDoor({ width, height, night, position, yaw }) {
    const group = new THREE.Group();
    group.position.copy(position);
    group.rotation.y = yaw;
    const material = new THREE.ShaderMaterial({
      vertexShader: DOORWAY_VERTEX, fragmentShader: DOORWAY_FRAGMENT,
      // The street's is set in a wall, so from behind it must never hide the street from the camera.
      side: night ? THREE.DoubleSide : THREE.FrontSide,
      uniforms: { origin: { value: position.clone() }, into: { value: new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)) }, tile: { value: TILE * K }, haze: { value: HAZE / K }, night: { value: night ? 1 : 0 } },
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
  let ready = null, walkers = [], mixers = [], members = [], giant = null, groundShade = null;
  const contacts = [];
  const audio = createHomeAudio(getAudio);
  const sounds = createHomeSounds(getAudio);
  let footfalls = null, landed = false;
  const white = new THREE.Color(0xffffff);

  function buildFloor() {
    const material = new THREE.MeshBasicMaterial({ toneMapped: false });
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 cell;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\ncell = position.xy / ${(TILE * K).toFixed(4)};`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 cell;${CHECKER}`)
        .replace('#include <map_fragment>', 'diffuseColor.rgb = vec3(checker(rolling(cell)));');
    };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(140 * TILE * K, 140 * TILE * K), material);
    floor.rotation.x = -Math.PI / 2;
    floor.position.copy(at(HOME.x, 0, CENTRE_Z));
    place.add(floor);
  }
  async function load() {
    buildFloor();
    place.add(buildDoor({ width: door.width, height: door.height, night: true, position: at(HOME.x, 0, HOME.z), yaw: Math.PI }));
    audio.load();
    const source = await loader.loadAsync('/episode-one/home-leopard.glb');
    const shade = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.ShaderMaterial({
      uniforms: { haze: { value: HAZE / K } },
      vertexShader: 'varying vec2 vUv; varying float off; uniform float haze; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); off = length(p.xyz) * haze; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec2 vUv; varying float off; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.0), 0.34 * pow(max(0.0, 1.0 - d), 1.4) * exp(-off * off)); }',
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    shade.rotation.x = -Math.PI / 2;
    groundShade = shade;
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
        footfalls(0, 1e-6);
      }
      const shadow = shade.clone();
      shadow.scale.set(0.75 * K, 1.25 * K, 1);
      shadow.position.y = 0.025 * K;
      model.add(shadow);
      place.add(model);
      mixers.push(mixer);
      // Calabar's z runs the other way from the street's.
      const route = spec.route.map(([x, z]) => [HOME.x + x * UNIT, CENTRE_Z + 1 - (z + 20) * UNIT]);
      const [x, z] = route[0];
      contacts.push({ model, bodyRadius: WALKER_RADIUS * K, bodyHeight: WALKER_HEIGHT * K, state: 'walking' });
      return { x, z, route, next: 1, heading: Math.atan2(route[1][0] - x, route[1][1] - z),
        speed: 12 * UNIT * spec.pace, pace: spec.pace, turn: spec.turn, gait: 1, watched: 0, rested: 0, model, gaitClip };
    });
  }
  async function loadGiant() {
    const source = await loader.loadAsync('/episode-one/home-giant.glb?v=living-gaze-v1');
    const model = new THREE.Group(), body = source.scene;
    let spine = null;
    body.traverse(node => {
      if (node.isMesh) { node.material = shade(node); node.castShadow = node.receiveShadow = false; node.frustumCulled = false; }
      if (/^spine_?02\.?x$/i.test(node.name)) spine = node;
    });
    body.scale.multiplyScalar(GIANT_SCALE * K);
    model.add(body);
    const mixer = new THREE.AnimationMixer(body), clip = name => mixer.clipAction(source.animations.find(one => one.name === name)).play();
    const ride = clip('ride'), stand = clip('stand'), bow = clip('bow'), spot = new THREE.Vector3();
    const spineHeight = () => { model.updateWorldMatrix(true, true); return (spine.getWorldPosition(spot).y - model.position.y) / K; };
    ride.setEffectiveWeight(0);
    bow.setEffectiveWeight(0);
    mixer.update(0);
    const rest = spine ? spineHeight() : 0;
    const shadow = groundShade.clone();
    shadow.scale.set(2 * K, 5 * K, 1);
    shadow.position.y = 0.025 * K;
    model.add(shadow);
    place.add(model);
    const mind = createGiant({ cycle: ride.getClip().duration });
    const joint = name => { let found = null; body.traverse(node => { if (node.name.replace(/[^a-z0-9]/gi, '') === name) found ??= node; }); return found; };
    // Her joints lie side by side, so her earring is carried round with her head.
    const head = joint('headx'), turned = [head, joint('earl001')].filter(Boolean).map(node => ({ node, position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), on: false }));
    giant = { mind, model, mixer, ride, stand, bow, head, turned, gaze: createGaze({ reach: 0.75, up: 0.25, down: 0.5, pace: 0.5 }), walking: 1, bob: spine ? () => spineHeight() - rest : () => 0 };
    if (inside) street.setAway(around());
  }
  const climbingHer = player => player?.ride === giant?.mind || player?.climbingOn === giant?.mind;
  function moveGiant(delta, venus) {
    const { mind, model, mixer, ride, stand, bow } = giant, cycle = ride.getClip().duration, before = ride.time / cycle;
    mind.passengers = members.flatMap(({ her }) => her && (aboard(her) ? [her] : her.climb ? [{ u: her.side * 0.56, w: her.w }] : []));
    mind.update(delta, venus, climbingHer(getPlayer()), members.some(({ her }) => her && boarding(her)), getPlayer()?.climbingOn === mind);
    model.position.copy(at(mind.x, 0, mind.z));
    model.rotation.y = Math.PI - mind.heading;
    // Her steps follow the ground really covered, so no foot slides.
    giant.walking += ((mind.gait > 0.12 ? 1 : 0) - giant.walking) * Math.min(1, delta * 3);
    for (const part of giant.turned) if (part.on) { part.node.position.copy(part.position); part.node.quaternion.copy(part.quaternion); part.on = false; }
    ride.setEffectiveWeight(giant.walking * (1 - mind.bow)).setEffectiveTimeScale(mind.gait);
    stand.setEffectiveWeight((1 - giant.walking) * (1 - mind.bow));
    bow.setEffectiveWeight(mind.bow);
    mixer.update(delta);
    mind.bob = giant.bob() + mind.bow * bowDip(0.18); // Measured in the small of her back.
    turnGiantsHead(delta);
    if (giant.walking < 0.5) return;
    for (let n = landings(before, before + delta * mind.gait / cycle); n > 0; n--) onHeel(0.45 * stepLevel(mind.gap(venus.x, venus.z)));
  }
  // Her face comes round to whoever she is waiting for, and down towards them.
  const pivot = new THREE.Vector3(), turnBy = new THREE.Quaternion(), tiltBy = new THREE.Quaternion(), spotAt = new THREE.Vector3();
  function turnGiantsHead(delta) {
    const { model, head, turned, gaze, mind } = giant;
    if (!head) return;
    model.updateWorldMatrix(true, true);
    const eye = head.getWorldPosition(new THREE.Vector3()).add(spotAt.set(0, 0.9 * K, 0));
    model.worldToLocal(eye);
    gaze.update(delta, sights('giant').map(({ id, at, pull }) => {
      const { x, y, z } = model.worldToLocal(spotAt.copy(at)).sub(eye);
      return { id, pull, yaw: Math.atan2(x, z), pitch: Math.atan2(-y, Math.hypot(x, z)), away: Math.hypot(x, y, z) / K };
    }), still() ? 0.5 : 1);
    pivot.copy(head.position);
    turnBy.setFromAxisAngle(spotAt.set(0, 1, 0), gaze.yaw).multiply(tiltBy.setFromAxisAngle(spotAt.set(1, 0, 0), gaze.pitch * (0.55 + 0.45 * mind.bow)));
    turnBy.multiply(tiltBy.setFromAxisAngle(spotAt.set(0, 0, 1), -gaze.yaw * 0.16));
    for (const part of turned) {
      part.position.copy(part.node.position); part.quaternion.copy(part.node.quaternion); part.on = true;
      part.node.position.sub(pivot).applyQuaternion(turnBy).add(pivot);
      part.node.quaternion.premultiply(turnBy);
    }
  }
  // Everything worth looking at, and how much it draws each of them. `who` does not look at herself.
  let seeable = [], venusHead = null;
  function gatherSights() {
    seeable = [];
    const add = (id, at, pull) => seeable.push({ id, at, pull });
    const player = getPlayer()?.visibleModel;
    if (player) add('venus', venusHead ? venusHead.getWorldPosition(new THREE.Vector3()) : player.position.clone().setY(player.position.y + 1.9 * K), { venus: 0, giant: 5, member: 2.6 });
    if (giant?.head) add('giant', giant.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.7 * K, 0)), { venus: 2.8 + giant.mind.bow, giant: 0, member: 1.3 + giant.mind.bow });
    members.forEach((member, index) => {
      const climbing = member.her && ['reaching', 'hanging', 'pulling'].includes(member.her.state);
      add(`member${index}`, member.face?.head ? member.face.head.getWorldPosition(new THREE.Vector3()) : member.model.position.clone(), { venus: climbing ? 3.4 : 1, giant: climbing ? 3 : 0.5, member: climbing ? 2.4 : 1.1 });
    });
    walkers.forEach((walker, index) => add(`walker${index}`, walker.model.position.clone().setY(walker.model.position.y + 1.2 * K), { venus: 1.5, giant: 0.5, member: 1 }));
  }
  const sights = who => seeable.filter(({ id }) => id !== who).map(({ id, at, pull }) => ({ id, at, pull: pull[who.replace(/\d+$/, '')] }));

  // Her own shape at a sixteenth of the detail, which black hides, moving as she does.
  async function loadMembers() {
    const source = await loader.loadAsync('/episode-one/home-member.glb?v=no-glasses-v1');
    const clip = pattern => source.animations.find(({ name }) => pattern.test(name));
    members = MEMBERS.map((spec, index) => {
      const model = new THREE.Group(), body = cloneModel(source.scene);
      body.traverse(node => { if (node.isMesh) { node.castShadow = node.receiveShadow = false; node.frustumCulled = false; } });
      model.add(body);
      // Her skeleton is Venus's, so she climbs as Venus does.
      const climb = createVenusClimb(THREE, model, body), plain = body.scale.x;
      const face = createHeadTurn(THREE, model), gaze = createGaze({ pace: 0.75 + index * 0.08 });
      model.position.copy(at(spec.x, 0, spec.z));
      const bangles = createBangles({ THREE, model: body, material: shade({ isInstancedMesh: true }) });
      if (bangles) bangles.mesh.castShadow = false;
      body.traverse(node => { if (node.isMesh) node.material = shade(node); });
      const mixer = new THREE.AnimationMixer(body);
      const idle = mixer.clipAction(clip(/idle/i)).play(), walk = mixer.clipAction(clip(/walk/i)).play();
      idle.time = index * 0.83; idle.timeScale = spec.pace;
      place.add(model);
      contacts.push({ model, bodyRadius: 0.34 * K, bodyHeight: 2.2 * K, state: 'standing' });
      return { ...spec, rest: spec.heading, greeting: false, turning: false, steps: 0, face, gaze, sway: { pitch: 0, roll: 0 }, model, body, plain, mixer, idle, walk, bangles,
        climb, her: climb && createClimber(PLACES[index], spec) };
    });
    matchHeight();
  }
  // As tall as Venus is drawn: their skeletons are hers, so one bone's size settles it.
  function matchHeight() {
    const size = new THREE.Vector3(), head = root => {
      let found = null;
      root?.traverse(node => { if (node.isBone && /^headx$/i.test(node.name.replace(/[^a-z]/gi, ''))) found ??= node; });
      return found?.parent ? (root.updateWorldMatrix(true, true), found.parent.getWorldScale(size).y) : 0;
    };
    const hers = head(getPlayer()?.visibleModel);
    for (const { body } of members) {
      const own = head(body);
      if (hers && own) body.scale.multiplyScalar(hers / own);
    }
  }
  const startLoading = () => {
    if (ready) return;
    ready = { done: false };
    Promise.allSettled([load().then(loadGiant), loadMembers()]).then(results => {
      for (const { reason } of results) if (reason) console.error('Home failed to load', reason);
      ready.done = true;
    });
  };

  let circling = 1, lastSeen = null, visit = 0, watching = 0;
  const venusGaze = createGaze({ reach: 1.15 });
  let inside = false, crossing = null, armed = true, eye = null, hush = 1;
  const closePairs = new Set();
  const local = position => ({ x: position.x / K, z: street.entranceZ - position.z / K });
  // What her movement needs to know of home: how far it goes, and the giant she can climb.
  const around = () => ({ x: HOME.x, z: CENTRE_Z, reach: HOME.reach, vehicles: giant ? [giant.mind] : [], boxes: ride => giant?.mind.boxes(ride) ?? [] });
  function setInside(next) {
    inside = next;
    street.setAway(next ? around() : null);
    place.visible = next;
    if (next) { matchHeight(); gather(); }
    armed = false;
    getPlayer().stageCamera?.(next ? HOME_VIEW : null);
    circling = 1;
    lastSeen = null;
    if (next) getPlayer().relocate({ x: HOME.x, z: HOME.z + 4.6, heading: HOME_VIEW.yaw });
    else getPlayer().relocate({ x: door.x - door.side * 2.6, z: door.z, heading: -door.side * Math.PI / 2 });
    onCross(next);
  }
  // Where a sound comes from, left to right, as the camera faces.
  const right = new THREE.Vector3(), toward = new THREE.Vector3();
  function sideOf(position) {
    if (!eye) return 0;
    right.setFromMatrixColumn(eye.matrixWorld, 0);
    toward.copy(position).sub(eye.position);
    return toward.dot(right) / (toward.length() || 1);
  }
  function moveMember(member, delta, venus) {
    const { her, model, walk, idle, mixer, climb } = member, mind = giant?.mind;
    member.noticed = visit > 0.9;
    if (mind && her) {
      her.heading = her.state === 'waiting' ? member.heading : her.heading;
      updateClimber(her, delta, mind, { ...venus, up: getPlayer()?.ride === mind }, visit, WALK_PACE * member.body.scale.x / member.plain / K);
    }
    if (!her || her.state === 'waiting') turnMember(member, delta, venus);
    else ({ x: member.x, z: member.z, heading: member.heading, steps: member.steps } = her);
    model.position.copy(at(member.x, her?.y ?? 0, member.z));
    model.rotation.set(0, Math.PI - member.heading, 0);
    member.face.restore();
    climb?.restore();
    walk.setEffectiveWeight(member.steps);
    idle.setEffectiveWeight(1 - member.steps);
    mixer.update(delta);
    if (climb) {
      const hold = her.climb;
      if (hold?.kind === 'sit') {
        const seat = mind.shape(her.u, her.w);
        hold.floor = (x, z) => { const y = mind.shape(...onGiant(her, x, z)); return Number.isFinite(y) ? y - seat : -0.5; };
        // She tips with the giant's back as it bows, and her body gives a moment later.
        const way = giant.model.rotation.y;
        model.quaternion.premultiply(turnBy.setFromAxisAngle(spotAt.set(Math.cos(way), 0, -Math.sin(way)), Math.atan(BOW_SLOPE) * mind.bow * hold.t));
        const { sway } = member, step = giant.ride.time / giant.ride.getClip().duration * Math.PI * 2, along = Math.cos(her.turn), across = Math.sin(her.turn);
        const push = -mind.sinking * 0.34 + 0.035 * mind.gait * Math.sin(step * 2 + member.pace * 6), rock = 0.07 * mind.gait * Math.sin(step + member.pace * 6);
        for (const [key, to] of [['pitch', push * along + rock * across], ['roll', rock * along - push * across]]) {
          sway[`${key}Speed`] = (sway[`${key}Speed`] ?? 0) + ((to - sway[key]) * 30 - (sway[`${key}Speed`] ?? 0) * 6.5) * Math.min(delta, 0.05);
          sway[key] = clamp(sway[key] + sway[`${key}Speed`] * Math.min(delta, 0.05), -0.3, 0.3);
        }
        hold.sway = sway;
      } else if (hold) {
        hold.rim = at(...(([x, z]) => [x, hold.rim.y, z])(mind.point(hold.rim.u, hold.rim.w)));
        hold.normal = new THREE.Vector3(Math.cos(mind.a) * hold.outward, 0, Math.sin(mind.a) * hold.outward);
      }
      climb.update(delta, hold ?? null, K);
    }
    if (member.face.head) {
      model.updateMatrixWorld(true);
      const held = her?.climb && her.climb.kind !== 'sit'; // Her head belongs to the climb until she is up.
      member.gaze.update(delta, sights(`member${members.indexOf(member)}`).map(({ id, at, pull }) => {
        const to = member.face.toward(at);
        return { id, pull, yaw: to.yaw, pitch: to.pitch, away: to.away / K };
      }), held ? 0.25 : 1);
      member.face.apply(member.gaze.yaw, member.gaze.pitch, -member.gaze.yaw * 0.1);
    }
    member.bangles?.update(delta, true);
  }
  // While the others climb, the view comes round to the giant rather than circling away, so their
  // climb is seen. She stands a little to one side of it. Null once there is nothing to watch.
  function turnToClimbers(venus, player, step) {
    if (!giant || !eye || player.ride || !members.some(({ her }) => her && !aboard(her))) { watching = 0; return null; }
    const [x, z] = giant.mind.point(0, 1.2), at = eye.getWorldDirection(right);
    const off = Math.atan2(x - venus.x, z - venus.z) + 0.2 - Math.atan2(at.x, -at.z), turn = Math.atan2(Math.sin(off), Math.cos(off));
    watching += (clamp(turn * 0.8, -0.35, 0.35) - watching) * (1 - Math.exp(-step * 2));
    return watching;
  }
  // Everyone is back where she began each time Venus comes home.
  function gather() {
    visit = 0;
    giant?.mind.reset();
    members.forEach((member, index) => {
      const spec = MEMBERS[index];
      Object.assign(member, { x: spec.x, z: spec.z, heading: spec.heading, steps: 0, greeting: false, turning: false, sway: { pitch: 0, roll: 0 } });
      member.gaze.reset();
      if (member.her) member.her = createClimber(PLACES[index], spec);
      member.climb?.reset();
    });
  }
  function moveWalkers(delta, venus) {
    const near = new Set();
    gatherSights();
    // The camera's own place, and the line from it to her, are kept clear.
    if (giant) moveGiant(delta, venus);
    const clear = [...members.filter(({ her }) => !her || !aboard(her)), ...giant?.mind.rounds() ?? []];
    if (eye) {
      const from = local(eye.position);
      for (const t of [0, 0.35, 0.7]) clear.push({ x: from.x + (venus.x - from.x) * t, z: from.z + (venus.z - from.z) * t, room: 2.4 - t * 0.9, view: true });
    }
    const heard = nearestFew(walkers.map(walker => Math.hypot(walker.x - venus.x, walker.z - venus.z)));
    walkers.forEach((walker, index) => {
      strollWalker(walker, delta, walkers, venus, clear);
      giant?.mind.makeRoom(walker);
      walker.model.position.copy(at(walker.x, 0, walker.z));
      walker.model.rotation.y = Math.PI - walker.heading;
      const advance = delta * walker.pace * walker.gait;
      if (heard.has(index) && walker.gait > 0.3 && footfalls?.(walker.gaitClip.time, advance))
        sounds.paw(Math.hypot(walker.x - venus.x, walker.z - venus.z), sideOf(walker.model.position));
      mixers[index].update(advance);
      for (let other = 0; other < index; other++) {
        const gap = Math.hypot(walkers[other].x - walker.x, walkers[other].z - walker.z);
        if (gap > 3) continue;
        const pair = `${other}:${index}`;
        near.add(pair);
        if (!closePairs.has(pair)) audio.pass(Math.hypot(walker.x - venus.x, walker.z - venus.z), sideOf(walker.model.position));
      }
    });
    visit += delta;
    for (const member of members) moveMember(member, delta, venus);
    closePairs.clear();
    for (const pair of near) closePairs.add(pair);
  }

  // Her body and her loose bangles are drawn in different ways, so each keeps its own black.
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
    get giant() { return giant?.mind ?? null; },
    get members() { return members; },
    /** What Venus looks at while she is home: a place in the scene, or null. */
    gaze(head, root, delta) {
      if (!inside || !head || still()) return null;
      venusHead = head;
      const eye = head.getWorldPosition(new THREE.Vector3());
      const list = sights('venus'), seen = venusGaze.update(delta, list.map(({ id, at, pull }) => {
        const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, turn = Math.atan2(dx, dz) - root.rotation.y;
        return { id, pull, yaw: Math.atan2(Math.sin(turn), Math.cos(turn)), pitch: Math.atan2(-dy, Math.hypot(dx, dz)), away: Math.hypot(dx, dy, dz) / K };
      }));
      return seen ? list.find(({ id }) => id === seen.id).at : null;
    },
    /** Where her own steps go at home, so the white room answers them. */
    get soundInput() { return inside ? sounds.input() : null; },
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
        // On the giant's back she stands still while it is the giant that walks.
        const [u, w] = player.ride?.local?.(venus.x, venus.z) ?? [venus.x, venus.z], here = { x: u, z: w };
        const moving = lastSeen !== null && Math.hypot(here.x - lastSeen.x, here.z - lastSeen.z) > 0.05 * step;
        lastSeen = here;
        circling = circleSpeed(circling, moving, step);
        if (!still() && !moving) {
          // Once the player has turned the view themselves, it is not turned to the giant for them.
          const toGiant = turnToClimbers(venus, player, step);
          if (toGiant === null || !player.driftCamera?.(toGiant * step, Infinity)) player.driftCamera?.(CIRCLE * circling * step, HANDS_OFF);
        }
        player.stageDistance?.(player.ride ? RIDING_DISTANCE : HOME_VIEW.distance);
        const away = Math.abs(venus.z - HOME.z), toward = Math.cos(Math.PI - model.rotation.y) * Math.sign(HOME.z - venus.z || 1);
        if (away > 1.3) armed = true;
        if (armed && !crossing && entersDoor({ away, aside: venus.x - HOME.x, facing: toward, width: door.width })) crossing = { time: 0, to: false };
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
        veil.style.opacity = 1 - ease(clamp((crossing.time - 0.12) / 0.9, 0, 1));
        if (!crossing.to) hush = ease(clamp(crossing.time, 0, 1));
        if (crossing.time > 1.05) { crossing = null; veil.style.opacity = 0; onVeil(false); }
      }
    },
    /** Draws home in place of the street. Everything left on the street is skipped. */
    render(renderer, camera) {
      eye = camera;
      const fog = scene.fog, background = scene.background;
      for (const child of world.children) {
        if (child === place || !child.visible || child.position.x > HOME.x * K / 2 ||
            (!child.position.x && !child.position.z)) continue;
        child.visible = false;
        hidden.push(child);
      }
      const restore = silhouette(getPlayer()?.visibleModel, shade);
      scene.background = white;
      const seen = getPlayer()?.visibleModel;
      haze.density = seen ? clearHaze(camera, seen) : HAZE / K;
      scene.fog = haze;
      try { renderer.render(scene, camera); } finally {
        restore();
        scene.background = background;
        scene.fog = fog;
        for (const child of hidden) child.visible = true;
        hidden.length = 0;
      }
    },
    stopAudio: () => audio.stop(0.1),
  };
}
