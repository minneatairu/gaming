import { bblShots, createCinematic } from './cinematic.js';

export function createBblCinematic({ THREE, root, world, camera, controls, street, player, ground,
  companion, cashArrival, lighting, sound, onReady, onRestore, reduced, interactionPrompt = null, clinicDoor: externalDoor = null, config = bblShots }) {
  const overlay = root.querySelector('#bbl-cinematic');
  const promptElement = root.querySelector?.('#world-interaction-prompt') ?? null;
  const shot = id => overlay.querySelector('#bbl-' + id);
  const clock = shot('clock');
  const clockReadout = clock?.querySelector?.('[data-clock-readout]') ?? clock;
  const clockCells = clockReadout?.querySelectorAll
    ? Array.from(clockReadout.querySelectorAll('[data-clock-char]'))
    : [];
  const skip = shot('skip');
  const vector = point => new THREE.Vector3(point.x, point.y, point.z);
  const mix = (from, to, t) => from.clone().lerp(to, t);
  const clamp = THREE.MathUtils.clamp;
  const ease = t => t * t * (3 - 2 * t);
  const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
  const filmHud = '#episode-hud, #idia-directions, #controls-container, #roster-list, #street-read-prompt';
  const CLOCK_FONT_SPEC = '700 48px "overtime-lcd-pro"';
  const CLOCK_FONT_TIMEOUT = 2.5;
  const CLOCK_HOLD_SECONDS = 0.75;
  const DAY_SECONDS = 24 * 60 * 60;
  let active = false, started = false, restoring = 0, summary = false;
  let mutedLevel = 1, speed = 1, tickAt, savedPower, lastPower, cast, origin, clinic;
  let route, cameraStart, targetStart, waitingSpot, yaw, quadReady, bipedReady, requestPending, skipRequested;
  let cameraHeading = 0, cameraReach = 1, trackingSide = 1, walkShot = -1;
  let walkPos = null, dodgeOffset = new THREE.Vector3();
  let clockFontReady = false, clockFontRequested = false, clockFontWait = 0;
  let awaitingEntrance = false, enterConfirmed = false, entranceStopPos = null;
  let clinicHopActive = false, clinicHopCount = 0, clinicHopElapsed = 0;
  let clinicHopDuration = 0.56, clinicHopPeak = 1.15, clinicHopHeight = 0;
  let clinicCupidBaseScale = null;
  let clinicCupidLeaving = false, clinicCupidGone = false;
  let clinicCupidLeavePos = null, clinicCupidLeaveGoal = null;
  let clinicCupidLeaveStartHeight = 0, clinicCupidLeaveElapsed = 0;
  let doorOpenAmount = 0, doorRattleTime = 0;
  let entryBangPlayed = false, exitCloseSoundPlayed = false, ownedClinicDoor = false;

  function text(element, visible) { element?.toggleAttribute?.('hidden', !visible); }
  function formatDigitalClock(totalSeconds) {
    const clamped = Math.max(0, Math.min(DAY_SECONDS, Math.floor(totalSeconds)));
    if (clamped >= DAY_SECONDS) return '24:00:00';
    const hours = Math.floor(clamped / 3600);
    const minutes = Math.floor((clamped % 3600) / 60);
    const seconds = clamped % 60;
    return (
      String(hours).padStart(2, '0') + ':' +
      String(minutes).padStart(2, '0') + ':' +
      String(seconds).padStart(2, '0')
    );
  }
  function setClockText(formatted) {
    if (clock?.dataset) clock.dataset.time = formatted;
    if (clockCells.length === 8) {
      for (let i = 0; i < 8; i++) {
        if (clockCells[i].textContent !== formatted[i]) clockCells[i].textContent = formatted[i];
      }
    } else if (clockReadout) {
      clockReadout.textContent = formatted;
    }
  }
  function ensureClockFont() {
    if (clockFontReady || clockFontRequested) return;
    clockFontRequested = true;
    const fonts = typeof document !== 'undefined' ? document.fonts : null;
    if (!fonts || typeof fonts.load !== 'function') {
      clockFontReady = true;
      return;
    }
    const ready = fonts.ready?.catch?.(() => {}) ?? Promise.resolve();
    Promise.all([
      fonts.load(CLOCK_FONT_SPEC, '0123456789:').catch(() => []),
      ready.then(() => fonts.load(CLOCK_FONT_SPEC, '0123456789:').catch(() => [])),
    ]).then(() => {
      clockFontReady = true;
    });
  }
  function setPower(value) {
    if (value === lastPower) return;
    lastPower = value;
    lighting.set(value);
  }

  function routeSampler(points) {
    const legs = [];
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      const length = points[i - 1].distanceTo(points[i]);
      if (length < 0.001) continue;
      legs.push({ a: points[i - 1], b: points[i], length, start: total });
      total += length;
    }
    const sample = t => {
      if (!legs.length) return points[0].clone();
      const distance = clamp(t, 0, 1) * total;
      const leg = legs.find(item => distance <= item.start + item.length) ?? legs.at(-1);
      return mix(leg.a, leg.b, (distance - leg.start) / leg.length);
    };
    sample.distance = total;
    return sample;
  }

  function viewOffsetShift(focus, destination) {
    if (!camera.view?.enabled || !camera.view.fullHeight) return 0;
    const distance = focus.distanceTo(destination);
    const visibleHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    return (camera.view.offsetY / camera.view.fullHeight) * visibleHeight;
  }

  function headPosition(base, fallbackFraction = 0.80) {
    if (player.facePosition) {
      const point = player.facePosition(new THREE.Vector3());
      if (point && Number.isFinite(point.x + point.y + point.z)) return vector(point);
    }
    return base.clone().add(new THREE.Vector3(0, player.height * fallbackFraction, 0));
  }

  const MIN_CAMERA_CLEARANCE = 1.8;

  function minCameraY(point) {
    return ground + (street.elevation?.(point) ?? 0) + MIN_CAMERA_CLEARANCE;
  }

  function aim(focus, destination, delta, anchor = focus, lockTarget = false) {
    // Stay on the scripted camera line and damp boom changes smoothly instead of
    // snapping inward or swiveling laterally when roadside geometry crosses the shot.
    const destShift = clamp(viewOffsetShift(focus, destination), -3, 3);
    const aimedDest = destShift ? destination.clone().add(new THREE.Vector3(0, destShift, 0)) : destination.clone();
    aimedDest.y = Math.max(aimedDest.y, minCameraY(aimedDest));
    const rawReach = street.cinematicCamera(anchor, aimedDest);
    const targetReach = clamp(rawReach - 0.02, 0.28, 1);
    if (delta === 0) {
      cameraReach = targetReach;
    } else {
      const rate = targetReach < cameraReach ? 6.5 : 2.2;
      cameraReach += (targetReach - cameraReach) * (1 - Math.exp(-delta * rate));
    }
    const safe = mix(anchor, aimedDest, cameraReach);
    safe.y = Math.max(safe.y, minCameraY(safe));
    const focusShift = viewOffsetShift(focus, safe);
    const aimedFocus = focusShift ? focus.clone().add(new THREE.Vector3(0, focusShift, 0)) : focus;
    const posRate = lockTarget ? config.cameraResponse * 3 : config.cameraResponse;
    const response = delta === 0 ? 1 : 1 - Math.exp(-delta * posRate);
    camera.position.lerp(safe, response);
    camera.position.y = Math.max(camera.position.y, minCameraY(camera.position));
    if (lockTarget || delta === 0) controls.target.copy(aimedFocus);
    else controls.target.lerp(aimedFocus, response);
    camera.lookAt(controls.target);
  }

  function pose(position, angle, dt, visible = true, walking = false) {
    yaw = turn(yaw, angle, dt === 0 ? 1 : 1 - Math.exp(-dt * 12));
    player.poseForCinematic(position, yaw, dt, visible, walking);
  }

  function poseCompanion(position, walk, hopOffset = 0, facingPoint = null) {
    if (!cast) return;
    const p = position.clone();
    p.y = ground + street.elevation(p) + cast.soleOffset + Math.max(0, hopOffset);
    cast.model.position.copy(p);
    if (facingPoint) {
      const dx = facingPoint.x - p.x;
      const dz = facingPoint.z - p.z;
      if (dx * dx + dz * dz > 0.001) cast.model.rotation.y = Math.atan2(dx, dz);
    } else {
      cast.model.rotation.y = yaw;
    }
    if (walk) {
      cast.rest?.stop();
      cast.walk?.play();
    } else {
      cast.walk?.stop();
      cast.rest?.play();
    }
    cast.mixer?.update(0);
  }

  function startClinicHopping() {
    if (!cast || clinicHopActive) return;
    clinicHopActive = true;
    clinicHopCount = 0;
    clinicHopElapsed = 0;
    clinicHopHeight = 0;
    clinicHopPeak = reduced() ? 0.55 : 1.15;
    clinicHopDuration = reduced() ? 0.65 : 0.56;
    cast.model.visible = true;
    sound('cupid-sad', 0);
  }

  function stepClinicHopping(dt, targetPoint = null) {
    if (!cast || !clinicHopActive || !waitingSpot) return;
    const step = Math.max(0, dt || 0);
    if (step > 0) {
      clinicHopElapsed += step;
      while (clinicHopElapsed >= clinicHopDuration) {
        clinicHopElapsed -= clinicHopDuration;
        clinicHopCount += 1;
        // Escalate peak hop height on every consecutive hop so the Cupid hops higher and higher
        clinicHopPeak = reduced()
          ? Math.min(2.6, 0.55 + clinicHopCount * 0.25)
          : Math.min(10.5, 1.15 + clinicHopCount * 0.82);
        clinicHopDuration = reduced()
          ? 0.68
          : Math.min(1.18, 0.44 + Math.sqrt(clinicHopPeak) * 0.17);
        sound('cupid-sad', clinicHopCount);
      }
    }
    const phase = clamp(clinicHopElapsed / Math.max(0.05, clinicHopDuration), 0, 1);
    const arc = Math.sin(phase * Math.PI);
    clinicHopHeight = arc * clinicHopPeak;
    if (clinicCupidBaseScale && cast.model?.scale?.set) {
      const stretch = reduced() ? 0 : (arc > 0.18 ? 0.09 * arc : -0.1 * (1 - arc / 0.18));
      const sy = 1 + stretch;
      const sxz = 1 / Math.sqrt(Math.max(0.6, sy));
      cast.model.scale.set(
        clinicCupidBaseScale.x * sxz,
        clinicCupidBaseScale.y * sy,
        clinicCupidBaseScale.z * sxz,
      );
    }
    poseCompanion(waitingSpot, true, clinicHopHeight, targetPoint);
  }

  function startClinicCupidLeave() {
    if (!cast || clinicCupidLeaving || clinicCupidGone) return;
    clinicHopActive = false;
    clinicCupidLeaving = true;
    clinicCupidGone = false;
    clinicCupidLeaveElapsed = 0;
    clinicCupidLeaveStartHeight = Math.max(0, clinicHopHeight);
    clinicHopHeight = 0;
    const startPos = (waitingSpot ? waitingSpot.clone() : cast.model.position.clone());
    clinicCupidLeavePos = startPos.clone();
    // Walk away along the curb/sidewalk opposite the clinic entrance so the CUPID leaves the frame cleanly.
    const entranceZ = clinic?.arrival?.z ?? clinic?.door?.z ?? startPos.z;
    const awayZDir = Math.abs(startPos.z - entranceZ) > 0.25 ? Math.sign(startPos.z - entranceZ) : -1;
    const leaveDistance = Math.max(24, (clinic?.facadeWidth || 10) * 2.4);
    clinicCupidLeaveGoal = new THREE.Vector3(startPos.x, startPos.y, startPos.z + awayZDir * leaveDistance);
    cast.model.visible = true;
  }

  function stepClinicCupidLeave(dt) {
    if (!cast || !clinicCupidLeaving || !clinicCupidLeavePos || !clinicCupidLeaveGoal) return;
    const step = Math.max(0, dt || 0);
    clinicCupidLeaveElapsed += step;
    const settleDuration = 0.2;
    const settleT = clamp(clinicCupidLeaveElapsed / settleDuration, 0, 1);
    const height = clinicCupidLeaveStartHeight * (1 - ease(settleT));
    if (clinicCupidBaseScale && cast.model?.scale?.copy) {
      cast.model.scale.copy(clinicCupidBaseScale);
    }
    const walkSpeed = Math.max(2.6, (player.walkSpeed || 4) * 0.72);
    const toGoal = clinicCupidLeaveGoal.clone().sub(clinicCupidLeavePos);
    toGoal.y = 0;
    const remaining = toGoal.length();
    const travel = Math.min(remaining, walkSpeed * step);
    if (remaining > 0.001 && travel > 0) {
      const ratio = travel / remaining;
      clinicCupidLeavePos.x += toGoal.x * ratio;
      clinicCupidLeavePos.z += toGoal.z * ratio;
    }
    if (remaining - travel <= 0.15) {
      clinicCupidLeaving = false;
      clinicCupidGone = true;
      cast.walk?.stop();
      cast.rest?.play();
      cast.model.visible = false;
      return;
    }
    poseCompanion(clinicCupidLeavePos, true, height, clinicCupidLeaveGoal);
  }

  function dodgeStep(nominal, nominalDir, dt, allowPredictive = true) {
    const prevPos = walkPos ? walkPos.clone() : nominal.clone();
    let p = nominal.clone();
    if (street.cinematicAvoidVehicle) {
      if (allowPredictive) {
        const avoided = street.cinematicAvoidVehicle(nominal, nominalDir, prevPos, false);
        const targetOffset = avoided
          ? new THREE.Vector3(avoided.x - nominal.x, 0, avoided.z - nominal.z)
          : new THREE.Vector3(0, 0, 0);
        if (dt === 0) {
          dodgeOffset.copy(targetOffset);
        } else {
          const dodgingOut = targetOffset.lengthSq() > dodgeOffset.lengthSq();
          const rate = dodgingOut ? 5.5 : 3.0;
          dodgeOffset.lerp(targetOffset, 1 - Math.exp(-dt * rate));
        }
        p.add(dodgeOffset);
      } else {
        dodgeOffset.copy(new THREE.Vector3(0, 0, 0));
      }
      const clear = street.cinematicAvoidVehicle(p, nominalDir, prevPos, true);
      if (clear) {
        p.x = clear.x;
        p.z = clear.z;
        if (allowPredictive) dodgeOffset.copy(new THREE.Vector3(p.x - nominal.x, 0, p.z - nominal.z));
      }
    }
    const moveX = p.x - prevPos.x;
    const moveZ = p.z - prevPos.z;
    const direction = dt > 0.0001 && moveX * moveX + moveZ * moveZ > 0.0004
      ? Math.atan2(moveX, moveZ)
      : nominalDir;
    walkPos = p.clone();
    return { p, direction };
  }

  function tracking(t, _elapsed, dt) {
    const ahead = route(Math.min(1, t + 0.018));
    const nominal = route(t);
    const travel = ahead.clone().sub(nominal);
    const nominalDir = travel.lengthSq() > 0.002 ? Math.atan2(travel.x, travel.z) : yaw;
    const { p, direction } = dodgeStep(nominal, nominalDir, dt, true);
    p.y = ground + street.elevation(p);
    pose(p, direction, dt, true, true);
    // Decouple camera heading from short path bends using a longer lookahead and gentle damping.
    const camAhead = route(Math.min(1, t + 0.1));
    const camTravel = camAhead.clone().sub(nominal);
    const desiredHeading = camTravel.lengthSq() > 0.02 ? Math.atan2(camTravel.x, camTravel.z) : cameraHeading;
    cameraHeading = turn(cameraHeading, desiredHeading, dt === 0 ? 1 : 1 - Math.exp(-dt * 2.0));

    const h = player.height;
    const head = headPosition(p, 0.80);
    const fx = Math.sin(cameraHeading), fz = Math.cos(cameraHeading);
    const sx = -Math.cos(cameraHeading) * trackingSide, sz = Math.sin(cameraHeading) * trackingSide;
    const lerp = THREE.MathUtils.lerp;
    const headOffset = (forward, side, dy = 0) => head.clone().add(new THREE.Vector3(
      fx * forward + sx * side,
      dy,
      fz * forward + sz * side,
    ));

    const bodyOffset = (forward, side, heightFraction) => p.clone().add(new THREE.Vector3(
      fx * forward + sx * side,
      h * heightFraction,
      fz * forward + sz * side,
    ));

    // Choreograph open-street cinematic beats covering a waist-down stride opener,
    // front glasses portrait, centered earrings side profile, mid-body/back from behind,
    // high-angle rear bangles crane-up, full figure head-to-heels, arriving cash vehicle, and clinic reveal.
    const carPos = cashSequence?.position ? vector(cashSequence.position) : null;
    const bayPos = cashSequence?.bay ? vector(cashSequence.bay) : null;
    const showCar = Boolean(carPos && bayPos);
    let index, focus, desired, anchor, lockTarget = false;
    if (t < 0.15) {
      // 1. Waist-down open-street tracking shot framing her legs, hips, and waist without starting on her feet.
      index = 0;
      const u = ease(t / 0.15);
      focus = bodyOffset(0.3, 0, lerp(0.42, 0.48, u));
      desired = bodyOffset(lerp(5.8, 4.4, u), lerp(8.8, 9.6, u), lerp(0.44, 0.50, u));
      anchor = bodyOffset(0, 0, 0.45);
    } else if (t < 0.28) {
      // 2. Front 3/4 portrait anchored on her head bone, framed to show her glasses, face, and upper torso.
      index = 1;
      const u = ease((t - 0.15) / 0.13);
      focus = headOffset(0, 0, lerp(0.45, 0.75, u));
      desired = headOffset(lerp(12.6, 11.0, u), lerp(4.2, 5.2, u), lerp(0.75, 1.1, u));
      anchor = headOffset(0, 0, 0.65);
    } else if (t < 0.41) {
      // 3. Centered close side-profile tracking shot highlighting her earrings catching the street light.
      index = 2;
      lockTarget = true;
      const u = ease((t - 0.28) / 0.13);
      focus = headOffset(0, 0, lerp(-0.35, -0.20, u));
      desired = headOffset(lerp(1.0, -0.8, u), lerp(7.6, 7.0, u), lerp(-0.35, -0.20, u));
      anchor = headOffset(0, 0, -0.28);
    } else if (t < 0.52) {
      // 4. Mid-body tracking shot from behind framing her waist, hips, back, and shoulders.
      index = 3;
      const u = ease((t - 0.41) / 0.11);
      focus = bodyOffset(0, 0, lerp(0.56, 0.64, u));
      desired = bodyOffset(lerp(-9.6, -11.0, u), lerp(2.0, 3.2, u), lerp(0.58, 0.66, u));
      anchor = bodyOffset(0, 0, 0.60);
    } else if (t < 0.64) {
      // 5. High-angle rear crane shot rising higher behind her back to showcase her bangles from behind.
      index = 4;
      lockTarget = true;
      const u = ease((t - 0.52) / 0.12);
      focus = bodyOffset(0, 0, lerp(0.56, 0.52, u));
      desired = bodyOffset(lerp(-9.0, -10.2, u), lerp(1.4, 2.2, u), lerp(0.96, 1.42, u));
      anchor = bodyOffset(0, 0, 0.72);
    } else if (t < 0.75 || (!showCar && t < 0.85)) {
      // 6. Full-body sweeping side 3/4 shot framed wide enough to show her entire figure from heels to head.
      index = 5;
      const span = showCar ? 0.11 : 0.21;
      const u = ease(clamp((t - 0.64) / span, 0, 1));
      focus = bodyOffset(lerp(-0.4, 0.6, u), 0, lerp(0.54, 0.62, u));
      desired = bodyOffset(lerp(-5.5, 4.5, u), lerp(17.2, 15.6, u), lerp(0.56, 0.66, u));
      anchor = bodyOffset(0, 0, 0.58);
    } else if (t < 0.85 && showCar) {
      // 7. Cut to the cash vehicle arriving at the clinic bay from the open street side.
      index = 6;
      const carToBay = bayPos.distanceTo(carPos);
      const carWeight = clamp(0.55 + Math.max(0, carToBay - 45) / 90, 0.55, 1);
      focus = mix(bayPos, carPos, carWeight);
      const baseT = clamp((carToBay - 45) / 60, 0, 1);
      const cameraBase = mix(bayPos, carPos, baseT);
      const approachSide = -clinic.side * 24;
      const aheadZ = -(cashSequence.dir || 1) * 26;
      desired = new THREE.Vector3(bayPos.x + approachSide, bayPos.y + 5, cameraBase.z + aheadZ);
      const toCamera = desired.clone().sub(focus);
      const toCameraLen = toCamera.length();
      const lead = toCameraLen > 0.001 ? Math.min(10, toCameraLen * 0.35) / toCameraLen : 0;
      anchor = mix(focus, desired, lead);
      anchor.y = Math.max(anchor.y, focus.y + 3);
    } else {
      // 8. Cut back behind Venus showing her full walking silhouette as focus pans up to the clinic.
      index = 7;
      const u = ease((t - 0.85) / 0.15);
      const figure = bodyOffset(0, 0, 0.60);
      const facade = clinic.facade ? vector(clinic.facade) : figure;
      focus = mix(figure, facade, u * 0.65);
      desired = bodyOffset(lerp(-16.0, -19.0, u), lerp(5.5, 8.0, u), lerp(0.58, 0.68, u));
      anchor = figure.clone();
    }

    const cut = index !== walkShot;
    walkShot = index;
    // Cut cleanly between beats so the lens never sweeps through roadside geometry.
    aim(focus, desired, cut ? 0 : dt, anchor, lockTarget);
  }

  function entranceCamera(dt) {
    const facade = vector(clinic.facade);
    // Frame the full building by both its height and width, with room for the roof and ground.
    const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(clinic.facadeHeight, clinic.facadeWidth / camera.aspect) / (2 * halfFov) * 2;
    const lookout = facade.clone().add(new THREE.Vector3(-clinic.side * distance, clinic.facadeHeight * 0.32, 0));
    // Start the collision cast from the open street rather than the facade wall.
    const anchor = vector(clinic.arrival).add(new THREE.Vector3(0, clinic.facadeHeight * 0.35, 0));
    aim(facade, lookout, dt, anchor);
  }

  function prepareForm(key, done) {
    requestPending = true;
    text(shot('cinematic-status'), false);
    player.switchPlayer(key).then(() => {
      done();
      requestPending = false;
    }).catch(error => {
      requestPending = false;
      shot('cinematic-status').textContent = 'Venus’s model could not load. Select Retry Reveal to try again.';
      text(shot('cinematic-status'), true);
      skip.textContent = 'Retry Reveal';
      console.warn('Could not prepare Venus for the cinematic', error);
    });
  }

  function hideInside() {
    pose(vector(clinic.inside), Math.PI * clinic.side / 2, 0, false);
  }

  function hero(t, dt) {
    const p = vector(clinic.reveal);
    p.y = ground + street.elevation(p);
    pose(p, -clinic.side * Math.PI / 2, dt);
    if (cast && !clinicCupidLeaving && !clinicCupidGone) {
      poseCompanion(mix(waitingSpot, p.clone().add(new THREE.Vector3(-clinic.side * 1.5, 0, 9)), ease(t)), t < 0.95 && t > 0);
      cast.model.visible = true;
    }
    const angle = -config.orbitAngle * 0.4 + config.orbitAngle * ease(t);
    const head = headPosition(p, 0.68);
    const focus = mix(p.clone().add(new THREE.Vector3(0, player.height * 0.48, 0)), head, 0.55);
    const desired = focus.clone().add(new THREE.Vector3(-clinic.side * Math.cos(angle) * config.orbitRadius, 2.5,
      config.orbitRadius * Math.sin(angle)));
    aim(focus, desired, dt);
  }

  function clinicPromptAnchor() {
    const base = clinic.threshold ?? clinic.door ?? clinic.arrival;
    const heightOffset = clinic.doorHeight ? clinic.doorHeight * 0.62 : (player.height ? player.height * 0.95 : 5.5);
    const sideOffset = clinic.doorWidth ? clinic.doorWidth * 0.72 : 3.2;
    return new THREE.Vector3(
      base.x - clinic.side * 0.4,
      base.y + heightOffset,
      base.z + sideOffset,
    );
  }

  function hideEntrancePrompt() {
    promptElement?.removeAttribute?.('data-cinematic-prompt');
    interactionPrompt?.hide?.();
  }

  function updateEntrancePrompt() {
    if (!awaitingEntrance || !interactionPrompt) return;
    promptElement?.setAttribute?.('data-cinematic-prompt', 'true');
    camera.updateMatrixWorld?.();
    const enterDir = clinic.side * Math.PI / 2;
    interactionPrompt.update({
      active: true,
      actorPos: entranceStopPos ?? route(1),
      actorYaw: enterDir,
      candidates: [{
        id: 'clinic-entrance',
        kind: 'clinic',
        key: 'E',
        label: 'Enter Clinic',
        position: clinicPromptAnchor(),
        distance: 0,
        range: 999,
        alreadyCleared: true,
        priority: 1,
        onTrigger: confirmEntrance,
      }],
    });
  }

  function confirmEntrance() {
    if (!awaitingEntrance || enterConfirmed || summary || restoring) return false;
    enterConfirmed = true;
    awaitingEntrance = false;
    hideEntrancePrompt();
    return true;
  }

  function complete() {
    if (summary) return;
    summary = true;
    awaitingEntrance = false;
    hideEntrancePrompt();
    cashSequence?.stop();
    mutedLevel = 1;
    speed = 1;
    setPower(savedPower);
    text(clock, false);
    if (clock?.style) clock.style.opacity = '';
    if (clockReadout?.style) clockReadout.style.opacity = '';
    text(shot('achievement'), false);
    text(shot('cinematic-status'), false);
    text(skip, false);
    onReady();
  }

  let cashSequence, cashWait = 0;

  function film() {
    root.dataset.bblCinematic = 'film';
    text(shot('achievement'), false);
  }

  const timeline = createCinematic([
    { duration: config.achievement, next: () => bipedReady && !skipRequested },
    { duration: () => route.distance / player.walkSpeed, enter() { film(); cashSequence = cashArrival?.(); }, frame: tracking },
    { duration: 0.6, enter() { cashWait = 0; startClinicHopping(); }, next: () => !cashSequence || cashSequence.parked || cashWait >= 3, frame(_t, _elapsed, dt) {
      cashWait += dt;
      const waitGoal = route(1);
      const { p } = dodgeStep(waitGoal, yaw, dt, true);
      p.y = ground + street.elevation(p);
      const moving = walkPos && p.distanceTo(waitGoal) > 0.35;
      pose(p, yaw, dt, true, Boolean(moving));
      entranceCamera(dt);
    } },
    { duration: 0, enter() {
      startClinicHopping();
      awaitingEntrance = true;
      enterConfirmed = false;
      entranceStopPos = (walkPos ? walkPos.clone() : route(1));
      entranceStopPos.y = ground + street.elevation(entranceStopPos);
      const enterDir = clinic.side * Math.PI / 2;
      pose(entranceStopPos, enterDir, 0, true, false);
      entranceCamera(0);
      updateEntrancePrompt();
    }, frame(_t, _elapsed, dt) {
      if (!awaitingEntrance || enterConfirmed || skipRequested) return;
      const enterDir = clinic.side * Math.PI / 2;
      pose(entranceStopPos, enterDir, dt, true, false);
      entranceCamera(dt);
      updateEntrancePrompt();
    }, next: () => Boolean(enterConfirmed || skipRequested) },
    { duration: () => enterRoute.distance / player.walkSpeed, enter() {
      awaitingEntrance = false;
      hideEntrancePrompt();
      startClinicCupidLeave();
      entryBangPlayed = false;
      doorRattleTime = 0;
      sound('door-open');
    }, frame(t, _, dt) {
      const nominal = enterRoute(t);
      const enterDir = clinic.side * Math.PI / 2;
      const p = t < 0.35 ? dodgeStep(nominal, enterDir, dt, false).p : nominal;
      pose(p, enterDir, dt, true, t < 0.98);
      if (t < 0.78) {
        setDoor(ease(Math.min(1, t / 0.3)));
      } else {
        const slamT = clamp((t - 0.78) / 0.18, 0, 1);
        setDoor(1 - slamT * slamT);
        if (slamT >= 1 && !entryBangPlayed) {
          entryBangPlayed = true;
          doorRattleTime = 0.22;
          sound('door-bang');
        }
      }
      entranceCamera(dt);
    } },
    { duration: 0, enter() {
      cashSequence?.depart();
      hideInside();
      if (!entryBangPlayed) {
        entryBangPlayed = true;
        doorRattleTime = 0.22;
        sound('door-bang');
      }
      setDoor(0);
      prepareForm('Q', () => { quadReady = true; hideInside(); });
      clockFontWait = 0;
      ensureClockFont();
      text(clock, true);
      if (clock?.style) clock.style.opacity = '1';
      if (clockReadout?.style) clockReadout.style.opacity = clockFontReady ? '1' : '0';
      setClockText('00:00:00');
      entranceCamera(0);
    }, frame(_t, _elapsed, dt) {
      clockFontWait += dt;
      if (clockFontWait >= CLOCK_FONT_TIMEOUT) clockFontReady = true;
      if (clockFontReady && clockReadout?.style) clockReadout.style.opacity = '1';
    }, next: () => Boolean(clockFontReady || skipRequested) },
    { duration: config.lapse, enter() {
      text(clock, true);
      if (clock?.style) clock.style.opacity = '1';
      if (clockReadout?.style) clockReadout.style.opacity = '1';
      setClockText('00:00:00');
      tickAt = 0;
      speed = config.lapseSpeed;
    }, frame(t, elapsed) {
      const holdDuration = Math.min(config.clockHold ?? CLOCK_HOLD_SECONDS, config.lapse * 0.4);
      const countSpan = Math.max(0.05, 1 - holdDuration / config.lapse);
      const countProgress = clamp(t / countSpan, 0, 1);
      const paced = countProgress >= 1 ? 1 : (0.3 * countProgress + 0.7 * ease(countProgress));
      setClockText(formatDigitalClock(paced * DAY_SECONDS));
      if (clock?.style) clock.style.opacity = '1';
      if (clockReadout?.style) clockReadout.style.opacity = '1';
      mutedLevel = THREE.MathUtils.lerp(1, config.ambienceFloor, ease(Math.min(1, t * 2)));
      setPower(t > 0.12 && t < 0.42 || t > 0.63 && t < 0.82);
      if (countProgress < 1 && elapsed >= tickAt) {
        sound('tick');
        tickAt = elapsed + THREE.MathUtils.lerp(config.tickStart, config.tickEnd, Math.sqrt(countProgress));
      }
    } },
    { duration: config.silence, enter() {
      speed = 1;
      mutedLevel = 0;
      setPower(savedPower);
      setClockText('24:00:00');
    }, frame(t) {
      if (clock?.style) clock.style.opacity = String(Math.max(0, 1 - t * 2.5));
    }, next: () => quadReady && !skipRequested },
    { duration: config.reveal, enter: () => {
      text(clock, false);
      if (clock?.style) clock.style.opacity = '';
      doorRattleTime = 0;
      setDoor(0);
      sound('door-open');
      sound('reveal');
    }, frame(t, _, dt) {
      setDoor(ease(Math.min(1, t * 4.5)));
      const p = enterRoute(1 - ease(t));
      pose(p, -clinic.side * Math.PI / 2, dt, true, true);
      if (cast && !clinicCupidLeaving && !clinicCupidGone) cast.model.visible = true;
      mutedLevel = ease(t);
      const head = headPosition(p, 0.68);
      const focus = mix(p.clone().add(new THREE.Vector3(0, player.height * 0.45, 0)), head, 0.55);
      const lens = vector(clinic.lookout).add(new THREE.Vector3(-clinic.side * (3 + 8 * ease(t)), -5 + 8 * ease(t), -3));
      const anchor = vector(clinic.reveal).add(new THREE.Vector3(0, player.height * 0.58, 0));
      aim(focus, lens, dt, anchor);
    } },
    { duration: config.orbit, enter() {
      clinicHopActive = false;
      exitCloseSoundPlayed = false;
      if (clinicCupidBaseScale && cast?.model?.scale?.copy) {
        cast.model.scale.copy(clinicCupidBaseScale);
      }
    }, frame: (t, _, dt) => {
      const nextOpen = 1 - ease(Math.min(1, t * 2));
      setDoor(nextOpen);
      if (nextOpen <= 0.22 && !exitCloseSoundPlayed) {
        exitCloseSoundPlayed = true;
        sound('door-close');
      }
      hero(t, dt);
    } },
    { duration: 0, enter: complete },
  ]);
  let enterRoute, returnShot, clinicDoor;
  function applyDoorPose() {
    if (!clinicDoor) return;
    const rattle = doorRattleTime > 0
      ? Math.abs(Math.sin(doorRattleTime * 54)) * 0.042 * (doorRattleTime / 0.22)
      : 0;
    if (typeof clinicDoor.setOpen === 'function') {
      clinicDoor.setOpen(doorOpenAmount, { rattle });
    } else {
      clinicDoor.rotation.y = clinic.side * (doorOpenAmount * Math.PI * 0.54 + rattle);
    }
  }
  function setDoor(open) {
    doorOpenAmount = clamp(Number(open) || 0, 0, 1);
    applyDoorPose();
  }
  function makeDoor() {
    if (externalDoor) {
      ownedClinicDoor = false;
      return externalDoor;
    }
    if (!clinic.door || !world || !THREE.Group || !THREE.Mesh || !THREE.BoxGeometry || !THREE.MeshStandardMaterial) {
      ownedClinicDoor = false;
      return null;
    }
    ownedClinicDoor = true;
    const hinge = vector(clinic.door);
    hinge.z -= clinic.doorWidth / 2;
    const pivot = new THREE.Group();
    pivot.position.copy(hinge);
    const doorH = clinic.doorOpeningHeight ?? clinic.doorHeight;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, doorH, clinic.doorWidth),
      new THREE.MeshStandardMaterial({ color: 0x4b2c35, roughness: 0.52 }),
    );
    panel.position.set(0, doorH / 2, clinic.doorWidth / 2);
    pivot.add(panel);
    world.add(pivot);
    return pivot;
  }

  function skipToReveal() {
    if (summary) return;
    skipRequested = true;
    awaitingEntrance = false;
    clinicHopActive = false;
    clinicCupidLeaving = false;
    clinicCupidGone = true;
    if (cast?.model) cast.model.visible = false;
    hideEntrancePrompt();
    cashSequence?.stop();
    if (requestPending) return;
    film();
    hideInside();
    setDoor(1);
    if (!quadReady) prepareForm('Q', () => { quadReady = true; });
  }

  return {
    start() {
      if (started) return;
      const geometry = street.cinematicClinic();
      if (!geometry || !player.visibleModel) return;
      started = active = true;
      clinic = geometry;
      clinicDoor = makeDoor();
      savedPower = lastPower = lighting.get();
      origin = player.visibleModel.position.clone();
      yaw = player.visibleModel.rotation.y;
      cameraStart = camera.position.clone();
      targetStart = controls.target.clone();
      route = routeSampler(street.cinematicRoute(origin, clinic.arrival).map(p =>
        new THREE.Vector3(p.x, ground, p.z)));
      const initTravel = route(0.12).clone().sub(route(0));
      cameraHeading = initTravel.x * initTravel.x + initTravel.z * initTravel.z > 0.002
        ? Math.atan2(initTravel.x, initTravel.z)
        : yaw;
      cameraReach = 1;
      walkShot = -1;
      walkPos = route(0);
      dodgeOffset.copy(new THREE.Vector3(0, 0, 0));
      trackingSide = clinic.side * (Math.cos(cameraHeading) >= 0 ? 1 : -1) || 1;
      enterRoute = routeSampler([clinic.arrival, clinic.approach, clinic.threshold, clinic.porch, clinic.inside].map(vector));
      const entranceAnchor = vector(clinic.approach ?? clinic.threshold ?? clinic.arrival);
      const entranceSideZ = Math.max(2.6, (clinic.doorWidth || 3.6) * 0.72);
      waitingSpot = clinic.signBoardFront
        ? vector(clinic.signBoardFront)
        : entranceAnchor.clone().add(new THREE.Vector3(-clinic.side * 0.7, 0, entranceSideZ));
      clinicHopActive = false;
      clinicHopCount = 0;
      clinicHopElapsed = 0;
      clinicHopHeight = 0;
      clinicCupidLeaving = false;
      clinicCupidGone = false;
      clinicCupidLeavePos = null;
      clinicCupidLeaveGoal = null;
      clinicCupidLeaveStartHeight = 0;
      clinicCupidLeaveElapsed = 0;
      cast = companion();
      clinicCupidBaseScale = cast?.model?.scale?.clone ? cast.model.scale.clone() : null;
      poseCompanion(waitingSpot, false, 0, vector(clinic.arrival));
      for (const element of root.querySelectorAll(filmHud)) element.inert = true;
      controls.enabled = false;
      player.clearInput();
      root.dataset.bblCinematic = 'achievement';
      overlay.hidden = false;
      text(clock, false);
      setClockText('00:00:00');
      ensureClockFont();
      text(shot('achievement'), true);
      sound('achievement');
      skip.addEventListener('click', skipToReveal);
      skip.focus({ preventScroll: true });
      prepareForm('B', () => { bipedReady = true; });
      timeline.start();
      if (reduced()) skipToReveal();
    },
    update(dt) {
      if (summary || restoring) return;
      if (skipRequested) {
        if (quadReady && !requestPending) {
          hero(0.8, 0);
          complete();
        } else if (!requestPending && skip.textContent !== 'Retry Reveal') skipToReveal();
        return;
      }
      timeline.update(dt);
      if (doorRattleTime > 0) {
        doorRattleTime = Math.max(0, doorRattleTime - Math.max(0, dt || 0));
        applyDoorPose();
      }
      cashSequence?.update(dt);
      if (clinicHopActive) stepClinicHopping(dt, entranceStopPos ?? walkPos ?? vector(clinic.arrival));
      else if (clinicCupidLeaving) stepClinicCupidLeave(dt);
      cast?.mixer?.update(dt);
    },
    exit() {
      if (!active || restoring) return;
      awaitingEntrance = false;
      hideEntrancePrompt();
      restoring = config.returnDuration;
      delete root.dataset.bblCinematic;
      cast?.model.removeFromParent();
      doorRattleTime = 0;
      if (ownedClinicDoor && clinicDoor) {
        clinicDoor.removeFromParent?.();
        clinicDoor.children?.[0]?.geometry?.dispose?.();
        clinicDoor.children?.[0]?.material?.dispose?.();
      } else {
        setDoor(0);
      }
      setPower(savedPower);
      const { x, z } = street.local(clinic.reveal);
      player.relocate({ x, z, heading: Math.PI + clinic.side * Math.PI / 2 });
      const from = camera.position.clone(), fromTarget = controls.target.clone(), fov = camera.fov;
      player.followCamera(0.1);
      returnShot = { from, fromTarget, fov, to: camera.position.clone(), target: controls.target.clone(),
        nextFov: camera.fov };
      camera.position.copy(from);
      controls.target.copy(fromTarget);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.lookAt(fromTarget);
      onRestore();
    },
    restore(dt) {
      restoring = Math.max(0, restoring - dt);
      const t = reduced() ? 1 : ease(1 - restoring / config.returnDuration);
      const { from, fromTarget, fov, to, target, nextFov } = returnShot;
      const position = mix(from, to, t);
      const anchor = vector(clinic.reveal).add(new THREE.Vector3(0, player.height * 0.55, 0));
      const fraction = street.cinematicCamera(anchor, position);
      camera.position.copy(mix(anchor, position, clamp(fraction, 0.28, 1)));
      camera.position.y = Math.max(camera.position.y, minCameraY(camera.position));
      controls.target.copy(mix(fromTarget, target, t));
      camera.fov = THREE.MathUtils.lerp(fov, nextFov, t);
      camera.updateProjectionMatrix();
      camera.lookAt(controls.target);
      if (restoring) return;
      overlay.hidden = true;
      for (const element of root.querySelectorAll(filmHud)) element.inert = false;
      active = false;
    },
    confirmEntrance,
    get awaitingEntrance() { return awaitingEntrance; },
    get active() { return active; },
    get restoring() { return restoring > 0; },
    get speed() { return speed; },
    get ambience() { return mutedLevel; },
  };
}
