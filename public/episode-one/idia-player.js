import { playerFootprint } from './character-contacts.js';
import { createIdiaMetalGlints, jewelryMeshes } from '/episode-one/idia-metal-glints.js?v=jewelry';
import { finishUnlockedPlayer } from '/episode-one/cast.js?v=walker-leopard';
import { applyIdiaSilver, applyIdiaFit } from '/episode-one/idia-fits.js?v=q-materials';
import { applyBodysuitHead, createHeadMask } from '/episode-one/idia-bodysuit.js?v=playable-head-finish';

const Q_MODEL_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/quaddd.glb';
export const MODEL_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/biped-optimized.glb';

export const PLAYER_HEIGHT = 11;
const MIN_CAMERA_DISTANCE = 32;
const ENTRANCE_ORBIT_SECONDS = 4;
const ENTRANCE_PAN_SECONDS = 0.9;
const ENTRANCE_PULLBACK_SECONDS = 1.8;
const ENTRANCE_END_RADIUS = 44;

const MAX_CAMERA_TARGET_HEIGHT = PLAYER_HEIGHT * 1.65;
const WALK_SPEED = 2.2; // metres per second
const SHOE_CLEARANCE = 0.015;

const movementKeys = new Map([
  ['KeyQ', 'q'], ['KeyE', 'e'], ['ShiftLeft', 'shift'], ['ShiftRight', 'shift'],
  ['KeyW', 'forward'], ['ArrowUp', 'forward'],
  ['KeyS', 'backward'], ['ArrowDown', 'backward'],
  ['KeyA', 'left'], ['ArrowLeft', 'left'],
  ['KeyD', 'right'], ['ArrowRight', 'right'],
]);

