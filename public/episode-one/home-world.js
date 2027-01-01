// Home: the white world behind one door on Igùn Street. An endless black-and-white floor,
// fog instead of walls, and the leopards, brought over from Calabar. This is what Venus and the
// society really are: leopards on two legs, which is why they want four. She changes as she steps in.
//
// Home sits in the same space as the street, far beyond its compound walls, so Venus keeps
// her movement, clothes and camera. Only one of the two places is ever drawn.
import { createHomeSounds, nearestFew } from './home-sounds.js?v=soft-paws-v1';
import { createWalkFootsteps } from './walk-footsteps.js?v=vehicle-damage-v1';
import { createGaze, createHeadTurn, LEOPARD_SHARES } from './home-gaze.js?v=home-leopard-v1';

export const HOME = { x: 600, z: 0, reach: 24 };
const CENTRE_Z = HOME.z + 9;
const TILE = 0.93;
// Calabar's own white haze, which thickens with the square of distance, for each street metre.
const HAZE = 0.018 / 0.15;
// Its camera too: off the grid of the floor, low, and circling once a minute. It stands as far
// from Venus as it did on the street, so she is the same size in both, and a little higher to show her hair.
export const HOME_VIEW = { yaw: Math.atan2(18, 43), elevation: 0.12, lift: 0.42 };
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
// The other society members, leopards too, talking in a loose ring a short walk from the door: [x, z] from its middle,
// how far each looks away from that middle, and how fast she idles.
const GATHERING = { x: HOME.x + 4.9, z: CENTRE_Z + 0.4 };
export const MEMBERS = [
  { spot: [-1.95, -0.5], glance: 0.25, pace: 0.92 },
  { spot: [0.4, -1.95], glance: -0.3, pace: 1.06 },
  { spot: [2, 0.45], glance: 0.2, pace: 0.86 },
  { spot: [-0.35, 1.95], glance: -0.15, pace: 1 },
].map(({ spot: [x, z], ...rest }) => ({ ...rest, room: 2.9, x: GATHERING.x + x, z: GATHERING.z + z, heading: Math.atan2(-x, -z) + rest.glance }));
// Calabar's two standing guards, one each side of the way out, turned a little towards it.
export const GUARDS = [-1, 1].map(side => ({ room: 2.6, x: HOME.x + side * 1.95, z: HOME.z + 0.5, heading: -side * 0.15 }));
const ARRIVAL = 6.6; // Metres from the door to where she steps in: far enough that the view behind her is clear of the guards.
const STRIDE = 12 * UNIT; // Metres a second a leopard covers at its clip's own pace.
const WALKER_HEIGHT = 1.9, WALKER_RADIUS = 0.72;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);

