import { applyIdiaFit, applyMuseFit, applyAccessoryFit, applyIdiaSilver } from '/episode-one/idia-fits.js?v=leopard-silver-accessories';
import { createIdiaMetalGlints } from '/episode-one/idia-metal-glints.js?v=mask-draw-order-20261011';

// Midpoints of the lowering and rising halves of each animation loop.
export function idiaPushUpBeat(animationTime, clipDuration) {
  if (!(clipDuration > 0)) return -1;
  return Math.floor(animationTime / clipDuration * 2 - 0.5);
}

export const IDIA_MODEL_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/idiabritishmuseum.glb';

export function randomIdiaPressDuration(random = Math.random) {
  return 15 + random() * 5;
}

export function idiaBoomLabel(random = Math.random) {
  return `B${'o'.repeat(3 + Math.floor(random() * 6))}m`;
}

export function chooseIdiaPressPace(random = Math.random) {
  const mode = Math.min(2, Math.floor(random() * 3));
  if (mode === 2) {
    const speed = 0.4 + random() * 0.3;
    return { start: speed, end: speed };
  }
  const slow = 0.4 + random() * 0.08;
  const fast = 0.62 + random() * 0.08;
  return mode === 0 ? { start: slow, end: fast } : { start: fast, end: slow };
}

export function idiaPressSpeed(pace, progress) {
  const t = Math.max(0, Math.min(1, progress));
  const eased = t * t * (3 - 2 * t);
  return Math.max(0.4, Math.min(0.7, pace.start + (pace.end - pace.start) * eased));
}

export function idiaWalkBurstSpeed(peak, progress) {
  const t = Math.max(0, Math.min(1, progress));
  const envelope = Math.sin(Math.PI * t) ** 2;
  return 3 + (Math.max(3.3, Math.min(3.6, peak)) - 3) * envelope;
}

// Crossings and gentle bends through the interior, rather than perimeter laps.
export function idiaWanderPath(startAngle, direction, fromCenter = false, random = Math.random) {
  const mode = Math.min(2, Math.floor(random() * 3));
  const ellipse = (angle, radius) => ({ x: radius * Math.cos(angle), z: radius * 2 / 3 * Math.sin(angle) });
  const start = fromCenter ? { x: 0, z: 0 } : ellipse(startAngle, 24);
  const endAngle = startAngle + Math.PI + (mode === 1 ? direction * .45 : 0);
  const end = ellipse(endAngle, fromCenter ? 18 : 22);
  const midpoint = { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 };
  const bend = mode === 2 ? ellipse(startAngle + direction * Math.PI / 2, 8 + random() * 3) : { x: 0, z: 0 };
  const control = { x: midpoint.x + bend.x, z: midpoint.z + bend.z };
  return Array.from({ length: 40 }, (_, i) => {
    const t = (i + 1) / 40, u = 1 - t;
    return { x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
      z: u * u * start.z + 2 * u * t * control.z + t * t * end.z };
  });
}

export function idiaExitDestination(random = Math.random) {
  return { x: (random() - .5) * 36, z: -60 };
}

export function smoothIdiaYaw(current, target, delta, response = 4, maxSpeed = Infinity) {
  if (delta <= 0) return current;
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  const step = difference * (1 - Math.exp(-response * Math.max(0, delta)));
  const limit = maxSpeed * Math.max(0, delta);
  return current + Math.max(-limit, Math.min(limit, step));
}