export function createIdiaPlayer({ THREE, loader, world, camera, controls, groundLevel, silverEnvMap, createMetalEnvMap, applyRimGlow, applyCastFill, reducedMotion = () => false, allowed, canMove, street, roofCargoHeight, contacts, onRelocate, status, onTravel, onHeelStrike, onGumSound, style, visuals = () => true }) {
  const root = new THREE.Group();
  root.visible = false;
  world.add(root);


  const keys = new Set();
  const motion = street.createPlayer(roofCargoHeight);
  const canvas = controls.domElement;
  const directions = document.getElementById('idia-directions');
  const initialFov = camera.fov;
  let jumpRequested = false;
  let gumTime = 0, bubblePeak = 0, gumClipTime = 0, gumPopped = false;
  const gumSize = new THREE.Vector3();
  let drag = null;
  let placement = null;

  function clearInput() {
    motion.clearMomentum();
    onGumSound?.(null);
    gumTime = bubblePeak = 0;
    keys.clear();
    jumpRequested = false;
    drag = null;
  }
  function playing() {
    return root.visible && !entranceCamera && canMove();
  }
  function selectPlacement(place) {
    placement = place;
    for (const button of document.querySelectorAll('[data-player-action="stall"], [data-player-action="entrance"]')) {
      button.setAttribute('aria-pressed', String(placement === button.dataset.playerAction));
    }
  }
  function toggleView() {
    motion.setPerspective(motion.perspective === 'third' ? 'shoulder' : 'third');
    for (const button of document.querySelectorAll('[data-player-action="view"]')) {
      button.setAttribute('aria-pressed', String(motion.perspective === 'shoulder'));
    }
  }
  for (const button of directions.querySelectorAll('[data-move]')) {
    button.addEventListener('pointerdown', event => {
      if (!playing()) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      keys.add(button.dataset.move);
    });
    const release = () => keys.delete(button.dataset.move);
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, release);
  }
  for (const button of document.querySelectorAll('[data-player-action]')) {
    button.addEventListener('click', () => {
      if (!root.visible || entranceCamera) return;
      switch (button.dataset.playerAction) {
        case 'view': toggleView(); break;
        case 'center': motion.recenter(); break;
        case 'jump': if (playing()) jumpRequested = true; break;
        default: selectPlacement(placement === button.dataset.playerAction ? null : button.dataset.playerAction);
      }
    });
  }
  canvas.addEventListener('pointerdown', event => {
    if (!playing() || !event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointermove', event => {
    if (!playing() || drag?.id !== event.pointerId) return;
    motion.drag((event.clientX - drag.x) * controls.rotateSpeed, (event.clientY - drag.y) * controls.rotateSpeed);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  canvas.addEventListener('lostpointercapture', event => { if (drag?.id === event.pointerId) drag = null; });
  bindCameraZoom(canvas, playing, motion);
  const followTarget = new THREE.Vector3();
  const cameraShift = new THREE.Vector3();
  const shoeBounds = new THREE.Box3();
  let loadPromise;
  let loadPercent = null;
  let requested = false;
  let requestId = 0;
  let character;
  let savedCamera;
  let entranceCamera = null;
  let hasWalked = false;


  let untilHeelStrike = 0;

  function strikeHeel() {
    onHeelStrike?.();
    const stride = character.walk?.getClip().duration || 0.84;
    untilHeelStrike += street.scale * WALK_SPEED * THREE.MathUtils.clamp(stride / 2, 0.3, 0.55);
  }

  let glints;
  function clearGlints() {
    glints?.dispose();
    glints = undefined;
  }

  function updateGlints(step) {
    if (character.variant !== 'B' || !visuals() || reducedMotion()) {
      clearGlints();
      return;
    }
    if (glints === undefined) {
      const meshes = jewelryMeshes(character);
      glints = meshes.length ? createIdiaMetalGlints({
        THREE, root, meshes, count: 4, minSize: PLAYER_HEIGHT * .25, sizeVariation: PLAYER_HEIGHT * .15,
      }) : null;
    }
    glints?.update(step);
  }

  function stop() {
    clearGlints();
    untilHeelStrike = 0;
    clearInput();
    requestId++;
    requested = false;
    selectPlacement(null);
    controls.enabled = true;
    camera.fov = initialFov;
    camera.updateProjectionMatrix();
    motion.reset(0, street.entranceZ);
    directions.hidden = true;
    root.visible = false;
    hasWalked = false;
    character?.mixer.stopAllAction();
    if (entranceCamera) {
      controls.enabled = entranceCamera.controlsEnabled;
      entranceCamera = null;
    }
    if (savedCamera) {
      camera.position.copy(savedCamera.position);
      controls.target.copy(savedCamera.target);
      savedCamera = null;
    }
    status.textContent = '';
  }

  const players = new Map();
  const prepare = createPlayerPreparer({ THREE, silverEnvMap, createMetalEnvMap, applyRimGlow, applyCastFill });

  const pendingPlayers = new Map();
  function preparePlayer(key) {
    if (players.has(key)) return Promise.resolve(players.get(key));
    if (!pendingPlayers.has(key)) {
      pendingPlayers.set(key, loadPlayerAsset(loader, key).then(asset => {
        const prepared = prepare(asset.scene, asset.animations, key);
        players.set(key, prepared);
        return prepared;
      }).finally(() => pendingPlayers.delete(key)));
    }
    return pendingPlayers.get(key);
  }

  async function switchPlayer(key, signal) {
    if (!root.visible || entranceCamera) throw new Error('Player is not ready');
    if (character.variant === key) return;
    const next = await preparePlayer(key);
    if (signal?.aborted) return;
    untilHeelStrike = 0;
    clearInput();
    character.mixer.stopAllAction();
    clearGlints();
    root.remove(character.motionVisual);
    character = next;
    character.visual.visible = true;
    root.add(character.motionVisual);
    style?.equip(character);
    character.idle?.play();
  }

  async function start(variant, destination) {
    if (requested || !allowed()) return;
    requested = true;
    const id = ++requestId;
    try {
      loadPromise ??= loader.loadAsync(variant === 'Q' ? Q_MODEL_URL : MODEL_URL, ({ loaded, total }) => {
        if (total > 0) loadPercent = Math.min(100, Math.floor(100 * loaded / total));
      }).then(({ scene: model, animations }) => {
        const initial = prepare(model, animations, variant);
        players.set(variant, initial);
        root.add(initial.motionVisual);
        return initial;
      }).catch(error => {
        loadPromise = null;
        loadPercent = null;
        throw error;
      });
      character = await loadPromise;
      style?.equip(character);
      if (id !== requestId) return;
      if (!allowed()) {
        stop();
        return;
      }

      savedCamera = {
        position: camera.position.clone(),
        target: controls.target.clone(),
      };
      if (destination) {
        relocate(destination);
        cameraShift.set(-Math.sin(destination.heading), 0, Math.cos(destination.heading));
      } else {
        root.position.set(0, groundLevel, 0);
        // Frame the full playable model immediately, even before the first step.
        cameraShift.copy(savedCamera.position).sub(savedCamera.target);
        cameraShift.y = 0;
        if (cameraShift.lengthSq() < 0.001) cameraShift.set(0, 0, 1);
        root.rotation.y = Math.atan2(cameraShift.x, cameraShift.z);
        motion.reset(0, street.entranceZ, Math.PI - root.rotation.y, -root.rotation.y);
      }
      cameraShift.setLength(MIN_CAMERA_DISTANCE);
      cameraShift.y = character.height * 0.3;
      root.getWorldPosition(controls.target);
      controls.target.y += character.height * 0.55;
      camera.position.copy(controls.target).add(cameraShift);
      root.visible = true;
      controls.update();
      if (destination || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        enableWalkingControls();
      } else {
        entranceCamera = {
          elapsed: 0,
          angle: root.rotation.y,
          controlsEnabled: controls.enabled,
        };
        controls.enabled = false;
        status.textContent = '';
        if (variant === 'Q') {
          // Hold the first standing frame while the camera orbits.
          character.idle?.reset().play();
          character.mixer.update(0);
        }
        updateEntranceCamera(0);
      }
    } catch (error) {
      if (id !== requestId) return;
      stop();
      status.textContent = 'Venus couldn’t load.';
      console.warn('Could not load playable Idia:', error);
    }
  }

  function enableWalkingControls() {
    status.textContent = '';
    directions.hidden = false;
    controls.enabled = false;
  }


  function updateEntranceCamera(delta) {
    const shot = entranceCamera;
    shot.elapsed += reducedMotion() ? ENTRANCE_ORBIT_SECONDS + ENTRANCE_PAN_SECONDS + ENTRANCE_PULLBACK_SECONDS : delta;
    const orbit = Math.min(1, shot.elapsed / ENTRANCE_ORBIT_SECONDS);
    const panEnd = ENTRANCE_ORBIT_SECONDS + ENTRANCE_PAN_SECONDS;
    const pan = THREE.MathUtils.smoothstep(shot.elapsed, ENTRANCE_ORBIT_SECONDS, panEnd);
    const pullback = THREE.MathUtils.smoothstep(shot.elapsed, panEnd, panEnd + ENTRANCE_PULLBACK_SECONDS);
    const angle = shot.angle + Math.PI * 2 * THREE.MathUtils.smoothstep(orbit, 0, 1);
    const orbitHeight = THREE.MathUtils.lerp(0.2, 0.88, orbit) * character.height;
    const height = THREE.MathUtils.lerp(orbitHeight, MAX_CAMERA_TARGET_HEIGHT, pan);
    const endRadius = character.variant === 'B' ? 48 : ENTRANCE_END_RADIUS;
    const orbitRadius = THREE.MathUtils.lerp(MIN_CAMERA_DISTANCE - 4, endRadius, pullback);

    root.getWorldPosition(controls.target);
    controls.target.y += height;
    camera.position.copy(controls.target);
    camera.position.x += Math.sin(angle) * orbitRadius;
    camera.position.z += Math.cos(angle) * orbitRadius;
    camera.position.y += character.height * 0.14;
    controls.update();

    if (pullback === 1) {
      controls.enabled = shot.controlsEnabled;
      entranceCamera = null;
      enableWalkingControls();
    }
  }

  window.addEventListener('keydown', event => {
    if (!requested || !canMove() || event.ctrlKey || event.metaKey || event.altKey ||
        event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (event.repeat) return;
      stop();
      return;
    }
    if (!root.visible) return;
    if (entranceCamera) {
      if (movementKeys.has(event.code)) event.preventDefault();
      return;
    }
    if (event.code === 'KeyV' || event.code === 'KeyR') {
      if (event.defaultPrevented) return;
      event.preventDefault();
      if (!event.repeat) {
        if (event.code === 'KeyV') toggleView();
        else motion.recenter();
      }
      return;
    }
    if (event.code === 'Space') {
      if (event.defaultPrevented || event.target?.closest?.('button, summary, a[href], [role="button"]')) return;
      event.preventDefault();
      if (!event.repeat) jumpRequested = true;
      return;
    }
    if (!movementKeys.has(event.code)) return;
    event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', clearInput);

  function constrainStep(p, x, z, angle, foot, blocked) {
    contacts.movePlayer(character, p, x, z, angle, foot, blocked);
  }

  function update(delta) {
    const available = allowed();
    if (!available && (requested || status.textContent)) stop();
    if (!canMove()) clearInput();
    if (!root.visible || !canMove() || delta <= 0) return;
    if (entranceCamera) {
      const step = Math.min(delta, 0.05);
      if (character.variant !== 'Q') {
        character.idle?.play();
        character.mixer.update(step);
      }
      updateEntranceCamera(step);
      updateGlints(step);
      return;
    }

    const held = new Set();
    for (const key of keys) held.add(movementKeys.get(key) ?? key);
    const step = Math.min(delta, 0.1);
    if (placement) {
      const spawn = street.spawn(placement);
      motion.reset(spawn.x, spawn.z);
      status.textContent = "";
      onRelocate();
      selectPlacement(null);
      clearInput();
      held.clear();
    }
    const { player } = motion;
    const wasRiding = !!player.ride;
    let distance = 0, landed = false, hopped = false, doubleHopped = false;
    const count = Math.ceil(step / 0.025);
    for (let i = 0; i < count; i++) {
      const result = motion.step(step / count, held, jumpRequested, character.height / street.scale, constrainStep, character.variant === 'Q');
      jumpRequested = false;
      distance += result.distance;
      landed ||= result.landed;
      hopped ||= result.jumped;
      doubleHopped ||= result.doubleHop;
    }
    root.position.set(player.x * street.scale, groundLevel + motion.footHeight() * street.scale,
      (street.entranceZ - player.z) * street.scale);
    root.rotation.y = Math.PI - player.a;
    if (wasRiding !== !!player.ride) status.textContent = player.ride ? (player.ride.type === 'keke' ? 'Riding keke roof' : 'Riding bus roof') : '';
    if (['B', 'Q'].includes(character.variant)) {
      if (landed) { untilHeelStrike = 0; strikeHeel(); }
      else if (distance > 0 && !motion.airborne) {
        untilHeelStrike -= street.scale * WALK_SPEED * step * (player.running ? 1.8 : 1);
        if (untilHeelStrike <= 0) strikeHeel();
      } else untilHeelStrike = 0;
    }
    if (character.variant === 'Q' && motion.airborne) {
      character.walk?.stop();
      character.idle?.stop();
      if (hopped) character.hop?.reset().setLoop(THREE.LoopOnce, 1).play();
    } else if (distance > 0) {
      character.hop?.stop();
      // Bus travel never counts toward walking unlocks.
      if (!motion.airborne) onTravel?.(distance * street.scale);
      hasWalked = true;
      character.idle?.stop();
      character.walk?.setEffectiveTimeScale(character.variant === 'Q'
        ? THREE.MathUtils.clamp(distance / step / (5.5 * character.height / street.scale / 5.4) * 0.75, 0.25, 2.5)
        : (player.running ? 1.8 : 1) * (player.reverse ? -1 : 1)).play();
    } else {
      character.hop?.stop();
      character.walk?.stop();
      character.idle?.play();
    }
    character.mixer.update(step);
    if (character.variant === 'B' && character.gumMesh && distance < 0.001 && !motion.airborne && character.idle?.isRunning()) {
      character.gumMesh.updateWorldMatrix(true, false);
      if (character.idle.time < gumClipTime) { gumPopped = false; bubblePeak = 0; }
      gumClipTime = character.idle.time;
      const size = character.gumMesh.getWorldScale(gumSize).length();
      if (!gumPopped && bubblePeak > 0 && size < bubblePeak * 0.55) {
        onGumSound?.('pop'); gumPopped = true; bubblePeak = size; gumTime = 0;
      } else {
        bubblePeak = Math.max(bubblePeak, size);
        gumTime += step;
        if (gumTime > 0.55 + Math.random() * 0.2) { onGumSound?.('chew'); gumTime = 0; }
      }
    } else { onGumSound?.(null); gumTime = bubblePeak = 0; }

    if (character.variant === 'Q') {
      character.motionVisual.rotation.set(0, 0, 0);
      character.motionVisual.scale.setScalar(1);
    }
    alignShoesToGround();
    if (character.variant === 'Q') {
      if (hopped) character.squash.set(0.8, 1.28, 0.8);
      if (doubleHopped) { character.spin = 0; character.spinning = true; }
      if (landed) { character.squash.set(1.22, 0.78, 1.22); character.spinning = false; }
      character.squash.lerp(character.unitScale, 1 - Math.exp(-10 * step));
      if (motion.airborne) {
        const unit = 1;
        let tilt = THREE.MathUtils.clamp(-player.vy / unit * 0.022, -0.26, 0.28);
        if (character.spinning) {
          character.spin += step * 13.5;
          if (character.spin >= Math.PI * 2) character.spinning = false;
          else tilt += character.spin;
        }
        if (!reducedMotion()) character.motionVisual.rotation.x = tilt;
      }
      if (!reducedMotion()) character.motionVisual.scale.copy(character.squash);
    }
    updateGlints(step);

    followCamera(step);
  }

  function alignShoesToGround() {
    const { visual, shoes, baseVisualY } = character;
    // Ground the animated pose even if the model exports its shoes under unfamiliar names.
    let lift = SHOE_CLEARANCE;
    if (shoes.length || character.variant === 'Q') {
      const floorY = root.getWorldPosition(followTarget).y;
      root.updateMatrixWorld(true);
      shoeBounds.makeEmpty();
      for (const part of shoes.length ? shoes : [visual]) shoeBounds.expandByObject(part, true);
      if (!shoeBounds.isEmpty()) {
        const soleAtBaseHeight = shoeBounds.min.y - (visual.position.y - baseVisualY);
        lift = floorY + SHOE_CLEARANCE - soleAtBaseHeight;
      }
    }
    visual.position.y = baseVisualY + lift;
  }

  function followCamera(step) {
    const view = motion.camera(step, contacts.cameraBoxes());
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(284 / (motion.perspective === 'third' ? 570 : 650)));
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.position.set(view.x * street.scale, groundLevel + view.y * street.scale,
      (street.entranceZ - view.z) * street.scale);
    const reach = Math.max(0.1, view.distance) * street.scale;
    controls.target.set(Math.sin(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch),
      -Math.cos(view.yaw) * Math.cos(view.pitch)).multiplyScalar(reach).add(camera.position);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
  }

  function relocate({ x, z, heading }) {
    clearInput();
    character?.motionVisual.rotation.set(0, 0, 0);
    character?.motionVisual.scale.setScalar(1);
    motion.reset(x, z, heading);
    root.position.set(x * street.scale, groundLevel, (street.entranceZ - z) * street.scale);
    root.position.y += street.elevation(root.position);
    root.rotation.y = Math.PI - heading;
    status.textContent = '';
  }

  function poseForCinematic(position, yaw, delta, visible = true, walking = false) {
    clearInput();
    character.hop?.stop();
    const distance = Math.hypot(position.x - root.position.x, position.z - root.position.z);
    if (visible && walking && delta > 0 && distance > 0) {
      untilHeelStrike -= Math.min(distance, WALK_SPEED * street.scale * delta);
      if (untilHeelStrike <= 0) strikeHeel();
    } else {
      untilHeelStrike = 0;
    }
    character.motionVisual.rotation.set(0, 0, 0);
    character.motionVisual.scale.setScalar(1);
    root.position.copy(position);
    root.rotation.y = yaw;
    character.visual.visible = visible;
    if (walking && character.walk) {
      character.idle?.stop();
      character.walk.setEffectiveTimeScale(1).play();
    } else {
      character.walk?.stop();
      character.idle?.play();
    }
    character.mixer.update(delta);
    if (visible) alignShoesToGround();
  }

  return {
    start, stop, update, switchPlayer, preparePlayer, relocate, poseForCinematic, clearInput, followCamera,
    get footprint() { return character?.footprint; },
    get variant() { return character?.variant; },
    get height() { return character?.height ?? PLAYER_HEIGHT; },
    get loadPercent() { return loadPercent; },
    get loading() { return requested && !root.visible; },
    get active() { return root.visible; },
    get hasWalked() { return hasWalked; },
    get entranceCameraActive() { return entranceCamera !== null; },
    get presenting() { return entranceCamera !== null; },
    get ride() { return motion.player.ride; },
    get jumping() { return motion.airborne || !!motion.player.ride; },
    get footHeight() { return root.position.y; },
    get walkSpeed() { return WALK_SPEED * street.scale; },
    get visibleModel() { return root.visible ? root : null; },
  };
}


// The prologue uses the same visual and animation setup without installing gameplay controls.
export function createPlayerPreparer({ THREE, silverEnvMap, createMetalEnvMap, applyRimGlow, applyCastFill, walkerMaterial }) {
  let gold;

  return function prepare(model, animations, variant) {
    const bounds = new THREE.Box3().setFromObject(model, true);
    const height = bounds.max.y - bounds.min.y;
    if (!Number.isFinite(height) || height <= 0) throw new Error('Player has invalid model bounds.');
    const visual = new THREE.Group();
    visual.add(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const playerHeight = variant === 'Q' ? PLAYER_HEIGHT * 1.25 : PLAYER_HEIGHT;
    visual.scale.setScalar(playerHeight / height);
    visual.position.set(-center.x, -bounds.min.y, -center.z).multiplyScalar(visual.scale.x);
    const shoes = [];
    let gumMesh = null;
    const prints = new Set();
    const metals = new Map();
    const jewelry = new Map();
    if (variant === 'mother' || variant === 'walker') {
      if (!gold) {
        gold = new THREE.MeshStandardMaterial({
          name: 'Gold', color: 0xffaa00, metalness: 1, roughness: 0.25,
          envMap: createMetalEnvMap(), envMapIntensity: 1.2,
        });
        gold.userData.isGolden = true;
        applyRimGlow(gold, 0xcc7700);
      }
      finishUnlockedPlayer(model, variant, gold, applyRimGlow, Math.random, walkerMaterial);
      applyCastFill(model);
    } else {
      const silver = new THREE.MeshStandardMaterial({ fog: false });
      applyIdiaSilver(silver, silverEnvMap);
      const leopardMap = new THREE.TextureLoader().load('/leopard-fur.png');
      const leopard = leopardMaterial(THREE, leopardMap, variant === 'Q' ? 3 : 1);
      const headBone = /^(?:mixamorig\d*|def|bip01)?headx?$/;
      const shoeName = /^shoes?(?:one|two|three|four|left|right|l|r)?\d*$/i;
      const silverAccessory = /^(?:shoes?(?:one|two|three|four|left|right|l|r)?|glass(?:es)?|ears?(?:rings?|left|right|l|r)?|neck(?:lace)?|bangles?)(?:\d+)?$/i;
      const jewelryNames = [
        ['necklace', /^neck(?:laces?)?(?:\d+)?$/i],
        ['earrings', /^ears?(?:rings?)?(?:left|right|l|r)?(?:\d+)?$/i],
        ['bracelet', /^(?:bangles?|bracelets?)(?:left|right|l|r)?(?:\d+)?$/i],
      ];
      let bubblegum;
      model.traverseVisible(node => {
        if (!node.isMesh) return;
        // Standalone masks retain their imported finish. Shared body/head
        // meshes use the skin-weight mask in applyBodysuitHead.
        for (let part = node; part && part !== model; part = part.parent) {
          if (/mask/i.test(part.name)) return;
        }
        if (variant === 'B' &&
            (node.name === 'Circle' || node.geometry?.name === 'Circle' || node.parent?.name === 'Circle')) {
          bubblegum ??= new THREE.MeshStandardMaterial({ color: 0xff77bc, roughness: 0.35, fog: false });
          node.material = bubblegum;
          gumMesh = node;
          return;
        }
        for (let part = node; part && part !== model; part = part.parent) {
          const name = part.name.replace(/[\s_.-]/g, '');
          const match = jewelryNames.find(([, pattern]) => pattern.test(name));
          if (!match) continue;
          const [id] = match;
          if (!jewelry.has(id)) jewelry.set(id, []);
          jewelry.get(id).push(node);
          break;
        }
        if (variant === 'Q') {
          node.castShadow = node.receiveShadow = true;
          let finish = 'leopard';
          for (let part = node; part && part !== model; part = part.parent) {
            const name = part.name.replace(/[\s_.-]/g, '');
            if (silverAccessory.test(name)) {
              finish = 'silver';
              if (shoeName.test(name)) shoes.push(node);
              break;
            }
          }
          const prepare = material => {
            const copy = material.clone();
            copy.fog = false;
            if (finish === 'silver') applyIdiaSilver(copy, silverEnvMap);
            else applyIdiaFit(THREE, node, copy, leopardMap);
            if (finish !== 'silver') prints.add(copy);
            return copy;
          };
          node.material = Array.isArray(node.material) ? node.material.map(prepare) : prepare(node.material);
          if (finish === 'silver') metals.set(node, node.material);
          return;
        }
        for (let part = node; part && part !== model; part = part.parent) {
          const name = part.name.replace(/[\s_.-]/g, '');
          if (silverAccessory.test(name)) {
            if (shoeName.test(name)) shoes.push(node);
            node.material = silver;
            metals.set(node, silver);
            return;
          }
          if (leopard && /^muse(?:one|two|three)?\d*$/i.test(name)) {
            node.material = leopard;
            break;
          }
        }
        const headMask = createHeadMask(node.geometry, node.skeleton, headBone);
        const prepare = material => {
          const finish = headMask ? material.clone() : material;
          finish.fog = false;
          if (material !== leopard && finish.emissive?.getHex() === 0 && !finish.emissiveMap) {
            finish.emissive.copy(finish.color);
            finish.emissiveMap = finish.map;
            finish.emissiveIntensity = 0.4;
          }
          if (headMask) applyBodysuitHead(THREE, node, finish, headMask);
          if (finish.map === leopardMap) prints.add(finish);
          return finish;
        };
        node.material = Array.isArray(node.material) ? node.material.map(prepare) : prepare(node.material);
      });
    }
    const motionVisual = new THREE.Group();
    motionVisual.add(visual);
    const mixer = new THREE.AnimationMixer(model);
    const hoppingClip = variant === 'Q' ? animations.find(clip =>
      /^hopping$/i.test(clip.name.split('|').pop().trim())) : null;
    const walkClip = hoppingClip ?? animations.find(clip => /^walk$/i.test(clip.name.split('|').pop().trim()) || (variant !== 'Q' && /walk/i.test(clip.name)))
      ?? (variant === 'walker' || variant === 'mother' ? animations[0] : null);
    const bubbleIdleClip = variant === 'B' ? animations.find(clip =>
      /\bidle\s*bubble\b/i.test(clip.name.replace(/[._-]/g, ' '))) : null;
    const idleClip = bubbleIdleClip ?? animations.find(clip => /idle|stand|rest/i.test(clip.name));
    return {
      variant,
      height: playerHeight,
      footprint: playerFootprint(variant, (bounds.max.x - bounds.min.x) * visual.scale.x,
        (bounds.max.z - bounds.min.z) * visual.scale.z, playerHeight),
      mixer,
      motionVisual, squash: new THREE.Vector3(1, 1, 1), unitScale: new THREE.Vector3(1, 1, 1), spin: 0, spinning: false,
      visual,
      shoes, prints, metals, jewelry, gumMesh,
      baseVisualY: visual.position.y,
      hop: hoppingClip ? mixer.clipAction(hoppingClip.clone()) : null,
      walk: walkClip ? mixer.clipAction(walkClip) : null,
      idle: idleClip && idleClip !== walkClip ? mixer.clipAction(idleClip) : null,
    };
  };
}

export function loadPlayerAsset(loader, key) {
  const files = {
    B: [MODEL_URL],
    Q: [Q_MODEL_URL],
    walker: ['walker.glb', 'walkerwithcowrieanklet.glb'],
    mother: ['mothershipwithrest.glb', 'mothership.glb'],
  }[key];
  const load = file => loader.loadAsync(new URL(file, MODEL_URL).href);
  if (!files) throw new Error('Unknown embodiment');
  return load(files[0]).catch(error => {
    if (!files[1]) throw error;
    return load(files[1]);
  });
}

export function leopardMaterial(THREE, leopardMap, repeat = 1) {
  leopardMap.colorSpace = THREE.SRGBColorSpace;
  leopardMap.flipY = false;
  leopardMap.wrapS = leopardMap.wrapT = THREE.RepeatWrapping;
  leopardMap.anisotropy = 4;
  leopardMap.repeat.set(repeat, repeat);
  return new THREE.MeshStandardMaterial({
    map: leopardMap,
    metalness: 0,
    roughness: 0.85,
    fog: false,
  });
}


// Chromium and Firefox send pinch as small Ctrl-wheel deltas.
// Safari reports a cumulative scale relative to gesturestart.
export function bindCameraZoom(canvas, playing, motion) {
  let scale = null;
  canvas.addEventListener('wheel', event => {
    if (!playing()) return;
    event.preventDefault();
    if (event.ctrlKey && scale !== null) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    motion.zoom(event.deltaY * unit * (event.ctrlKey ? 10 : 1));
  }, { passive: false });

  canvas.addEventListener('gesturestart', event => {
    if (!playing()) return;
    event.preventDefault();
    scale = event.scale || 1;
  }, { passive: false });
  canvas.addEventListener('gesturechange', event => {
    if (scale === null || !playing() || !(event.scale > 0)) return;
    event.preventDefault();
    // Invert the scale ratio for the camera's exponential distance control.
    motion.zoom(1000 * Math.log(scale / event.scale));
    scale = event.scale;
  }, { passive: false });
  canvas.addEventListener('gestureend', () => { scale = null; });
}
