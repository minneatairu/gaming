// Home: the white world behind one door on Igùn Street. An endless black-and-white floor,
// fog instead of walls, and the leopards, brought over from Calabar. This is what Venus and the
// society really are: leopards on two legs, which is why they want four. She is one as soon as she
// steps in, and her own earrings, with her name on them, say which.
//
// Home sits in the same space as the street, far beyond its compound walls, so Venus keeps
// her movement, clothes and camera. Only one of the two places is ever drawn.
import { createHomeSounds, nearestFew } from './home-sounds.js?v=soft-paws-v1';
import { createWalkFootsteps } from './walk-footsteps.js?v=vehicle-damage-v1';
import { createExitSign } from './exit-sign.js?v=exit-v2';
import { createGaze, createHeadTurn, LEOPARD_SHARES } from './home-gaze.js?v=home-leopard-v1';

export const HOME = { x: 600, z: 0, reach: 24 };
const CENTRE_Z = HOME.z + 9;
const TILE = 1.395; // Half as large again as Calabar's, whose camera stood further off.
// Calabar's own white haze, which thickens with the square of distance, for each street metre.
const HAZE = 0.018 / 0.15;
// Its camera too: off the grid of the floor, circling once a minute, through its own lens and tilted
// down as it was, so the floor opens out ahead. Its lens is longer than Calabar's, so that it can stand
// well back, with room for the leopards to pass before it, while Venus is the same size as on the street.
export const HOME_VIEW = { yaw: -Math.atan2(18, 43), elevation: Math.atan2(11.25, 46.6), lift: 0.1, lens: 36 };
const CLEAR_VIEW = 0.8; // The most haze there may be between the camera and Venus, as the haze thickens: it thins as she zooms out.
const HANDS_OFF = 5; // Seconds after the player last moved the view before it circles again.
const CIRCLE = Math.PI * 2 / 60;
/** How fast the view circles: easing in while she stands, and giving way as soon as she walks. */
export const circleSpeed = (now, moving, delta) => now + ((moving ? 0 : 1) - now) * (1 - Math.exp(-delta * (moving ? 6 : 0.9)));
const NEAR_DOOR = 18; // Metres from the door at which home starts to load.
// Calabar's nine patrols, in its units; one unit is 15 cm here. Yellow ones shoulder her out of their way.
const UNIT = 0.15;
const BLACK = 0x000000, YELLOW = 0xffff00;
export const WALKERS = [
  { color: BLACK, pace: 0.85, turn: 6, route: [[-70, -62], [70, -62], [70, 14], [-70, 14]] },
  { color: BLACK, pace: 1.1, turn: 7, route: [[-62, 8], [0, -58], [62, 8], [0, 28]] },
  { color: BLACK, pace: 0.95, turn: 5.5, route: [[-78, -28], [-35, -64], [35, -64], [78, -28], [35, 18], [-35, 18]] },
  { color: BLACK, pace: 0.75, turn: 5, route: [[78, 18], [48, -50], [-6, -68], [-78, -18], [-34, 26]] },
  { color: BLACK, pace: 1.05, turn: 7, route: [[-76, -54], [-8, 24], [76, -54], [18, -68]] },
  { color: BLACK, pace: 0.88, turn: 6, route: [[64, -68], [80, 2], [18, 30], [-62, 2], [-50, -60]] },
  { color: YELLOW, pace: 0.98, turn: 6.5, route: [[-42, -44], [0, -18], [42, -44], [0, -70]] },
  { color: YELLOW, pace: 0.9, turn: 6, route: [[-82, -12], [-52, -66], [6, -54], [-12, -8]] },
  { color: YELLOW, pace: 1.08, turn: 6.25, route: [[82, -12], [52, -66], [-6, -54], [12, -8]] },
];
const ARRIVAL = 6.6; // Metres from the way out to where she steps in.
/** A place `ahead` of her as she steps in, and `aside` to her right. */
function before(ahead, aside) {
  const { yaw } = HOME_VIEW, s = Math.sin(yaw), c = Math.cos(yaw);
  return { x: HOME.x + ahead * s + aside * c, z: HOME.z + ARRIVAL + ahead * c - aside * s };
}
// The other society members, leopards too, talking in a loose ring beyond the guards: [x, z] from its middle,
// how far each looks away from that middle, and how fast she idles.
const GATHERING = before(6.8, 5.2);
export const MEMBERS = [
  { spot: [-1.95, -0.5], glance: 0.25, pace: 0.92 },
  { spot: [0.4, -1.95], glance: -0.3, pace: 1.06 },
  { spot: [2, 0.45], glance: 0.2, pace: 0.86 },
  { spot: [-0.35, 1.95], glance: -0.15, pace: 1 },
].map(({ spot: [x, z], ...rest }) => ({ ...rest, room: 2.9, x: GATHERING.x + x, z: GATHERING.z + z, heading: Math.atan2(-x, -z) + rest.glance }));
// Calabar's two standing guards, ahead of her on either side as she steps in, and turned to meet her.
export const GUARDS = [-1, 1].map(side => ({ room: 2.6, ...before(3.6, side * 2.15), heading: HOME_VIEW.yaw + Math.PI + side * 0.3 }));
const LENS = [18, 33]; // Where Calabar's camera stood among the routes, and ours stands as she steps in.
const LENS_BACK = 4.72; // Metres from her to the camera, over the ground.
/** A corner of a route, in street metres. Calabar's z runs the other way from the street's. */
export const corner = ([x, z]) => [
  HOME.x - LENS_BACK * Math.sin(HOME_VIEW.yaw) + (x - LENS[0]) * UNIT,
  HOME.z + ARRIVAL - LENS_BACK * Math.cos(HOME_VIEW.yaw) - (z - LENS[1]) * UNIT,
];
const SHOVE = 8.5 * UNIT, STANDING_ROOM = 1.15;
const LEAD = 8; // Seconds the patrols have been walking when she steps in, so the first soon passes the lens.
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