// She is still herself as the white clears, then becomes the leopard, all in one black shape.
const CHANGE = { from: 0.75, over: 1.15 };
/** How far she has changed `seconds` after stepping in, and the size of each of her shapes, as [across, up]. */
export function changing(seconds) {
  const t = clamp((seconds - CHANGE.from) / CHANGE.over, 0, 1), grown = ease(clamp(t * 1.25, 0, 1)), gone = ease(clamp(t * 1.25 - 0.25, 0, 1));
  // The leopard begins as tall as it will be but narrow enough to be hidden in her, and broadens out of her.
  return { t, leopard: t ? [0.28 + 0.72 * grown, 0.8 + 0.2 * grown] : null, venus: t < 1 ? [1 - 0.6 * gone, 1 - 0.55 * gone] : null };
}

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
  member.greeting = near < (member.greeting ? 6 : 4.8);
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
uniform vec3 origin; uniform vec3 into; uniform float tile; uniform float night; uniform float haze;${CHECKER}
void main() {
  vec3 ray = normalize(at - cameraPosition);
  vec3 color = mix(vec3(1.0), vec3(0.012, 0.014, 0.03), night);
  if (ray.y < -0.0005) {
    float t = (origin.y - at.y) / ray.y;
    vec2 cell = (at.xz + ray.xz * t - origin.xz) / tile;
    float check = checker(cell);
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
  getPlayer, still = () => false, canEnter = () => true, onCross = () => {}, onVeil = () => {},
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
  let ready = null, leopard = null, herself = null, walkers = [], mixers = [], members = [], guards = [], groundShade = null;
  const contacts = [];
  const audio = createHomeAudio(getAudio);
  const sounds = createHomeSounds(getAudio);
  let footfalls = null, landed = false;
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
    place.add(buildDoor({ width: door.width, height: door.height, night: true, position: at(HOME.x, 0, HOME.z), yaw: Math.PI }));
    audio.load();
    const source = await loader.loadAsync('/episode-one/home-leopard.glb?v=round-v3');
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
        speed: STRIDE * spec.pace, pace: spec.pace, turn: spec.turn, gait: 1, watched: 0, rested: 0, model, gaitClip };
    });
  }
  // Everything worth looking at, and how much it draws each of them. `who` does not look at herself.
  let seeable = [];
  function gatherSights() {
    seeable = [];
    const add = (id, at, pull) => seeable.push({ id, at, pull });
    if (herself) add('venus', herself.face.head.getWorldPosition(new THREE.Vector3()), { venus: 0, member: 2.6, guard: 5 });
    members.forEach((member, index) => add(`member${index}`, member.face.head.getWorldPosition(new THREE.Vector3()), { venus: 1, member: 1.1, guard: 0.5 }));
    guards.forEach((guard, index) => add(`guard${index}`, guard.face.head.getWorldPosition(new THREE.Vector3()), { venus: 1.4, member: 0.4, guard: 0.3 }));
    walkers.forEach((walker, index) => add(`walker${index}`, walker.model.position.clone().setY(walker.model.position.y + 1.2 * K), { venus: 1.5, member: 1, guard: 0.8 }));
  }
  const sights = who => seeable.filter(({ id }) => id !== who).map(({ id, at, pull }) => ({ id, at, pull: pull[who.replace(/\d+$/, '')] }));

  // A standing leopard. The walk is its own; the guards' stillness fits it, as their bones have the same names.
  function createLeopard(stand, { hoops, size = 0.24, ...gaze }) {
    const model = new THREE.Group(), body = cloneModel(leopard.scene), black = new THREE.MeshBasicMaterial({ color: BLACK, toneMapped: false });
    body.traverse(node => { if (node.isMesh) { node.material = black; node.castShadow = node.receiveShadow = node.frustumCulled = false; } });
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
    // Venus's own earrings hang from where the ears begin, beside the head.
    const jewels = hoops.map(side => {
      const hoop = new THREE.Mesh(earring, jewel);
      const anchor = face.head.worldToLocal(face.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(side * (0.3 + size * 0.28), 0.27, -0.24).multiplyScalar(K)));
      hoop.scale.setScalar(size * K);
      model.add(hoop);
      return { side, size: size * K, hoop, anchor, swing: 0, moving: 0, sway: 0, swaying: 0, was: null };
    });
    const idle = mixer.clipAction(stand).play();
    return { model, body, mixer, walk, idle, face, gaze: createGaze(gaze), jewels };
  }
  const HOOP_TURN = 0.7;
  let earring = null;
  const jewel = silver.clone();
  jewel.fog = true;
  jewel.emissive.setHex(0x34373c); // Darker between the lights, so its bamboo shape shows.
  // Standing and turning to see, for everyone but the walkers. `steps` is how much of her is walking.
  function look(one, id, delta, steps, pace) {
    const { model, mixer, walk, idle, face, gaze } = one;
    face.restore();
    walk.setEffectiveWeight(steps).setEffectiveTimeScale(pace);
    idle.setEffectiveWeight(1 - steps);
    mixer.update(delta);
    model.updateMatrixWorld(true);
    gaze.update(delta, sights(id).map(({ id, at, pull }) => {
      const to = face.toward(at);
      return { id, pull, yaw: to.yaw, pitch: to.pitch, away: to.away / K };
    }));
    face.apply(gaze.yaw, gaze.pitch, -gaze.yaw * 0.1);
    for (const ring of one.jewels) {
      const at = model.worldToLocal(face.head.localToWorld(toward.copy(ring.anchor)));
      // They hang straight down, and swing as the head carries them along and aside.
      const along = ring.was && delta ? clamp((at.z - ring.was.z) / (delta * K), -2, 2) : 0, aside = ring.was && delta ? clamp((at.x - ring.was.x) / (delta * K), -2, 2) : 0;
      ring.was = (ring.was ?? at.clone()).copy(at);
      for (let rest = Math.min(delta, 0.1); rest > 0; rest -= 1 / 60) {
        const step = Math.min(rest, 1 / 60);
        ring.moving += ((along * 0.5 - steps * 0.12 - ring.swing) * 70 - ring.moving * 3.2) * step;
        ring.swaying += ((-aside * 0.5 - ring.sway) * 70 - ring.swaying * 3.2) * step;
        ring.swing += ring.moving * step;
        ring.sway += ring.swaying * step;
      }
      ring.hoop.position.copy(at);
      // Turned a little, so the name on them reads from behind her as well as from either side.
      ring.hoop.rotation.set(ring.swing, 0, ring.sway);
      ring.hoop.rotateY(ring.side > 0 ? HOOP_TURN : Math.PI - HOOP_TURN);
    }
  }
  async function loadEveryone() {
    const [guardSource, earringSource] = await Promise.all([loader.loadAsync('/episode-one/home-guard.glb?v=round-v3'),
      loader.loadAsync('/episode-one/home-earring.glb'), load()]);
    earringSource.scene.traverse(node => { if (node.isMesh) earring = node.geometry; });
    earring.computeVertexNormals();
    placeGuards(guardSource);
    const still = guardSource.animations[0], own = new Set();
    leopard.scene.traverse(({ name }) => own.add(name));
    // The heights of their hips are their own.
    const stand = new THREE.AnimationClip('stand', still.duration, still.tracks.filter(({ name }) => {
      const [bone, what] = name.split('.');
      return what === 'quaternion' && own.has(bone);
    }));
    herself = { ...createLeopard(stand, { hoops: [-1, 1], size: 0.4, reach: 0.9, up: 0.4, down: 0.35 }), seconds: 0, pace: 0, was: null };
    herself.model.visible = false;
    // Each member wears one, smaller.
    members = MEMBERS.map((spec, index) => {
      const made = createLeopard(stand, { hoops: [index % 2 ? 1 : -1], reach: 0.9, pace: 0.7 + index * 0.06 });
      made.idle.time = index * 1.3; made.idle.timeScale = spec.pace;
      made.model.position.copy(at(spec.x, 0, spec.z));
      contacts.push({ model: made.model, bodyRadius: WALKER_RADIUS * K, bodyHeight: WALKER_HEIGHT * K, state: 'standing' });
      return { ...spec, ...made, rest: spec.heading, greeting: false, turning: false, steps: 0 };
    });
  }
  // Black like everyone here, but for their mirrored purple glasses.
  function placeGuards(guardSource) {
    const black = new THREE.MeshBasicMaterial({ color: BLACK, toneMapped: false });
    const purple = new THREE.MeshStandardMaterial({ color: 0x9a1fb0, emissive: 0x3a0046, metalness: 1, roughness: 0.08, envMap, envMapIntensity: 2 });
    guards = GUARDS.map((spec, index) => {
      const model = new THREE.Group(), body = cloneModel(guardSource.scene);
      body.traverse(node => {
        if (!node.isMesh) return;
        node.material = /shades/i.test(node.name) ? purple : black;
        node.castShadow = node.receiveShadow = node.frustumCulled = false;
      });
      model.add(body);
      const mixer = new THREE.AnimationMixer(body);
      mixer.clipAction(guardSource.animations[0]).play();
      mixer.update(index * 2.6); // So they never breathe as one.
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(body, true), size = WALKER_HEIGHT * K / (bounds.max.y - bounds.min.y);
      body.scale.multiplyScalar(size);
      body.position.y -= bounds.min.y * size;
      model.position.copy(at(spec.x, 0, spec.z));
      model.rotation.y = Math.PI - spec.heading;
      if (groundShade) {
        const shadow = groundShade.clone();
        shadow.scale.set(0.75 * K, 1.25 * K, 1);
        shadow.position.y = 0.025 * K;
        model.add(shadow);
      }
      place.add(model);
      contacts.push({ model, bodyRadius: WALKER_RADIUS * K, bodyHeight: WALKER_HEIGHT * K, state: 'standing' });
      return { ...spec, model, mixer, face: createHeadTurn(THREE, model, LEOPARD_SHARES), gaze: createGaze({ reach: 0.9, up: 0.35, down: 0.35, pace: 0.6 }) };
    });
  }
  // They hold their posts, and only their heads follow whoever passes.
  function moveGuard(guard, index, delta) {
    const { model, mixer, face, gaze } = guard;
    face.restore();
    mixer.update(delta);
    model.updateMatrixWorld(true);
    gaze.update(delta, sights(`guard${index}`).map(({ id, at, pull }) => {
      const to = face.toward(at);
      return { id, pull, yaw: to.yaw, pitch: to.pitch, away: to.away / K };
    }));
    face.apply(gaze.yaw, gaze.pitch);
    // Never a wall of black across the view when the camera backs into one.
    model.visible = !eye || Math.hypot(eye.position.x - model.position.x, eye.position.z - model.position.z) > 1.5 * K;
  }
  const startLoading = () => {
    if (ready) return;
    ready = { done: false };
    loadEveryone().catch(error => console.error('Home failed to load', error)).then(() => { ready.done = true; });
  };

  let circling = 1, lastSeen = null;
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
    lastSeen = null;
    if (next) getPlayer().relocate({ x: HOME.x, z: HOME.z + ARRIVAL, heading: HOME_VIEW.yaw });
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
    const { model } = member;
    turnMember(member, delta, venus);
    model.position.copy(at(member.x, 0, member.z));
    model.rotation.y = Math.PI - member.heading;
    look(member, `member${members.indexOf(member)}`, delta, member.steps, 1);
  }
  // She goes wherever Venus is walked, in her own shape.
  function moveHerself(delta, venus) {
    if (!herself) return;
    herself.seconds += still() ? 9 : delta; // With motion reduced she has already changed.
    const { model } = herself, form = changing(herself.seconds), player = getPlayer().visibleModel;
    const went = herself.was && delta ? Math.hypot(venus.x - herself.was.x, venus.z - herself.was.z) / delta : 0;
    herself.was = venus;
    herself.pace += (Math.min(went, 6) / STRIDE - herself.pace) * Math.min(1, delta * 9);
    const steps = clamp(herself.pace * 1.6, 0, 1), pace = Math.max(0.35, herself.pace);
    if (player) { model.position.copy(player.position); model.rotation.y = player.rotation.y; }
    model.visible = Boolean(form.leopard);
    if (form.leopard) {
      model.scale.set(form.leopard[0], form.leopard[1], form.leopard[0]);
      // Her earrings come last, once there are ears for them to hang from.
      for (const ring of herself.jewels) ring.hoop.scale.setScalar(ring.size * clamp((form.leopard[0] - 0.75) / 0.25, 0.001, 1));
    }
    if (form.t > 0.5 && steps > 0.3 && footfalls?.(herself.walk.time, delta * pace)) sounds.paw(0.5, 0);
    look(herself, 'venus', delta, steps, pace);
  }
  // Everyone is back where she began each time Venus comes home.
  function gather() {
    members.forEach((member, index) => {
      const spec = MEMBERS[index];
      Object.assign(member, { x: spec.x, z: spec.z, heading: spec.heading, steps: 0, greeting: false, turning: false });
      member.gaze.reset();
    });
    if (herself) { herself.seconds = herself.pace = 0; herself.was = null; herself.gaze.reset(); herself.model.visible = false; }
    for (const guard of guards) guard.gaze.reset();
  }
  function moveWalkers(delta, venus) {
    const near = new Set();
    gatherSights();
    moveHerself(delta, venus);
    // The camera's own place, and the line from it to her, are kept clear.
    const clear = [...members, ...guards];
    if (eye) {
      const from = local(eye.position);
      for (const t of [0, 0.35, 0.7]) clear.push({ x: from.x + (venus.x - from.x) * t, z: from.z + (venus.z - from.z) * t, room: 3.1 - t * 1.6, view: true });
    }
    const heard = nearestFew(walkers.map(walker => Math.hypot(walker.x - venus.x, walker.z - venus.z)));
    walkers.forEach((walker, index) => {
      strollWalker(walker, delta, walkers, venus, clear);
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
    for (const member of members) moveMember(member, delta, venus);
    guards.forEach((guard, index) => moveGuard(guard, index, delta));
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
    /** Venus as she is at home. */
    get herself() { return herself; },
    get guards() { return guards; },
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
        const moving = lastSeen !== null && Math.hypot(venus.x - lastSeen.x, venus.z - lastSeen.z) > 0.05 * step;
        lastSeen = venus;
        circling = circleSpeed(circling, moving, step);
        if (!still() && !moving) player.driftCamera?.(CIRCLE * circling * step, HANDS_OFF);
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
      const seen = getPlayer()?.visibleModel, form = herself ? changing(herself.seconds) : { venus: [1, 1] };
      const restore = form.venus ? silhouette(seen, shade) : () => {}, scale = seen?.scale.clone();
      if (seen && form.venus) seen.scale.multiply(right.set(form.venus[0], form.venus[1], form.venus[0]));
      else if (seen) seen.visible = false;
      scene.background = white;
      haze.density = seen ? clearHaze(camera, seen) : HAZE / K;
      scene.fog = haze;
      try { renderer.render(scene, camera); } finally {
        if (seen) { seen.visible = true; seen.scale.copy(scale); }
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
