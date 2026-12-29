// Player simulation in the uploaded street's metre coordinates (+Z north).
// The game owns the character, animation mixer, inputs and frame loop.
const PI = Math.PI;
const C = (v, low, high) => Math.max(low, Math.min(high, v));
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createStreetPlayer({
  player,
  vehicles,
  cargoIndex,
  roofCargoHeight = () => 0,
  vehicleVisualScale = 1,
  humpHeight,
  humpVehicleHeight,
  pedClearance,
  pedRadius,
  clear,
  overlapDepth,
  roofBoxes,
  houseRoofs = [],
  cameraObstacles,
  jumpBoost = () => 0,
  worldScale = 6.5,
  jumpTuning = {},
}) {
  const { lowHeightRatio = .45, highHeightScale = 1, flipSeconds = .82 } = jumpTuning;
  let upgrade = null, flip = null;
  const cameraScale = 6.5 / (Number.isFinite(worldScale) && worldScale > 0 ? worldScale : 6.5);
  const speedScale = worldScale > 6.5 ? Math.pow(6.5 / worldScale, 0.35) : 1;
  const thirdBaseDistance = 7.8 * cameraScale;
  const presets = {
    third: { elevation: worldScale >= 14 ? 0.17 : worldScale >= 10 ? 0.2 : worldScale > 7 ? 0.24 : 0.28, distance: thirdBaseDistance },
    shoulder: { elevation: 0.1, distance: 3.8 * cameraScale },
  };
  const vehicleMotion = new WeakMap();
  let climb = null, vault = null, roofJump = null;
  let jumpsLeft = 2, glideX = 0, glideZ = 0;
  let perspective = 'third',
    orbitYaw = 0,
    traffic = [],
    height = 1.8;
  const cameraRadius = 0.3 * cameraScale;
  let cameraBoom = 1,
    cameraOrbit = 0,
    cameraLift = 0;
  function resetCameraBoom() {
    cameraBoom = 1;
    cameraOrbit = 0;
    cameraLift = 0;
  }
  function recenter() {
    orbitYaw = player.a;
    resetCameraBoom();
  }
  function setPerspective(mode) {
    if (mode === perspective) return;
    perspective = mode;
    recenter();
  }
  function drag(dx, dy) {
    const preset = presets[perspective];
    if (perspective === 'third') orbitYaw = angle(orbitYaw - dx * 0.006);
    else player.a = angle(player.a - dx * 0.006);
    preset.elevation = C(
      preset.elevation + dy * 0.005,
      ...(perspective === 'shoulder' ? [-0.28, 0.65] : [-0.12, 0.95]),
    );
  }
  function zoom(delta) {
    const preset = presets[perspective];
    preset.distance = C(
      preset.distance * Math.exp(delta * 0.001),
      2.8 * cameraScale,
      (perspective === 'shoulder' ? 6 : 11.5) * cameraScale,
    );
  }
  function reset(x, z, a = 0, yaw = a) {
    jumpsLeft = 2;
    glideX = glideZ = 0;
    Object.assign(player, {
      x,
      z,
      a,
      y: 0,
      vy: 0,
      vx: 0,
      vz: 0,
      ride: null,
      walking: false,
      running: false,
      reverse: false,
    });
    climb = null; vault = null; roofJump = null; upgrade = null; flip = null;
    orbitYaw = yaw;
    resetCameraBoom();
  }
  function localRide(v) {
    const c = Math.cos(v.a),
      s = Math.sin(v.a);
    return [v.x + player.rideX * c + player.rideZ * s, roofHeight(v, player.rideX, player.rideZ), v.z - player.rideX * s + player.rideZ * c];
  }
  function footHeight() {
    return player.y + humpHeight(player.x, player.z);
  }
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
  function onVehicleRoof(v, x, z) {
    const [u, w] = roofLocal(v, x, z);
    if (v.type === 'keke') return Math.abs(u) <= 0.45 * vehicleVisualScale && w >= -0.45 * vehicleVisualScale && w <= 0.85 * vehicleVisualScale;
    if (v.type === 'bus') return Math.abs(u) <= 0.76 * vehicleVisualScale && w >= -1.25 * vehicleVisualScale && w <= 1.72 * vehicleVisualScale;
    return Math.abs(u) <= v.width * 0.41 && Math.abs(w) <= v.length * 0.41;
  }
  function roofHeight(v, u, w) {
    return vehicleTop(v) + roofCargoHeight(v, u, w);
  }
  function surfaceHeight(v, x, z) {
    return roofHeight(v, ...roofLocal(v, x, z));
  }
  function setFootHeight(h) {
    player.y = Math.max(0, h - humpHeight(player.x, player.z));
  }
  function boardVehicle(v) {
    let p = player;
    [p.rideX, p.rideZ] = roofLocal(v, p.x, p.z);
    p.ride = v;
    p.rideYaw = v.a;
    p.vy = 0;
    setFootHeight(roofHeight(v, p.rideX, p.rideZ));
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
      r = pedRadius() + 0.12,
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
    for (const [left, bottom, start, right, top, end] of roofBoxes) {
      if (bottom >= foot + height || top <= foot) continue;
      depth = Math.max(depth, Math.min(x - left + pad, right + pad - x, z - start + pad, end + pad - z));
    }
    return depth;
  }

  function houseRoof(x, z) {
    for (const h of houseRoofs) {
      const u = Math.abs(x - h.x), w = Math.abs(z - h.z);
      if (u > h.w / 2 || w > h.d / 2) continue;
      return h.h + 0.85 * (1 - u / (h.w / 2 + 0.2));
    }
    return null;
  }
  function blocked(x, z, foot, quadruped = false) {
    // A jump, landing or relocation can leave an actor partly inside a collider.
    // Let movement reduce that overlap while keeping entry into solid objects blocked.
    if (!(quadruped && houseRoof(x, z) !== null && foot >= houseRoof(x, z) - 0.04) && !clear(x, z) &&
        (!overlapDepth || overlapDepth(x, z) >= overlapDepth(player.x, player.z))) return true;
    for (const v of traffic) {
      if (v.remove) continue;
      const top = vehicleTop(v);
      if (foot >= top - 0.025) {
        if (foot < surfaceHeight(v, x, z) - 0.025) return true;
        continue;
      }
      const gap = pedClearance(v, v.x, v.z, v.a, x, z);
      if (gap < 0.08 && gap <= pedClearance(v, v.x, v.z, v.a, player.x, player.z) + 1e-6) return true;
    }
    const depth = roofOverlap(x, z, foot);
    return depth > 0 && depth >= roofOverlap(player.x, player.z, foot);
  }
  function climbPoint(v, u, w) {
    return { x: v.x + u * Math.cos(v.a) + w * Math.sin(v.a), z: v.z - u * Math.sin(v.a) + w * Math.cos(v.a) };
  }
  function beginClimb(actorHeight) {
    if (player.ride) return;
    for (const vehicle of traffic) {
      if (vehicle.remove || !['bus', 'keke'].includes(vehicle.type)) continue;
      const rise = vehicleTop(vehicle) - footHeight();
      if (rise < actorHeight * .65 || rise > actorHeight * 1.6) continue;
      const [u, w] = roofLocal(vehicle, player.x, player.z);
      const half = (vehicle.type === 'bus' ? .76 : .45) * vehicleVisualScale;
      const rear = (vehicle.type === 'bus' ? -1.25 : -.45) * vehicleVisualScale;
      const front = (vehicle.type === 'bus' ? 1.72 : .85) * vehicleVisualScale;
      const edgeU = C(u, -half, half), edgeW = C(w, rear, front);
      const edge = climbPoint(vehicle, edgeU, edgeW);
      const distance = Math.hypot(edge.x - player.x, edge.z - player.z);
      if (distance < .05 || distance > .8 || ((edge.x - player.x) * Math.sin(player.a) + (edge.z - player.z) * Math.cos(player.a)) / distance < .35) continue;
      const targetU = C(edgeU, -half * .55, half * .55), targetW = C(edgeW, rear * .65, front * .65);
      const target = climbPoint(vehicle, targetU, targetW);
      if (roofCargoHeight(vehicle, targetU, targetW) > .05 || !clear(target.x, target.z, vehicleTop(vehicle)) || traffic.some(other => other !== vehicle && !other.remove && vehicleTop(other) > vehicleTop(vehicle) - .1 && pedClearance(other, other.x, other.z, other.a, target.x, target.z) < 0)) continue;
      climb = { vehicle, u, w, targetU, targetW, edgeU, edgeW, startHeight: footHeight() - vehicleTop(vehicle), elapsed: 0, duration: .55 + rise * .13, progress: 0 };
      player.vy = 0;
      return;
    }
  }
  function advanceClimb(dt, held) {
    const c = climb, v = c.vehicle;
    const target = climbPoint(v, c.targetU, c.targetW);
    if (v.remove || !traffic.includes(v) || held.has('backward') || !clear(target.x, target.z, vehicleTop(v)) || roofCargoHeight(v, c.targetU, c.targetW) > .05) {
      climb = null; player.vy = -1; return null;
    }
    c.elapsed += dt; c.progress = C(c.elapsed / c.duration, 0, 1);
    const t = c.progress;
    const pull = C((t - .15) / .7, 0, 1); const lift = pull * pull * (3 - 2 * pull);
    const mount = C((t - .5) / .5, 0, 1); const shift = mount * mount * (3 - 2 * mount);
    const point = climbPoint(v, c.u + (c.targetU - c.u) * shift, c.w + (c.targetW - c.w) * shift);
    if (!clear(point.x, point.z, vehicleTop(v) + c.startHeight * (1 - lift))) {
      climb = null; player.vy = -1; return null;
    }
    player.x = point.x; player.z = point.z;
    setFootHeight(vehicleTop(v) + c.startHeight * (1 - lift));
    const edge = climbPoint(v, c.edgeU, c.edgeW);
    const facing = Math.atan2(target.x - point.x, target.z - point.z);
    player.a = angle(player.a + angle(facing - player.a) * (1 - Math.exp(-12 * dt)));
    c.handTarget = { x: edge.x, y: vehicleTop(v), z: edge.z };
    player.vy = 0; player.walking = player.running = false;
    if (t >= 1) { boardVehicle(v); climb = null; }
    return { distance: 0, jumped: false, doubleHop: false, landed: t >= 1, impactVelocity: 1, surfaceRelativeSpeed: 0 };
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
  function step(dt, held, jumpRequested, actorHeight, constrainStep, quadruped = false, keyboardTap = false) {
    traffic = vehicles();
    for (const vehicle of traffic) {
      const previous = vehicleMotion.get(vehicle);
      vehicleMotion.set(vehicle, { x: vehicle.x, z: vehicle.z,
        vx: previous && dt > 0 ? (vehicle.x - previous.x) / dt : 0,
        vz: previous && dt > 0 ? (vehicle.z - previous.z) / dt : 0 });
    }
    height = actorHeight;
    if (!climb && !vault && !upgrade && !flip && jumpRequested && !quadruped && Math.hypot(player.vx || 0, player.vz || 0) < 3) beginClimb(actorHeight);
    if (climb) { const result = advanceClimb(dt, held); if (result) return result; }
    carryRider();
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
        p.a = angle(p.a + (quadruped ? delta * (1 - Math.exp(-13 * dt)) : C(delta, -12 * dt, 12 * dt)));
      }
    } else {
      let steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
        throttle = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0);
      p.a = angle(p.a + steer * 2.15 * dt);
      dx = Math.sin(p.a) * throttle;
      dz = Math.cos(p.a) * throttle;
      reverse = throttle < 0;
    }
    let v = (running ? 4.5 : 2.4) * speedScale * (reverse ? 0.65 : 1);
    // Integrate vertical motion independently of the speed hump; land only while descending.
    let prevFoot = footHeight(),
      grounded = !!p.ride || (p.vy <= 0 && (p.y <= 0.001 || (quadruped && houseRoof(p.x, p.z) !== null && footHeight() <= houseRoof(p.x, p.z) + 0.04))),
      jumped = false;
    if (grounded) { jumpsLeft = 2; upgrade = null; flip = null; }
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
    if (jumpRequested && (grounded || doubleHop)) {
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
      const highSpeed = Math.max(minVy, (p.ride ? 5.6 : nearVehicle ? 9.2 : 6.8) * Math.sqrt(highHeightScale));
      if (!quadruped && keyboardTap) upgrade = { origin: prevFoot, highSpeed };
      p.vy = quadruped
        ? Math.max(minVy, boostVy, (doubleHop ? 13 : nearVehicle && !p.ride ? 15.6 : 14.5) * unit)
        : Math.max(boostVy, roofJump ? boardingSpeed : keyboardTap ? (p.ride ? 5.6 : 6.8) * Math.sqrt(lowHeightRatio) : highSpeed);
      jumpsLeft = doubleHop ? 0 : 1;
      p.ride = null;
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
          if (!clear(landingX, landingZ, prevFoot) || traffic.some(other => !other.remove && pedClearance(other, other.x, other.z, other.a, landingX, landingZ) < 0)) continue;
          const crossing = along / v;
          if (prevFoot + p.vy * crossing - .5 * gravity * crossing * crossing < top + .1) continue;
          vault = { vehicle, elapsed: 0, duration: flight, kind: width < actorHeight * .5 ? 'one-hand' : Math.abs(Math.sin(p.a - vehicle.a)) > .7 ? 'side' : rise < actorHeight * .35 ? 'step' : 'two-hand' };
          break;
        }
      }
      grounded = false;
    }
    let nextFoot = prevFoot;
    if (!grounded) {
      nextFoot = prevFoot + p.vy * dt - 0.5 * gravity * dt * dt;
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
    const roofSpeed = roofJump ? roofJump.v : 0;
    const airX = dx * v - (roofJump ? Math.sin(roofJump.a) * roofSpeed : 0);
    const airZ = dz * v - (roofJump ? Math.cos(roofJump.a) * roofSpeed : 0);
    if (airX || airZ) {
      let nx = p.x + airX * dt,
        nz = p.z + airZ * dt,
        collisionFoot = Math.max(prevFoot, nextFoot);
      if (!blocked(nx, p.z, collisionFoot, quadruped)) p.x = nx;
      if (!blocked(p.x, nz, collisionFoot, quadruped)) p.z = nz;
    }
    constrainStep?.(p, ox, oz, oldAngle, Math.min(prevFoot, nextFoot),
      (x, z, foot) => blocked(x, z, foot, quadruped));
    // Exclude vehicle transport and collision corrections from walking distance.
    const distance = Math.hypot(p.x - ox, p.z - oz);
    p.vx = (p.x - ox) / dt;
    p.vz = (p.z - oz) / dt;
    if (quadruped) { glideX = p.vx; glideZ = p.vz; }
    if (p.ride) {
      if (onVehicleRoof(p.ride, p.x, p.z)) {
        boardVehicle(p.ride);
      } else {
        p.ride = null;
        grounded = false;
        p.vy = -gravity * dt;
        nextFoot = prevFoot - 0.5 * gravity * dt * dt;
      }
    }
    if (!p.ride) {
      if (grounded && !jumped) {
        setFootHeight(quadruped ? houseRoof(p.x, p.z) ?? humpHeight(p.x, p.z) : humpHeight(p.x, p.z));
        p.vy = 0;
      } else {
        let landed = null, landingHeight = -Infinity;
        const roof = quadruped ? houseRoof(p.x, p.z) : null;
        const roofLanding = roof !== null && p.vy <= 0 && prevFoot >= roof - 0.06 && nextFoot <= roof;
        if (p.vy <= 0) {
          for (const o of traffic) {
            if (o.remove || !onVehicleRoof(o, p.x, p.z)) continue;
            const top = surfaceHeight(o, p.x, p.z);
            if (prevFoot >= top - 0.06 && nextFoot <= top && top > landingHeight) {
              landed = o;
              landingHeight = top;
            }
          }
        }
        if (roofLanding && roof >= landingHeight) {
          setFootHeight(roof);
          p.vy = 0;
        } else if (landed) {
          boardVehicle(landed);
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
            setFootHeight(ground);
            p.vy = 0;
          } else setFootHeight(nextFoot);
        }
      }
    }

    p.walking = distance > 0.0001;
    p.running = running && p.walking;
    p.reverse = reverse;
    if (p.ride || p.y === 0 || (quadruped && p.vy === 0 && houseRoof(p.x, p.z) !== null)) {
      jumpsLeft = 2;
      roofJump = null;
      upgrade = null;
      flip = null;
    }
    if (vault) {
      vault.elapsed += dt;
      if (vault.vehicle.remove || !traffic.includes(vault.vehicle) || p.ride || p.y === 0 || vault.elapsed > vault.duration) vault = null;
      else {
        const [u, w] = roofLocal(vault.vehicle, p.x, p.z);
        const point = climbPoint(vault.vehicle, C(u, -vault.vehicle.width * .4, vault.vehicle.width * .4), C(w, -vault.vehicle.length * .4, vault.vehicle.length * .4));
        vault.handTarget = { ...point, y: vehicleTop(vault.vehicle) };
        vault.progress = vault.elapsed / vault.duration;
      }
    }
    const surface = p.ride ? vehicleMotion.get(p.ride) : null;
    const surfaceRelativeSpeed = surface ? Math.hypot(p.vx - surface.vx, p.vz - surface.vz) : 0;
    return { distance, jumped, doubleHop, impactVelocity, surfaceRelativeSpeed, landed: !grounded && (!!p.ride || p.y === 0) };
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

  function camera(dt, castBoxes = []) {
    const { distance, elevation } = presets[perspective];
    const p = player,
      h = height,
      d = distance;
    const zoomFocus = perspective === 'third' ? 0.59 + 0.22 * C((thirdBaseDistance - d) / (5.0 * cameraScale), 0, 1) : 0.76;
    const focus = [p.x, p.y + humpHeight(p.x, p.z) + h * zoomFocus, p.z],
      side = perspective === 'shoulder' ? 0.92 * cameraScale : 0;
    const yaw = perspective === 'third' ? orbitYaw : p.a;
    const e = C(elevation, -0.28, 1.34);
    const back = Math.cos(e) * d;
    const end = [
      focus[0] - Math.sin(yaw) * back + Math.cos(yaw) * side,
      focus[1] + Math.sin(e) * d,
      focus[2] - Math.cos(yaw) * back - Math.sin(yaw) * side,
    ];
    // Only solid architecture (and explicit caller boxes) shorten the boom;
    // passing traffic never yanks the gameplay camera in and out.
    const rawClearance = Math.min(cameraCast(focus, end), cameraCast(focus, end, castBoxes));
    const minBoom = Math.min(1, (1.4 * cameraScale) / Math.max(1e-6, d));
    const targetBoom = Math.max(minBoom, rawClearance);
    cameraOrbit = 0;
    cameraLift = 0;
    if (targetBoom < cameraBoom) cameraBoom = targetBoom;
    else cameraBoom += (targetBoom - cameraBoom) * (1 - Math.exp(-2.0 * Math.max(0, dt)));
    const pos = focus.map((v, i) => v + (end[i] - v) * cameraBoom);

    return {
      x: pos[0],
      y: Math.max(cameraRadius, pos[1]),
      z: pos[2],
      yaw,
      pitch: -e,
      distance: d * cameraBoom,
    };
  }
  function setActorHeight(actorHeight) {
    if (Number.isFinite(actorHeight) && actorHeight > 0) {
      height = actorHeight;
    }
  }
  function cameraPose(castBoxes = [], actorHeight = height) {
    const { distance, elevation } = presets[perspective];
    const p = player,
      h = Number.isFinite(actorHeight) && actorHeight > 0 ? actorHeight : height,
      d = distance;
    const zoomFocus = perspective === 'third' ? 0.59 + 0.22 * C((thirdBaseDistance - d) / (5.0 * cameraScale), 0, 1) : 0.76;
    const focus = [p.x, p.y + humpHeight(p.x, p.z) + h * zoomFocus, p.z];
    const side = perspective === 'shoulder' ? 0.92 * cameraScale : 0;
    const yaw = perspective === 'third' ? orbitYaw : p.a;
    const e = C(elevation, -0.28, 1.34);
    const back = Math.cos(e) * d;
    const end = [
      focus[0] - Math.sin(yaw) * back + Math.cos(yaw) * side,
      focus[1] + Math.sin(e) * d,
      focus[2] - Math.cos(yaw) * back - Math.sin(yaw) * side,
    ];
    const minBoom = Math.min(1, (1.4 * cameraScale) / Math.max(1e-6, d));
    const clearance = Math.max(minBoom, Math.min(cameraCast(focus, end), cameraCast(focus, end, castBoxes)));
    const pos = focus.map((v, i) => v + (end[i] - v) * clearance);
    return {
      x: pos[0],
      y: Math.max(cameraRadius, pos[1]),
      z: pos[2],
      yaw,
      pitch: -e,
      distance: d * clearance,
    };
  }
  return {
    player,
    reset,
    setActorHeight,
    clearMomentum() { glideX = glideZ = 0; },
    step,
    camera,
    cameraPose,
    drag,
    zoom,
    recenter,
    setPerspective,
    footHeight,
    elevatedAbove,
    vehicleTop,
    cameraCast,
    vehicleCameraCast,
    canReclineOnRoof() {
      const vehicle = player.ride;
      if (!vehicle || vehicle.type !== 'bus' || vehicle.remove) return false;
      const forwardX = Math.sin(player.a), forwardZ = Math.cos(player.a);
      const sideX = forwardZ, sideZ = -forwardX;
      for (const depth of [-.42, 0, .58]) {
        for (const side of [-.34, 0, .34]) {
          const x = player.x + height * (forwardX * depth + sideX * side);
          const z = player.z + height * (forwardZ * depth + sideZ * side);
          if (!onVehicleRoof(vehicle, x, z) || surfaceHeight(vehicle, x, z) > vehicleTop(vehicle) + .04) return false;
        }
      }
      return true;
    },
    findSittingEdge(maxDistance = Infinity) {
      const vehicle = player.ride;
      if (!vehicle || vehicle.remove || !['bus', 'keke'].includes(vehicle.type)) return null;
      const [u, w] = roofLocal(vehicle, player.x, player.z);
      const bus = vehicle.type === 'bus';
      const half = (bus ? .76 : .45) * vehicleVisualScale;
      const rear = (bus ? -1.25 : -.45) * vehicleVisualScale;
      const front = (bus ? 1.72 : .85) * vehicleVisualScale;
      const margin = Math.min(height * .18, (front - rear) * .2);
      const minAlong = rear + margin, maxAlong = front - margin;
      const steps = Math.ceil((maxAlong - minAlong) / .16);
      const locations = new Set([C(w, minAlong, maxAlong), (rear + front) / 2]);
      for (let i = 0; i <= steps; i++) locations.add(minAlong + (maxAlong - minAlong) * i / steps);
      const roofY = vehicleTop(vehicle);
      const footClearance = [[0, 0], [-.045, 0], [.045, 0], [0, -.045], [0, .045]];
      const clearSegment = (fromU, fromW, toU, toW) => {
        const count = Math.max(1, Math.ceil(Math.hypot(toU - fromU, toW - fromW) / .06));
        for (let i = 1; i <= count; i++) {
          const x = fromU + (toU - fromU) * i / count;
          const z = fromW + (toW - fromW) * i / count;
          const point = climbPoint(vehicle, x, z);
          if (!clear(point.x, point.z, roofY) || footClearance.some(([du, dw]) => roofCargoHeight(vehicle, x + du, z + dw) > .02)) return false;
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
          if (!clear(legs.x, legs.z, roofY - height * .5) ||
              traffic.some(other => other !== vehicle && !other.remove &&
                pedClearance(other, other.x, other.z, other.a, legs.x, legs.z) < 0)) continue;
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
            clear(support.x, support.z, roofY) ? { ...support, y: roofHeight(vehicle, supportU, along) } : null;
          const handSupports = [-1, 1].map(handSide => {
            const handAlong = C(along + handSide * side * height * .42, rear + .10, front - .10);
            // Near a roof corner, trade room beside the hip for room behind it.
            const sideRoom = Math.abs(handAlong - along);
            const handInset = Math.min(half * 1.45, height * .28 + Math.max(0, height * .36 - sideRoom));
            const handU = side * (half - handInset);
            return { ...climbPoint(vehicle, handU, handAlong), y: roofHeight(vehicle, handU, handAlong) };
          });
          best = {
            vehicle, ...climbPoint(vehicle, side * half, along), y: roofY,
            yaw: vehicle.a + side * Math.PI / 2, spacious: bus, foldedSupport, handSupports,
            targetU, along, nextU, nextW, distance,
          };
        }
      }
      return best;
    },
    walkToSittingEdge(seat, dt) {
      if (!seat || player.ride !== seat.vehicle || seat.vehicle.remove) return 0;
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
      return this.findSittingEdge(.12);
    },
    get flipDirection() { return flip?.direction; },
    get flipProgress() {
      return flip && !player.ride && player.y > 0 ? C(flip.elapsed / flip.duration, 0, 1) : 0;
    },
    get vaulting() { return vault; },
    get climbing() { return climb; },
    get lookAngles() { return { yaw: perspective === 'third' ? orbitYaw : player.a, pitch: presets[perspective].elevation }; },
    get perspective() {
      return perspective;
    },
    get airborne() {
      return !player.ride && (player.y > 0.001 || player.vy > 0);
    },
  };
}