export function createIdiaSequence({ THREE, loader, world, camera, controls, guards, groundLevel, narrate, goldMaterial = null, silverEnvMap = null, bronzeEnvMap = null, onGuardDeparture = () => {}, onGuardReturn = () => {}, onGuardFlightStart = () => {}, onMuseumChange = () => {}, onFlightStart = () => {}, onEnter = () => {}, onExit = () => {}, onArrival = () => {}, onWorkout = () => {}, playHeelSound = () => {}, playPushUpSound = () => {}, beginOutsidePass = () => {}, outsidePassActive = () => false }) {
  let endingIdleElapsed = 0;
  let endingIdleDuration = 30;
  let entranceDistance = 0;
  let entranceShotTriggered = false;
  let entrancePose = false, poseElapsed = 0, poseDuration = 0;
  let viewerVisitThreshold = 0;
  let phase = 'waiting';
  let requested = false;
  let escortCupid = null;
  let loading = false;
  let character = null;
  let fit;
  const departures = [];
  let route = [];
  let right;
  let forward;
  let center;
  let returnIndex = 0;
  let entryAngle = Math.PI;
  let circuitDirection = 1;
  let walkPathStyle = 0;
  let walkSpeed = 3;
  let exitPaceElapsed = 0;
  let playerExitDelay = null;
  let exitStartSpeed = 3;
  let walkPaceElapsed = 0;
  let walkBaselineDuration = 10 + Math.random() * 8;
  let walkBurstDuration = 3 + Math.random() * 2;
  let walkPeakSpeed = 3.3 + Math.random() * 0.3;
  let elapsed = 0;
  let lastFootfallPhase = null;
  let sideYaw = 0;
  let flightElapsed = 0;
  let recoveryElapsed = 0;
  let recoveryDestination = 'roaming-after';
  let pressDuration = 20;
  let pressSoundElapsed = 0;
  let lastPressBeat = -1;
  let pressPace = { start: 0.4, end: 0.4 };
  let flightStart;
  let flightEnd;
  let flightTilt = 0;
  const fadeMaterials = [];
  const metalMeshes = [];
  let metalGlints = null;
  let viewerVisitPending = false;
  let resumeRoamingPhase;
  let viewerPauseElapsed = 0;
  let viewerPauseDuration = 0;

  function preload() {
    if (loading || character) return;
    loading = true;
    loader.load(IDIA_MODEL_URL, (gltf) => {
      const clipLabel = clip => clip.name.split('|').pop().trim().toLowerCase();
      const walkClip = gltf.animations.find(clip => clipLabel(clip) === 'walk');
      const pressClip = gltf.animations.find(clip => clipLabel(clip) === 'pressup');
      const idleClip = gltf.animations.find(clip => /^(sit idle|idle)$/.test(clipLabel(clip)));
      const poseClip = gltf.animations.find(clip => /^(pose|stand1?|idle)$/.test(clipLabel(clip)));
      if (!walkClip || !pressClip) {
        fail(new Error('Idia requires walk and pressup animation clips.'));
        return;
      }
      const model = gltf.scene;
      const leopardMap = new THREE.TextureLoader().load('https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/Seamless%20Golden%20Leopard%20Fur%20Pattern.png');
      leopardMap.colorSpace = THREE.SRGBColorSpace;
      leopardMap.flipY = false; // Match the GLB's exported UV convention.
      leopardMap.wrapS = leopardMap.wrapT = THREE.RepeatWrapping;
      leopardMap.repeat.set(3, 3);
      leopardMap.anisotropy = 4;
      // Measure the visible starting pose, not the exported bind-pose bounds.
      const mixer = new THREE.AnimationMixer(model);
      const walkAction = mixer.clipAction(walkClip);
      walkAction.play();
      mixer.update(0);
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(model, true);
      const height = bounds.max.y - bounds.min.y;
      model.scale.setScalar(19.8 / Math.max(height, 0.001));
      const scaledBounds = new THREE.Box3().setFromObject(model, true);
      const fitMaterials = [];
      const museMaterials = [];
      const accessoryMaterials = [];
      model.traverse(node => {
        node.layers.enable(1);
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
          const clone = material => {
            const copy = material.clone();
            // Let the explicit horizon fade control her disappearance, rather than fog.
            copy.fog = false;
            fadeMaterials.push({ material: copy, opacity: copy.opacity });
            return copy;
          };
          // Labels can belong to a mesh or its containing GLB node.
          let label = node;
          let finish = null;
          while (label) {
            const name = (label.name || '').toLowerCase();
            if (/^(shoeone|shoetwo|shoethree|shoefour|earrings|necklace)$/.test(name)) { finish = 'gold'; break; }
            if (/^(museone|musetwo|musethree)$/.test(name)) { finish = 'muse'; break; }
            if (name === 'glasses') { finish = 'silver'; break; }
            label = label.parent;
          }
            if (finish === 'gold' || finish === 'silver' || finish === 'muse') metalMeshes.push(node);
            const prepare = material => {
              const copy = clone(finish === 'gold' && goldMaterial ? goldMaterial : material);
              if (finish === 'gold') {
                if (!goldMaterial) {
                  copy.map = null; copy.color?.set('#ffd700'); copy.metalness = 1; copy.roughness = .2;
                }
                accessoryMaterials.push({ material: copy, goldTemplate: copy.clone() });


              } else if (finish === 'muse') {
                museMaterials.push(copy);
                applyMuseFit(copy, 'leopard', bronzeEnvMap, silverEnvMap);
              } else if (finish === 'silver') {
                applyIdiaSilver(copy, silverEnvMap);
              } else if (!finish) {
                fitMaterials.push({ mesh: node, material: copy });
              }
              return copy;
            };
            node.material = Array.isArray(node.material) ? node.material.map(prepare) : prepare(node.material);
        }
      });
      const root = new THREE.Group();
      root.visible = false;
      root.add(model);
      metalGlints = createIdiaMetalGlints({ THREE, root, meshes: metalMeshes });
      character = { root, mixer, fitMaterials, museMaterials, accessoryMaterials, leopardMap, walk: walkAction, press: mixer.clipAction(pressClip),
        pose: poseClip ? mixer.clipAction(poseClip) : null,
        idle: idleClip ? mixer.clipAction(idleClip) : null,
        photoBounds: scaledBounds,
        shadowCenter: scaledBounds.getCenter(new THREE.Vector3()),
        thoughtAnchor: scaledBounds.getCenter(new THREE.Vector3()).setY(scaledBounds.max.y + 1.5),
        floorY: groundLevel - scaledBounds.min.y, elapsed: 0, target: new THREE.Vector3() };
      loading = false;
      if (requested) enter();
    }, progress => {
      if (!requested || phase !== 'loading' || !progress.total) return;
      const percent = Math.min(100, Math.floor(progress.loaded / progress.total * 100));
      narrate('Venus @ British Museum', `Finding ${displayName()}… ${percent}%`);
    }, fail);
  }

  function fail(error) {
    console.error('Idia scene sequence failed:', error);
    loading = false;
    phase = 'failed';
    if (requested) narrate('Idia…', 'The character could not be loaded.');
  }

  function displayName() {
    return fit === 'leopard' ? 'Idia(Q-2)' : fit === 'bronze' ? 'Idia(Q-1)' : 'Idia(Q)';
  }

  function begin({ escortCupid: companion = null } = {}) {
    if (requested) return;
    // Keep the same outfit and version when the visitor returns to the Museum.
    fit ??= Math.random() < 0.6 ? 'leopard' : 'bronze';
    requested = true;
    escortCupid = companion;
    if (character) enter();
    else {
      phase = 'loading';
      narrate('Venus @ British Museum', `Finding ${displayName()}…`);
      preload();
    }
  }

  function enter() {
    world.add(character.root);
    phase = 'preparing';
    for (const { mesh, material } of character.fitMaterials) {
      applyIdiaFit(THREE, mesh, material, fit, character.leopardMap, bronzeEnvMap);
    }
    for (const material of character.museMaterials) {
      applyMuseFit(material, fit, bronzeEnvMap, silverEnvMap);
    }
    for (const { material, goldTemplate } of character.accessoryMaterials) {
      applyAccessoryFit(material, goldTemplate, fit, silverEnvMap);
    }
    metalGlints?.reset();
    entrancePose = Math.random() < 0.4;
    poseElapsed = 0;
    poseDuration = 2 + Math.random();
    forward = camera.position.clone().sub(controls.target);
    forward.y = 0;
    if (forward.lengthSq() < 0.001) forward.set(0, 0, 1);
    forward.normalize();
    right = new THREE.Vector3(forward.z, 0, -forward.x);
    center = new THREE.Vector3(controls.target.x, character.floorY, controls.target.z);
    walkPathStyle = Math.floor(Math.random() * 3);
    // Positive depth is toward the viewer. Keep both side entrances in the foreground.
    const foregroundAngle = Math.PI * (1 + Math.random() * 2) / 12;
    entryAngle = Math.random() < 0.5 ? foregroundAngle : Math.PI - foregroundAngle;
    circuitDirection = Math.random() < 0.5 ? -1 : 1;
    character.target.copy(center);
    character.root.position.copy(point(70 * Math.cos(entryAngle), 60 * Math.sin(entryAngle)));
    const entranceDirection = character.target.clone().sub(character.root.position);
    entranceDistance = entranceDirection.length();
    entranceShotTriggered = false;
    character.root.rotation.y = Math.atan2(entranceDirection.x, entranceDirection.z);
    character.root.visible = false;
    const lateCupid = Math.random() < 0.3 ? Math.floor(Math.random() * guards.length) : -1;
    const departureOffset = Math.random() * Math.PI * 2;
    guards.forEach((guard, index) => {
      if (guard === escortCupid || !guard.model?.visible) return;
      const returnTarget = guard.model.position.clone();
      // Leave the normal patrol in charge until this CUPID's departure cue.
      guard.speechBubble?.classList.remove('visible', 'dialogue-line');
      guard.idLabel?.classList.remove('visible');
      const angle = departureOffset + index * Math.PI * 2 / Math.max(guards.length, 1) + (Math.random() - 0.5) * 0.6;
      const target = guard.model.position.clone()
        .addScaledVector(right, Math.cos(angle) * 120)
        .addScaledVector(forward, Math.sin(angle) * 120);
      departures.push({ guard, target, returnTarget, returning: false, horizonExit: Math.sin(angle) < -0.4,
        delay: index === lateCupid ? 14 + Math.random() * 6 : ([0, 1.2, 2.9, 4.8][index] ?? index * 1.6),
        speed: 12 + Math.random() * 8, currentSpeed: 0, initialCadence: 1, started: false });
    });
    const speakers = departures.filter(({ guard }) => guard.hasLanded);
    if (speakers.length && Math.random() < 0.35) {
      speakers[Math.floor(Math.random() * speakers.length)].saysGoodbye = true;
    }
    onMuseumChange(true);
    narrate('At The Museum…', `${displayName()} arrives.`, 120000);
  }

  function move(model, target, step, delta) {
    const direction = target.clone().sub(model.position);
    direction.y = 0;
    const distance = direction.length();
    if (distance <= step) { model.position.copy(target); return true; }
    direction.normalize();
    model.position.addScaledVector(direction, step);
    model.rotation.y = smoothIdiaYaw(model.rotation.y, Math.atan2(direction.x, direction.z), delta);
    return false;
  }

  function moveIdia(target, step, delta) {
    const model = character.root;
    const direction = target.clone().sub(model.position);
    direction.y = 0;
    const distance = direction.length();
    if (distance <= step) { model.position.copy(target); return true; }
    direction.normalize();
    // Anticipate the next segment instead of turning only after reaching a waypoint.
    const heading = direction.clone();
    if (phase !== 'viewer-approach' && route.length && distance < 2) {
      const next = route[0].clone().sub(target); next.y = 0;
      if (next.lengthSq() > 0.001) heading.lerp(next.normalize(), (1 - distance / 2) * 0.6).normalize();
    }
    const targetYaw = Math.atan2(heading.x, heading.z);
    model.rotation.y = smoothIdiaYaw(model.rotation.y, targetYaw, delta, 2, 0.9);
    const turn = Math.atan2(Math.sin(targetYaw - model.rotation.y), Math.cos(targetYaw - model.rotation.y));
    // Ease her pace during large turns so the longer body does not slide sideways.
    const pace = Math.max(0.15, Math.cos(turn));
    model.position.addScaledVector(direction, step * pace);
    return false;
  }

  function point(horizontal, depth) {
    return center.clone().addScaledVector(right, horizontal).addScaledVector(forward, depth);
  }

  function wanderRoute(fromCenter = false) {
    let firstChoice = true;
    const random = () => {
      if (firstChoice) { firstChoice = false; return walkPathStyle / 3; }
      return Math.random();
    };
    return idiaWanderPath(entryAngle, circuitDirection, fromCenter, random).map(p => point(p.x, p.z));
  }

  function foregroundVisitPoint(workout = false) {
    camera.updateMatrixWorld();
    world.updateMatrixWorld(true);
    // Pick a point along the lower viewport, then intersect its ray with the floor.
    const origin = world.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
    const sample = world.worldToLocal(new THREE.Vector3(workout ? 0 : (Math.random() - 0.5) * 1.4, workout ? -0.65 : -0.72, 0.5).unproject(camera));
    const direction = sample.sub(origin).normalize();
    const distance = (groundLevel - origin.y) / direction.y;
    if (!Number.isFinite(distance) || distance <= 0) return point(workout ? 0 : (Math.random() - 0.5) * 36, 32);
    const destination = origin.addScaledVector(direction, distance);
    destination.y = character.floorY;
    return destination;
  }

  function updateWalkPace(delta) {
    if (phase === 'exiting') {
      exitPaceElapsed += delta;
      const t = Math.min(1, exitPaceElapsed / 2.5);
      const eased = t * t * (3 - 2 * t);
      walkSpeed = exitStartSpeed + (6 - exitStartSpeed) * eased;
      character.walk.setEffectiveTimeScale(walkSpeed / 3);
      return;
    }
    walkPaceElapsed += delta;
    if (walkPaceElapsed >= walkBaselineDuration + walkBurstDuration) {
      walkPaceElapsed = 0;
      walkBaselineDuration = 10 + Math.random() * 8;
      walkBurstDuration = 3 + Math.random() * 2;
      walkPeakSpeed = 3.3 + Math.random() * 0.3;
    }
    walkSpeed = walkPaceElapsed < walkBaselineDuration ? 3 :
      idiaWalkBurstSpeed(walkPeakSpeed, (walkPaceElapsed - walkBaselineDuration) / walkBurstDuration);
    character.walk.setEffectiveTimeScale(walkSpeed / 3);
  }

  function walkAgain(blend = 0) {
    walkSpeed = 3;
    walkPaceElapsed = 0;
    lastFootfallPhase = null;
    if (blend) { character.press.paused = true; character.press.fadeOut(blend); }
    else character.press.stop();
    character.walk.reset().setEffectiveTimeScale(1).setLoop(THREE.LoopRepeat, Infinity).play();
    if (blend) character.walk.fadeIn(blend);
  }

  function nextStage(keepMuseumOpen = false) {
    if (phase === 'entering') {
      phase = 'roaming';
      route = wanderRoute();
      viewerVisitThreshold = Math.floor(route.length / 2);
      viewerVisitPending = walkPathStyle !== 0 && Math.random() < 0.4;
      narrate('At the Museum', 'Idia wanders.', 120000);
    } else if (phase === 'roaming') {
      phase = 'centering';
      // Project the workout into the lower centre of the actual viewport.
      route = [foregroundVisitPoint(true)];
    } else if (phase === 'centering') {
      character.walk.stop();
      sideYaw = Math.atan2(camera.position.x - character.root.position.x,
        camera.position.z - character.root.position.z);
      const side = Math.random() < 0.5 ? -1 : 1;
      // A 40–55 degree turn reveals both the front and side of the workout.
      const angle = (40 + Math.random() * 15) * Math.PI / 180;
      sideYaw += side * angle;
      phase = 'aligning';
    } else if (phase === 'aligning') {
      pressPace = chooseIdiaPressPace();
      character.press.reset().setLoop(THREE.LoopRepeat, Infinity).setEffectiveTimeScale(pressPace.start).play();
      character.elapsed = 0;
      phase = 'pressing';
      pressSoundElapsed = 0;
      lastPressBeat = -1;
      pressDuration = randomIdiaPressDuration();
      narrate('A Moment With Idia…', 'Strength training!', pressDuration * 1000);
      onWorkout();
    } else if (phase === 'ending-approach') {
      character.walk.fadeOut(0.8);
      character.idle.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.8).play();
      phase = 'ending-idle';
      endingIdleElapsed = 0;
      endingIdleDuration = 30 + Math.random() * 10;
      lastFootfallPhase = null;
    } else if (phase === 'roaming-after') {
      phase = 'exiting';
      exitPaceElapsed = 0;
      exitStartSpeed = walkSpeed;
      const exit = idiaExitDestination();
      route = [point(exit.x, exit.z)];
      narrate('Leaving The Museum…', `${displayName()} exits.`, 120000);
    } else if (phase === 'exiting') {
      character.walk.stop();
      flightElapsed = 0;
      phase = 'flying';
      flightStart = character.root.position.clone();
      camera.updateMatrixWorld();
      const depth = Math.max(10, -character.root.getWorldPosition(new THREE.Vector3()).applyMatrix4(camera.matrixWorldInverse).z);
      const angle = Math.random() * Math.PI;
      const halfHeight = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      flightEnd = world.worldToLocal(new THREE.Vector3(
        Math.cos(angle) * 1.8 * halfHeight * camera.aspect,
        (1.5 + Math.sin(angle)) * halfHeight,
        -depth
      ).applyMatrix4(camera.matrixWorld));
      flightTilt = Math.cos(angle) * -0.45;
      narrate('Idia…', `${displayName()} exits.`, 120000);
      onFlightStart(idiaBoomLabel());
    } else if (phase === 'flying') {
      character.root.visible = false;
      onExit();
      phase = keepMuseumOpen ? 'waiting-for-player' : 'outside-pass';
      if (!keepMuseumOpen) beginOutsidePass();
    }
    if (route.length) character.target.copy(route.shift());
  }

  function syncHalo(guard, delta) {
    const halo = guard.haloGroup;
    if (!halo) return;
    halo.visible = guard.model.visible;
    if (!halo.visible) return;
    halo.scale.setScalar(1);
    halo.position.copy(guard.model.position);
    const offset = new THREE.Vector3(0, 0, guard.isMother ? 8.2 : 4.5)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), guard.model.rotation.y);
    halo.position.add(offset);
    halo.position.y += guard.isMother ? 31 : 17;
    halo.rotation.y += delta * 2;
  }

  function updateHeelSounds() {
    const duration = character.walk.getClip().duration;
    if (duration <= 0) return;
    const current = (character.walk.time % duration) / duration;
    for (const beat of [0.25, 0.75]) {
      if (lastFootfallPhase != null && (
        (lastFootfallPhase < beat && current >= beat) ||
        (lastFootfallPhase > current && (lastFootfallPhase < beat || current >= beat)))) {
        const position = character.root.getWorldPosition(new THREE.Vector3());
        playHeelSound(position.x, position.z);
      }
    }
    lastFootfallPhase = current;
  }

  function update(delta, keepMuseumOpen = false, playerHasWalked = false) {
    if (!character || !requested || ['waiting', 'failed', 'complete'].includes(phase)) return;
    metalGlints?.update(delta);
    if (phase === 'waiting-for-player') {
      if (!keepMuseumOpen) {
        phase = 'outside-pass';
        beginOutsidePass();
      }
      return;
    }
    if (!keepMuseumOpen) playerExitDelay = null;
    if (keepMuseumOpen && character.root.visible && !['roaming-after', 'exiting', 'flying'].includes(phase)) {
      character.idle?.stop();
      character.pose?.stop();
      walkAgain();
      phase = 'roaming-after';
      viewerVisitPending = false;
      route = wanderRoute(true);
      character.target.copy(route.shift());
      narrate('At the Museum', 'Idia continues roaming.', 120000);
    }
    if (keepMuseumOpen && phase === 'roaming-after' && playerHasWalked) {
      playerExitDelay ??= 3 + Math.random() * 37;
      playerExitDelay -= delta;
      if (playerExitDelay <= 0) nextStage(keepMuseumOpen);
    }
    if (phase === 'ending-idle') {
      character.mixer.update(delta);
      endingIdleElapsed += delta;
      if (endingIdleElapsed >= endingIdleDuration) {
        character.idle.fadeOut(0.8);
        walkAgain(0.8);
        phase = 'exiting';
        exitPaceElapsed = 0;
        exitStartSpeed = walkSpeed;
        const exit = idiaExitDestination();
        route = [point(exit.x, exit.z)];
        character.target.copy(route.shift());
        narrate('Leaving The Museum…', `${displayName()} exits.`, 120000);
      }
      return;
    }
    const movementDelta = Math.min(delta, 0.1);
    elapsed += delta;
    for (const departure of departures) {
      const { guard, target } = departure;
      if (phase === 'returning' || !guard.model.visible) continue;
      if (elapsed < departure.delay) continue;
      if (departure.flightStart) {
        departure.flightElapsed += delta;
        const progress = Math.min(1, departure.flightElapsed / 3);
        guard.model.position.lerpVectors(departure.flightStart, departure.flightEnd, progress * progress);
        guard.model.position.y += Math.sin(Math.PI * progress) * 8;
        guard.model.rotation.z = departure.flightTilt * progress;
        if (progress >= 1) {
          guard.model.visible = false;
          guard.state = 'hidden';
          guard.model.rotation.z = 0;
        }
        syncHalo(guard, delta);
        continue;
      }
      if (!departure.started) {
        departure.started = true;
        departure.currentSpeed = Math.max(0, guard.currentWalkSpeed ?? guard.walkSpeed ?? 2.4);
        departure.initialSpeed = departure.currentSpeed;
        departure.initialCadence = guard.walkAction?.getEffectiveTimeScale() ?? 1;
        onGuardDeparture(guard, departure.saysGoodbye);
        guard.handoffMotion = true;
        guard.state = 'walking';
        guard.motherTransitionDirection = null;
        guard.motherTransitionRemaining = 0;
        guard.sitIdleAction?.fadeOut(0.3);
        // Preserve the current animation phase instead of restarting the stride.
        if (guard.walkAction && !guard.walkAction.isRunning()) guard.walkAction.fadeIn(0.3).play();
      }
      departure.currentSpeed += (departure.speed - departure.currentSpeed) * (1 - Math.exp(-2.5 * movementDelta));
      const acceleration = Math.max(0, Math.min(1, (departure.currentSpeed - departure.initialSpeed) / Math.max(0.01, departure.speed - departure.initialSpeed)));
      guard.walkAction?.setEffectiveTimeScale(departure.initialCadence + (departure.speed / 8 - departure.initialCadence) * acceleration);
      const direction = target.clone().sub(guard.model.position);
      direction.y = 0;
      const step = movementDelta * departure.currentSpeed;
      const arrived = direction.length() <= step;
      if (!arrived) {
        guard.model.rotation.y = smoothIdiaYaw(guard.model.rotation.y, Math.atan2(direction.x, direction.z), movementDelta);
        guard.model.position.x += Math.sin(guard.model.rotation.y) * step;
        guard.model.position.z += Math.cos(guard.model.rotation.y) * step;
      }
      if (arrived) {
        if (departure.horizonExit) {
          onGuardFlightStart(guard);
          departure.flightStart = guard.model.position.clone();
          departure.flightElapsed = 0;
          camera.updateMatrixWorld();
          world.updateMatrixWorld(true);
          const depth = Math.max(10, -guard.model.getWorldPosition(new THREE.Vector3()).applyMatrix4(camera.matrixWorldInverse).z);
          const angle = Math.random() * Math.PI;
          const halfHeight = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
          departure.flightEnd = world.worldToLocal(new THREE.Vector3(
            Math.cos(angle) * 1.8 * halfHeight * camera.aspect,
            (1.5 + Math.sin(angle)) * halfHeight, -depth
          ).applyMatrix4(camera.matrixWorld));
          departure.flightTilt = Math.cos(angle) * -0.45;
        } else {
          guard.model.visible = false;
          guard.state = 'hidden';
        }
        guard.walkAction?.stop();
        guard.speechBubble?.classList.remove('visible');
        guard.idLabel?.classList.remove('visible');
      }
      syncHalo(guard, delta);
    }
    if (phase === 'preparing') {
      if (elapsed >= 3 && departures.every(({ guard }) => !guard.model?.visible)) {
        phase = 'entering';
        onArrival();
        character.root.visible = true;
        walkAgain();
        narrate('At The Museum…', `${displayName()} walks in.\nQ:Quadruped`, 120000);
      }
      return;
    }
    if (phase === 'outside-pass') {
      if (!outsidePassActive()) { onMuseumChange(false); phase = 'returning'; }
      return;
    }
    if (phase === 'returning') {
      const departure = departures[returnIndex];
      if (!departure) {
        phase = 'complete';
        narrate('Back at Venus’ HQ…', 'The CUPIDs resume their search.');
        return;
      }
      const { guard, returnTarget } = departure;
      if (!departure.returning) {
        departure.returning = true;
        const name = guard.guardName || `CUPID-${['I', 'II', 'III', 'IV'][guard.id] || returnIndex + 1}`;
        narrate('Back at Venus’ HQ…', `${name} returns.`, 120000);
        const returnAngle = Math.random() * Math.PI * 2;
        guard.model.position.copy(returnTarget)
          .addScaledVector(right, Math.cos(returnAngle) * 120)
          .addScaledVector(forward, Math.sin(returnAngle) * 120);
        const returnDirection = returnTarget.clone().sub(guard.model.position);
        guard.model.rotation.y = Math.atan2(returnDirection.x, returnDirection.z);
        guard.model.visible = true;
        guard.state = 'walking';
        guard.walkAction?.reset().setEffectiveTimeScale(1).play();
      }
      const arrived = move(guard.model, returnTarget, movementDelta * 6, movementDelta);
      syncHalo(guard, delta);
      if (arrived) {
        guard.handoffMotion = false;
        onGuardReturn(guard);
        returnIndex += 1;
      }
      return;
    }
    if (['entering', 'roaming', 'roaming-after', 'centering', 'exiting', 'viewer-approach', 'ending-approach'].includes(phase)) updateWalkPace(delta);
    if (phase === 'viewer-approach') {
      character.mixer.update(delta);
      updateHeelSounds();
      if (moveIdia(character.target, movementDelta * walkSpeed, movementDelta)) {
        phase = 'viewer-pause';
        viewerPauseElapsed = 0;
        viewerPauseDuration = 2 + Math.random() * 1.5;
        character.walk.fadeOut(0.3);
      }
      return;
    }
    if (phase === 'viewer-pause') {
      character.mixer.update(delta);
      const viewer = world.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
      const yaw = Math.atan2(viewer.x - character.root.position.x, viewer.z - character.root.position.z);
      character.root.rotation.y = smoothIdiaYaw(character.root.rotation.y, yaw, movementDelta, 2, 0.9);
      const difference = Math.atan2(Math.sin(yaw - character.root.rotation.y), Math.cos(yaw - character.root.rotation.y));
      if (Math.abs(difference) < 0.1) viewerPauseElapsed += delta;
      if (viewerPauseElapsed >= viewerPauseDuration) {
        phase = resumeRoamingPhase;
        // A completed fadeOut disables the action; fadeIn alone does not re-enable it.
        // Restore its weight without resetting the stride phase.
        character.walk.enabled = true;
        character.walk.paused = false;
        character.walk.setEffectiveWeight(1).setEffectiveTimeScale(1).fadeIn(0.4).play();
        lastFootfallPhase = null;
        character.target.copy(route.shift());
      }
      return;
    }
    if (viewerVisitPending && ['roaming', 'roaming-after'].includes(phase) && route.length <= viewerVisitThreshold) {
      viewerVisitPending = false;
      resumeRoamingPhase = phase;
      route.unshift(character.target.clone());
      phase = 'viewer-approach';
      character.target.copy(foregroundVisitPoint());
    }
    if (phase === 'aligning') {
      character.root.rotation.y = smoothIdiaYaw(character.root.rotation.y, sideYaw, movementDelta, 2, 0.9);
      const difference = Math.atan2(Math.sin(sideYaw - character.root.rotation.y), Math.cos(sideYaw - character.root.rotation.y));
      if (Math.abs(difference) < 0.01) nextStage();
      return;
    }
    if (phase === 'flying') {
      flightElapsed += delta;
      const progress = Math.min(1, flightElapsed / 3);
      const eased = progress * progress;
      character.root.position.lerpVectors(flightStart, flightEnd, eased);
      character.root.position.y += Math.sin(Math.PI * progress) * 8;
      character.root.rotation.z = flightTilt * progress;
      if (progress >= 1) nextStage(keepMuseumOpen);
      return;
    }
    if (phase === 'recovering') {
      character.mixer.update(delta);
      recoveryElapsed += delta;
      const direction = character.target.clone().sub(character.root.position);
      character.root.rotation.y = smoothIdiaYaw(character.root.rotation.y, Math.atan2(direction.x, direction.z), movementDelta, 2, 0.9);
      if (recoveryElapsed >= 1.2) { character.press.stop(); phase = recoveryDestination; }
      return;
    }
    if (phase === 'pressing') {
      const elapsed = Math.min(delta, Math.max(0, pressDuration - character.elapsed));
      const pressSpeed = idiaPressSpeed(pressPace, (character.elapsed + elapsed / 2) / pressDuration);
      character.press.setEffectiveTimeScale(pressSpeed);
      character.mixer.update(elapsed);
      pressSoundElapsed += elapsed * pressSpeed;
      const beat = idiaPushUpBeat(pressSoundElapsed, character.press.getClip().duration);
      if (beat > lastPressBeat) {
        // Follow animation time, including its changing speed; skip missed beats after a long frame.
        playPushUpSound(beat % 2 === 0 ? 'down' : 'up');
        lastPressBeat = beat;
      }
      character.elapsed += elapsed;
      if (character.elapsed >= pressDuration) {
        if (character.idle && Math.random() < 0.4) {
          walkAgain(1.2);
          recoveryElapsed = 0;
          phase = 'recovering';
          recoveryDestination = 'ending-approach';
          route = [character.root.position.clone().addScaledVector(forward, 6)];
          character.target.copy(route.shift());
          endingIdleElapsed = 0;
          return;
        }
        walkAgain(1.2);
        recoveryElapsed = 0;
        phase = 'recovering';
        const directExit = Math.random() < .45;
        recoveryDestination = directExit ? 'exiting' : 'roaming-after';
        if (directExit) {
          const exit = idiaExitDestination();
          route = [point(exit.x, exit.z)];
          exitPaceElapsed = 0;
          exitStartSpeed = walkSpeed;
          narrate('Leaving The Museum…', `${displayName()} exits.`, 120000);
        } else {
          route = wanderRoute(true);
          narrate('At the Museum', 'Idia continues roaming.', 120000);
        }
        viewerVisitPending = false;
        character.target.copy(route.shift());
      }
      return;
    }
    if (phase === 'paparazzi-pose') {
      poseElapsed += delta;
      const slowdown = Math.max(0, 1 - poseElapsed / 0.6);
      character.walk.setEffectiveTimeScale(slowdown);
      character.mixer.update(delta);
      const viewer = world.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
      const yaw = Math.atan2(viewer.x - character.root.position.x, viewer.z - character.root.position.z) + 0.2;
      character.root.rotation.y = smoothIdiaYaw(character.root.rotation.y, yaw, movementDelta, 3, 1.5);
      if (slowdown > 0) {
        character.root.position.x += Math.sin(character.root.rotation.y) * movementDelta * walkSpeed * slowdown;
        character.root.position.z += Math.cos(character.root.rotation.y) * movementDelta * walkSpeed * slowdown;
        updateHeelSounds();
      }
      if (poseElapsed >= poseDuration + 0.6) {
        character.pose?.fadeOut(0.5);
        character.walk.enabled = true;
        character.walk.paused = false;
        character.walk.setEffectiveWeight(1).setEffectiveTimeScale(1).fadeIn(0.5).play();
        lastFootfallPhase = null;
        phase = 'entering';
      }
      return;
    }
    if (phase === 'entering' && !entranceShotTriggered &&
        character.root.position.distanceTo(character.target) <= 1) {
      entranceShotTriggered = true;
      if (entrancePose) {
        phase = 'paparazzi-pose';
        if (character.pose) {
          character.pose.reset().setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(1).fadeIn(0.6).play();
          character.walk.fadeOut(0.6);
        }
      }
      onEnter();
      if (entrancePose) return;
    }
    character.mixer.update(delta);
    updateHeelSounds();
    if (moveIdia(character.target, movementDelta * walkSpeed, movementDelta)) {
      if (!route.length && keepMuseumOpen && phase === 'roaming-after') route = wanderRoute(true);
      if (route.length) character.target.copy(route.shift());
      else nextStage(keepMuseumOpen);
    }
  }

  function rotateWithFloor(angle) {
    if (!character?.root.visible || !['pressing', 'recovering', 'roaming-after'].includes(phase)) return;
    // Turn in place; the foreground workout position must not orbit the floor's origin.
    character.root.rotation.y += angle;
  }

  return { preload, begin, update, rotateWithFloor,
    getThoughtAnchor(target) {
      return character.root.localToWorld(target.copy(character.thoughtAnchor));
    },
    getShadowCenter(target) {
      if (!character?.root.visible) return false;
      character.root.updateWorldMatrix(true, false);
      target.copy(character.shadowCenter);
      character.root.localToWorld(target);
      return true;
    },
    getPaparazziCloseUp(target, position) {
      if (!character?.root.visible) return false;
      const { root, photoBounds } = character;
      const { min, max } = photoBounds;
      const height = max.y - min.y;
      // Frame the head and upper body from in front, with a lower aim during push-ups.
      target.set((min.x + max.x) / 2,
        min.y + height * (phase === 'pressing' ? 0.48 : 0.72),
        THREE.MathUtils.lerp(min.z, max.z, 0.78));
      position.copy(target);
      position.x += height * 0.5;
      position.y += height * 0.12;
      position.z += height * 0.72;
      root.localToWorld(target);
      root.localToWorld(position);
      return true;
    },
    reset() {
      requested = false; phase = 'waiting'; route = []; escortCupid = null;
      playerExitDelay = null;
      metalGlints?.reset();
      entranceShotTriggered = false; entranceDistance = 0;
      entrancePose = false; poseElapsed = 0;
      character?.mixer.stopAllAction();
      if (character) {
        character.root.visible = false;
        character.root.rotation.z = 0;
        character.root.removeFromParent();
      }
      for (const {guard, returnTarget} of departures) {
        guard.model.rotation.z = 0;
        guard.model.position.copy(returnTarget); guard.model.visible = true;
        guard.handoffMotion = false; guard.state = 'walking';
        guard.walkAction?.reset().setEffectiveTimeScale(1).play();
        onGuardReturn(guard);
      }
      departures.length = 0; returnIndex = 0; elapsed = 0;
    },
    // Keep HQ running until the model is ready and enter() starts the handoff.
    get active() { return !['waiting', 'loading', 'failed', 'complete'].includes(phase); },
    get phase() { return phase; },
    get displayName() { return displayName(); },
    get restProgress() { return phase === 'ending-idle' ? endingIdleElapsed / endingIdleDuration : null; },
    get leopardMap() { return character?.leopardMap; },
    get visibleModel() { return character?.root.visible ? character.root : null; } };
}
