// Player simulation in the uploaded street's metre coordinates (+Z north).
// The game owns the character, animation mixer, inputs and frame loop.
const PI = Math.PI;
// Shift: a light sprint.
const RUN_SPEED = 5.2;
const WALK_SPEED = 2.4;
const C = (v, low, high) => Math.max(low, Math.min(high, v));
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Ground speed with a little inertia. Speeding up is almost immediate, so the keys stay
// responsive; slowing down takes a step.
function paceGround(velocity, { x, z, delta, stopTime, topSpeed, firm = false }) {
  const speed = Math.hypot(velocity.x, velocity.z), input = Boolean(x || z);
  const reversing = input && speed > topSpeed * .3 &&
    x * velocity.x + z * velocity.z < -.3 * speed * Math.hypot(x, z);
  if (!input || reversing) {
    const slowed = Math.max(0, speed - topSpeed / stopTime * (reversing ? 1.4 : 1) * (firm ? 2 : 1) * delta);
    const keep = slowed < .05 ? 0 : slowed / speed;
    return { x: velocity.x * keep, z: velocity.z * keep, braking: keep > 0, reversing };
  }
  const blend = 1 - Math.exp(-16 * delta);
  return { x: velocity.x + (x - velocity.x) * blend, z: velocity.z + (z - velocity.z) * blend, braking: false, reversing: false };
}
export function createStreetPlayer({
  player,
  vehicles,
  cargoIndex,
  roofCargoHeight = () => 0,
  vehicleVisualScale = 1,
  vehicleSurface = null,
  humpHeight,
  humpVehicleHeight,
  pedClearance,
  pedRadius,
  clear,
  overlapDepth,
  roofBoxes = [],
  solidBoxes = [],
  worldBounds = null,
  actorRadius = null,
  bodyWidth = 0,
  stallRoofs = [],
  climbablePoles = [],
  platforms = [],
  houseRoofs = [],
  cameraObstacles,
  jumpBoost = () => 0,
  onVehicleCollision = () => {},
  worldScale = 6.5,
  jumpTuning = {},
  random = Math.random,
}) {
  const { lowHeightRatio = .45, highHeightScale = 1, flipSeconds = .82 } = jumpTuning;
  let upgrade = null, flip = null;
  const stallRoofBoxOwner = new Map();
  for (const sr of stallRoofs) {
    if (Array.isArray(sr.roofBoxes)) {
      for (const box of sr.roofBoxes) stallRoofBoxOwner.set(box, sr);
    }
  }
  const cameraScale = 6.5 / (Number.isFinite(worldScale) && worldScale > 0 ? worldScale : 6.5);
  const speedScale = worldScale > 6.5 ? Math.pow(6.5 / worldScale, 0.35) : 1;
  const bodyRadius = Number.isFinite(actorRadius) && actorRadius > 0
    ? actorRadius
    : Math.max(0.19, 0.47 * cameraScale);
  // Her hips and arms reach this far from her centre. Climbing and sitting use their own smaller checks.
  const walkRadius = Math.max(bodyRadius, bodyWidth);
  const vehicleMargin = bodyWidth ? Math.max(.08, bodyWidth - pedRadius()) : .08;
  const bounds = worldBounds ?? { west: -26, east: 26, south: -30, north: 151 };
  const normalizedSolids = [];
  const solidRows = new Map();
  for (const entry of solidBoxes) {
    if (!entry) continue;
    const raw = Array.isArray(entry) ? entry : Array.isArray(entry.box) ? entry.box : null;
    const b = raw
      ? {
          minX: Math.min(raw[0], raw[3]),
          minY: Math.min(raw[1], raw[4]),
          minZ: Math.min(raw[2], raw[5]),
          maxX: Math.max(raw[0], raw[3]),
          maxY: Math.max(raw[1], raw[4]),
          maxZ: Math.max(raw[2], raw[5]),
          walkableTop: Array.isArray(entry) ? true : entry.walkableTop !== false,
          material: Array.isArray(entry) ? 'step' : entry.material || 'step',
          jumpOnly: Array.isArray(entry) ? false : Boolean(entry.jumpOnly),
          noCeiling: Array.isArray(entry) ? false : Boolean(entry.noCeiling),
        }
      : {
          minX: Math.min(entry.minX, entry.maxX),
          minY: Math.min(entry.minY, entry.maxY),
          minZ: Math.min(entry.minZ, entry.maxZ),
          maxX: Math.max(entry.minX, entry.maxX),
          maxY: Math.max(entry.minY, entry.maxY),
          maxZ: Math.max(entry.minZ, entry.maxZ),
          walkableTop: entry.walkableTop !== false,
          material: entry.material || 'step',
          jumpOnly: Boolean(entry.jumpOnly),
          noCeiling: Boolean(entry.noCeiling),
        };
    if (!Number.isFinite(b.minX) || !Number.isFinite(b.minY) || !Number.isFinite(b.minZ) ||
        !Number.isFinite(b.maxX) || !Number.isFinite(b.maxY) || !Number.isFinite(b.maxZ)) continue;
    normalizedSolids.push(b);
    const zStart = Math.floor(b.minZ - 1);
    const zEnd = Math.floor(b.maxZ + 1);
    for (let zRow = zStart; zRow <= zEnd; zRow++) {
      let list = solidRows.get(zRow);
      if (!list) {
        list = [];
        solidRows.set(zRow, list);
      }
      list.push(b);
    }
  }
  const use3dSolids = normalizedSolids.length > 0;
  const thirdBaseDistance = 7.8 * cameraScale;
  const cameraDistances = { Near: 5.2 * cameraScale, Medium: thirdBaseDistance, Far: 10.4 * cameraScale };
  const presets = {
    third: { elevation: worldScale >= 14 ? 0.17 : worldScale >= 10 ? 0.2 : worldScale > 7 ? 0.24 : 0.28, distance: thirdBaseDistance },
    shoulder: { elevation: 0.1, distance: 3.8 * cameraScale },
  };
  const vehicleMotion = new WeakMap();
  let climb = null, poleClimb = null, poleJumpCarry = null, vault = null, roofJump = null;
  let gapJump = null, landingCarry = null, recentRoofSpeed = 0, nextLeapLead = 0;
  let jumpsLeft = 2, glideX = 0, glideZ = 0;
  let wallSlide = null;
  let pace = { x: 0, z: 0, braking: false, reversing: false };
  const rest = () => { pace = { x: 0, z: 0, braking: false, reversing: false }; };
  const MAX_STEP_UP = 0.44;
  const AIR_STEP_LIP = 0.18;
  const CLIMB_PRESS_GRACE = 0.25;
  // She is only human. Dropping off something high without jumping, or off a speeding roof, always
  // puts her down. Kerbs, sudden turns, parked cars and long runs in heels only sometimes do. A jump
  // never does, and she gets a while on her feet between one fall and the next.
  const FALL_DROP = 1.7, FALL_RIDE_SPEED = 5, FALL_REST = 22, CATCH_REST = 7, STUMBLE_TIME = 0.5;
  const LOW_DROP = .55, KERB = .06; // The least that turns an ankle, and the least that catches a toe.
  // Seconds until she can walk again, by how she fell: the ends of the get-ups in venus-fall.js.
  const DOWN_TIME = { forward: 2.72, sideways: 2.72, pushed: 3.1, trip: 3.1, backward: 2.66, slip: 2.66, misstep: 2, thrown: 3.32, stumble: .62 };
  // How long before her body meets the ground when she goes down from standing.
  const PASS_GAP = .3; // How close a moving vehicle has to come to make her jump.
  const HITS = { trip: .36, slip: .36, backward: .1, misstep: .24 };
  const ODDS = { kerbUp: .16, kerbDown: .12, lowDrop: .5, turn: .2, bump: .5, run: 1 / 50 };
  let fallRest = 0;
  let slip = null, fallen = null, stumble = null, gentleFalls = false;
  let mishaps = false, wasReversing = false;
  let touching = 0, passRest = 0; // How long since she was last up against something, and until a passing car can scare her again.
  let climbPress = 0, grabRest = 0, grabHeld = false, now = 0;
  // Her drawn size, in street metres. `height` is a much smaller tuning figure for movement.
  const POLE_REACH = 2.03;    // From her soles up to her hands on a pole.
  const POLE_ENTRANCE = .6;   // Seconds; the same as ENTRANCE in venus-pole.js.
  const HANG = 2.25;          // From the rim she holds down to her soles, arms straight.
  const HOP = 1.2;            // How far up she can spring to catch one.
  const CLIMB_HEADROOM = 1.5; // Room she needs above the place she climbs onto.
  const PLATFORM_PAD = 0.14;
  const SOLID_TOP_PAD = 0.06;
  let stepSmoothOffset = 0;
  let perspective = 'third',
    orbitYaw = 0,
    traffic = [],
    height = 1.8;
  const cameraRadius = 0.3 * cameraScale;
  const VEHICLE_BLOCK_DELAY = 0.45;
  const STOPPED_VEHICLE_BLOCK_DELAY = 0.15;
  const VEHICLE_MAX_LIFT = 0.42;
  let cameraBoom = 1,
    cameraOrbit = 0,
    cameraLift = 0,
    vehicleBlockTime = 0,
    vehicleLift = 0,
    vehicleSwing = 0,
    vehicleSwingTarget = 0,
    vehicleBoomCap = 1;
  // Near straight up and straight down are the only stops. Sideways there are none.
  const LOOK = { third: [-0.6, 1.2], shoulder: [-0.6, 1] };
  const TURN = 0.009, TILT = 0.006; // Radians for each pixel dragged.
  const GLIDE_DECAY = 12, HANDS_OFF = 0.6;
  let sinceDrag = Infinity, glideTurn = 0, glideTilt = 0;
  // Backed against a wall, the view eases round to a clear angle. Null takes the first one at once.
  let wallTurn = null, wallTilt = 0;
  function resetCameraBoom() {
    wallTurn = null;
    wallTilt = 0;
    glideTurn = glideTilt = 0;
    sinceDrag = Infinity;
    cameraBoom = 1;
    cameraOrbit = 0;
    cameraLift = 0;
    vehicleBlockTime = 0;
    vehicleLift = 0;
    vehicleSwing = vehicleSwingTarget = 0;
    vehicleBoomCap = 1;
  }
  function recenter() {
    orbitYaw = player.a;
    resetCameraBoom();
  }
  function setOrbitYaw(yaw) {
    orbitYaw = angle(yaw);
    resetCameraBoom();
  }
  function setPerspective(mode) {
    if (mode === perspective) return;
    perspective = mode;
    recenter();
  }
  function turnView(turn, tilt) {
    const preset = presets[perspective];
    // Carry on from the angle on screen, including any the camera borrowed to keep her in view.
    const by = (wallTurn ?? 0) + vehicleSwing + turn;
    if (perspective === 'third') orbitYaw = angle(orbitYaw + by);
    else player.a = angle(player.a + by);
    preset.elevation = C(preset.elevation + wallTilt + vehicleLift + tilt, ...LOOK[perspective]);
    if (wallTurn) wallTurn = 0;
    wallTilt = vehicleLift = vehicleSwing = vehicleSwingTarget = 0;
    sinceDrag = 0;
  }
  function drag(dx, dy) {
    glideTurn = glideTilt = 0;
    if (dx || dy) turnView(-dx * TURN, dy * TILT);
  }
  // Let go while still moving, the view glides briefly to a stop. Speeds are in pixels a second.
  function flick(speedX, speedY) {
    glideTurn = -speedX * TURN;
    glideTilt = speedY * TILT;
  }
  // Another place may frame her its own way: `view` is { elevation, near, lift, lens } in street metres,
  // `lens` being its angle in degrees. A longer lens stands further back by as much as it draws her closer.
  // `near` is how close it starts, as a share of the distance at which she is as large as on the street.
  // Whatever it leaves out stays as it was. From there the player zooms in or out as they like.
  // There the view always keeps to the player's hand: it rises over whatever is in the way, or draws in.
  const STREET_LENS = 284 / 570; // The tangent of half the angle the street is seen through.
  let unstaged = null, stageLift = 0, stageLens = null, stageReach = 1, stageLensReach = 1, stageShotNow = null;
  function stageCamera(view) {
    stageShotNow = null;
    if (view) {
      unstaged ??= { ...presets.third };
      presets.third.elevation = view.elevation ?? presets.third.elevation;
      stageLens = view.lens ?? null;
      stageLensReach = stageLens ? STREET_LENS / Math.tan(stageLens * Math.PI / 360) : 1;
      stageReach = stageLensReach * (view.near ?? 1);
      presets.third.distance = unstaged.distance * stageReach;
      stageLift = view.lift ?? 0;
    } else if (unstaged) { Object.assign(presets.third, unstaged); unstaged = null; stageLift = 0; stageLens = null; stageReach = 1; }
  }
  // A composed shot laid over the staged view by `amount`: { distance, elevation, side, lens, focus }, in metres and
  // radians, with the lens in degrees and `focus` a height. It may also be carried along: `x`, `z` and `lift` move it
  // bodily, `swing` turns it about her without turning which way she is steered, `roll` leans it and `push` brings it in. What the player tilts or zooms meanwhile is added to it.
  function stageShot(shot, amount = 1) {
    if (!shot || !unstaged) { stageShotNow = null; return; }
    const from = stageShotNow?.from ?? { ...presets.third };
    stageShotNow = { ...shot, amount, from };
  }
  /** Somebody shoulders past her: she gives way by so much, and the view goes with her. */
  function shove(x, z) { player.x += x; player.z += z; }
  // A slow turn of the view once the player's hands have been off it for `pause` seconds.
  function driftView(turn, pause = 1.5) {
    if (perspective !== 'third' || sinceDrag < pause) return false;
    orbitYaw = angle(orbitYaw + turn);
    return true;
  }
  function zoom(delta) {
    const preset = presets[perspective];
    if (unstaged && perspective === 'third') sinceDrag = 0;
    preset.distance = C(
      preset.distance * Math.exp(delta * 0.001),
      2.8 * cameraScale,
      (perspective === 'shoulder' ? 6 : unstaged ? 40 : 11.5) * cameraScale,
    );
  }
  function setCameraDistance(name) {
    const distance = cameraDistances[name] ?? thirdBaseDistance;
    presets.third.distance = distance * stageReach;
    if (unstaged) unstaged.distance = distance;
  }
  function reset(x, z, a = 0, yaw = a) {
    jumpsLeft = 2;
    glideX = glideZ = 0;
    rest();
    Object.assign(player, {
      x,
      z,
      a,
      y: 0,
      vy: 0,
      vx: 0,
      vz: 0,
      ride: null,
      stallRoof: null,
      platform: null,
      walking: false,
      running: false,
      reverse: false,
    });
    stepSmoothOffset = 0;
    climbPress = 0;
    slip = fallen = stumble = null;
    fallRest = 0;
    climb = null; poleClimb = null; poleJumpCarry = null; vault = null; roofJump = null; gapJump = null; landingCarry = null; recentRoofSpeed = 0; upgrade = null; flip = null;
    orbitYaw = yaw;
    resetCameraBoom();
  }
  /** Pushes her off her feet the way she faces. She goes down however low the drop, if there is room. */
  function push(rise, speed) {
    player.vy = rise;
    slip = { from: footHeight(), vx: Math.sin(player.a) * speed, vz: Math.cos(player.a) * speed, time: 0, kind: 'pushed', side: 'right', heading: player.a };
  }
  function localRide(v) {
    const c = Math.cos(v.a),
      s = Math.sin(v.a);
    return [v.x + player.rideX * c + player.rideZ * s, roofHeight(v, player.rideX, player.rideZ), v.z - player.rideX * s + player.rideZ * c];
  }
  function footHeight() {
    return player.y + humpHeight(player.x, player.z);
  }
  const climbable = v => v.type === 'bus' || v.type === 'keke';
  function vehicleTop(v) {
    const base = v.roofHeight ?? (cargoIndex(v) >= 0 ? 3.12 : v.type === 'bus' ? 2.2 : v.type === 'keke' ? 1.98 : 2.1);
    return base * vehicleVisualScale + humpVehicleHeight(v);
  }
  function roofLocal(v, x, z) {
    let dx = x - v.x,
      dz = z - v.z,
      c = Math.cos(v.a),
      s = Math.sin(v.a);
    return [dx * c - dz * s, dx * s + dz * c];
  }
  function roofBounds(v) {
    if (v.type === 'keke') {
      return {
        minU: -0.45 * vehicleVisualScale,
        maxU: 0.45 * vehicleVisualScale,
        minW: -0.45 * vehicleVisualScale,
        maxW: 0.85 * vehicleVisualScale,
      };
    }
    if (v.type === 'bus') {
      return {
        minU: -0.76 * vehicleVisualScale,
        maxU: 0.76 * vehicleVisualScale,
        minW: -1.25 * vehicleVisualScale,
        maxW: 1.72 * vehicleVisualScale,
      };
    }
    return {
      minU: -v.width * 0.41,
      maxU: v.width * 0.41,
      minW: -v.length * 0.41,
      maxW: v.length * 0.41,
    };
  }
  function onVehicleRoof(v, x, z) {
    if (v.extractionBike) return false;
    const [u, w] = roofLocal(v, x, z);
    const { minU, maxU, minW, maxW } = roofBounds(v);
    return u >= minU && u <= maxU && w >= minW && w <= maxW;
  }
  function vehicleVelocity(v) {
    if (!v) return { vx: 0, vz: 0 };
    const measured = vehicleMotion.get(v);
    if (measured && measured.hasDelta) return { vx: measured.vx, vz: measured.vz };
    const speed = Number.isFinite(v.v) ? v.v : 0;
    return { vx: -Math.sin(v.a) * speed, vz: -Math.cos(v.a) * speed };
  }
  function distanceToRoofEdge(v, x, z, dirX, dirZ) {
    const [u, w] = roofLocal(v, x, z);
    const c = Math.cos(v.a), s = Math.sin(v.a);
    const du = dirX * c - dirZ * s;
    const dw = dirX * s + dirZ * c;
    const { minU, maxU, minW, maxW } = roofBounds(v);
    const tu = du > 1e-5 ? (maxU - u) / du : du < -1e-5 ? (minU - u) / du : Infinity;
    const tw = dw > 1e-5 ? (maxW - w) / dw : dw < -1e-5 ? (minW - w) / dw : Infinity;
    return Math.max(0, Math.min(tu, tw));
  }
  function pickRoofLandingSpot(u0, w0, du, dw, minU, maxU, minW, maxW, entryDepth) {
    let tMin = -Infinity, tMax = Infinity;
    if (Math.abs(du) < 1e-6) {
      if (u0 < minU || u0 > maxU) tMin = Infinity;
    } else {
      let t1 = (minU - u0) / du, t2 = (maxU - u0) / du;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
    }
    if (Math.abs(dw) < 1e-6) {
      if (w0 < minW || w0 > maxW) tMin = Infinity;
    } else {
      let t1 = (minW - w0) / dw, t2 = (maxW - w0) / dw;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
    }
    if (tMin <= tMax && tMax > 0) {
      const enter = Math.max(0, tMin);
      const depth = Math.min(entryDepth, Math.max(0, tMax - enter) * 0.45);
      const s = enter + depth;
      return [C(u0 + du * s, minU, maxU), C(w0 + dw * s, minW, maxW)];
    }
    const cu = (minU + maxU) * 0.5, cw = (minW + maxW) * 0.5;
    const forwardS = Math.max(0, (cu - u0) * du + (cw - w0) * dw);
    const nearU = C(u0 + du * forwardS, minU, maxU);
    const nearW = C(w0 + dw * forwardS, minW, maxW);
    const toU = nearU - u0, toW = nearW - w0, toLen = Math.hypot(toU, toW);
    if (toLen > 1e-4) {
      const nudge = Math.min(entryDepth * 0.65, toLen * 0.25);
      return [C(nearU + (toU / toLen) * nudge, minU, maxU), C(nearW + (toW / toLen) * nudge, minW, maxW)];
    }
    return [nearU, nearW];
  }
  function roofHeight(v, u, w) {
    return vehicleTop(v) + roofCargoHeight(v, u, w);
  }
  // The drawn surface, where the model provides one. -Infinity means open air.
  function drawnHeight(v, u, w) {
    const height = vehicleSurface?.(v, u, w);
    if (height === null || height === undefined) return null;
    const cargo = roofCargoHeight(v, u, w);
    return Math.max(height + humpVehicleHeight(v), cargo > 0 ? vehicleTop(v) + cargo : -Infinity);
  }
  // Walk outward over the bodywork until it falls away. That is where legs can hang.
  function drawnEdge(v, side, along, fallback) {
    const near = u => Math.abs((drawnHeight(v, side * u, along) ?? -Infinity) - vehicleTop(v)) < height * .4;
    let edge = fallback * .6;
    while (edge > 0 && !near(edge)) edge -= .03; // Loads can be narrower than the roof under them.
    if (edge <= 0) return null;
    const level = drawnHeight(v, side * edge, along);
    let y = level;
    for (let u = edge; u < fallback * 1.6; u += .015) {
      const next = drawnHeight(v, side * u, along);
      if (next < level - height * .07) break;
      edge = u; y = next;
    }
    return { u: edge, y };
  }
  // Any walkable platform (steps, ledges, benches, verandas) can be a seat. Feel outward for
  // the nearest place the ground drops away, rather than listing seats object by object.
  let platformSeat = null;
  function findPlatformSeat(maxDistance) {
    const key = [player.platform, maxDistance, player.x.toFixed(3), player.z.toFixed(3), height.toFixed(3)];
    if (platformSeat && key.every((part, i) => part === platformSeat.key[i])) return platformSeat.seat;
    // A house roof slopes away on both sides and is far wider than a step, so she looks further.
    const foot = footHeight(), onRoof = foot > 2 || player.platform?.kind === 'houseRoof';
    const reach = Math.min(maxDistance + height * .2, onRoof ? 7 : 2.4);
    const nearby = platforms.filter(pl => !pl.jumpOnly &&
      player.x > pl.minX - reach - height && player.x < pl.maxX + reach + height &&
      player.z > pl.minZ - reach - height && player.z < pl.maxZ + reach + height);
    const floorAt = (x, z) => {
      let y = humpHeight(x, z);
      for (const pl of nearby) if (platformContains(pl, x, z)) y = Math.max(y, platformHeight(pl, x, z));
      if (onRoof) {
        y = Math.max(y, houseRoof(x, z) ?? -Infinity, solidTopAt(x, z, foot + MAX_STEP_UP, foot, true)?.y ?? -Infinity);
        for (const sr of stallRoofs) if (onStallRoof(sr, x, z)) y = Math.max(y, stallRoofHeight(sr, x, z));
      }
      return y;
    };
    // Up on a roof, chairs and posts on the ground below are nowhere near her legs.
    const legsClear = (x, z, level) => onRoof ? solidOverlapDepth(x, z, level - height * .5, false, .03) === 0 : clear(x, z, .03);
    const start = floorAt(player.x, player.z);
    const back = Math.min(.06, height * .09); // She stands just inside the edge she sits on.
    let best = null;
    for (let i = 0; i < 16; i++) {
      const a = i * PI / 8, dx = Math.sin(a), dz = Math.cos(a);
      let level = start; // Follows a slope, so only a sudden drop counts as an edge.
      for (let d = .02; d <= reach && (!best || d - back < best.distance); d += .02) {
        const x = player.x + dx * d, z = player.z + dz * d;
        const floor = floorAt(x, z), drop = level - floor;
        if (drop < -height * .06) break; // A step up or a wall is in the way.
        if (drop < height * .14) { level = floor; continue; }
        const edgeX = x - dx * .02, edgeZ = z - dz * .02;
        const distance = Math.max(0, d - .02 - back);
        const at = (out, side = 0) => [edgeX + dx * out + dz * side, edgeZ + dz * out - dx * side];
        const flat = [-.14, .14].every(side => Math.abs(floorAt(...at(-.03, height * side)) - level) < height * .06) &&
          Math.abs(floorAt(...at(-height * .16)) - level) < height * .06;
        const legRoom = [-.1, .1].every(side => legsClear(...at(height * .3, height * side), level) &&
          level - floorAt(...at(height * .3, height * side)) > height * .12);
        const backRoom = !use3dSolids || solidOverlapDepth(...at(-height * .22), level, false) < .06;
        if (distance <= maxDistance && flat && legRoom && backRoom) {
          const target = at(-back);
          best = {
            platform: player.platform, grounded: true, x: edgeX, z: edgeZ, y: level, yaw: a, spacious: true, foldedSupport: null,
            surfaceAt: floorAt, targetX: target[0], targetZ: target[1], distance,
            handSupports: [1, -1].map(side => {
              const [hx, hz] = at(-height * .28, side * height * .3);
              return { x: hx, z: hz, y: floorAt(hx, hz) };
            }),
          };
        }
        break;
      }
    }
    platformSeat = { key, seat: best };
    return best;
  }
  function surfaceHeight(v, x, z) {
    return roofHeight(v, ...roofLocal(v, x, z));
  }
  function setFootHeight(h) {
    player.y = Math.max(0, h - humpHeight(player.x, player.z));
  }
  function onStallRoof(sr, x, z) {
    if (!sr) return false;
    if (typeof sr.contains === 'function') return Boolean(sr.contains(x, z));
    return x >= sr.minX && x <= sr.maxX && z >= sr.minZ && z <= sr.maxZ;
  }
  function stallRoofHeight(sr, x, z) {
    return typeof sr.heightAt === 'function' ? sr.heightAt(x, z) : (sr.y ?? 3.1);
  }
  function aboveStallRoof(x, z, foot) {
    for (const sr of stallRoofs) {
      if (!onStallRoof(sr, x, z)) continue;
      if (foot >= stallRoofHeight(sr, x, z) - 0.28) return sr;
    }
    return null;
  }
  function boardStallRoof(sr) {
    player.ride = null;
    player.stallRoof = sr;
    player.platform = null;
    stepSmoothOffset = 0;
    player.vy = 0;
    setFootHeight(stallRoofHeight(sr, player.x, player.z));
  }
  function boardVehicle(v) {
    let p = player;
    [p.rideX, p.rideZ] = roofLocal(v, p.x, p.z);
    p.ride = v;
    p.stallRoof = null;
    p.platform = null;
    stepSmoothOffset = 0;
    p.rideYaw = v.a;
    p.vy = 0;
    setFootHeight(roofHeight(v, p.rideX, p.rideZ));
  }
  function platformContains(pl, x, z, pad = 0) {
    if (!pl) return false;
    if (typeof pl.contains === 'function') {
      if (pl.contains(x, z)) return true;
      if (pad > 0) {
        return pl.contains(x + pad, z) || pl.contains(x - pad, z) ||
          pl.contains(x, z + pad) || pl.contains(x, z - pad);
      }
      return false;
    }
    return x >= pl.minX - pad && x <= pl.maxX + pad && z >= pl.minZ - pad && z <= pl.maxZ + pad;
  }
  function platformHeight(pl, x, z) {
    return typeof pl.heightAt === 'function' ? pl.heightAt(x, z) : (pl.topY ?? 0);
  }
  function bestWalkablePlatform(x, z, foot, allowStepUp = true) {
    if (!platforms.length) return null;
    const limit = foot + (allowStepUp ? MAX_STEP_UP : AIR_STEP_LIP);
    let best = null;
    let bestY = -Infinity;
    for (const pl of platforms) {
      if (!platformContains(pl, x, z, 0)) continue;
      const y = platformHeight(pl, x, z);
      if (pl.jumpOnly && foot < y - 0.14) continue;
      if (y <= limit && y > bestY) {
        bestY = y;
        best = { platform: pl, y };
      }
    }
    return best;
  }
  function platformBlockDepth(x, z, foot, allowStepUp = true) {
    if (!platforms.length) return 0;
    const stepAllowance = allowStepUp ? MAX_STEP_UP : AIR_STEP_LIP;
    let maxDepth = 0;
    for (const pl of platforms) {
      if (!pl.blockBelow) continue;
      if (typeof pl.contains === 'function') {
        let h = null;
        if (pl.contains(x, z)) {
          h = platformHeight(pl, x, z);
        } else {
          const probePad = 0.10;
          for (const [px, pz] of [[x + probePad, z], [x - probePad, z], [x, z + probePad], [x, z - probePad]]) {
            if (pl.contains(px, pz)) {
              const candidate = platformHeight(pl, px, pz);
              if (h === null || candidate > h) h = candidate;
            }
          }
        }
        if (h !== null && h > foot + stepAllowance) {
          maxDepth = Math.max(maxDepth, (h - (foot + stepAllowance)) + 0.10);
        }
        continue;
      }
      const top = platformHeight(pl, x, z);
      if (top <= foot + stepAllowance) continue;
      const pad = PLATFORM_PAD;
      const d = Math.min(x - (pl.minX - pad), (pl.maxX + pad) - x, z - (pl.minZ - pad), (pl.maxZ + pad) - z);
      if (d > maxDepth) maxDepth = d;
    }
    return maxDepth;
  }
  function solidOverlapDepth(x, z, foot, allowStepUp = true, radius = bodyRadius) {
    let depth = Math.max(
      0,
      bounds.west + radius - x,
      x - (bounds.east - radius),
      bounds.south + radius - z,
      z - (bounds.north - radius),
    );
    if (!use3dSolids) return depth;
    const stepAllowance = allowStepUp ? MAX_STEP_UP : AIR_STEP_LIP;
    const head = foot + height;
    const row = solidRows.get(Math.floor(z));
    if (!row) return depth;
    for (let i = 0; i < row.length; i++) {
      const b = row[i];
      if (head <= b.minY + 0.04) continue;
      const clearance = b.walkableTop ? stepAllowance : 0.04;
      if (foot >= b.maxY - clearance) continue;
      const d = Math.min(
        x - b.minX + radius,
        b.maxX + radius - x,
        z - b.minZ + radius,
        b.maxZ + radius - z,
      );
      if (d > depth) depth = d;
    }
    return depth;
  }
  function ceilingHeightAbove(x, z, prevHead, nextHead) {
    let ceilY = Infinity;
    const headR = bodyRadius * 0.45;
    if (use3dSolids) {
      const row = solidRows.get(Math.floor(z));
      if (row) {
        for (let i = 0; i < row.length; i++) {
          const b = row[i];
          if (b.noCeiling || b.minY <= 0.4) continue;
          if ((b.maxX - b.minX) < 0.28 && (b.maxZ - b.minZ) < 0.28) continue;
          if (x < b.minX - headR || x > b.maxX + headR || z < b.minZ - headR || z > b.maxZ + headR) continue;
          if (b.minY >= prevHead - 0.12 && b.minY <= nextHead && b.minY < ceilY) {
            ceilY = b.minY;
          }
        }
      }
    }
    for (const sr of stallRoofs) {
      if (!onStallRoof(sr, x, z)) continue;
      const canopyY = stallRoofHeight(sr, x, z) - 0.06;
      if (canopyY >= prevHead - 0.12 && canopyY <= nextHead && canopyY < ceilY) {
        ceilY = canopyY;
      }
    }
    for (const box of roofBoxes) {
      if (stallRoofBoxOwner.has(box)) continue;
      const [left, bottom, start, right, , end] = box;
      if (bottom <= 0.4) continue;
      if (x < left - headR || x > right + headR || z < start - headR || z > end + headR) continue;
      if (bottom >= prevHead - 0.12 && bottom <= nextHead && bottom < ceilY) {
        ceilY = bottom;
      }
    }
    return ceilY;
  }
  function solidTopAt(x, z, limitY, foot, allowJumpOnly = true) {
    if (!use3dSolids) return null;
    const row = solidRows.get(Math.floor(z));
    if (!row) return null;
    let best = null;
    let bestY = -Infinity;
    for (let i = 0; i < row.length; i++) {
      const b = row[i];
      if (!b.walkableTop || b.maxY <= 0.05) continue;
      if ((b.maxX - b.minX) < 0.22 && (b.maxZ - b.minZ) < 0.22) continue;
      if (x < b.minX - SOLID_TOP_PAD || x > b.maxX + SOLID_TOP_PAD || z < b.minZ - SOLID_TOP_PAD || z > b.maxZ + SOLID_TOP_PAD) continue;
      if (b.jumpOnly && !allowJumpOnly && foot < b.maxY - 0.14) continue;
      if (b.maxY <= limitY && b.maxY > bestY) {
        bestY = b.maxY;
        best = {
          kind: 'solid',
          y: b.maxY,
          material: b.material || 'step',
          platform: { kind: 'solid', material: b.material || 'step', topY: b.maxY, solid: b },
        };
      }
    }
    return best;
  }
  function houseRoof(x, z) {
    let best = null;
    for (const h of houseRoofs) {
      const eaveX = h.eaveX ?? 0.2;
      const eaveZ = h.eaveZ ?? 0.2;
      const u = Math.abs(x - h.x), w = Math.abs(z - h.z);
      if (u > h.w / 2 + eaveX || w > h.d / 2 + eaveZ) continue;
      const rise = h.rise ?? 0.85;
      const y = h.flat ? h.h : h.h + rise * Math.max(0, 1 - u / (h.w / 2 + Math.max(0.2, eaveX)));
      if (best === null || y > best) best = y;
    }
    return best;
  }
  function bestStaticSupport(x, z, foot, allowStepUp = true) {
    const limit = foot + (allowStepUp ? MAX_STEP_UP : AIR_STEP_LIP);
    const humpY = humpHeight(x, z);
    let best = { kind: 'ground', y: humpY, material: humpY > 0.12 ? 'step' : 'ground', platform: null, stallRoof: null };
    const platHit = bestWalkablePlatform(x, z, foot, allowStepUp);
    if (platHit && platHit.y >= best.y - 0.005) {
      best = {
        kind: 'platform',
        y: platHit.y,
        material: platHit.platform.material || 'step',
        platform: platHit.platform,
        stallRoof: null,
      };
    }
    const solidHit = solidTopAt(x, z, limit, foot, !allowStepUp);
    if (solidHit && solidHit.y > best.y) {
      best = { ...solidHit, stallRoof: null };
    }
    const roofY = houseRoof(x, z);
    if (roofY !== null && roofY <= limit && roofY > best.y) {
      best = {
        kind: 'houseRoof',
        y: roofY,
        material: 'tin_roof',
        platform: { kind: 'houseRoof', material: 'tin_roof', topY: roofY },
        stallRoof: null,
      };
    }
    for (const sr of stallRoofs) {
      if (!onStallRoof(sr, x, z)) continue;
      const sy = stallRoofHeight(sr, x, z);
      if (sy <= limit && sy > best.y) {
        best = {
          kind: 'stallRoof',
          y: sy,
          material: 'keke',
          platform: null,
          stallRoof: sr,
        };
      }
    }
    return best;
  }
  function supportHeightBelow(x = player.x, z = player.z, foot = footHeight()) {
    let bestY = humpHeight(x, z);
    const limit = foot + 0.12;
    for (const pl of platforms) {
      if (!platformContains(pl, x, z, 0)) continue;
      const y = platformHeight(pl, x, z);
      if (y <= limit && y > bestY) bestY = y;
    }
    const solidHit = solidTopAt(x, z, limit, foot, true);
    if (solidHit && solidHit.y > bestY) bestY = solidHit.y;
    const hr = houseRoof(x, z);
    if (hr !== null && hr <= limit && hr > bestY) bestY = hr;
    for (const sr of stallRoofs) {
      if (!onStallRoof(sr, x, z)) continue;
      const sy = stallRoofHeight(sr, x, z);
      if (sy <= limit && sy > bestY) bestY = sy;
    }
    for (const v of traffic) {
      if (v.remove || !onVehicleRoof(v, x, z)) continue;
      const vy = surfaceHeight(v, x, z);
      if (vy <= limit && vy > bestY) bestY = vy;
    }
    return bestY;
  }
  function startSlip(foot, ride) {
    const drop = foot - supportHeightBelow(player.x, player.z, foot);
    if (fallRest > 0 || drop < LOW_DROP) return;
    const low = drop < FALL_DROP;
    if (low && (!mishaps || random() >= ODDS.lowDrop)) return;
    const carried = vehicleVelocity(ride), fast = !low && Math.hypot(carried.vx, carried.vz) >= FALL_RIDE_SPEED;
    let vx = player.vx + carried.vx, vz = player.vz + carried.vz;
    const speed = Math.hypot(vx, vz), keep = speed > 4.5 ? 4.5 / speed : 1;
    vx *= keep; vz *= keep;
    // Which way she topples: 0 is straight ahead, and positive is toward her right.
    const toward = speed > .3 ? angle(Math.atan2(vx, vz) - player.a) : 0;
    const kind = low ? 'misstep' : fast && Math.abs(toward) <= 2.2 ? 'thrown' : Math.abs(toward) < .9 ? 'forward' : Math.abs(toward) > 2.2 ? 'backward' : 'sideways';
    slip = {
      from: foot, vx, vz, time: 0, kind, side: toward > 0 ? 'right' : 'left',
      heading: kind === 'sideways' ? player.a + toward - Math.sign(toward) * Math.PI / 2
        : kind === 'backward' ? Math.atan2(-vx, -vz) : speed > .3 ? Math.atan2(vx, vz) : player.a,
    };
  }
  // Going down where she stands, or nearly: `kind` is how.
  function goDown(kind) {
    if (kind !== 'stumble' && (gentleFalls || !roomToFall(.5, kind === 'backward'))) kind = 'stumble';
    if (gentleFalls) return null;
    const back = kind === 'backward', hold = back ? -.9 : kind === 'slip' ? .5 : .8;
    const vx = back ? Math.sin(player.a) * WALK_SPEED * hold : pace.x * hold, vz = back ? Math.cos(player.a) * WALK_SPEED * hold : pace.z * hold;
    const side = random() < .5 ? 'left' : 'right', full = kind !== 'stumble';
    if (full) fallen = { time: 0, vx, vz, kind, side };
    else stumble = { time: 0, vx, vz, kind, side };
    fallRest = full ? FALL_REST : CATCH_REST;
    return { full, kind, side, drop: 0, delay: HITS[kind] ?? 0 };
  }
  // What could trip her up on the ground this step. `rose` is how far the ground came up under her.
  function mishap(dt, { rose, bumped, speed }) {
    const turned = pace.reversing && !wasReversing;
    wasReversing = pace.reversing;
    if (!mishaps || fallRest > 0 || slip || fallen || stumble || player.ride || player.stallRoof || player.platform?.kind === 'houseRoof') return null;
    const fast = speed > RUN_SPEED * speedScale * .7;
    if (bumped && fast) return random() < ODDS.bump ? goDown('backward') : null;
    if (rose > KERB && speed > .5) return random() < ODDS.kerbUp * (fast ? 1 : .4) ? goDown(fast ? 'trip' : 'stumble') : null;
    if (rose < -KERB && speed > .5) return random() < ODDS.kerbDown * (fast ? 1 : .4) ? goDown('misstep') : null;
    if (turned && fast) return random() < ODDS.turn ? goDown('slip') : null;
    if (!fast || random() >= ODDS.run * dt) return null;
    const pick = random();
    return goDown(pick < .45 ? 'trip' : pick < .6 ? 'slip' : 'stumble');
  }
  // Somewhere flat with room for her whole body, lying the way she faces. Half over a kerb will do for a trip.
  function roomToFall(least = 0, behind = false) {
    if (player.ride || player.stallRoof || player.platform?.kind === 'houseRoof') return false;
    const foot = footHeight(), sin = Math.sin(player.a), cos = Math.cos(player.a), reach = Math.max(least, height * .42);
    return (behind ? [-1, -.5] : [-1, -.5, .5, 1]).every(d => {
      const x = player.x + sin * reach * d, z = player.z + cos * reach * d;
      return !blocked(x, z, foot, false, false) && Math.abs(supportHeightBelow(x, z, foot) - foot) < (least ? .2 : .1);
    });
  }
  function carryRider() {
    let p = player,
      v = p.ride;
    if (!v) return;
    if (v.remove || !traffic.includes(v)) {
      p.ride = null;
      p.vy = 0;
      return;
    }
    let q = localRide(v);
    p.x = q[0];
    p.z = q[2];
    setFootHeight(q[1]);
    p.a = angle(p.a + angle(v.a - p.rideYaw));
    p.rideYaw = v.a;
    p.vy = 0;
  }
  function elevatedAbove(v) {
    return player.ride === v || footHeight() >= vehicleTop(v) - 0.015;
  }
  // Do not descend into a vehicle's side panel after missing a roof. Find the nearest clear side.
  function clearVehicleSides(v, foot) {
    let p = player,
      [u, w] = roofLocal(v, p.x, p.z),
      r = pedRadius() + vehicleMargin + 0.04,
      c = Math.cos(v.a),
      s = Math.sin(v.a),
      hw = v.width / 2 + r,
      hl = v.length / 2 + r;
    let options = [
      [hw, C(w, -hl, hl)],
      [-hw, C(w, -hl, hl)],
      [C(u, -hw, hw), hl],
      [C(u, -hw, hw), -hl],
    ].sort((a, b) => Math.hypot(a[0] - u, a[1] - w) - Math.hypot(b[0] - u, b[1] - w));
    for (let [a, b] of options) {
      let x = v.x + a * c + b * s,
        z = v.z - a * s + b * c;
      if (
        !blocked(x, z, foot) &&
        traffic.every(
          (o) => o === v || o.remove || foot >= vehicleTop(o) - 0.02 || pedClearance(o, o.x, o.z, o.a, x, z) >= 0.04,
        )
      ) {
        p.x = x;
        p.z = z;
        return true;
      }
    }
    return false;
  }

  function roofOverlap(x, z, foot) {
    let depth = 0;
    const pad = 0.38 * cameraScale;
    for (const box of roofBoxes) {
      const [left, bottom, start, right, top, end] = box;
      const owner = stallRoofBoxOwner.get(box);
      if (owner && (player.stallRoof === owner || !onStallRoof(owner, x, z) || foot >= stallRoofHeight(owner, x, z) - 0.34)) continue;
      if (bottom >= foot + height || top <= foot) continue;
      depth = Math.max(depth, Math.min(x - left + pad, right + pad - x, z - start + pad, end + pad - z));
    }
    return depth;
  }

  function blocked(x, z, foot, quadruped = false, allowStepUp = true) {
    // A jump, landing or relocation can leave an actor partly inside a collider.
    // Let movement reduce that overlap while keeping entry into solid objects blocked.
    if (use3dSolids) {
      const solidDepth = solidOverlapDepth(x, z, foot, allowStepUp, walkRadius);
      if (solidDepth > 0 && solidDepth >= solidOverlapDepth(player.x, player.z, foot, allowStepUp, walkRadius)) return true;
    } else {
      if (worldBounds) {
        const out = Math.max(
          (worldBounds.west + bodyRadius) - x,
          x - (worldBounds.east - bodyRadius),
          (worldBounds.south + bodyRadius) - z,
          z - (worldBounds.north - bodyRadius),
        );
        if (out > 0) {
          const curOut = Math.max(
            (worldBounds.west + bodyRadius) - player.x,
            player.x - (worldBounds.east - bodyRadius),
            (worldBounds.south + bodyRadius) - player.z,
            player.z - (worldBounds.north - bodyRadius),
          );
          if (out >= curOut) return true;
        }
      }
      const onWalkableStallRoof = Boolean(aboveStallRoof(x, z, foot));
      const hr = houseRoof(x, z);
      const onHouseRoof = hr !== null && foot >= hr - 0.04;
      if (!onHouseRoof && !onWalkableStallRoof && !clear(x, z) &&
          (!overlapDepth || overlapDepth(x, z) >= overlapDepth(player.x, player.z))) return true;
    }
    const platDepth = platformBlockDepth(x, z, foot, allowStepUp);
    if (platDepth > 0 && platDepth >= platformBlockDepth(player.x, player.z, foot, allowStepUp)) return true;
    for (const v of traffic) {
      if (v.remove) continue;
      const top = vehicleTop(v);
      if (gapJump && v === gapJump.target && foot >= top - 0.65) {
        if (foot < surfaceHeight(v, x, z) - 0.2 && roofCargoHeight(v, ...roofLocal(v, x, z)) > 0.35) return true;
        continue;
      }
      if (foot >= top - 0.025) {
        if (foot < surfaceHeight(v, x, z) - 0.025) return true;
        continue;
      }
      const gap = pedClearance(v, v.x, v.z, v.a, x, z);
      if (gap < vehicleMargin && gap <= pedClearance(v, v.x, v.z, v.a, player.x, player.z) + 1e-6) return true;
    }
    const depth = roofOverlap(x, z, foot);
    return depth > 0 && depth >= roofOverlap(player.x, player.z, foot);
  }
  function climbPoint(v, u, w) {
    return { x: v.x + u * Math.cos(v.a) + w * Math.sin(v.a), z: v.z - u * Math.sin(v.a) + w * Math.cos(v.a) };
  }
  function startPoleClimb(pole) {
    const dx = player.x - pole.x, dz = player.z - pole.z;
    const theta = Math.hypot(dx, dz) > 0.04
      ? Math.atan2(dx, dz)
      : (pole.side > 0 ? -PI / 2 : PI / 2);
    const standOff = pole.radius + 0.26;
    const px = pole.x + Math.sin(theta) * standOff;
    const pz = pole.z + Math.cos(theta) * standOff;
    const groundAt = humpHeight(px, pz);
    const startFoot = C(footHeight(), groundAt, Math.max(groundAt, pole.maxY - 0.08));
    player.ride = null;
    player.stallRoof = null;
    player.platform = null;
    stepSmoothOffset = 0;
    player.vy = 0;
    gapJump = null;
    roofJump = null;
    poleJumpCarry = null;
    upgrade = null;
    flip = null;
    poleClimb = {
      kind: 'pole',
      pole,
      theta,
      standOff,
      foot: startFoot, caught: startFoot, ground: groundAt,
      from: { x: player.x, z: player.z }, time: 0,
      cycle: 0,
      lastStepIndex: 0,
      progress: 0.15,
      descending: false,
      climbingUp: false,
      handTarget: { x: pole.x + Math.sin(theta) * pole.radius, y: startFoot + POLE_REACH, z: pole.z + Math.cos(theta) * pole.radius },
    };
  }
  function advancePoleClimb(dt, held, jumpRequested, mantleRequested) {
    const pc = poleClimb;
    const pole = pc.pole;
    const keys = Object.fromEntries([...held].map(k => [k, true]));
    const verticalInput = Number(!!keys.forward) - Number(!!keys.backward);
    const orbitInput = Number(!!keys.right) - Number(!!keys.left);
    pc.progress = Math.min(1, pc.progress + dt * 6.5);

    const mountAdjacentStallRoof = (sr) => {
      // Reach across from the post, catch the canopy's front edge and pull up.
      const x = (sr.side > 0 ? sr.minX : sr.maxX) - sr.side * 0.5, z = C(pole.z, sr.minZ + 0.3, sr.maxZ - 0.3);
      const tops = nearbyTops(x, z, 1.6);
      const hit = rimAhead(tops, x, z, sr.side * PI / 2, pc.foot + 0.3, pc.foot + HANG + 0.5, 1.3);
      const rim = hit && settleRim(tops, hit, -sr.side, 0);
      if (rim) {
        poleClimb = null;
        startEdgeClimb(rim, true);
        return advanceEdgeClimb(0, new Set(), false, false);
      }
      let targetX = C(pole.x + sr.side * 0.34, sr.minX + 0.14, sr.maxX - 0.14);
      let targetZ = C(pole.z, sr.minZ + 0.2, sr.maxZ - 0.2);
      if (!onStallRoof(sr, targetX, targetZ)) {
        // For torn canopies, step inward toward the intact inner tarp beside the building wall.
        const innerX = sr.side > 0 ? sr.maxX - 0.22 : sr.minX + 0.22;
        if (onStallRoof(sr, innerX, targetZ)) {
          targetX = innerX;
        } else {
          const midZ = (sr.minZ + sr.maxZ) * 0.5;
          if (onStallRoof(sr, innerX, midZ)) {
            targetX = innerX;
            targetZ = midZ;
          }
        }
      }
      player.x = targetX;
      player.z = targetZ;
      boardStallRoof(sr);
      poleClimb = null;
      jumpsLeft = 2;
      return {
        distance: 0, jumped: false, doubleHop: false, landed: true,
        impactVelocity: 1.8, surfaceRelativeSpeed: 0, surface: 'keke',
        takeoffSurface: null, takeoffSpeed: 0,
        climbStep: null, climbLanded: true, climbDescending: false,
        landingStyle: 'standard', landingMode: 'two-foot', landingLead: 0,
      };
    };

    if (mantleRequested) {
      if (pole.stallRoof && pc.foot >= pole.maxY - POLE_REACH - 0.1) {
        return mountAdjacentStallRoof(pole.stallRoof);
      }
      poleClimb = null;
      player.vy = -0.6;
      jumpsLeft = 1;
      return null;
    }

    if (jumpRequested) {
      const gravity = 11.5;
      let dirX = Math.sin(pc.theta), dirZ = Math.cos(pc.theta);
      if (perspective === 'third' && (verticalInput || orbitInput)) {
        const heading = angle(orbitYaw + cameraOrbit);
        const ix = orbitInput * Math.cos(heading) + verticalInput * Math.sin(heading);
        const iz = -orbitInput * Math.sin(heading) + verticalInput * Math.cos(heading);
        const ilen = Math.hypot(ix, iz);
        if (ilen > 0.01) { dirX = ix / ilen; dirZ = iz / ilen; }
      }
      // If a walkable stall roof, balcony, or building roof sits beside this pole and the leap aims near it, assist cleanly onto it.
      let launchVy = 6.2;
      let launchSpeed = 3.4 * speedScale;
      let bestTarget = null, bestDist = Infinity;
      for (const sr of stallRoofs) {
        let cx = C(player.x, sr.minX + 0.18, sr.maxX - 0.18);
        let cz = C(player.z, sr.minZ + 0.22, sr.maxZ - 0.22);
        if (!onStallRoof(sr, cx, cz)) {
          cx = sr.side > 0 ? sr.maxX - 0.22 : sr.minX + 0.22;
          if (!onStallRoof(sr, cx, cz)) continue;
        }
        const d = Math.hypot(cx - player.x, cz - player.z);
        if (d > 3.2) continue;
        const align = d > 0.05 ? ((cx - player.x) * dirX + (cz - player.z) * dirZ) / d : 1;
        const rise = stallRoofHeight(sr, cx, cz) - pc.foot;
        if (align > 0.28 && rise <= 2.6 && d < bestDist) {
          bestDist = d;
          bestTarget = { cx, cz, d, rise };
        }
      }
      for (const h of houseRoofs) {
        const eaveX = h.eaveX ?? 0.2;
        const eaveZ = h.eaveZ ?? 0.2;
        const cx = C(player.x, h.x - h.w / 2 - eaveX + 0.35, h.x + h.w / 2 + eaveX - 0.35);
        const cz = C(player.z, h.z - h.d / 2 - eaveZ + 0.35, h.z + h.d / 2 + eaveZ - 0.35);
        const d = Math.hypot(cx - player.x, cz - player.z);
        if (d > 3.8) continue;
        const align = d > 0.05 ? ((cx - player.x) * dirX + (cz - player.z) * dirZ) / d : 1;
        const top = houseRoof(cx, cz);
        if (top === null) continue;
        const rise = top - pc.foot;
        if (align > 0.28 && rise >= -2.5 && rise <= 2.8 && d < bestDist) {
          bestDist = d;
          bestTarget = { cx, cz, d, rise };
        }
      }
      if (bestTarget) {
        const { cx, cz, d, rise } = bestTarget;
        launchVy = Math.max(launchVy, Math.sqrt(2 * gravity * Math.max(0.45, rise + 0.48)));
        const flight = (launchVy + Math.sqrt(Math.max(0.1, launchVy * launchVy - 2 * gravity * rise))) / gravity;
        launchSpeed = C(d / Math.max(0.25, flight), 2.2, 5.4 * speedScale);
        if (d > 0.05) {
          dirX = (cx - player.x) / d;
          dirZ = (cz - player.z) / d;
        }
      }
      poleClimb = null;
      player.vy = launchVy;
      player.a = Math.atan2(dirX, dirZ);
      jumpsLeft = 1;
      poleJumpCarry = { vx: dirX * launchSpeed, vz: dirZ * launchSpeed, timer: 0.36 };
      return {
        distance: 0, jumped: true, doubleHop: false, landed: false,
        impactVelocity: 0, surfaceRelativeSpeed: 0, surface: 'step',
        takeoffSurface: 'step', takeoffSpeed: launchVy,
        climbStep: null, climbLanded: false, climbDescending: false,
        landingStyle: null, landingMode: null, landingLead: 0,
      };
    }

    // She strikes her opening line before she climbs out of it, then goes up a pull at a time.
    const climbVel = verticalInput > 0 ? (pc.time < POLE_ENTRANCE ? 0 : 1.5 * speedScale) : verticalInput < 0 ? -2.35 * speedScale : 0;
    if (orbitInput) {
      const nextTheta = angle(pc.theta + orbitInput * 2.15 * dt);
      const nx = pole.x + Math.sin(nextTheta) * pc.standOff;
      const nz = pole.z + Math.cos(nextTheta) * pc.standOff;
      if (Math.abs(nx) < 8.02 || pc.foot >= 3.0) { pc.theta = nextTheta; }
    }

    const px = pole.x + Math.sin(pc.theta) * pc.standOff;
    const pz = pole.z + Math.cos(pc.theta) * pc.standOff;
    const groundAt = pc.ground = humpHeight(px, pz);
    pc.foot += climbVel * dt;

    if (climbVel > 0 && pole.stallRoof && pc.foot >= pole.maxY - POLE_REACH + 0.1) {
      return mountAdjacentStallRoof(pole.stallRoof);
    }

    if (climbVel < 0 && pc.foot <= groundAt + 0.04) {
      player.x = px;
      player.z = pz;
      setFootHeight(groundAt);
      player.vy = 0;
      poleClimb = null;
      jumpsLeft = 2;
      return {
        distance: 0, jumped: false, doubleHop: false, landed: true,
        impactVelocity: 2.2, surfaceRelativeSpeed: 0, surface: 'ground',
        takeoffSurface: null, takeoffSpeed: 0,
        climbStep: null, climbLanded: true, climbDescending: true,
        landingStyle: 'standard', landingMode: 'two-foot', landingLead: 0,
      };
    }

    pc.foot = C(pc.foot, groundAt, pole.maxY);
    pc.time += dt;
    const grab = C(pc.time / 0.16, 0, 1), near = grab * grab * (3 - 2 * grab);
    player.x = pc.from.x + (px - pc.from.x) * near;
    player.z = pc.from.z + (pz - pc.from.z) * near;
    setFootHeight(pc.foot);
    const facing = Math.atan2(pole.x - px, pole.z - pz);
    player.a = angle(player.a + angle(facing - player.a) * (1 - Math.exp(-16 * dt)));
    player.vy = 0;
    player.vx = 0;
    player.vz = 0;
    player.walking = false;
    player.running = false;

    const activity = Math.abs(climbVel) * 4.2 + Math.abs(orbitInput) * 1.4;
    pc.cycle += activity * dt;
    const stepIndex = Math.floor(pc.cycle / PI);
    let climbStep = null;
    if (activity > 0.1 && stepIndex !== pc.lastStepIndex) {
      pc.lastStepIndex = stepIndex;
      climbStep = {
        descending: climbVel < 0,
        material: 'step',
        pressure: climbVel < 0 ? 0.52 : 0.48,
      };
    }
    pc.descending = climbVel < -0.05;
    pc.climbingUp = climbVel > 0.05;
    const gripX = pole.x + Math.sin(pc.theta) * pole.radius;
    const gripZ = pole.z + Math.cos(pc.theta) * pole.radius;
    pc.handTarget = { x: gripX, y: pc.foot + POLE_REACH, z: gripZ };

    return {
      distance: 0, jumped: false, doubleHop: false, landed: false,
      impactVelocity: 0, surfaceRelativeSpeed: 0, surface: 'step',
      takeoffSurface: null, takeoffSpeed: 0,
      climbStep, climbLanded: false, climbDescending: pc.descending,
      landingStyle: null, landingMode: null, landingLead: 0,
    };
  }
  function probeElevatedSurfaceAt(x, z, minY, maxY) {
    let best = null;
    let bestY = -Infinity;
    const consider = (y, material, stallRoof = null, platform = null) => {
      if (y < minY || y > maxY || y <= bestY) return;
      bestY = y;
      best = { y, material, stallRoof, platform };
    };
    for (const sr of stallRoofs) {
      if (!onStallRoof(sr, x, z)) continue;
      consider(stallRoofHeight(sr, x, z), 'keke', sr, null);
    }
    for (const pl of platforms) {
      if (!platformContains(pl, x, z, 0)) continue;
      consider(platformHeight(pl, x, z), pl.material || 'step', null, pl);
    }
    if (use3dSolids) {
      const row = solidRows.get(Math.floor(z));
      if (row) {
        for (let i = 0; i < row.length; i++) {
          const b = row[i];
          if (!b.walkableTop || b.maxY <= 0.05) continue;
          if ((b.maxX - b.minX) < 0.24 && (b.maxZ - b.minZ) < 0.24) continue;
          if (x < b.minX - 0.04 || x > b.maxX + 0.04 || z < b.minZ - 0.04 || z > b.maxZ + 0.04) continue;
          consider(b.maxY, b.material || 'step', null, { kind: 'solid', material: b.material || 'step', topY: b.maxY, solid: b });
        }
      }
    }
    const hr = houseRoof(x, z);
    if (hr !== null) {
      consider(hr, 'tin_roof', null, { kind: 'houseRoof', material: 'tin_roof', topY: hr });
    }
    return best;
  }
  function landingSpotClear(x, z, topY, actorHeight) {
    if (use3dSolids && solidOverlapDepth(x, z, topY + 0.05, false, bodyRadius * 0.85) > 0.04) return false;
    if (platformBlockDepth(x, z, topY + 0.05, false) > 0.04) return false;
    const ceilY = ceilingHeightAbove(x, z, topY + 0.1, topY + actorHeight + 0.04);
    if (ceilY < topY + actorHeight) return false;
    return true;
  }
  const isAirborne = () => !player.ride && !player.stallRoof && !player.platform && !poleClimb && (player.y > 0.001 || player.vy > 0);
  // ---- Climbing -------------------------------------------------------------------------
  // One move serves every edge: roofs, canopies, balconies, walls and vehicles. She reaches for
  // the rim, hangs from it if it is above her, pulls and pushes herself up, and steps on.
  // Vehicle rims are kept in the vehicle's own frame, so a moving one carries her.
  function rimWorld(rim) {
    const v = rim.vehicle;
    if (!v) return rim;
    const c = Math.cos(v.a), s = Math.sin(v.a), p = climbPoint(v, rim.u, rim.w);
    return { ...rim, ...p, y: rim.h + humpVehicleHeight(v),
      nx: rim.nu * c + rim.nw * s, nz: -rim.nu * s + rim.nw * c, landY: rim.landH + humpVehicleHeight(v) };
  }
  // Highest walkable top within a height band, from only what stands close by.
  function nearbyTops(x, z, reach) {
    const close = o => o.minX === undefined || (o.minX <= x + reach && o.maxX >= x - reach && o.minZ <= z + reach && o.maxZ >= z - reach);
    const flats = platforms.filter(pl => !pl.jumpOnly && close(pl)), cloths = stallRoofs.filter(close);
    const solids = new Set();
    for (let row = Math.floor(z - reach); row <= Math.floor(z + reach); row++) {
      for (const b of solidRows.get(row) ?? []) {
        // Lamp arms and other thin overhead bars are not places to stand.
        const bar = b.minY > 1.5 && b.maxY - b.minY < .5 && Math.min(b.maxX - b.minX, b.maxZ - b.minZ) < .5;
        if (b.walkableTop && !b.jumpOnly && !bar && b.maxY > .05 && close(b)) solids.add(b);
      }
    }
    return (px, pz, low, high) => {
      let best = null;
      const consider = (y, make) => { if (y >= low && y <= high && (!best || y > best.y)) best = { y, ...make() }; };
      for (const b of solids) if (px >= b.minX && px <= b.maxX && pz >= b.minZ && pz <= b.maxZ) {
        consider(b.maxY, () => ({ material: b.material, platform: { kind: 'solid', material: b.material, topY: b.maxY, solid: b } }));
      }
      for (const pl of flats) if (platformContains(pl, px, pz)) {
        consider(platformHeight(pl, px, pz), () => ({ material: pl.material || 'step', platform: pl }));
      }
      const roof = houseRoof(px, pz);
      if (roof !== null) consider(roof, () => ({ material: 'tin_roof', platform: { kind: 'houseRoof', material: 'tin_roof', topY: roof } }));
      for (const sr of cloths) if (onStallRoof(sr, px, pz)) consider(stallRoofHeight(sr, px, pz), () => ({ material: 'keke', stallRoof: sr }));
      return best;
    };
  }
  // Walk forward until something rises out of the ground, then close in on its rim.
  function rimAhead(tops, x, z, yaw, low, high, reach) {
    const dx = Math.sin(yaw), dz = Math.cos(yaw), step = .07;
    if (tops(x, z, low, high)) return null;
    for (let d = step; d <= reach; d += step) {
      let hit = tops(x + dx * d, z + dz * d, low, high);
      if (!hit) continue;
      let near = d - step, far = d;
      for (let i = 0; i < 4; i++) {
        const mid = (near + far) / 2, at = tops(x + dx * mid, z + dz * mid, low, high);
        if (at) { far = mid; hit = at; } else near = mid;
      }
      return { ...hit, d: far, x: x + dx * far, z: z + dz * far };
    }
    return null;
  }
  // Where she ends up standing: just past the rim, or down behind a thin wall.
  function settleRim(tops, hit, nx, nz) {
    const inside = .44, x = hit.x - nx * inside, z = hit.z - nz * inside;
    const fits = (px, pz, y) => landingSpotClear(px, pz, y, CLIMB_HEADROOM);
    let land = tops(x, z, hit.y - .45, hit.y + .45), at = { x, z };
    if (!land) {
      const below = tops(x, z, hit.y - 1.4, hit.y + .45);
      if (below) land = below;
      else { at = { x: hit.x - nx * .12, z: hit.z - nz * .12 }; land = tops(at.x, at.z, hit.y - .1, hit.y + .1); }
    }
    if (!land || !fits(at.x, at.z, land.y)) return null;
    return { kind: 'edge', vehicle: null, x: hit.x, y: hit.y, z: hit.z, nx, nz,
      inside: Math.hypot(hit.x - at.x, hit.z - at.z), landY: land.y,
      material: land.material ?? hit.material, platform: land.platform ?? null, stallRoof: land.stallRoof ?? null };
  }
  function findStaticRim(low, high, reach) {
    const foot = footHeight(), tops = nearbyTops(player.x, player.z, reach + .8);
    // A canopy straight overhead is a ceiling, not something to climb.
    const ceiling = tops(player.x, player.z, foot + low, foot + high + 1.5);
    let limit = foot + high;
    if (ceiling) {
      for (let y = foot + low; y < limit; y += .1) if (tops(player.x, player.z, foot + low, y)) { limit = y - .2; break; }
    }
    const solidCeiling = ceilingHeightAbove(player.x, player.z, foot + 1.2, foot + high + 1.5);
    limit = Math.min(limit, solidCeiling - .1);
    let best = null;
    for (const turn of [0, .3, -.3, .62, -.62]) {
      const yaw = player.a + turn;
      const hit = rimAhead(tops, player.x, player.z, yaw, foot + low, limit, reach);
      if (!hit) continue;
      // Compare two parallel lines to learn which way the rim runs.
      const sx = Math.cos(yaw) * .14, sz = -Math.sin(yaw) * .14;
      const band = [Math.max(foot + low, hit.y - .3), Math.min(limit, hit.y + .3)];
      const right = rimAhead(tops, player.x + sx, player.z + sz, yaw, ...band, reach + .3);
      const left = rimAhead(tops, player.x - sx, player.z - sz, yaw, ...band, reach + .3);
      if (!right || !left) continue;
      const facing = yaw - Math.atan2(right.d - left.d, .28);
      const off = Math.abs(angle(facing - player.a));
      if (off > 1.1) continue;
      const score = hit.d + off * .4 + Math.abs(turn) * .3;
      if (best && score >= best.score) continue;
      const rim = settleRim(tops, hit, -Math.sin(facing), -Math.cos(facing));
      if (rim) best = { ...rim, score };
    }
    return best;
  }
  function vehicleRims(v) {
    const { minU, maxU, minW, maxW } = roofBounds(v), top = roofHeight(v, 0, 0) - humpVehicleHeight(v);
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([nu, nw]) => at => {
      let u = nu ? (nu > 0 ? maxU : minU) : C(at[0], minU + .25, maxU - .25);
      let w = nw ? (nw > 0 ? maxW : minW) : C(at[1], minW + .25, maxW - .25);
      let h = top;
      // Follow the drawn body out to where it falls away.
      for (let i = 0; i < 28; i++) {
        const next = drawnHeight(v, u + nu * .02, w + nw * .02);
        if (next === null || next < top + humpVehicleHeight(v) - .16) break;
        u += nu * .02; w += nw * .02; h = next - humpVehicleHeight(v);
      }
      // Below the roof the body can stick out further, such as a bus's nose.
      let wall = 0;
      while (wall < 1 && Number.isFinite(drawnHeight(v, u + nu * (wall + .02), w + nw * (wall + .02)) ?? NaN)) wall += .02;
      return { kind: 'edge', vehicle: v, u, w, h, nu, nw, wall, inside: .44, landH: top, material: v.type === 'keke' ? 'keke' : 'bus' };
    });
  }
  function rimClear(rim, foot) {
    if (rim.wall > .4) return false; // Too far out to hang from without going through it.
    const r = rimWorld(rim), v = rim.vehicle;
    const out = { x: r.x + r.nx * .3, z: r.z + r.nz * .3 }, stand = { x: r.x - r.nx * r.inside, z: r.z - r.nz * r.inside };
    const other = (point, y) => traffic.some(o => o !== v && !o.remove && surfaceHeight(o, point.x, point.z) > y - .04 &&
      pedClearance(o, o.x, o.z, o.a, point.x, point.z) < .04);
    const free = (point, y) => (use3dSolids ? solidOverlapDepth(point.x, point.z, y, false, .1) === 0 : clear(point.x, point.z, y)) && !other(point, y);
    return free(out, foot) && free(stand, r.landY + .05) &&
      roofCargoHeight(v, rim.u - rim.nu * r.inside, rim.w - rim.nw * r.inside) <= .05;
  }
  function findVehicleRim(low, high, reach) {
    const foot = footHeight();
    let best = null;
    for (const v of traffic) {
      if (v.remove || v.extractionBike || !climbable(v) || Math.hypot(v.x - player.x, v.z - player.z) > 5) continue;
      const at = roofLocal(v, player.x, player.z);
      for (const make of vehicleRims(v)) {
        const rim = make(at), r = rimWorld(rim), rise = r.y - foot;
        if (rise < low || rise > high) continue;
        const outward = (player.x - r.x) * r.nx + (player.z - r.z) * r.nz;
        const d = Math.hypot(player.x - r.x, player.z - r.z);
        const off = Math.abs(angle(Math.atan2(-r.nx, -r.nz) - player.a));
        if (outward < -.05 || d > reach || off > 1.1) continue;
        const score = d + off * .4;
        if ((!best || score < best.score) && rimClear(rim, Math.max(foot, r.y - HANG))) best = { ...rim, score };
      }
    }
    return best;
  }
  function findPole() {
    const foot = footHeight(), flying = isAirborne();
    let best = null;
    for (const pole of climbablePoles) {
      if (foot < pole.minY - .15 || foot > pole.maxY - .4) continue;
      const dx = pole.x - player.x, dz = pole.z - player.z, d = Math.hypot(dx, dz) - pole.radius;
      if (d > (flying ? 1.05 : player.stallRoof ? .98 : .8)) continue;
      const off = d < .2 ? 0 : Math.abs(angle(Math.atan2(dx, dz) - player.a));
      if (off > 1.25) continue;
      const score = Math.max(0, d) + off * .5 + (pole.kind === 'stall_post' ? .3 : 0);
      if (!best || score < best.score) best = { kind: 'pole', pole, score };
    }
    return best;
  }
  // Stepping backward off a roof she is standing on: lower to a hang.
  function findWayDown() {
    const foot = footHeight();
    if (player.ride) {
      const v = player.ride, at = roofLocal(v, player.x, player.z);
      if (!climbable(v)) return null;
      let best = null;
      for (const make of vehicleRims(v)) {
        const rim = make(at), r = rimWorld(rim), d = Math.hypot(player.x - r.x, player.z - r.z);
        const ground = humpHeight(r.x + r.nx * .3, r.z + r.nz * .3);
        if ((!best || d < best.score) && rimClear(rim, Math.max(ground, r.y - HANG))) best = { ...rim, score: d, down: true };
      }
      return best;
    }
    if (!player.stallRoof && !player.platform) return null;
    const tops = nearbyTops(player.x, player.z, 2);
    let best = null;
    for (let i = 0; i < 8; i++) {
      const yaw = player.a + i * PI / 4, dx = Math.sin(yaw), dz = Math.cos(yaw);
      for (let d = .05, y = foot; d < 1.2; d += .05) {
        const on = tops(player.x + dx * d, player.z + dz * d, y - .12, y + .12);
        if (on) { y = on.y; continue; }
        const x = player.x + dx * (d - .05), z = player.z + dz * (d - .05);
        const out = { x: x + dx * .32, z: z + dz * .32 };
        if (d + i * .02 < (best?.score ?? Infinity) && y - supportHeightBelow(out.x, out.z, y - .3) > 1.5 &&
            (!use3dSolids || solidOverlapDepth(out.x, out.z, Math.max(humpHeight(out.x, out.z), y - HANG), false, .1) === 0)) {
          const rim = settleRim(tops, { x, y, z, material: 'step' }, dx, dz);
          if (rim) best = { ...rim, score: d + i * .02, down: true };
        }
        break;
      }
    }
    return best;
  }
  // What a climb press would do right now, judged by what she faces, how near and how high.
  let climbChoice = null;
  function climbTarget(quick = false) {
    if (climb || poleClimb || vault || (flip && flip.elapsed < .12)) return null;
    const flying = isAirborne();
    const key = [traffic, player.x.toFixed(2), player.z.toFixed(2), player.a.toFixed(2), footHeight().toFixed(2), flying, player.ride, player.stallRoof];
    if (!quick && climbChoice && climbChoice.at > now - .12 && key.every((part, i) => part === climbChoice.key[i] || i === 0)) return climbChoice.target;
    const low = flying ? .15 : .46, high = flying ? HANG + .16 : HANG + HOP, reach = flying ? .95 : 1.3;
    const options = [findStaticRim(low, high, reach), findVehicleRim(low, high, reach), findPole()].filter(Boolean);
    let target = options.sort((a, b) => a.score - b.score)[0] ?? null;
    if (!target && !flying) target = findWayDown();
    climbChoice = { key, at: now, target };
    return target;
  }
  // How far out from the rim she is, and how far below it her feet are, through the pull-up.
  const PULL = [[0, .32, HANG], [.32, .40, 1.45], [.5, .38, 1.16], [.62, .28, .95], [.74, .04, .70], [.88, -.24, .24], [1, -.44, 0]];
  function pullAt(s) {
    let i = 0;
    while (i < PULL.length - 2 && s > PULL[i + 1][0]) i++;
    const a = PULL[i], b = PULL[i + 1], t = C((s - a[0]) / (b[0] - a[0]), 0, 1);
    const slope = (k, n) => k <= 0 || k >= PULL.length - 1 ? 0 : (PULL[k + 1][n] - PULL[k - 1][n]) / (PULL[k + 1][0] - PULL[k - 1][0]);
    const mix = n => {
      const span = b[0] - a[0], u = slope(i, n) * span, w = slope(i + 1, n) * span, p = a[n], q = b[n];
      return p + t * (u + t * (3 * (q - p) - 2 * u - w + t * (2 * (p - q) + u + w)));
    };
    return { out: mix(1), under: mix(2) };
  }
  function pullStart(rise) {
    if (rise >= HANG) return 0;
    let low = 0, high = .8;
    for (let i = 0; i < 12; i++) { const mid = (low + high) / 2; if (pullAt(mid).under > rise) low = mid; else high = mid; }
    return low;
  }
  // How far she must still stay out to clear a body that is wider below the rim.
  function bulgeAt(rim, s) {
    const t = C((s - .56) / .22, 0, 1);
    return (rim.wall ?? 0) * (1 - t * t * (3 - 2 * t));
  }
  function rimPosition(rim, s) {
    const r = rimWorld(rim), at = pullAt(s);
    const out = at.out >= 0 ? at.out + bulgeAt(rim, s) : at.out * r.inside / .44;
    const over = C((s - .72) / .28, 0, 1);
    return { r, x: r.x + r.nx * out, z: r.z + r.nz * out, y: r.y - at.under + (r.landY - r.y) * over * over * (3 - 2 * over) };
  }
  function startEdgeClimb(rim, climbOn = false) {
    const foot = footHeight(), flying = isAirborne(), r = rimWorld(rim), rise = r.y - foot;
    const s = rim.down ? 1 : pullStart(rise);
    const hop = rim.down ? 0 : Math.max(0, rise - HANG);
    const travel = Math.hypot(player.x - r.x - r.nx * .27, player.z - r.z - r.nz * .27);
    const local = rim.vehicle ? roofLocal(rim.vehicle, player.x, player.z) : null;
    climb = {
      kind: 'ledge', rim, phase: 'reach', s, time: 0, hop, flying, descending: Boolean(rim.down),
      from: { x: player.x, z: player.z, y: foot, local },
      // On the ground a press means "take me up". In the air she only catches, and waits for the player.
      auto: climbOn || !flying || rise < 1.3, crouch: !flying && hop > .05 ? .14 : 0,
      reachTime: flying ? .14 : .16 + Math.min(.3, travel * .2) + hop * .22,
      swing: flying ? C(Math.hypot(player.vx || 0, player.vz || 0) * .12, 0, .5) : 0, hung: 0, slide: 0, shuffle: 0,
      progress: 0, lead: nextLeapLead = 1 - nextLeapLead, elapsed: 0,
    };
    player.ride = player.stallRoof = player.platform = null;
    flip = gapJump = roofJump = upgrade = poleJumpCarry = landingCarry = null;
    stepSmoothOffset = 0; climbPress = 0; player.vy = 0;
    grabRest = 0;
  }
  function releaseClimb(vy = -.4, wait = .5) {
    climb = null; player.vy = vy; player.vx = player.vz = 0; grabRest = wait; jumpsLeft = 1;
  }
  const climbResult = extra => ({ distance: 0, jumped: false, doubleHop: false, landed: false, impactVelocity: 0,
    surfaceRelativeSpeed: 0, surface: 'step', takeoffSurface: null, takeoffSpeed: 0, climbStep: null,
    climbLanded: false, climbDescending: false, landingStyle: null, landingMode: null, landingLead: 0, ...extra });
  function shuffleAlong(c, amount) {
    const rim = c.rim, r = rimWorld(rim);
    // Her right hand side, as she faces the wall.
    const tx = -r.nz, tz = r.nx;
    let next;
    if (rim.vehicle) {
      const [u, w] = roofLocal(rim.vehicle, r.x + tx * amount, r.z + tz * amount);
      const make = vehicleRims(rim.vehicle).find((_, i) => { const n = [[1, 0], [-1, 0], [0, 1], [0, -1]][i]; return n[0] === rim.nu && n[1] === rim.nw; });
      next = make([u, w]);
      const moved = Math.hypot(next.u - rim.u, next.w - rim.w);
      if (moved < Math.abs(amount) * .5 || !rimClear(next, footHeight())) return false;
    } else {
      const tops = nearbyTops(r.x, r.z, 1.4);
      const hit = rimAhead(tops, r.x + tx * amount + r.nx * .27, r.z + tz * amount + r.nz * .27, Math.atan2(-r.nx, -r.nz), r.y - .2, r.y + .2, .5);
      next = hit && settleRim(tops, hit, r.nx, r.nz);
      const px = r.x + tx * (amount + Math.sign(amount) * .2) + r.nx * .27, pz = r.z + tz * (amount + Math.sign(amount) * .2) + r.nz * .27;
      if (!next || (use3dSolids && solidOverlapDepth(px, pz, footHeight(), false, .08) > .02)) return false;
    }
    c.rim = next;
    return true;
  }
  function advanceEdgeClimb(dt, held, jumpRequested, mantleRequested) {
    const c = climb, v = c.rim.vehicle;
    if (v && (v.remove || !traffic.includes(v))) { releaseClimb(-1); return null; }
    if (held.has('backward') && c.phase !== 'lower' && !(c.phase === 'reach' && c.descending) && (c.phase !== 'pull' || c.s < .6)) {
      releaseClimb(); return null;
    }
    c.elapsed += dt; c.time += dt;
    let climbStep = null;
    const touch = pressure => { climbStep = { descending: c.descending, material: c.rim.material || 'step', pressure }; };
    const facing = r => Math.atan2(-r.nx, -r.nz);
    c.shuffle = 0;
    if (c.phase === 'reach') {
      const t = c.t = C((c.time - c.crouch) / c.reachTime, 0, 1);
      c.dip = c.crouch ? Math.sin(PI * C(c.time / (c.crouch * 1.5), 0, 1)) : 0; // Bend before the spring.
      const aimAt = rimPosition(c.rim, c.s);
      const from = c.from.local ? { ...climbPoint(v, ...c.from.local), y: c.from.y } : c.from;
      const across = t * t * (3 - 2 * t), up = c.flying ? across : 1 - (1 - t) ** 2;
      player.x = from.x + (aimAt.x - from.x) * across;
      player.z = from.z + (aimAt.z - from.z) * across;
      setFootHeight(from.y + (aimAt.y - from.y) * up);
      if (t >= 1) {
        c.phase = c.descending ? 'lower' : c.s > .02 && c.auto ? 'pull' : 'hang';
        c.time = 0;
        if (!c.descending) touch(c.flying ? .7 : .5);
      }
    } else if (c.phase === 'hang') {
      c.hung += dt;
      const at = rimPosition(c.rim, c.s);
      if (c.s > 0) c.s = Math.max(0, c.s - dt * 1.4); // Sink to straight arms after a low catch.
      const side = Number(held.has('right')) - Number(held.has('left'));
      if (side && c.hung > .2) {
        // Keep left and right true to the screen, whichever side the camera is on.
        const view = angle(orbitYaw + cameraOrbit), mirrored = Math.cos(view - facing(at.r)) < -.2 ? -1 : 1;
        if (shuffleAlong(c, side * mirrored * .8 * dt)) {
          c.shuffle = side * mirrored;
          const before = Math.floor(c.slide / .3);
          c.slide += c.shuffle * .8 * dt;
          if (Math.floor(c.slide / .3) !== before) touch(.32);
        }
      }
      const now = rimPosition(c.rim, c.s);
      player.x = now.x; player.z = now.z; setFootHeight(now.y);
      if (jumpRequested) {
        // Push off the wall and leap away, or along it.
        const dx = now.r.nx - now.r.nz * c.shuffle * 1.2, dz = now.r.nz + now.r.nx * c.shuffle * 1.2, len = Math.hypot(dx, dz);
        const speed = 3.6 * speedScale;
        releaseClimb(5.6, .28);
        player.a = Math.atan2(dx, dz);
        poleJumpCarry = { vx: dx / len * speed, vz: dz / len * speed, timer: .36 };
        return climbResult({ jumped: true, takeoffSurface: 'step', takeoffSpeed: 5.6 });
      }
      if (c.dropping) {
        if (c.hung > .12) {
          releaseClimb(-.2);
          poleJumpCarry = { vx: now.r.nx * 2.4, vz: now.r.nz * 2.4, timer: .2 }; // Push off, so her arms come down clear of the wall.
          return null;
        }
      }
      else if (c.auto ? c.hung > .1 : mantleRequested || (held.has('forward') && c.hung > .28)) { c.phase = 'pull'; c.time = 0; }
    } else {
      const down = c.phase === 'lower';
      const before = c.s;
      // Slow against her weight as the arms take over, quicker once a knee is up.
      const rate = down ? .95 : .72 + .5 * C((c.s - .5) / .2, 0, 1) - .28 * C((c.s - .82) / .18, 0, 1);
      c.s = C(c.s + (down ? -rate : rate) * dt, 0, 1);
      const at = rimPosition(c.rim, c.s);
      const floor = down ? humpHeight(at.x, at.z) : -Infinity;
      player.x = at.x; player.z = at.z; setFootHeight(Math.max(floor, at.y));
      if (!down && before < .7 && c.s >= .7) touch(.6);
      if (down && before > .72 && c.s <= .72) touch(.45);
      if (down && at.y <= floor) {
        climb = null; setFootHeight(floor); player.vy = 0; jumpsLeft = 2;
        return climbResult({ landed: true, climbLanded: true, climbDescending: true, impactVelocity: 2.4, surface: 'ground', landingStyle: 'standard', landingMode: 'two-foot' });
      }
      if (down && c.s <= 0) {
        // Let go when the ground is close; on a tall building, wait for the player.
        c.phase = 'hang'; c.auto = false; c.descending = false; c.hung = 0;
        c.dropping = at.y - supportHeightBelow(at.x, at.z, at.y) < 1.5;
      }
      if (!down && c.s >= 1) {
        const rim = c.rim;
        climb = null; jumpsLeft = 2; player.vy = 0;
        if (v) boardVehicle(v);
        else if (rim.stallRoof && onStallRoof(rim.stallRoof, player.x, player.z)) boardStallRoof(rim.stallRoof);
        else { player.platform = rim.platform ?? { kind: 'ledge', material: rim.material, topY: rim.landY }; setFootHeight(rim.landY); }
        return climbResult({ landed: true, climbLanded: true, impactVelocity: 1.6, surface: rim.material || 'step', landingStyle: 'standard', landingMode: 'two-foot' });
      }
    }
    if (v && c.phase !== 'reach' && traffic.some(o => o !== v && !o.remove && surfaceHeight(o, player.x, player.z) > footHeight() - .04 &&
        pedClearance(o, o.x, o.z, o.a, player.x, player.z) < .02)) { releaseClimb(-1); return null; }
    const r = rimWorld(c.rim);
    player.a = angle(player.a + angle(facing(r) - player.a) * (1 - Math.exp(-(c.flying ? 20 : 13) * dt)));
    player.vy = player.vx = player.vz = 0;
    player.walking = player.running = false;
    c.progress = c.descending ? 1 - c.s : c.s;
    c.handTarget = { x: r.x, y: r.y, z: r.z };
    c.normal = { x: r.nx, z: r.nz };
    c.bulge = bulgeAt(c.rim, c.s);
    return climbResult({ climbStep, surface: c.rim.material || 'step', climbDescending: c.descending });
  }
  function elevatedSurfaceInReach(dx, dz, speed, foot, gravity) {
    let best = null, bestScore = Infinity;
    const maxClearCeil = ceilingHeightAbove(player.x, player.z, foot + height, foot + height + 4.2);
    const maxSafeRise = Number.isFinite(maxClearCeil) ? Math.max(0, maxClearCeil - foot - height - 0.15) : 3.85;
    if (maxSafeRise < 0.35) return null;

    // 1. All stall roofs (intact, sagging, torn, collapsed — targeting intact fabric only).
    for (const sr of stallRoofs) {
      if (sr === player.stallRoof) continue;
      let cx = C(player.x, sr.minX + 0.12, sr.maxX - 0.12);
      let cz = C(player.z, sr.minZ + 0.16, sr.maxZ - 0.16);
      if (!onStallRoof(sr, cx, cz)) {
        const innerX = sr.side > 0 ? sr.maxX - 0.22 : sr.minX + 0.22;
        if (!onStallRoof(sr, innerX, cz)) continue;
        cx = innerX;
      }
      const dist = Math.hypot(cx - player.x, cz - player.z);
      if (dist > 2.45) continue;
      const top = stallRoofHeight(sr, cx, cz);
      const rise = top - foot;
      if (rise < -0.35 || rise > Math.min(3.65, maxSafeRise)) continue;
      const movingToward = (dx || dz) && dist > 0.05
        ? ((cx - player.x) * dx + (cz - player.z) * dz) / dist
        : 0;
      const closeEnough = dist <= 1.25 || movingToward >= 0.35;
      if (!closeEnough) continue;
      const score = dist - movingToward * 0.6;
      if (score < bestScore) {
        bestScore = score;
        best = {
          stallRoof: sr,
          top,
          rise,
          launchSpeed: Math.min(9.8, Math.sqrt(2 * gravity * Math.max(0.45, rise + 0.42))),
        };
      }
    }

    // 2. Reachable elevated ledges/balconies/rooftops directly ahead when moving toward them.
    if (dx || dz) {
      const moveLen = Math.hypot(dx, dz) || 1;
      const fx = dx / moveLen;
      const fz = dz / moveLen;
      for (const dist of [0.85, 1.45, 2.05, 2.55]) {
        const px = player.x + fx * dist;
        const pz = player.z + fz * dist;
        const hit = probeElevatedSurfaceAt(px, pz, foot + 0.65, foot + Math.min(3.75, maxSafeRise));
        if (!hit) continue;
        if (!landingSpotClear(px, pz, hit.y, height)) continue;
        const rise = hit.y - foot;
        const score = dist + 0.25;
        if (score < bestScore) {
          bestScore = score;
          best = {
            top: hit.y,
            rise,
            launchSpeed: Math.min(9.8, Math.sqrt(2 * gravity * Math.max(0.45, rise + 0.38))),
          };
        }
      }
    }
    return best;
  }
  function surfaceMaterial(quadruped = false) {
    if (player.ride) {
      if (roofCargoHeight(player.ride, player.rideX, player.rideZ) > 0.05) return 'cargo';
      if (player.ride.type === 'keke') return 'keke';
      return 'bus';
    }
    if (player.stallRoof) return 'keke';
    const hr = houseRoof(player.x, player.z);
    if (hr !== null && footHeight() >= hr - 0.12) {
      return 'tin_roof';
    }
    if (player.platform) return player.platform.material || 'step';
    return 'ground';
  }
  function findRoofGapJump(rawDx, rawDz, baseSpeed, running, reverse, prevFoot, gravity) {
    const dirLen = Math.hypot(rawDx, rawDz);
    if (!player.ride || dirLen < 1e-4) return null;
    const dirX = rawDx / dirLen;
    const dirZ = rawDz / dirLen;
    const origin = player.ride;
    const { vx: ovx, vz: ovz } = vehicleVelocity(origin);
    const edgeDist = distanceToRoofEdge(origin, player.x, player.z, dirX, dirZ);
    const nearEdge = edgeDist <= Math.max(0.9, 1.0 * vehicleVisualScale);
    const hasMomentum = !reverse && (running || recentRoofSpeed >= 1.65 * speedScale || baseSpeed >= 3.2 * speedScale);
    const scaleFactor = Math.max(1, vehicleVisualScale * 0.92);
    const maxDist = (hasMomentum ? 7.4 : 5.6) * scaleFactor;
    const maxPushSpeed = (hasMomentum ? 9.8 : 7.6) * scaleFactor;
    let best = null;
    let bestScore = Infinity;
    for (const target of traffic) {
      if (target.remove || target === origin || !['bus', 'keke'].includes(target.type)) continue;
      if (Math.hypot(target.x - player.x, target.z - player.z) > 16 * vehicleVisualScale) continue;
      const { vx: tvx, vz: tvz } = vehicleVelocity(target);
      const { minU, maxU, minW, maxW } = roofBounds(target);
      const padU = Math.min(0.14 * vehicleVisualScale, (maxU - minU) * 0.22);
      const padW = Math.min(0.18 * vehicleVisualScale, (maxW - minW) * 0.22);
      const inMinU = minU + padU, inMaxU = maxU - padU;
      const inMinW = minW + padW, inMaxW = maxW - padW;
      const entryDepth = 0.34 * vehicleVisualScale;
      const c = Math.cos(target.a), s = Math.sin(target.a);
      const du = dirX * c - dirZ * s;
      const dw = dirX * s + dirZ * c;

      let T = 0.56;
      let landU = 0, landW = 0, landX = target.x, landZ = target.z, landY = vehicleTop(target);
      let worldDx = 0, worldDz = 0, relDx = 0, relDz = 0, relDist = 0, deltaY = 0;
      let vy0 = 0, apexClearance = 0.35;
      let valid = true;

      for (let iter = 0; iter < 3; iter++) {
        const pxT = target.x + tvx * T;
        const pzT = target.z + tvz * T;
        const oxT = player.x + ovx * T;
        const ozT = player.z + ovz * T;
        const u0 = (oxT - pxT) * c - (ozT - pzT) * s;
        const w0 = (oxT - pxT) * s + (ozT - pzT) * c;
        [landU, landW] = pickRoofLandingSpot(u0, w0, du, dw, inMinU, inMaxU, inMinW, inMaxW, entryDepth);
        if (roofCargoHeight(target, landU, landW) > 0.35) {
          let clearSpot = null;
          let clearDist = Infinity;
          for (const fu of [0.15, 0.5, 0.85]) {
            for (const fw of [0.15, 0.5, 0.85]) {
              const cu = inMinU + (inMaxU - inMinU) * fu;
              const cw = inMinW + (inMaxW - inMinW) * fw;
              if (roofCargoHeight(target, cu, cw) > 0.35) continue;
              const d = Math.hypot(cu - landU, cw - landW);
              if (d < clearDist) { clearDist = d; clearSpot = [cu, cw]; }
            }
          }
          if (!clearSpot) { valid = false; break; }
          [landU, landW] = clearSpot;
        }
        landX = pxT + landU * c + landW * s;
        landZ = pzT - landU * s + landW * c;
        landY = roofHeight(target, landU, landW);
        worldDx = landX - player.x;
        worldDz = landZ - player.z;
        relDx = landX - oxT;
        relDz = landZ - ozT;
        relDist = Math.hypot(relDx, relDz);
        deltaY = landY - prevFoot;
        if (deltaY < -2.4 || deltaY > 1.55 || relDist < 0.4) { valid = false; break; }
        apexClearance = C(0.26 + relDist * 0.08, 0.28, 0.76);
        const apexY = Math.max(prevFoot, landY) + apexClearance;
        const rise = Math.max(0.18, apexY - prevFoot);
        const fall = Math.max(0.18, apexY - landY);
        vy0 = Math.sqrt(2 * gravity * rise);
        T = vy0 / gravity + Math.sqrt(2 * gravity * fall) / gravity;
      }
      if (!valid || T < 0.16) continue;
      const pushSpeed = relDist / T;
      if (relDist < 0.55 || relDist > maxDist || pushSpeed > maxPushSpeed) continue;
      const alignment = (relDx * dirX + relDz * dirZ) / relDist;
      if (alignment < 0.62) continue;

      const vx = worldDx / T;
      const vz = worldDz / T;
      let pathClear = true;
      for (const frac of [0.25, 0.5, 0.75]) {
        const t = T * frac;
        const sx = player.x + vx * t;
        const sz = player.z + vz * t;
        const sy = prevFoot + vy0 * t - 0.5 * gravity * t * t;
        const blockedPath = use3dSolids
          ? solidOverlapDepth(sx, sz, sy, false) > 0
          : (!clear(sx, sz, sy) || roofOverlap(sx, sz, sy) > 0);
        if (blockedPath) {
          pathClear = false;
          break;
        }
        for (const other of traffic) {
          if (other.remove || other === origin || other === target) continue;
          const ox = other.x + vehicleVelocity(other).vx * t;
          const oz = other.z + vehicleVelocity(other).vz * t;
          if (pedClearance(other, ox, oz, other.a, sx, sz) < -0.15 && vehicleTop(other) > sy - 0.05) {
            pathClear = false;
            break;
          }
        }
        if (!pathClear) break;
      }
      if (!pathClear) continue;

      const score = (1 - alignment) * 8.5 + relDist * 0.85 + Math.abs(deltaY) * 0.9;
      if (score < bestScore) {
        bestScore = score;
        const isRunningLeap = !reverse && (
          running ||
          (hasMomentum && nearEdge) ||
          (recentRoofSpeed >= 1.8 * speedScale && relDist >= 2.0)
        );
        const style = isRunningLeap ? 'running' : 'precision';
        const landingMode = style === 'running' && deltaY > -1.1 ? 'one-foot' : 'two-foot';
        const travelLen = Math.hypot(relDx, relDz) || 1;
        best = {
          origin,
          target,
          landU,
          landW,
          elapsed: 0,
          duration: T,
          vx,
          vz,
          vy: vy0,
          dirX: relDx / travelLen,
          dirZ: relDz / travelLen,
          style,
          landingMode,
          leadFoot: nextLeapLead,
          distance: relDist,
          deltaY,
          apexClearance,
          pushSpeed,
        };
      }
    }
    return best;
  }
  function movingRoofInReach(dx, dz, speed, height, launchSpeed, gravity) {
    if (!dx && !dz) return null;
    let target = null;
    let earliest = Infinity;
    for (const vehicle of traffic) {
      if (vehicle.remove || vehicle === player.ride || !['bus', 'keke'].includes(vehicle.type) || !(vehicle.v > .35)) continue;
      const rise = vehicleTop(vehicle) - height;
      const discriminant = launchSpeed * launchSpeed - 2 * gravity * rise;
      if (rise < -.2 || discriminant <= 0) continue;
      const descentTime = (launchSpeed + Math.sqrt(discriminant)) / gravity;
      // Find the roof in its own moving frame. Directional input still has
      // to take Venus across the roof; the assist supplies forward carry.
      for (let t = .2; t <= Math.min(earliest, descentTime); t += .05) {
        const x = player.x + dx * speed * t;
        const z = player.z + dz * speed * t;
        if (!onVehicleRoof(vehicle, x, z) || surfaceHeight(vehicle, x, z) > vehicleTop(vehicle) + .05) continue;
        target = vehicle;
        earliest = t;
        break;
      }
    }
    return target;
  }
  function step(dt, held, jumpRequested, actorHeight, constrainStep, quadruped = false, keyboardTap = false, mantleRequested = false) {
    traffic = vehicles();
    for (const vehicle of traffic) {
      const previous = vehicleMotion.get(vehicle);
      vehicleMotion.set(vehicle, { x: vehicle.x, z: vehicle.z,
        vx: previous && dt > 0 ? (vehicle.x - previous.x) / dt : 0,
        vz: previous && dt > 0 ? (vehicle.z - previous.z) / dt : 0,
        hasDelta: Boolean(previous && dt > 0) });
    }
    height = actorHeight;
    fallRest = Math.max(0, fallRest - dt);
    if (fallen) {
      // Any press gets her up faster, so she never feels stuck.
      const hurry = held.size > 0 || jumpRequested || mantleRequested;
      const pace = fallen.pace ?? 1;
      fallen.pace = pace + ((hurry ? 2.6 : 1) - pace) * (1 - Math.exp(-dt * 12));
      fallen.time += dt * fallen.pace;
      if (fallen.time >= DOWN_TIME[fallen.kind] || player.ride || isAirborne()) fallen = null;
      else { held = new Set(); jumpRequested = false; mantleRequested = false; }
    }
    if (poleClimb) {
      const result = advancePoleClimb(dt, held, jumpRequested, mantleRequested);
      if (result) return result;
      jumpRequested = false;
      mantleRequested = false;
    }
    // Climbing only ever starts from the climb button. In the air, holding it catches the first
    // rim or pole she can reach, and a press made just too early still counts for a moment.
    now += dt;
    grabRest = Math.max(0, grabRest - dt);
    if (climb || !isAirborne()) climbPress = 0;
    else if (mantleRequested) climbPress = CLIMB_PRESS_GRACE;
    else climbPress = Math.max(0, climbPress - dt);
    if (!held.has('climb')) grabHeld = false;
    const flying = isAirborne() && !climb;
    const wantsHold = flying && grabRest === 0 && (climbPress > 0 || (held.has('climb') && !grabHeld));
    if (!quadruped && !climb && (flying ? wantsHold : mantleRequested)) {
      const target = climbTarget(true);
      if (target?.kind === 'pole') {
        startPoleClimb(target.pole);
        grabHeld = held.has('climb');
        const result = advancePoleClimb(0, new Set(), false, false);
        if (result) return result;
      } else if (target) {
        startEdgeClimb(target);
        grabHeld = held.has('climb');
        jumpRequested = mantleRequested = false;
      }
    }
    if (climb || poleClimb) slip = stumble = null;
    if (climb) {
      rest();
      const result = advanceEdgeClimb(dt, held, jumpRequested, mantleRequested);
      if (result) return result;
      jumpRequested = mantleRequested = false;
    }
    carryRider();
    const rideBefore = player.ride;
    const oldAngle = player.a;
    const keys = Object.fromEntries([...held].map((k) => [k, true]));
    let x = Number(!!keys.right) - Number(!!keys.left),
      z = Number(!!keys.forward) - Number(!!keys.backward);
    const len = Math.hypot(x, z) || 1;
    x /= len;
    z /= len;
    let p = player,
      dx = 0,
      dz = 0,
      running = !!keys.shift,
      reverse = false;
    if (perspective === 'third') {
      // Use the visible camera direction, including any temporary collision-avoidance angle.
      let heading = angle(orbitYaw + cameraOrbit);
      dx = x * Math.cos(heading) + z * Math.sin(heading);
      dz = -x * Math.sin(heading) + z * Math.cos(heading);
      if (dx || dz) {
        let target = Math.atan2(dx, dz),
          delta = angle(target - p.a);
        p.a = angle(p.a + (quadruped ? delta * (1 - Math.exp(-13 * dt)) : C(delta, -(pace.reversing ? 5 : 12) * dt, (pace.reversing ? 5 : 12) * dt)));
      }
    } else {
      let steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
        throttle = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0);
      p.a = angle(p.a + steer * 2.15 * dt);
      dx = Math.sin(p.a) * throttle;
      dz = Math.cos(p.a) * throttle;
      reverse = throttle < 0;
    }
    let v = (running ? RUN_SPEED : WALK_SPEED) * speedScale * (reverse ? 0.65 : 1);
    if (Math.abs(stepSmoothOffset) > 1e-4) stepSmoothOffset *= Math.exp(-22 * dt);
    else stepSmoothOffset = 0;
    // Integrate vertical motion independently of the speed hump; land only while descending.
    let prevFoot = footHeight(),
      grounded = !!p.ride || !!p.stallRoof || !!p.platform || (p.vy <= 0 && (p.y <= 0.001 || (houseRoof(p.x, p.z) !== null && footHeight() <= houseRoof(p.x, p.z) + 0.06))),
      jumped = false;
    if (grounded) { jumpsLeft = 2; upgrade = null; flip = null; poleJumpCarry = null; }
    const supported = grounded;
    if (!grounded && keyboardTap && jumpRequested && upgrade) {
      const rise = Math.max(0, prevFoot - upgrade.origin);
      p.vy = Math.sqrt(Math.max(p.vy * p.vy, upgrade.highSpeed ** 2 - 2 * 11.5 * rise));
      flip = {
        elapsed: 0,
        duration: flipSeconds,
        direction: keys.backward ? 'back' : 'front',
      };
      upgrade = null;
      vault = null;
    }
    if (flip) {
      // Keep the somersault in its launch plane while movement input still controls travel.
      if (flip.elapsed < flip.duration) p.a = oldAngle;
      flip.elapsed += dt;
    }
    const unit = 1;
    const gravity = quadruped ? 34 * unit : 11.5;
    if (quadruped) v = 5.5 * unit * speedScale * (running ? 1.8 : 1);
    const doubleHop = quadruped && jumpRequested && !grounded && jumpsLeft === 1;
    let takeoffSurface = null;
    let takeoffSpeed = 0;
    if (jumpRequested && (grounded || doubleHop)) {
      if (grounded && !doubleHop) takeoffSurface = surfaceMaterial(quadruped);
      const contextualGap = !quadruped && p.ride && (dx || dz)
        ? findRoofGapJump(dx, dz, v, running, reverse, prevFoot, gravity)
        : null;
      if (contextualGap) {
        gapJump = contextualGap;
        nextLeapLead = 1 - nextLeapLead;
        roofJump = null;
        upgrade = null;
        flip = null;
        vault = null;
        landingCarry = null;
        p.vy = contextualGap.vy;
        p.a = Math.atan2(contextualGap.dirX, contextualGap.dirZ);
        jumpsLeft = 1;
        p.ride = null;
        p.platform = null;
        stepSmoothOffset = 0;
        jumped = true;
        grounded = false;
      } else {
        gapJump = null;
        landingCarry = null;
        let nearTop = 0;
        for (const o of traffic) {
          if (!o.remove && pedClearance(o, o.x, o.z, o.a, p.x, p.z) < 3.2) {
            nearTop = Math.max(nearTop, vehicleTop(o));
          }
        }
        const nearVehicle = nearTop > 0;
        const minVy = nearTop > 2.4 && !p.ride ? Math.sqrt(2 * gravity * (nearTop + 1.15)) : 0;
        const boostVy = !p.ride ? (jumpBoost?.() || 0) : 0;
        const boardingSpeed = 9.2 * Math.sqrt(highHeightScale);
        roofJump = !quadruped && !p.ride ? movingRoofInReach(dx, dz, v, prevFoot, boardingSpeed, gravity) : null;
        const elevatedJump = !quadruped ? elevatedSurfaceInReach(dx, dz, v, prevFoot, gravity) : null;
        const elevatedLaunch = elevatedJump ? elevatedJump.launchSpeed : 0;
        const highSpeed = Math.max(minVy, elevatedLaunch, (p.ride || p.stallRoof ? 5.6 : nearVehicle ? 9.2 : 6.8) * Math.sqrt(highHeightScale));
        if (!quadruped && keyboardTap) upgrade = { origin: prevFoot, highSpeed };
        p.vy = quadruped
          ? Math.max(minVy, boostVy, (doubleHop ? 13 : nearVehicle && !p.ride ? 15.6 : 14.5) * unit)
          : Math.max(boostVy, elevatedLaunch, roofJump ? boardingSpeed : keyboardTap ? (p.ride || p.stallRoof ? 5.6 : 6.8) * Math.sqrt(lowHeightRatio) : highSpeed);
        jumpsLeft = doubleHop ? 0 : 1;
        p.ride = null;
        p.stallRoof = null;
        p.platform = null;
        stepSmoothOffset = 0;
        jumped = true;
        if (!quadruped && (dx || dz) && v >= 3) {
          const flight = 2 * p.vy / gravity, range = v * flight;
          for (const vehicle of traffic) {
            if (vehicle.remove || vehicle === p.ride) continue;
            const top = vehicleTop(vehicle), rise = top - prevFoot;
            if (rise <= .2 || rise > actorHeight * .8) continue;
            const along = (vehicle.x - p.x) * dx + (vehicle.z - p.z) * dz;
            const across = Math.abs((vehicle.x - p.x) * dz - (vehicle.z - p.z) * dx);
            const width = Math.abs(Math.cos(vehicle.a) * dx - Math.sin(vehicle.a) * dz) * vehicle.width + Math.abs(Math.sin(vehicle.a) * dx + Math.cos(vehicle.a) * dz) * vehicle.length;
            if (!(width > 0) || along <= 0 || along > 2 || across > .6 || along + width > range * .8) continue;
            const landingX = p.x + dx * (along + width + .7), landingZ = p.z + dz * (along + width + .7);
            const landingFree = use3dSolids
              ? solidOverlapDepth(landingX, landingZ, prevFoot, false) === 0
              : clear(landingX, landingZ, prevFoot);
            if (!landingFree || traffic.some(other => !other.remove && pedClearance(other, other.x, other.z, other.a, landingX, landingZ) < 0)) continue;
            const crossing = along / v;
            if (prevFoot + p.vy * crossing - .5 * gravity * crossing * crossing < top + .1) continue;
            vault = { vehicle, elapsed: 0, duration: flight, kind: width < actorHeight * .5 ? 'one-hand' : Math.abs(Math.sin(p.a - vehicle.a)) > .7 ? 'side' : rise < actorHeight * .35 ? 'step' : 'two-hand' };
            break;
          }
        }
        grounded = false;
      }
      if (jumped && !doubleHop) takeoffSpeed = Math.abs(p.vy);
    }
    let nextFoot = prevFoot, contact = null;
    if (!grounded) {
      nextFoot = prevFoot + p.vy * dt - 0.5 * gravity * dt * dt;
      if (p.vy > 0) {
        const ceilY = ceilingHeightAbove(p.x, p.z, prevFoot + actorHeight, nextFoot + actorHeight);
        if (ceilY < Infinity) {
          nextFoot = Math.min(nextFoot, Math.max(prevFoot, ceilY - actorHeight - 0.01));
          if (p.vy > 1) contact = { what: 'head', x: 0, z: 0, speed: Math.min(1, p.vy / 4) };
          p.vy = 0;
        }
      }
      p.vy -= gravity * dt;
    }
    const impactVelocity = Math.max(0, -p.vy);
    let ox = p.x,
      oz = p.z;
    if (quadruped) {
      const input = dx !== 0 || dz !== 0;
      const rate = input ? (grounded ? 38 : 22) * 0.18 : grounded ? 14 : 3.5;
      const blend = 1 - Math.exp(-rate * dt);
      glideX += (dx * v - glideX) * blend;
      glideZ += (dz * v - glideZ) * blend;
      dx = glideX; dz = glideZ; v = 1;
    }
    if (roofJump?.remove || (roofJump && !traffic.includes(roofJump))) roofJump = null;
    if (gapJump && (gapJump.target.remove || !traffic.includes(gapJump.target))) gapJump = null;
    let airX, airZ;
    if (gapJump) {
      gapJump.elapsed += dt;
      const target = gapJump.target;
      const rem = Math.max(0, gapJump.duration - gapJump.elapsed);
      const { vx: tvx, vz: tvz } = vehicleVelocity(target);
      const reversingInput = (dx || dz) && (dx * gapJump.dirX + dz * gapJump.dirZ) < -0.65;
      if (reversingInput) {
        gapJump = null;
        airX = dx * v;
        airZ = dz * v;
      } else {
        if (rem > 0.035) {
          const tc = Math.cos(target.a), ts = Math.sin(target.a);
          const tx = target.x + tvx * rem + gapJump.landU * tc + gapJump.landW * ts;
          const tz = target.z + tvz * rem - gapJump.landU * ts + gapJump.landW * tc;
          const desiredVx = (tx - p.x) / rem;
          const desiredVz = (tz - p.z) / rem;
          const trackBlend = 1 - Math.exp(-12 * dt);
          gapJump.vx += C(desiredVx - gapJump.vx, -6, 6) * trackBlend;
          gapJump.vz += C(desiredVz - gapJump.vz, -6, 6) * trackBlend;
        }
        const leapYaw = Math.atan2(gapJump.dirX, gapJump.dirZ);
        p.a = angle(p.a + angle(leapYaw - p.a) * (1 - Math.exp(-16 * dt)));
        airX = gapJump.vx;
        airZ = gapJump.vz;
      }
    } else {
      const roofSpeed = roofJump ? roofJump.v : 0;
      airX = dx * v - (roofJump ? Math.sin(roofJump.a) * roofSpeed : 0);
      airZ = dz * v - (roofJump ? Math.cos(roofJump.a) * roofSpeed : 0);
      if (poleJumpCarry) {
        poleJumpCarry.timer = Math.max(0, poleJumpCarry.timer - dt);
        if (poleJumpCarry.timer <= 0) poleJumpCarry = null;
        else if (!dx && !dz) {
          airX = poleJumpCarry.vx;
          airZ = poleJumpCarry.vz;
        } else {
          airX = airX * 0.55 + poleJumpCarry.vx * 0.45;
          airZ = airZ * 0.55 + poleJumpCarry.vz * 0.45;
        }
      }
      if (landingCarry && p.ride) {
        landingCarry.timer = Math.max(0, landingCarry.timer - dt);
        const inputLen = Math.hypot(dx, dz);
        const carrySpeed = Math.hypot(landingCarry.vx, landingCarry.vz);
        const aligned = inputLen > 1e-4 && carrySpeed > 1e-4
          ? (dx * landingCarry.vx + dz * landingCarry.vz) / (inputLen * carrySpeed)
          : 0;
        if (landingCarry.timer <= 0 || aligned < 0.25) {
          landingCarry = null;
        } else {
          const decay = landingCarry.timer / landingCarry.duration;
          const boosted = Math.max(v, Math.min(v * 1.38, carrySpeed * 0.68));
          const speedNow = v + (boosted - v) * decay;
          airX = (dx / inputLen) * speedNow;
          airZ = (dz / inputLen) * speedNow;
        }
      } else if (!p.ride) {
        landingCarry = null;
      }
      if (!quadruped) {
        if (grounded && !jumped && !roofJump && !poleJumpCarry && !landingCarry) {
          const raised = Boolean(p.ride || p.stallRoof || p.platform || prevFoot > .1);
          pace = paceGround(pace, { x: airX, z: airZ, delta: dt, stopTime: .24, topSpeed: RUN_SPEED * speedScale, firm: raised });
          // Never let the last of her speed carry her off an edge.
          if (pace.braking && raised &&
              supportHeightBelow(p.x + pace.x * .1, p.z + pace.z * .1, prevFoot) < prevFoot - .2) rest();
          airX = pace.x;
          airZ = pace.z;
        } else pace = { x: airX, z: airZ, braking: false, reversing: false };
      }
      if (slip) {
        // Falling, she keeps the speed she left with and can barely steer.
        slip.time += dt;
        p.a = angle(oldAngle + C(angle(slip.heading - oldAngle), -5 * dt, 5 * dt));
        airX = slip.vx + airX * .3;
        airZ = slip.vz + airZ * .3;
      } else if (jumped) stumble = null;
      const skid = fallen ?? (dx || dz ? null : stumble);
      if (skid && !jumped) {
        // What is left of that speed drags her along the ground, or into a few quick steps.
        const left = fallen ? Math.exp(-(skid.kind === 'thrown' || skid.kind === 'backward' ? 6 : skid.kind === 'trip' || skid.kind === 'slip' ? 7 : 9) * skid.time) : Math.max(0, 1 - skid.time / STUMBLE_TIME) * .8;
        airX = skid.vx * left;
        airZ = skid.vz * left;
        if (Math.hypot(airX, airZ) < .15 || supportHeightBelow(p.x + airX * .1, p.z + airZ * .1, prevFoot) < prevFoot - .2) airX = airZ = 0;
        pace = { x: airX, z: airZ, braking: false, reversing: false };
      }
      if (stumble && (stumble.time += dt) >= (stumble.kind ? DOWN_TIME.stumble : STUMBLE_TIME)) stumble = null;
    }
    let slid = false, rose = 0;
    const wantedSpeed = Math.hypot(airX, airZ);
    if (airX || airZ) {
      let nx = p.x + airX * dt,
        nz = p.z + airZ * dt,
        collisionFoot = Math.max(prevFoot, nextFoot);
      if (!blocked(nx, p.z, collisionFoot, quadruped, grounded)) p.x = nx;
      else if (!quadruped) slid = true, onVehicleCollision(nx, p.z, collisionFoot, Math.hypot(airX, airZ));
      if (!blocked(p.x, nz, collisionFoot, quadruped, grounded)) p.z = nz;
      else if (!quadruped) slid = true, onVehicleCollision(p.x, nz, collisionFoot, Math.hypot(airX, airZ));
    }
    const free = { x: p.x, z: p.z };
    constrainStep?.(p, ox, oz, oldAngle, Math.min(prevFoot, nextFoot),
      (x, z, foot) => blocked(x, z, foot, quadruped, grounded));
    if (!quadruped && dt > 0) {
      // What stopped her, which way it is from her, and how much of a run's speed it took from her.
      const person = Math.hypot(free.x - p.x, free.z - p.z) > 1e-5;
      const lostX = airX * dt - (p.x - ox), lostZ = airZ * dt - (p.z - oz), lost = Math.hypot(lostX, lostZ);
      if (lost > 1e-4 && (slid || person)) {
        const way = { x: lostX / lost, z: lostZ / lost }, speed = lost / dt / (RUN_SPEED * speedScale);
        if (touching <= 0 && speed > .1 && !contact) {
          const foot = Math.max(prevFoot, nextFoot), px = ox + airX * dt, pz = oz + airZ * dt;
          const car = !person && traffic.some(v => !v.remove && foot < vehicleTop(v) - .1 && pedClearance(v, v.x, v.z, v.a, px, pz) < vehicleMargin + .05);
          contact = { what: person ? 'person' : car ? 'vehicle' : 'wall', ...way, speed, low: !person && !car && !blocked(px, pz, foot + height * .42, false, false) };
        }
        touching = .45;
      } else touching = Math.max(0, touching - dt);
      // A vehicle going by within an arm's length.
      passRest = Math.max(0, passRest - dt);
      if (!contact && passRest <= 0 && grounded && !p.ride && !p.stallRoof) for (const v of traffic) {
        const { vx, vz } = vehicleVelocity(v), speed = Math.hypot(vx, vz);
        if (v.remove || speed < 3 || speed > 40 || prevFoot > .5 || pedClearance(v, v.x, v.z, v.a, p.x, p.z) > PASS_GAP) continue;
        const [u, w] = roofLocal(v, p.x, p.z), side = Math.abs(u) > Math.abs(w) - v.length / 2;
        const sx = side ? Math.sign(u) * Math.cos(v.a) : Math.sin(v.a) * Math.sign(w), sz = side ? -Math.sign(u) * Math.sin(v.a) : Math.cos(v.a) * Math.sign(w);
        contact = { what: 'pass', x: -sx, z: -sz, speed: Math.min(1, speed / 7) };
        passRest = 9;
        break;
      }
    }
    // Sliding along something, she turns to walk beside it instead of striding into it.
    if (perspective !== 'third' || !(dx || dz) || !grounded || jumped || quadruped) wallSlide = null;
    else {
      if (slid) wallSlide = { x: dx, z: dz, ...wallSlide, hold: .2 };
      else if (wallSlide && (wallSlide.hold -= dt) <= 0) wallSlide = null;
      if (wallSlide) {
        const blend = 1 - Math.exp(-14 * dt);
        wallSlide.x += ((p.x - ox) / (v * dt) - wallSlide.x) * blend;
        wallSlide.z += ((p.z - oz) / (v * dt) - wallSlide.z) * blend;
        if (Math.hypot(wallSlide.x, wallSlide.z) > .25) {
          p.a = angle(oldAngle + C(angle(Math.atan2(wallSlide.x, wallSlide.z) - oldAngle), -12 * dt, 12 * dt));
        }
      }
    }
    // Exclude vehicle transport and collision corrections from walking distance.
    const distance = Math.hypot(p.x - ox, p.z - oz);
    p.vx = (p.x - ox) / dt;
    p.vz = (p.z - oz) / dt;
    if (quadruped) { glideX = p.vx; glideZ = p.vz; }
    else {
      // Whatever stopped her also takes her speed, but being pushed never adds any.
      const kept = (wanted, moved) => wanted * moved <= 0 ? 0 : Math.sign(wanted) * Math.min(Math.abs(wanted), Math.abs(moved));
      pace.x = kept(pace.x, p.vx);
      pace.z = kept(pace.z, p.vz);
    }
    if (p.ride) {
      if (onVehicleRoof(p.ride, p.x, p.z)) {
        boardVehicle(p.ride);
      } else {
        p.ride = null;
        grounded = false;
        p.vy = -gravity * dt;
        nextFoot = prevFoot - 0.5 * gravity * dt * dt;
      }
    } else if (p.stallRoof) {
      if (onStallRoof(p.stallRoof, p.x, p.z)) {
        setFootHeight(stallRoofHeight(p.stallRoof, p.x, p.z));
        p.vy = 0;
      } else {
        // Check if stepping smoothly onto an adjacent stall roof, balcony, or building eave before falling.
        const adj = bestStaticSupport(p.x, p.z, prevFoot, true);
        if (adj.y >= prevFoot - MAX_STEP_UP) {
          if (adj.kind === 'stallRoof') {
            boardStallRoof(adj.stallRoof);
          } else {
            p.stallRoof = null;
            p.platform = adj.platform;
            setFootHeight(adj.y);
            p.vy = 0;
          }
        } else {
          p.stallRoof = null;
          grounded = false;
          p.vy = -gravity * dt;
          nextFoot = prevFoot - 0.5 * gravity * dt * dt;
        }
      }
    }
    let landingStyle = 'standard', landingMode = 'two-foot', landingLead = 0;
    if (!p.ride && !p.stallRoof) {
      let stayGrounded = grounded && !jumped;
      if (stayGrounded) {
        const support = bestStaticSupport(p.x, p.z, prevFoot, true);
        if (support.y < prevFoot - MAX_STEP_UP) {
          p.platform = null;
          grounded = false;
          stayGrounded = false;
          p.vy = -gravity * dt;
          nextFoot = prevFoot - 0.5 * gravity * dt * dt;
          stepSmoothOffset = 0;
        } else if (support.kind === 'stallRoof') {
          boardStallRoof(support.stallRoof);
        } else {
          p.platform = support.platform;
          setFootHeight(support.y);
          p.vy = 0;
          const deltaY = support.y - prevFoot;
          rose = deltaY;
          if (support.kind !== 'houseRoof' && Math.abs(deltaY) > 0.015) {
            stepSmoothOffset = C(stepSmoothOffset - deltaY, -MAX_STEP_UP, MAX_STEP_UP);
          }
        }
      }
      if (!stayGrounded) {
        let landed = null, landingHeight = -Infinity;
        let landedStall = null, stallLandingHeight = -Infinity;
        let landedPlatform = null, platformLandingHeight = -Infinity;
        const roof = houseRoof(p.x, p.z);
        const roofLanding = roof !== null && p.vy <= 0 && prevFoot >= roof - AIR_STEP_LIP && nextFoot <= roof + 0.05;
        if (p.vy <= 0) {
          for (const o of traffic) {
            if (o.remove || !onVehicleRoof(o, p.x, p.z)) continue;
            const top = surfaceHeight(o, p.x, p.z);
            const tolBelow = gapJump && o === gapJump.target ? 0.14 : 0.06;
            const tolAbove = gapJump && o === gapJump.target ? 0.04 : 0;
            if (prevFoot >= top - tolBelow && nextFoot <= top + tolAbove && top > landingHeight) {
              landed = o;
              landingHeight = top;
            }
          }
          for (const sr of stallRoofs) {
            if (!onStallRoof(sr, p.x, p.z)) continue;
            const top = stallRoofHeight(sr, p.x, p.z);
            if (prevFoot >= top - 0.18 && nextFoot <= top + 0.05 && top > stallLandingHeight) {
              landedStall = sr;
              stallLandingHeight = top;
            }
          }
          for (const pl of platforms) {
            if (!platformContains(pl, p.x, p.z, 0)) continue;
            const top = platformHeight(pl, p.x, p.z);
            if (prevFoot >= top - AIR_STEP_LIP && nextFoot <= top + 0.05 && top > platformLandingHeight) {
              landedPlatform = pl;
              platformLandingHeight = top;
            }
          }
          if (use3dSolids) {
            const solidHit = solidTopAt(p.x, p.z, prevFoot + AIR_STEP_LIP, prevFoot, true);
            if (solidHit && prevFoot >= solidHit.y - AIR_STEP_LIP && nextFoot <= solidHit.y + 0.05 && solidHit.y > platformLandingHeight) {
              landedPlatform = solidHit.platform;
              platformLandingHeight = solidHit.y;
            }
          }
        }
        if (roofLanding && roof >= landingHeight && roof >= stallLandingHeight && roof >= platformLandingHeight) {
          p.platform = { kind: 'houseRoof', material: 'tin_roof', topY: roof };
          stepSmoothOffset = 0;
          setFootHeight(roof);
          p.vy = 0;
        } else if (landedStall && stallLandingHeight >= landingHeight && stallLandingHeight >= platformLandingHeight) {
          boardStallRoof(landedStall);
        } else if (landed && landingHeight >= platformLandingHeight) {
          if (gapJump) {
            landingStyle = gapJump.style;
            landingMode = gapJump.landingMode;
            landingLead = gapJump.leadFoot;
            const { vx: lvx, vz: lvz } = vehicleVelocity(landed);
            const relVx = gapJump.vx - lvx;
            const relVz = gapJump.vz - lvz;
            if (gapJump.style === 'running' && Math.hypot(relVx, relVz) > 0.5) {
              landingCarry = { vx: relVx, vz: relVz, timer: 0.26, duration: 0.26, style: gapJump.style };
              recentRoofSpeed = Math.max(recentRoofSpeed, Math.hypot(relVx, relVz));
            }
          }
          boardVehicle(landed);
        } else if (landedPlatform) {
          p.platform = landedPlatform;
          stepSmoothOffset = 0;
          setFootHeight(platformLandingHeight);
          p.vy = 0;
        } else {
          // Prevent a missed landing from dropping the character through a side or bonnet.
          if (p.vy <= 0)
            for (const o of traffic) {
              if (o.remove) continue;
              let top = vehicleTop(o);
              if (prevFoot >= top - 0.06 && nextFoot < top && pedClearance(o, o.x, o.z, o.a, p.x, p.z) < 0.02) {
                if (!clearVehicleSides(o, nextFoot)) {
                  nextFoot = top + 0.005;
                  p.vy = 0;
                }
              }
            }
          let ground = roof !== null && prevFoot >= roof - 0.06 && nextFoot >= roof
            ? roof : humpHeight(p.x, p.z);
          if (nextFoot <= ground) {
            p.platform = null;
            stepSmoothOffset = 0;
            setFootHeight(ground);
            p.vy = 0;
          } else {
            p.platform = null;
            setFootHeight(nextFoot);
          }
        }
      }
    }

    p.walking = distance > 0.0001;
    p.running = running && p.walking;
    p.reverse = reverse;
    if (p.ride) {
      const roofSpeedNow = dt > 0 ? distance / dt : 0;
      const rate = roofSpeedNow >= recentRoofSpeed ? 14 : 7;
      recentRoofSpeed += (roofSpeedNow - recentRoofSpeed) * (1 - Math.exp(-rate * dt));
    } else if (p.y === 0 || p.platform) {
      recentRoofSpeed = 0;
    }
    if (p.ride || p.stallRoof || p.platform || p.y === 0 || (p.vy === 0 && houseRoof(p.x, p.z) !== null && footHeight() >= houseRoof(p.x, p.z) - 0.12)) {
      jumpsLeft = 2;
      roofJump = null;
      gapJump = null;
      poleJumpCarry = null;
      upgrade = null;
      flip = null;
    }
    if (vault) {
      vault.elapsed += dt;
      if (vault.vehicle.remove || !traffic.includes(vault.vehicle) || p.ride || p.platform || p.y === 0 || vault.elapsed > vault.duration) vault = null;
      else {
        const [u, w] = roofLocal(vault.vehicle, p.x, p.z);
        const point = climbPoint(vault.vehicle, C(u, -vault.vehicle.width * .4, vault.vehicle.width * .4), C(w, -vault.vehicle.length * .4, vault.vehicle.length * .4));
        vault.handTarget = { ...point, y: vehicleTop(vault.vehicle) };
        vault.progress = vault.elapsed / vault.duration;
      }
    }
    if (supported && !jumped && !quadruped && isAirborne()) startSlip(prevFoot, rideBefore);
    let fall = null;
    if (supported && grounded && !jumped && !quadruped && !isAirborne()) {
      const bumped = slid && distance < wantedSpeed * dt * .3 && traffic.some(v => !v.remove && footHeight() < vehicleTop(v) - .4 && pedClearance(v, v.x, v.z, v.a, p.x, p.z) < vehicleMargin + .12);
      fall = mishap(dt, { rose, bumped, speed: wantedSpeed });
    }
    if (slip && !isAirborne()) {
      const drop = slip.from - footHeight();
      const hard = slip.kind === 'pushed' || slip.kind === 'misstep' || drop >= FALL_DROP, down = !gentleFalls && hard && roomToFall();
      fall = { full: down, kind: slip.kind, side: slip.side, drop };
      if (down) fallRest = FALL_REST;
      if (down) fallen = { time: 0, vx: slip.vx, vz: slip.vz, kind: slip.kind, side: slip.side };
      else if (!p.ride && hard) stumble = { time: 0, vx: slip.vx, vz: slip.vz };
      slip = null;
    }
    const surface = p.ride ? vehicleMotion.get(p.ride) : null;
    const surfaceRelativeSpeed = surface ? Math.hypot(p.vx - surface.vx, p.vz - surface.vz) : 0;
    const didLand = !grounded && (!!p.ride || !!p.stallRoof || !!p.platform || p.y === 0);
    return {
      distance,
      jumped,
      doubleHop,
      impactVelocity,
      surfaceRelativeSpeed,
      // Her travel over whatever she landed on.
      momentum: didLand ? { x: p.vx - (surface?.vx ?? 0), z: p.vz - (surface?.vz ?? 0) } : null,
      surface: surfaceMaterial(quadruped),
      takeoffSurface,
      takeoffSpeed,
      climbStep: null,
      climbLanded: false,
      climbDescending: false,
      landed: didLand,
      landingStyle: didLand ? landingStyle : null,
      landingMode: didLand ? landingMode : null,
      landingLead: didLand ? landingLead : 0,
      fall,
      contact,
    };
  }
  function cameraCast(start, end, boxes = cameraObstacles, radius = cameraRadius) {
    let delta = end.map((v, i) => v - start[i]),
      length = Math.hypot(...delta),
      limit = 1;
    if (length < 1e-8) return 0;
    if (end[1] < radius && delta[1] < 0) limit = Math.min(limit, Math.max(0, (radius - start[1]) / delta[1]));
    const minZ = Math.min(start[2], end[2]) - radius;
    const maxZ = Math.max(start[2], end[2]) + radius;
    for (const b of boxes) {
      if (b[2] > maxZ || b[5] < minZ) continue;
      let enter = 0,
        exit = limit,
        inside = true,
        escape = false;
      for (let i = 0; i < 3; i++) {
        let lo = b[i] - radius,
          hi = b[i + 3] + radius,
          o = start[i],
          d = delta[i];
        if (o < lo || o > hi) inside = false;
        // If the focus lies in the padding outside a solid face, allow a ray moving away or parallel to that face.
        if ((o <= b[i] && d <= 0) || (o >= b[i + 3] && d >= 0)) escape = true;
        if (Math.abs(d) < 1e-9) {
          if (o < lo || o > hi) {
            enter = 2;
            break;
          }
          continue;
        }
        let t0 = (lo - o) / d,
          t1 = (hi - o) / d;
        if (t0 > t1) [t0, t1] = [t1, t0];
        enter = Math.max(enter, t0);
        exit = Math.min(exit, t1);
        if (enter > exit) break;
      }
      if (enter > exit || exit < 0 || enter > limit) continue;
      if (inside && escape) {
        // Allow rays that escape the padded box or stay strictly outside a real solid face.
        const clearsRealBox =
          (start[0] <= b[0] && end[0] <= b[0]) || (start[0] >= b[3] && end[0] >= b[3]) ||
          (start[1] <= b[1] && end[1] <= b[1]) || (start[1] >= b[4] && end[1] >= b[4]) ||
          (start[2] <= b[2] && end[2] <= b[2]) || (start[2] >= b[5] && end[2] >= b[5]);
        if (exit < limit - 1e-6 || clearsRealBox) continue;
      }
      if (inside) {
        limit = 0;
        break;
      }
      limit = Math.max(0, Math.min(limit, enter - 0.025 / length));
    }
    return limit;
  }

  function vehicleCameraCast(start, end, vehicle, radius = cameraRadius) {
    const c = Math.cos(vehicle.a), s = Math.sin(vehicle.a);
    const relative = ([x, y, z]) => {
      const dx = x - vehicle.x, dz = z - vehicle.z;
      return [dx * c - dz * s, y, dx * s + dz * c];
    };
    const halfWidth = vehicle.width / 2, halfLength = vehicle.length / 2;
    const box = [-halfWidth, humpVehicleHeight(vehicle), -halfLength, halfWidth, vehicleTop(vehicle), halfLength];
    return cameraCast(relative(start), relative(end), [box], radius);
  }

  function vehicleCameraObstruction(start, end, radius = cameraRadius) {
    const activeVehicles = typeof vehicles === 'function' ? vehicles() : [];
    if (!activeVehicles || !activeVehicles.length) return { blocked: false, stopped: false, boom: 1, top: 0 };
    const pad = 4.5 * Math.max(1, vehicleVisualScale);
    const minX = Math.min(start[0], end[0]) - pad;
    const maxX = Math.max(start[0], end[0]) + pad;
    const minZ = Math.min(start[2], end[2]) - pad;
    const maxZ = Math.max(start[2], end[2]) + pad;
    let blocked = false;
    let stopped = false;
    let minBoom = 1;
    let maxTop = 0;
    for (const v of activeVehicles) {
      if (!v || v.remove || v === player.ride) continue;
      if (v.x < minX || v.x > maxX || v.z < minZ || v.z > maxZ) continue;
      const hit = vehicleCameraCast(start, end, v, radius);
      if (hit < 1) {
        blocked = true;
        if (hit < minBoom) {
          minBoom = hit;
          stopped = Math.abs(v.v) < 0.15;
        }
        const top = vehicleTop(v);
        if (top > maxTop) maxTop = top;
      }
    }
    return { blocked, stopped, boom: minBoom, top: maxTop };
  }

  function buildCameraView(focus, viewYaw, elevation, distance, shoulder, castBoxes, minimum) {
    const e = C(elevation, LOOK.third[0], 1.34);
    // Looking up from low down, slide in closer instead of going through the ground she stands on.
    if (e < 0) {
      const floor = player.y + humpHeight(player.x, player.z) + stepSmoothOffset + cameraRadius * 1.05;
      distance = Math.min(distance, Math.max(0.1, focus[1] - floor) / Math.sin(-e));
      minimum = Math.min(minimum, distance);
    }
    const back = Math.cos(e) * distance;
    const end = [
      focus[0] - Math.sin(viewYaw) * back + Math.cos(viewYaw) * shoulder,
      focus[1] + Math.sin(e) * distance,
      focus[2] - Math.cos(viewYaw) * back - Math.sin(viewYaw) * shoulder,
    ];
    return {
      end,
      yaw: viewYaw,
      pitch: -e,
      side: shoulder,
      focus,
      distance,
      minimum,
      boom: Math.min(cameraCast(focus, end), cameraCast(focus, end, castBoxes)),
    };
  }

  // Nothing at home stands in the way, so there the view simply keeps to the player's hand.
  function stagedCamera() {
    const { distance, elevation } = presets.third;
    const pitch = C(elevation, LOOK.third[0], 1.34), low = C((.05 - pitch) / .4, 0, 1);
    // Drawn in close, the view settles on her head and what she wears there, not on her waist.
    const whole = thirdBaseDistance * stageLensReach, close = C((whole - distance) / (whole * .5), 0, 1);
    const zoomFocus = .59 + .6 * close * close * (3 - 2 * close);
    const ground = player.y + humpHeight(player.x, player.z) + stepSmoothOffset;
    const focus = [player.x, ground + stageLift +
      height * (zoomFocus + Math.max(0, 1.9 - zoomFocus) * low * low * (3 - 2 * low)), player.z];
    const shot = stageShotNow, by = shot?.amount ?? 0, toward = (from, to) => from + (to - from) * by;
    if (!shot) return { ...cameraFrame(buildCameraView(focus, orbitYaw, pitch, distance, 0, [], 1.4 * cameraScale), 1), lens: stageLens };
    focus[0] += (shot.x ?? 0) * by;
    focus[1] = toward(focus[1], ground + shot.focus + (shot.lift ?? 0));
    focus[2] += (shot.z ?? 0) * by;
    const tilt = C(toward(pitch, shot.elevation + elevation - shot.from.elevation), LOOK.third[0], 1.34);
    const reach = toward(distance, shot.distance * (1 + (shot.push ?? 0)) * distance / shot.from.distance);
    return { ...cameraFrame(buildCameraView(focus, orbitYaw + (shot.swing ?? 0) * by, tilt, reach, shot.side * by, [], 1.4 * cameraScale), 1),
      lens: toward(stageLens, shot.lens), roll: (shot.roll ?? 0) * by };
  }

  // dt is null to read the settled view without moving the camera along.
  function resolveCamera(castBoxes, h, dt = null) {
    const { distance, elevation } = presets[perspective];
    const p = player;
    const zoomFocus = perspective === 'third' ? 0.59 + 0.22 * C((thirdBaseDistance - distance) / (5 * cameraScale), 0, 1) : 0.76;
    const pitch = C(elevation, LOOK.third[0], 1.34);
    // The view centres low on her. As the camera drops it lifts to her chest, so it clears the ground.
    const low = C((.05 - pitch) / .4, 0, 1);
    const focusHeight = h * (zoomFocus + Math.max(0, 1.9 - zoomFocus) * low * low * (3 - 2 * low)) + (perspective === 'third' ? stageLift : 0);
    const focus = [p.x, p.y + humpHeight(p.x, p.z) + stepSmoothOffset + focusHeight, p.z];
    const side = perspective === 'shoulder' ? .92 * cameraScale : 0;
    const yaw = perspective === 'third' ? orbitYaw : p.a;
    const minimum = Math.min(distance, Math.max(h * 1.35, 1.4 * cameraScale));
    const candidate = (viewYaw, e, shoulder) =>
      buildCameraView(focus, viewYaw, e, distance, shoulder, castBoxes, minimum);
    const straight = candidate(yaw, pitch, side);
    const reach = view => view.boom * view.distance;
    let best = straight, turn = 0, tilt = 0;
    // With no room behind her, look for the nearest clear angle before shortening the boom into
    // her body. It changes the rendered angle only; steering still uses orbitYaw.
    if (reach(straight) < straight.minimum) {
      const lean = wallTurn < 0 ? -1 : 1;
      search: for (const offset of [0, .35, .7, 1.05, 1.4, 1.8, 2.3, Math.PI]) {
        for (const way of offset && offset < 3 ? [lean, -lean] : [1]) for (const e of [pitch, .15]) {
          const alternate = candidate(yaw + offset * way, e, 0);
          if (reach(alternate) <= reach(best) + .04 * distance) continue;
          best = alternate; turn = offset * way; tilt = e - pitch;
          if (reach(best) >= best.minimum) break search;
        }
      }
    }
    if (dt === null || wallTurn === null) {
      if (dt !== null) { wallTurn = turn; wallTilt = tilt; }
      return best;
    }
    const ease = 1 - Math.exp(-(turn || tilt ? 6 : 2.8) * dt);
    wallTurn += (turn - wallTurn) * ease;
    wallTilt += (tilt - wallTilt) * ease;
    if (!turn && Math.abs(wallTurn) < 1e-4) wallTurn = 0;
    if (!tilt && Math.abs(wallTilt) < 1e-4) wallTilt = 0;
    if (!wallTurn && !wallTilt) return straight;
    return candidate(yaw + wallTurn, pitch + wallTilt, turn ? 0 : side);
  }
  function cameraFrame(view, boom) {
    const pos = view.focus.map((value, i) => value + (view.end[i] - value) * boom);
    const distance = view.distance * boom;
    return {
      x: pos[0], y: Math.max(cameraRadius, pos[1]), z: pos[2],
      yaw: view.yaw, pitch: view.pitch, distance,
      tight: C(1 - distance / Math.max(.001, view.minimum), 0, 1),
    };
  }
  function camera(dt, castBoxes = []) {
    const stepDt = Math.max(0, dt);
    sinceDrag += stepDt;
    if (glideTurn || glideTilt) {
      const travel = (1 - Math.exp(-GLIDE_DECAY * stepDt)) / GLIDE_DECAY, left = Math.exp(-GLIDE_DECAY * stepDt);
      turnView(glideTurn * travel, glideTilt * travel);
      glideTurn *= left;
      glideTilt *= left;
      if (Math.hypot(glideTurn, glideTilt) < 0.02) glideTurn = glideTilt = 0;
    }
    if (unstaged && perspective === 'third') return stagedCamera();
    const baseView = resolveCamera(castBoxes, height, stepDt);
    cameraOrbit = 0;
    const baseEnd = baseView.focus.map((value, i) => value + (baseView.end[i] - value) * baseView.boom);
    const baseBlock = vehicleCameraObstruction(baseView.focus, baseEnd);
    const isBlocked = baseBlock.blocked && baseBlock.boom < 0.96;
    if (isBlocked) vehicleBlockTime += stepDt;
    else vehicleBlockTime = 0;

    // Brief passing cars keep the camera steady and may hide Venus for a moment.
    // Persistent blockers, and stopped ones almost at once, lift the camera over the
    // roofline or smoothly pull it in front.
    const persistentBlock = isBlocked &&
      vehicleBlockTime > (baseBlock.stopped ? STOPPED_VEHICLE_BLOCK_DELAY : VEHICLE_BLOCK_DELAY);
    let targetLift = 0;
    let targetSwing = 0;
    const minPullBoom = view => Math.min(0.95, Math.max(0.26, (view.minimum * 0.55) / Math.max(0.01, view.distance)));
    // While the player is turning the view, never turn it for them: only pull in.
    if (persistentBlock && sinceDrag > HANDS_OFF) {
      const baseElevation = -baseView.pitch;
      let bestLift = 0;
      let liftClears = false;
      let bestClearance = baseBlock.boom * baseView.boom;
      for (const lift of [0.14, 0.24, 0.34, VEHICLE_MAX_LIFT]) {
        const lifted = buildCameraView(
          baseView.focus,
          baseView.yaw,
          baseElevation + lift,
          baseView.distance,
          baseView.side,
          castBoxes,
          baseView.minimum,
        );
        if (lifted.boom < baseView.boom * 0.78) continue;
        const liftedEnd = lifted.focus.map((value, i) => value + (lifted.end[i] - value) * lifted.boom);
        const liftedObs = vehicleCameraObstruction(lifted.focus, liftedEnd);
        if (!liftedObs.blocked || liftedObs.boom >= 0.96) {
          bestLift = lift;
          liftClears = true;
          break;
        }
        const clearance = liftedObs.boom * lifted.boom;
        if (clearance > bestClearance + 0.03) {
          bestClearance = clearance;
          bestLift = lift;
        }
      }
      targetLift = bestLift;
      // Beside a vehicle there is no room to pull in, so swing the rendered view to the
      // nearest clear side. Input still follows orbitYaw. Prefer the angle already in use.
      if (!liftClears && baseBlock.boom * baseView.boom < minPullBoom(baseView)) {
        const side = vehicleSwingTarget < 0 ? -1 : 1;
        const offsets = [0.4, 0.8, 1.2, 1.6, 2].flatMap(offset => [offset * side, -offset * side]);
        if (vehicleSwingTarget) offsets.unshift(vehicleSwingTarget);
        search: for (const offset of offsets) {
          for (const lift of [0, 0.24, VEHICLE_MAX_LIFT]) {
            const swung = buildCameraView(baseView.focus, baseView.yaw + offset, baseElevation + lift,
              baseView.distance, baseView.side, castBoxes, baseView.minimum);
            if (swung.boom * swung.distance < swung.minimum) continue;
            const swungEnd = swung.focus.map((value, i) => value + (swung.end[i] - value) * swung.boom);
            const swungObs = vehicleCameraObstruction(swung.focus, swungEnd);
            if (swungObs.blocked && swungObs.boom * swung.boom * swung.distance < swung.minimum) continue;
            targetSwing = offset;
            targetLift = lift;
            break search;
          }
        }
      }
    }

    const liftRate = targetLift > vehicleLift ? 3.4 : 2.8;
    vehicleLift += (targetLift - vehicleLift) * (1 - Math.exp(-liftRate * stepDt));
    if (targetLift === 0 && vehicleLift < 1e-4) vehicleLift = 0;

    vehicleSwingTarget = targetSwing;
    vehicleSwing += (targetSwing - vehicleSwing) * (1 - Math.exp(-(targetSwing ? 4.5 : 2.8) * stepDt));
    if (targetSwing === 0 && Math.abs(vehicleSwing) < 1e-4) vehicleSwing = 0;

    const activeView = vehicleLift > 1e-4 || vehicleSwing
      ? buildCameraView(
          baseView.focus,
          baseView.yaw + vehicleSwing,
          -baseView.pitch + vehicleLift,
          baseView.distance,
          baseView.side,
          castBoxes,
          baseView.minimum,
        )
      : baseView;

    if (activeView.boom < cameraBoom) cameraBoom = activeView.boom;
    else cameraBoom += (activeView.boom - cameraBoom) * (1 - Math.exp(-2 * stepDt));

    let targetVehicleBoom = 1;
    if (persistentBlock) {
      const activeEnd = activeView.focus.map((value, i) => value + (activeView.end[i] - value) * cameraBoom);
      const activeObs = vehicleCameraObstruction(activeView.focus, activeEnd);
      if (activeObs.blocked && activeObs.boom < 0.96) {
        targetVehicleBoom = C(activeObs.boom * cameraBoom, minPullBoom(activeView), 1);
      }
    }
    const capRate = targetVehicleBoom < vehicleBoomCap ? 4.8 : 2.4;
    vehicleBoomCap += (targetVehicleBoom - vehicleBoomCap) * (1 - Math.exp(-capRate * stepDt));
    if (targetVehicleBoom === 1 && Math.abs(1 - vehicleBoomCap) < 1e-4) vehicleBoomCap = 1;

    cameraLift = vehicleLift;
    return cameraFrame(activeView, Math.min(cameraBoom, vehicleBoomCap));
  }
  function setActorHeight(actorHeight) {
    if (Number.isFinite(actorHeight) && actorHeight > 0) height = actorHeight;
  }
  function cameraPose(castBoxes = [], actorHeight = height) {
    if (unstaged && perspective === 'third') return stagedCamera();
    const view = resolveCamera(castBoxes, Number.isFinite(actorHeight) && actorHeight > 0 ? actorHeight : height);
    return cameraFrame(view, view.boom);
  }
  return {
    player,
    reset,
    push,
    setActorHeight,
    clearMomentum() { glideX = glideZ = 0; rest(); },
    // How she is carrying her speed on foot.
    get pace() { return pace; },
    step,
    camera,
    cameraPose,
    drag,
    stageCamera, stageShot, shove,
    driftView,
    get cameraStaged() { return unstaged !== null; },
    flick,
    zoom,
    setCameraDistance,
    recenter,
    setOrbitYaw,
    setPerspective,
    footHeight,
    displayFootHeight: () => footHeight() + stepSmoothOffset,
    elevatedAbove,
    vehicleTop,
    cameraCast,
    vehicleCameraCast,
    // World-free sampler for whatever part of the ridden vehicle is under a street point.
    get rideSurface() {
      const vehicle = player.ride;
      if (!vehicle || drawnHeight(vehicle, 0, 0) === null) return null;
      return (x, z) => drawnHeight(vehicle, ...roofLocal(vehicle, x, z));
    },
    // `seated` is for the edge she already sits on: something passing close by her legs doesn't take it from her.
    findSittingEdge(maxDistance = Infinity, seated = false) {
      if (player.stallRoof) {
        const sr = player.stallRoof;
        const width = sr.maxX - sr.minX;
        const length = sr.maxZ - sr.minZ;
        const margin = Math.min(height * .18, length * .2);
        const minZ = sr.minZ + margin, maxZ = sr.maxZ - margin;
        const steps = Math.max(2, Math.ceil((maxZ - minZ) / .18));
        const zSpots = new Set([C(player.z, minZ, maxZ), (sr.minZ + sr.maxZ) / 2]);
        for (let i = 0; i <= steps; i++) zSpots.add(minZ + (maxZ - minZ) * i / steps);
        let best = null;
        let bestRank = Infinity;
        // Street-facing front edge of the stall canopy — identical edge-sitting geometry to vehicles.
        const edgeX = sr.frontEdgeX;
        const targetX = edgeX + sr.side * Math.min(.08, width * .12);
        const frontYaw = sr.side > 0 ? -PI / 2 : PI / 2;
        const legClearDist = Math.max(height * .46, .52);
        for (const along of zSpots) {
          if (!onStallRoof(sr, targetX, along) || !onStallRoof(sr, edgeX + sr.side * 0.02, along)) continue;
          const distance = Math.hypot(targetX - player.x, along - player.z);
          if (distance > maxDistance) continue;
          const legsX = edgeX - sr.side * legClearDist;
          // The legs hang beside an elevated canopy. Ground-level navigation
          // obstacles (posts, chairs, stalls) do not occupy that leg space.
          if (roofOverlap(legsX, along, stallRoofHeight(sr, edgeX, along) - .55) > 0) continue;
          const rank = distance - .12; // Slight natural preference for facing out over the street.
          if (rank >= bestRank) continue;
          const edgeY = stallRoofHeight(sr, edgeX, along);
          const supportX = edgeX + sr.side * Math.min(height * .82, width * .72);
          const foldedSupport = {
            x: supportX,
            z: along,
            y: stallRoofHeight(sr, supportX, along),
          };
          const handSupports = [-1, 1].map(handSide => {
            const handZ = C(along + handSide * sr.side * height * .42, sr.minZ + .10, sr.maxZ - .10);
            const sideRoom = Math.abs(handZ - along);
            const handInset = Math.min(width * .78, height * .28 + Math.max(0, height * .36 - sideRoom));
            const handX = edgeX + sr.side * handInset;
            return { x: handX, z: handZ, y: stallRoofHeight(sr, handX, handZ) };
          });
          bestRank = rank;
          best = {
            stallRoof: sr,
            x: edgeX,
            z: along,
            y: edgeY,
            yaw: frontYaw,
            spacious: true,
            foldedSupport,
            handSupports,
            surfaceAt: (x, z) => onStallRoof(sr, x, z) ? stallRoofHeight(sr, x, z) : -Infinity,
            targetX,
            targetZ: along,
            distance,
          };
        }
        // Also allow sitting on clear north/south side edges when Venus walks close to them.
        const xMargin = Math.min(height * .16, width * .2);
        const minX = sr.minX + xMargin, maxX = sr.maxX - xMargin;
        const xSpots = [C(player.x, minX, maxX), (minX + maxX) / 2];
        for (const zDir of [-1, 1]) {
          const edgeZ = zDir > 0 ? sr.maxZ : sr.minZ;
          const targetZ = edgeZ - zDir * Math.min(.08, length * .12);
          const sideYaw = zDir > 0 ? 0 : PI;
          for (const alongX of xSpots) {
            if (!onStallRoof(sr, alongX, targetZ) || !onStallRoof(sr, alongX, edgeZ - zDir * 0.02)) continue;
            const distance = Math.hypot(alongX - player.x, targetZ - player.z);
            if (distance > maxDistance || distance >= bestRank) continue;
            const legsZ = edgeZ + zDir * legClearDist;
            if (roofOverlap(alongX, legsZ, stallRoofHeight(sr, alongX, edgeZ) - .55) > 0) continue;
            if (stallRoofs.some(other => other !== sr && onStallRoof(other, alongX, legsZ))) continue;
            const edgeY = stallRoofHeight(sr, alongX, edgeZ);
            const supportZ = edgeZ - zDir * Math.min(height * .82, length * .55);
            const foldedSupport = { x: alongX, z: supportZ, y: stallRoofHeight(sr, alongX, supportZ) };
            const handSupports = [-1, 1].map(handSide => {
              const handX = C(alongX + handSide * zDir * height * .42, sr.minX + .10, sr.maxX - .10);
              const sideRoom = Math.abs(handX - alongX);
              const handInset = Math.min(length * .45, height * .28 + Math.max(0, height * .36 - sideRoom));
              const handZ = edgeZ - zDir * handInset;
              return { x: handX, z: handZ, y: stallRoofHeight(sr, handX, handZ) };
            });
            bestRank = distance;
            best = {
              stallRoof: sr,
              x: alongX,
              z: edgeZ,
              y: edgeY,
              yaw: sideYaw,
              spacious: true,
              foldedSupport,
              handSupports,
              surfaceAt: (x, z) => onStallRoof(sr, x, z) ? stallRoofHeight(sr, x, z) : -Infinity,
              targetX: alongX,
              targetZ,
              distance,
            };
          }
        }
        return best;
      }
      if (player.platform) return findPlatformSeat(maxDistance);
      const vehicle = player.ride;
      if (!vehicle || vehicle.remove || !climbable(vehicle)) return null;
      const [u, w] = roofLocal(vehicle, player.x, player.z);
      const bus = vehicle.type === 'bus';
      const { maxU: half, minW: rear, maxW: front } = roofBounds(vehicle);
      const margin = Math.min(height * .18, (front - rear) * .2);
      const minAlong = rear + margin, maxAlong = front - margin;
      const steps = Math.ceil((maxAlong - minAlong) / .16);
      const locations = new Set([C(w, minAlong, maxAlong), (rear + front) / 2]);
      for (let i = 0; i <= steps; i++) locations.add(minAlong + (maxAlong - minAlong) * i / steps);
      const roofY = vehicleTop(vehicle);
      const footClearance = [[0, 0], [-.045, 0], [.045, 0], [0, -.045], [0, .045]];
      // Navigation.clear's third argument is a horizontal radius, not height.
      // Use a narrow roof contact check; the ground-sized radius can rule out
      // every seat beside a building or another parked vehicle.
      const roofClear = (point) => clear(point.x, point.z, .04);
      const cargoAllowance = Math.max(.02, footHeight() - roofY + .02);
      const clearSegment = (fromU, fromW, toU, toW) => {
        const count = Math.max(1, Math.ceil(Math.hypot(toU - fromU, toW - fromW) / .06));
        for (let i = 1; i <= count; i++) {
          const x = fromU + (toU - fromU) * i / count;
          const z = fromW + (toW - fromW) * i / count;
          const point = climbPoint(vehicle, x, z);
          if (!roofClear(point) || footClearance.some(([du, dw]) => roofCargoHeight(vehicle, x + du, z + dw) > cargoAllowance)) return false;
        }
        return true;
      };
      let best = null;
      for (const side of [-1, 1]) {
        const targetU = side * (half - Math.min(.06, half * .15));
        for (const along of locations) {
          let distance = Math.hypot(targetU - u, along - w);
          if (distance > maxDistance || (best && distance >= best.distance)) continue;
          const legs = climbPoint(vehicle, side * Math.max(half + height * .48, vehicle.width / 2 + .08), along);
          if (roofCargoHeight(vehicle, targetU, along) > .02 || !seated && (!roofClear(legs) ||
              traffic.some(other => other !== vehicle && !other.remove &&
                pedClearance(other, other.x, other.z, other.a, legs.x, legs.z) < 0))) continue;
          let nextU = targetU, nextW = along;
          if (!clearSegment(u, w, targetU, along)) {
            // Check both ways around cargo: along the roof first, or across first.
            distance = Math.abs(targetU - u) + Math.abs(along - w);
            if (distance > maxDistance || (best && distance >= best.distance)) continue;
            if (clearSegment(u, w, u, along) && clearSegment(u, along, targetU, along)) {
              nextU = u;
            } else if (clearSegment(u, w, targetU, w) && clearSegment(targetU, w, targetU, along)) {
              nextW = w;
            } else continue;
          }
          // Give the bent leg room to extend across the roof from the hip.
          const supportU = side * (half - Math.min(height * .9, half * 1.3));
          const support = climbPoint(vehicle, supportU, along);
          const foldedSupport = bus && roofCargoHeight(vehicle, supportU, along) <= .02 &&
            roofClear(support) ? { ...support, y: roofHeight(vehicle, supportU, along) } : null;
          const edge = drawnEdge(vehicle, side, along, half);
          if (!edge && drawnHeight(vehicle, 0, 0) !== null) continue; // Nothing solid to sit on here.
          const edgeU = edge?.u ?? half;
          const handSupports = [-1, 1].map(handSide => {
            const handAlong = C(along + handSide * side * height * .42, rear + .10, front - .10);
            // Near a roof corner, trade room beside the hip for room behind it.
            const sideRoom = Math.abs(handAlong - along);
            const handInset = Math.min(half * 1.45, height * .28 + Math.max(0, height * .36 - sideRoom));
            const handU = side * (edgeU - handInset);
            const handY = drawnHeight(vehicle, handU, handAlong);
            return { ...climbPoint(vehicle, handU, handAlong), y: Number.isFinite(handY) ? handY : roofHeight(vehicle, handU, handAlong) };
          });
          best = {
            vehicle, ...climbPoint(vehicle, side * edgeU, along), y: edge?.y ?? roofY,
            surfaceAt: edge ? (x, z) => drawnHeight(vehicle, ...roofLocal(vehicle, x, z)) : null,
            yaw: vehicle.a + side * Math.PI / 2, spacious: bus, foldedSupport, handSupports,
            targetU, along, nextU, nextW, distance,
          };
        }
      }
      return best;
    },
    walkToSittingEdge(seat, dt) {
      if (!seat) return 0;
      if (seat.stallRoof) {
        if (player.stallRoof !== seat.stallRoof) return 0;
        const dx = seat.targetX - player.x;
        const dz = seat.targetZ - player.z;
        const distance = Math.hypot(dx, dz);
        const travel = Math.min(distance, dt * 1.1);
        if (travel <= 0) return 0;
        player.a = Math.atan2(dx, dz);
        player.x += (dx / distance) * travel;
        player.z += (dz / distance) * travel;
        boardStallRoof(seat.stallRoof);
        return travel;
      }
      if (seat.grounded) {
        if (player.platform !== seat.platform) return 0;
        const dx = seat.targetX - player.x, dz = seat.targetZ - player.z;
        const distance = Math.hypot(dx, dz), travel = Math.min(distance, dt * 1.1);
        if (travel <= 1e-4) return 0;
        player.a = Math.atan2(dx, dz);
        player.x += dx / distance * travel;
        player.z += dz / distance * travel;
        setFootHeight(seat.surfaceAt(player.x, player.z));
        return travel;
      }
      if (player.ride !== seat.vehicle || seat.vehicle.remove) return 0;
      const vehicle = seat.vehicle;
      const [u, w] = roofLocal(vehicle, player.x, player.z);
      const distance = Math.hypot(seat.nextU - u, seat.nextW - w);
      const travel = Math.min(distance, dt * 1.1);
      if (travel <= 0) return 0;
      const point = climbPoint(vehicle, u + (seat.nextU - u) * travel / distance, w + (seat.nextW - w) * travel / distance);
      player.a = Math.atan2(point.x - player.x, point.z - player.z);
      player.x = point.x;
      player.z = point.z;
      boardVehicle(vehicle);
      return travel;
    },
    get sittingEdge() {
      return this.findSittingEdge(.12, true);
    },
    get flipDirection() { return flip?.direction; },
    get flipProgress() {
      return flip && !player.ride && !player.stallRoof && !player.platform && player.y > 0 ? C(flip.elapsed / flip.duration, 0, 1) : 0;
    },
    get gapLeap() {
      const leap = gapJump;
      if (!leap || player.ride || player.stallRoof || player.platform || player.y <= 0) return null;
      return {
        style: leap.style,
        landingMode: leap.landingMode,
        progress: C(leap.elapsed / Math.max(0.05, leap.duration), 0, 1),
        elapsed: leap.elapsed,
        duration: leap.duration,
        leadFoot: leap.leadFoot,
        distance: leap.distance,
        deltaY: leap.deltaY,
        target: leap.target,
      };
    },
    get vaulting() { return vault; },
    // Set while she drops off something she did not jump from, and while she is down.
    get slip() { return slip; },
    get fallen() { return fallen; },
    get stumbling() { return stumble?.kind ? stumble : null; },
    // Whether the street can trip her up, and not only a high drop.
    set mishaps(on) { mishaps = on; },
    set gentleFalls(gentle) { gentleFalls = gentle; },
    get canClimbPole() { return climbTarget()?.kind === 'pole'; },
    get canClimbLedge() { const target = climbTarget(); return target?.kind === 'edge' && !target.vehicle && !target.down; },
    get canMantle() { return Boolean(climbTarget()); },
    get hanging() { return climb?.phase === 'hang' && !climb.auto && !climb.dropping; },
    get poleClimbing() { return Boolean(poleClimb); },
    get onStallRoof() { return Boolean(player.stallRoof); },
    get onPlatform() { return Boolean(player.platform); },
    get onRoof() { return Boolean(player.ride || player.stallRoof || (player.platform?.kind === 'roof' || player.platform?.material === 'tin_roof')); },
    get climbing() { return climb || poleClimb; },
    // The raised surface under or beside her, for her shadow to fall on. Coordinates are in
    // the surface's own frame, so a moving vehicle carries it. null means open flat ground.
    get shadowSurface() {
      const foot = footHeight();
      const under = player.ride ?? traffic.find(v => !v.remove && onVehicleRoof(v, player.x, player.z) &&
        surfaceHeight(v, player.x, player.z) <= foot + .12);
      if (under && !under.extractionBike) {
        const [u, w] = roofLocal(under, player.x, player.z);
        const y = humpVehicleHeight(under), exact = drawnHeight(under, 0, 0) !== null;
        const { minU, maxU, minW, maxW } = roofBounds(under);
        const read = (pu, pw) => {
          const top = exact ? drawnHeight(under, pu, pw)
            : pu >= minU && pu <= maxU && pw >= minW && pw <= maxW ? roofHeight(under, pu, pw) : null;
          return Number.isFinite(top) ? top - y : null;
        };
        return { key: under, x: under.x, y, z: under.z, a: under.a, u, w, limit: 0, near: () => read };
      }
      // Low steps ahead count too, so her shadow climbs a kerb before she does.
      const limit = Math.round((foot + .4) * 10) / 10;
      return { key: 'street', x: 0, y: 0, z: 0, a: 0, u: player.x, w: player.z, limit, near: (cx, cz, reach) => {
        const close = o => o.minX === undefined || (o.minX <= cx + reach && o.maxX >= cx - reach && o.minZ <= cz + reach && o.maxZ >= cz - reach);
        const flat = platforms.filter(close), roofs = stallRoofs.filter(close);
        return (x, z) => {
          let best = humpHeight(x, z);
          for (const pl of flat) {
            if (!platformContains(pl, x, z, 0)) continue;
            const y = platformHeight(pl, x, z);
            if (y <= limit && y > best) best = y;
          }
          for (const sr of roofs) {
            if (!onStallRoof(sr, x, z)) continue;
            const y = stallRoofHeight(sr, x, z);
            if (y <= limit && y > best) best = y;
          }
          const roof = houseRoof(x, z);
          if (roof !== null && roof <= limit && roof > best) best = roof;
          return best > .02 ? best : null;
        };
      } };
    },
    supportHeightBelow(x = player.x, z = player.z, foot = footHeight()) {
      return supportHeightBelow(x, z, foot);
    },
    get lookAngles() { return { yaw: perspective === 'third' ? orbitYaw : player.a, pitch: presets[perspective].elevation }; },
    get perspective() {
      return perspective;
    },
    surfaceMaterial,
    get airborne() {
      return isAirborne();
    },
  };
}
