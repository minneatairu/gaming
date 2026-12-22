import { bblShots, createCinematic } from './cinematic.js';

export function createBblCinematic({ THREE, root, world, camera, controls, street, player, ground,
  companion, cashArrival, lighting, sound, onReady, onRestore, reduced, config = bblShots }) {
  const overlay = root.querySelector('#bbl-cinematic');
  const shot = id => overlay.querySelector('#bbl-' + id);
  const clock = shot('clock');
  const hour = clock.querySelector('[data-hour-hand]');
  const minute = clock.querySelector('[data-minute-hand]');
  const skip = shot('skip');
  const vector = point => new THREE.Vector3(point.x, point.y, point.z);
  const mix = (from, to, t) => from.clone().lerp(to, t);
  const clamp = THREE.MathUtils.clamp;
  const ease = t => t * t * (3 - 2 * t);
  const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
  const filmHud = '#episode-hud, #idia-directions, #controls-container, #roster-list, #street-read-prompt';
  let active = false, started = false, restoring = 0, summary = false;
  let mutedLevel = 1, speed = 1, tickAt, savedPower, lastPower, cast, origin, clinic;
  let route, cameraStart, targetStart, waitingSpot, yaw, quadReady, bipedReady, requestPending, skipRequested;
  let cameraHeading = 0, cameraReach = 1, trackingSide = 1, walkShot = -1;

  function text(element, visible) { element.toggleAttribute('hidden', !visible); }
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

  function aim(focus, destination, delta, anchor = focus) {
    // Stay on the scripted camera line and damp boom changes smoothly instead of
    // snapping inward or swiveling laterally when roadside geometry crosses the shot.
    const shift = viewOffsetShift(focus, destination);
    const aimedFocus = shift ? focus.clone().add(new THREE.Vector3(0, shift, 0)) : focus;
    const aimedDest = shift ? destination.clone().add(new THREE.Vector3(0, shift, 0)) : destination;
    const rawReach = street.cinematicCamera(anchor, aimedDest);
    const targetReach = clamp(rawReach - 0.02, 0.28, 1);
    if (delta === 0) {
      cameraReach = targetReach;
    } else {
      const rate = targetReach < cameraReach ? 6.5 : 2.2;
      cameraReach += (targetReach - cameraReach) * (1 - Math.exp(-delta * rate));
    }
    const safe = mix(anchor, aimedDest, cameraReach);
    const response = delta === 0 ? 1 : 1 - Math.exp(-delta * config.cameraResponse);
    camera.position.lerp(safe, response);
    controls.target.lerp(aimedFocus, response);
    camera.lookAt(controls.target);
  }

  function pose(position, angle, dt, visible = true, walking = false) {
    yaw = turn(yaw, angle, dt === 0 ? 1 : 1 - Math.exp(-dt * 12));
    player.poseForCinematic(position, yaw, dt, visible, walking);
  }

  function poseCompanion(position, walk) {
    if (!cast) return;
    const p = position.clone();
    p.y = ground + street.elevation(p) + cast.soleOffset - (walk ? 0 : 0.65);
    cast.model.position.copy(p);
    cast.model.rotation.y = yaw;
    if (walk) {
      cast.rest?.stop();
      cast.walk?.play();
    } else {
      cast.walk?.stop();
      cast.rest?.play();
    }
    cast.mixer?.update(0);
  }

  function tracking(t, _elapsed, dt) {
    const ahead = route(Math.min(1, t + 0.018));
    const p = route(t);
    const travel = ahead.clone().sub(p);
    const direction = travel.lengthSq() > 0.002 ? Math.atan2(travel.x, travel.z) : yaw;
    p.y = ground + street.elevation(p);
    pose(p, direction, dt, true, true);
    // Decouple camera heading from short path bends using a longer lookahead and gentle damping.
    const camAhead = route(Math.min(1, t + 0.1));
    const camTravel = camAhead.clone().sub(p);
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

    // Choreograph open-street cinematic beats covering a brief heels/feet opener, waist-down stride,
    // front glasses portrait, earrings side profile, mid-body/back from behind, full figure head-to-heels,
    // arriving cash vehicle, and clinic reveal.
    const carPos = cashSequence?.position ? vector(cashSequence.position) : null;
    const bayPos = cashSequence?.bay ? vector(cashSequence.bay) : null;
    const showCar = Boolean(carPos && bayPos);
    let index, focus, desired, anchor;
    if (t < 0.08) {
      // 1. Brief low close-up of Venus's heels and feet stepping down Igùn Street.
      index = 0;
      const u = ease(t / 0.08);
      focus = bodyOffset(0.3, 0, lerp(0.10, 0.16, u));
      desired = bodyOffset(lerp(5.2, 4.0, u), lerp(5.4, 6.2, u), lerp(0.10, 0.16, u));
      anchor = bodyOffset(0, 0, 0.16);
    } else if (t < 0.20) {
      // 2. Waist-down open-street tracking shot framing her heels, legs, hips, and waist as she walks.
      index = 1;
      const u = ease((t - 0.08) / 0.12);
      focus = bodyOffset(0.3, 0, lerp(0.34, 0.42, u));
      desired = bodyOffset(lerp(5.8, 4.4, u), lerp(8.6, 9.6, u), lerp(0.36, 0.44, u));
      anchor = bodyOffset(0, 0, 0.40);
    } else if (t < 0.34) {
      // 3. Front 3/4 portrait anchored on her head bone, framed to show her glasses, face, and upper torso.
      index = 2;
      const u = ease((t - 0.20) / 0.14);
      focus = headOffset(0, 0, lerp(0.45, 0.75, u));
      desired = headOffset(lerp(12.6, 11.0, u), lerp(4.2, 5.2, u), lerp(0.75, 1.1, u));
      anchor = headOffset(0, 0, 0.65);
    } else if (t < 0.47) {
      // 4. Close side-profile tracking shot highlighting her earrings catching the street light.
      index = 3;
      const u = ease((t - 0.34) / 0.13);
      focus = headOffset(0, 0, lerp(-0.4, -0.15, u));
      desired = headOffset(lerp(2.2, -1.6, u), lerp(7.4, 6.6, u), lerp(-0.35, -0.1, u));
      anchor = headOffset(0, 0, -0.25);
    } else if (t < 0.60) {
      // 5. Mid-body tracking shot from behind framing her waist, hips, back, and shoulders.
      index = 4;
      const u = ease((t - 0.47) / 0.13);
      focus = bodyOffset(0, 0, lerp(0.56, 0.64, u));
      desired = bodyOffset(lerp(-9.6, -11.0, u), lerp(2.0, 3.2, u), lerp(0.58, 0.66, u));
      anchor = bodyOffset(0, 0, 0.60);
    } else if (t < 0.73 || (!showCar && t < 0.84)) {
      // 6. Full-body sweeping side 3/4 shot framed wide enough to show her entire figure from heels to head.
      index = 5;
      const span = showCar ? 0.13 : 0.24;
      const u = ease(clamp((t - 0.60) / span, 0, 1));
      focus = bodyOffset(lerp(-0.4, 0.6, u), 0, lerp(0.54, 0.62, u));
      desired = bodyOffset(lerp(-5.5, 4.5, u), lerp(17.2, 15.6, u), lerp(0.56, 0.66, u));
      anchor = bodyOffset(0, 0, 0.58);
    } else if (t < 0.84 && showCar) {
      // 7. Cut to the cash vehicle arriving at the clinic bay from the open street side.
      index = 6;
      focus = mix(bayPos, carPos, 0.55);
      anchor = focus.clone();
      const approachSide = -clinic.side * 24;
      const aheadZ = -(cashSequence.dir || 1) * 26;
      desired = bayPos.clone().add(new THREE.Vector3(approachSide, 5, aheadZ));
    } else {
      // 8. Cut back behind Venus showing her full walking silhouette as focus pans up to the clinic.
      index = 7;
      const u = ease((t - 0.84) / 0.16);
      const figure = bodyOffset(0, 0, 0.60);
      const facade = clinic.facade ? vector(clinic.facade) : figure;
      focus = mix(figure, facade, u * 0.65);
      desired = bodyOffset(lerp(-16.0, -19.0, u), lerp(5.5, 8.0, u), lerp(0.58, 0.68, u));
      anchor = figure.clone();
    }

    const cut = index !== walkShot;
    walkShot = index;
    // Cut cleanly between beats so the lens never sweeps through roadside geometry.
    aim(focus, desired, cut ? 0 : dt, anchor);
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
    poseCompanion(mix(waitingSpot, p.clone().add(new THREE.Vector3(-clinic.side * 1.5, 0, 9)), ease(t)), t < 0.95 && t > 0);
    if (cast) cast.model.visible = true;
    const angle = -config.orbitAngle * 0.4 + config.orbitAngle * ease(t);
    const head = headPosition(p, 0.68);
    const focus = mix(p.clone().add(new THREE.Vector3(0, player.height * 0.48, 0)), head, 0.55);
    const desired = focus.clone().add(new THREE.Vector3(-clinic.side * Math.cos(angle) * config.orbitRadius, 2.5,
      config.orbitRadius * Math.sin(angle)));
    aim(focus, desired, dt);
  }

  function complete() {
    if (summary) return;
    summary = true;
    cashSequence?.stop();
    mutedLevel = 1;
    speed = 1;
    setPower(savedPower);
    text(clock, false);
    text(shot('time-title'), false);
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
    { duration: 1.5, enter() { cashWait = 0; }, next: () => !cashSequence || cashSequence.parked || cashWait >= 8, frame(_t, _elapsed, dt) {
      cashWait += dt;
      pose(route(1), yaw, dt, true, false);
      entranceCamera(dt);
    } },
    { duration: () => enterRoute.distance / player.walkSpeed, frame(t, _, dt) {
      const p = enterRoute(t);
      pose(p, clinic.side * Math.PI / 2, dt, true, t < 0.98);
      setDoor(ease(Math.min(1, t * 3)));
      entranceCamera(dt);
    } },
    { duration: config.lapse, enter() {
      cashSequence?.depart();
      hideInside();
      setDoor(0);
      prepareForm('Q', () => { quadReady = true; hideInside(); });
      text(clock, true);
      tickAt = 0;
      speed = config.lapseSpeed;
      entranceCamera(0);
    }, frame(t, elapsed) {
      const accelerated = t ** 2;
      hour.setAttribute('transform', 'rotate(' + (720 * accelerated) + ' 60 60)');
      minute.setAttribute('transform', 'rotate(' + (8640 * accelerated) + ' 60 60)');
      clock.style.opacity = String(Math.min(0.82, t * 9));
      mutedLevel = THREE.MathUtils.lerp(1, config.ambienceFloor, ease(Math.min(1, t * 2)));
      setPower(t > 0.12 && t < 0.42 || t > 0.63 && t < 0.82);
      if (elapsed >= tickAt && t < 0.99) {
        sound('tick');
        tickAt = elapsed + THREE.MathUtils.lerp(config.tickStart, config.tickEnd, Math.sqrt(t));
      }
    } },
    { duration: config.title, enter() {
      speed = 1;
      mutedLevel = 0;
      setPower(savedPower);
      text(shot('time-title'), true);
    }, frame(t) {
      clock.style.opacity = String(Math.max(0, 0.82 - 5 * t));
      shot('time-title').style.opacity = String(Math.min(1, t * 6, (1 - t) * 7));
    } },
    { duration: config.silence, enter() {
      text(clock, false);
      text(shot('time-title'), false);
    }, next: () => quadReady && !skipRequested },
    { duration: config.reveal, enter: () => { setDoor(1); sound('reveal'); }, frame(t, _, dt) {
      const p = enterRoute(1 - ease(t));
      pose(p, -clinic.side * Math.PI / 2, dt, true, true);
      poseCompanion(waitingSpot, false);
      if (cast) cast.model.visible = true;
      mutedLevel = ease(t);
      const head = headPosition(p, 0.68);
      const focus = mix(p.clone().add(new THREE.Vector3(0, player.height * 0.45, 0)), head, 0.55);
      const lens = vector(clinic.lookout).add(new THREE.Vector3(-clinic.side * (3 + 8 * ease(t)), -5 + 8 * ease(t), -3));
      const anchor = vector(clinic.reveal).add(new THREE.Vector3(0, player.height * 0.58, 0));
      aim(focus, lens, dt, anchor);
    } },
    { duration: config.orbit, frame: (t, _, dt) => { setDoor(1 - ease(Math.min(1, t * 2))); hero(t, dt); } },
    { duration: 0, enter: complete },
  ]);
  let enterRoute, returnShot, clinicDoor;
  function setDoor(open) {
    if (clinicDoor) clinicDoor.rotation.y = -clinic.side * open * Math.PI * 0.52;
  }
  function makeDoor() {
    if (!clinic.door || !world) return null;
    const hinge = vector(clinic.door);
    hinge.z -= clinic.doorWidth / 2;
    const pivot = new THREE.Group();
    pivot.position.copy(hinge);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, clinic.doorHeight, clinic.doorWidth),
      new THREE.MeshStandardMaterial({ color: 0x574049, roughness: 0.83 }),
    );
    panel.position.set(0, clinic.doorHeight / 2, clinic.doorWidth / 2);
    pivot.add(panel);
    world.add(pivot);
    return pivot;
  }

  function skipToReveal() {
    if (summary) return;
    skipRequested = true;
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
      trackingSide = clinic.side * (Math.cos(cameraHeading) >= 0 ? 1 : -1) || 1;
      enterRoute = routeSampler([clinic.arrival, clinic.approach, clinic.threshold, clinic.porch, clinic.inside].map(vector));
      waitingSpot = vector(clinic.arrival).add(new THREE.Vector3(-clinic.side * 1.5, 0, 10));
      cast = companion();
      poseCompanion(waitingSpot, false);
      for (const element of root.querySelectorAll(filmHud)) element.inert = true;
      controls.enabled = false;
      player.clearInput();
      root.dataset.bblCinematic = 'achievement';
      overlay.hidden = false;
      text(clock, false);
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
      cashSequence?.update(dt);
      cast?.mixer.update(dt);
    },
    exit() {
      if (!active || restoring) return;
      restoring = config.returnDuration;
      delete root.dataset.bblCinematic;
      cast?.model.removeFromParent();
      clinicDoor?.removeFromParent();
      clinicDoor?.children[0]?.geometry.dispose();
      clinicDoor?.children[0]?.material.dispose();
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
      controls.target.copy(mix(fromTarget, target, t));
      camera.fov = THREE.MathUtils.lerp(fov, nextFov, t);
      camera.updateProjectionMatrix();
      camera.lookAt(controls.target);
      if (restoring) return;
      overlay.hidden = true;
      for (const element of root.querySelectorAll(filmHud)) element.inert = false;
      active = false;
    },
    get active() { return active; },
    get restoring() { return restoring > 0; },
    get speed() { return speed; },
    get ambience() { return mutedLevel; },
  };
}