/**
 * One patroller's frame, as Calabar moves them: straight from corner to corner at her own pace, yielding to
 * nobody, neither Venus nor each other nor the camera, so they stride right past the lens. Only the
 * leopards who stand still are gone round. Positions are in street metres.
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
  for (const { x, z } of standing) {
    const ox = walker.x - x, oz = walker.z - z, gap = Math.hypot(ox, oz);
    if (gap >= STANDING_ROOM) continue;
    // A corner she stands on counts as reached.
    if (Math.hypot(toX - x, toZ - z) < STANDING_ROOM) walker.next = (walker.route.findIndex(([cx, cz]) => cx === toX && cz === toZ) + 1) % walker.route.length;
    // Round the side she is already on, and never stuck behind anyone.
    const angle = gap > 1e-4 ? Math.atan2(ox, oz) : walker.heading + Math.PI, side = Math.sin(walker.heading - angle) < 0 ? -1 : 1;
    const along = angle + side * travel / STANDING_ROOM;
    walker.x = x + Math.sin(along) * STANDING_ROOM;
    walker.z = z + Math.cos(along) * STANDING_ROOM;
  }
  const wentX = walker.x - fromX, wentZ = walker.z - fromZ;
  if (Math.hypot(wentX, wentZ) > 1e-4) {
    const heading = Math.atan2(wentX, wentZ), most = walker.turn * delta;
    walker.heading += clamp(Math.atan2(Math.sin(heading - walker.heading), Math.cos(heading - walker.heading)), -most, most);
  }
  return walker;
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
  let ready = null, leopard = null, herself = null, walkers = [], mixers = [], members = [], guards = [], groundShade = null, exit = null;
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
    exit = createExitSign({ THREE, height: 1.1 * K, foot: 2.62 * K, door: { width: 1.9 * K, height: 2.35 * K }, haze: HAZE / K });
    exit.sign.position.copy(at(HOME.x, 0, HOME.z));
    exit.sign.rotation.y = Math.PI;
    place.add(exit.sign);
    audio.load();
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
        speed: STRIDE * spec.pace, pace: spec.pace, turn: spec.turn, shoves, model, gaitClip };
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
  function createLeopard(stand, { hoops, size = 0.34, whole = false, ...gaze }) {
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
  const jewel = silver.clone();
  jewel.fog = true;
  jewel.emissive.setHex(0x1c1e22); // Darker between the lights, so its grooves show.
  jewel.roughness = 0.24;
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
    // With her head turned they rest on her shoulder, and stand off a little more.
    const rest = 0.08 + Math.abs(gaze.yaw) * 0.36, lift = Math.max(rest, hoopLift((walk.time - landing) / walk.getClip().duration * 2) * steps);
    for (const ring of one.jewels) {
      ring.lift += (lift - ring.lift) * (1 - Math.exp(-delta * 18));
      ring.hoop.rotation.z = ring.side * ring.lift;
    }
  }
  async function loadEveryone() {
    const [guardSource, earringSource] = await Promise.all([loader.loadAsync('/episode-one/home-guard.glb?v=round-v6'),
      loader.loadAsync('/episode-one/home-earring.glb?v=cupid-hoops-v1'), load()]);
    earrings = earringSource.scene;
    placeGuards(guardSource);
    const still = guardSource.animations[0], own = new Set();
    leopard.scene.traverse(({ name }) => own.add(name));
    // The heights of their hips are their own.
    const stand = new THREE.AnimationClip('stand', still.duration, still.tracks.filter(({ name }) => {
      const [bone, what] = name.split('.');
      return what === 'quaternion' && own.has(bone);
    }));
    herself = { ...createLeopard(stand, { hoops: [-1, 1], size: 0.56, whole: true, reach: 0.9, up: 0.4, down: 0.35 }), pace: 0, was: null };
    herself.model.visible = false;
    // Each member wears one, smaller and of fewer pieces.
    members = MEMBERS.map((spec, index) => {
      const made = createLeopard(stand, { hoops: [index % 2 ? 1 : -1], reach: 0.9, pace: 0.7 + index * 0.06 });
      made.idle.time = index * 1.3; made.idle.timeScale = spec.pace;
      made.model.position.copy(at(spec.x, 0, spec.z));
      contacts.push({ model: made.model, bodyRadius: WALKER_RADIUS * K, bodyHeight: WALKER_HEIGHT * K, state: 'standing' });
      return { ...spec, ...made, rest: spec.heading, greeting: false, turning: false, steps: 0 };
    });
  }
  // Black like everyone here, but for their mirrored glasses, in the silver of the earrings.
  function placeGuards(guardSource) {
    const black = new THREE.MeshBasicMaterial({ color: BLACK, toneMapped: false });
    const mirror = jewel.clone();
    mirror.roughness = 0.1;
    // All round them is white, which a plain mirror would only repeat. As chrome does, theirs holds a horizon:
    // pale sky deepening upward, and dark floor below. It bows across the shield and slides with the view.
    mirror.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vShield;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShield = vec2(position.x, position.y / 0.27);');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vShield;')
        .replace('#include <opaque_fragment>', `float above = vShield.y + 0.3 - vShield.x * vShield.x * 0.35 + normal.x * 0.35;
  float sky = mix(1.0, 0.42, smoothstep(0.0, 1.3, above)), ground = mix(0.1, 0.6, smoothstep(0.0, 0.9, -above));
  outgoingLight *= mix(ground, sky, smoothstep(-0.05, 0.05, above));
  #include <opaque_fragment>`);
    };
    guards = GUARDS.map((spec, index) => {
      const model = new THREE.Group(), body = cloneModel(guardSource.scene);
      body.traverse(node => {
        if (!node.isMesh) return;
        node.material = /shades/i.test(node.name) ? mirror : black;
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
    else if (!still() && getPlayer().leapFrom) getPlayer().leapFrom({ x: door.x, z: door.z, heading: -door.side * Math.PI / 2 });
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
    members.forEach((member, index) => {
      const spec = MEMBERS[index];
      Object.assign(member, { x: spec.x, z: spec.z, heading: spec.heading, steps: 0, greeting: false, turning: false });
      member.gaze.reset();
    });
    if (herself) { herself.pace = 0; herself.was = null; herself.gaze.reset(); herself.model.visible = false; }
    for (const guard of guards) guard.gaze.reset();
    for (const walker of walkers) {
      const [first, second] = walker.route;
      Object.assign(walker, { x: first[0], z: first[1], next: 1, heading: Math.atan2(second[0] - first[0], second[1] - first[1]) });
      for (let i = 0; i < LEAD * 20; i++) patrol(walker, 1 / 20, [...members, ...guards]);
    }
  }
  function moveWalkers(delta, venus) {
    const near = new Set();
    gatherSights();
    moveHerself(delta, venus);
    const standing = [...members, ...guards];
    const heard = nearestFew(walkers.map(walker => Math.hypot(walker.x - venus.x, walker.z - venus.z)));
    walkers.forEach((walker, index) => {
      patrol(walker, delta, standing);
      const shove = shoulder(walker, venus);
      if (shove) getPlayer().shove?.(shove.x, shove.z);
      walker.model.position.copy(at(walker.x, 0, walker.z));
      walker.model.rotation.y = Math.PI - walker.heading;
      const advance = delta * walker.pace;
      if (heard.has(index) && footfalls?.(walker.gaitClip.time, advance))
        sounds.paw(Math.hypot(walker.x - venus.x, walker.z - venus.z), sideOf(walker.model.position));
      mixers[index].update(advance);
      for (let other = 0; other < index; other++) {
        const gap = Math.hypot(walkers[other].x - walker.x, walkers[other].z - walker.z);
        if (gap > CLOSE) continue;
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
      exit?.face(camera);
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
      haze.density = seen ? clearHaze(camera, seen) : HAZE / K;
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
    stopAudio: () => audio.stop(0.1),
  };
}
