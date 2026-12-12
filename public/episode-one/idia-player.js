import { applyIdiaSilver } from '/episode-one/idia-fits.js?v=leopard-silver-accessories';
import { applyBodysuitHead, createHeadMask } from '/episode-one/idia-bodysuit.js?v=playable-head-finish';

const MODEL_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/idiahumanly.glb';

export const PLAYER_HEIGHT = 11;
export const PLAYER_WALK_LIMIT = 72;
export const IDIA_WALKING_INSTRUCTIONS = 'Walk with the arrow keys ★\u00a0Spacebar to move between the Museum & HQ ★\u00a0Esc to stop.';
const MIN_CAMERA_DISTANCE = 32;
const CAMERA_FOLLOW_RADIUS = 2;
const ENTRANCE_ORBIT_SECONDS = 4;
const ENTRANCE_PAN_SECONDS = 0.9;
const ENTRANCE_PULLBACK_SECONDS = 1.8;
const ENTRANCE_END_RADIUS = 44;
const ENTRANCE_END_ANGLE = Math.PI / 10;
const MAX_CAMERA_TARGET_HEIGHT = PLAYER_HEIGHT * 1.65;
const WALK_SPEED = 6.5;
const HQ_BORDER_Z = 0;
const JUMP_LANDING_DISTANCE = 42;
const CROSSING_FADE_SECONDS = 0.45;
const MUSEUM_SPAWN_CLEARANCE = 36;
const SHOE_CLEARANCE = 0.06;

const movementKeys = new Map([
  ['KeyW', 'forward'], ['ArrowUp', 'forward'],
  ['KeyS', 'backward'], ['ArrowDown', 'backward'],
  ['KeyA', 'left'], ['ArrowLeft', 'left'],
  ['KeyD', 'right'], ['ArrowRight', 'right'],
]);

export function createIdiaPlayer({ THREE, loader, world, camera, controls, groundLevel, silverEnvMap, getLeopardMap, allowed, canMove, status, instructionSlides, onArriveAtHQ, onArriveAtMuseum, onBoundaryContact, crossingFade }) {
  const root = new THREE.Group();
  root.visible = false;
  world.add(root);

  const fillLight = new THREE.PointLight(0xfff6ed, 320, 22, 2);
  fillLight.position.set(0, PLAYER_HEIGHT * 0.7, 8);
  root.add(fillLight);

  const keys = new Set();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const movement = new THREE.Vector3();
  const nextPosition = new THREE.Vector3();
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
  let atHQ = false;
  let touchingBoundary = false;
  let crossingElapsed = null;
  let jumpRequested = false;
  let hasWalked = false;

  function stop() {
    requestId++;
    requested = false;
    keys.clear();
    if (instructionSlides) instructionSlides.hidden = true;
    root.visible = false;
    atHQ = false;
    touchingBoundary = false;
    crossingElapsed = null;
    jumpRequested = false;
    hasWalked = false;
    crossingFade.style.opacity = '0';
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

  async function start() {
    if (requested || !allowed() || !canMove()) return;
    requested = true;
    const id = ++requestId;
    try {
      loadPromise ??= loader.loadAsync(MODEL_URL, ({ loaded, total }) => {
        if (total > 0) loadPercent = Math.min(100, Math.floor(100 * loaded / total));
      }).then(({ scene: model, animations }) => {
        const bounds = new THREE.Box3().setFromObject(model, true);
        const height = bounds.max.y - bounds.min.y;
        if (!Number.isFinite(height) || height <= 0) throw new Error('Playable Idia has invalid model bounds.');
        const visual = new THREE.Group();
        visual.add(model);
        const center = bounds.getCenter(new THREE.Vector3());
        visual.scale.setScalar(PLAYER_HEIGHT / height);
        visual.position.set(-center.x, -bounds.min.y, -center.z).multiplyScalar(visual.scale.x);
        const silver = new THREE.MeshStandardMaterial({ fog: false });
        applyIdiaSilver(silver, silverEnvMap);
        const leopardMap = getLeopardMap()?.clone();
        leopardMap?.repeat.multiplyScalar(1 / 3.15);
        const leopard = leopardMap && new THREE.MeshStandardMaterial({
          map: leopardMap,
          metalness: 0,
          roughness: 0.85,
          fog: false,
        });
        const shoes = [];
        const headBone = /^(?:mixamorig\d*|def|bip01)?headx?$/;
        const shoeName = /^shoes?(?:one|two|three|four|left|right|l|r)?\d*$/i;
        const silverAccessory = /^(?:shoes?(?:one|two|three|four|left|right|l|r)?|glass(?:es)?|ears?(?:rings?|left|right|l|r)?|neck(?:lace)?)(?:\d+)?$/i;
        model.traverse(node => {
          if (!node.isMesh) return;
          for (let part = node; part && part !== model; part = part.parent) {
            const name = part.name.replace(/[\s_.-]/g, '');
            if (silverAccessory.test(name)) {
              if (shoeName.test(name)) shoes.push(node);
              node.material = silver;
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
            return finish;
          };
          node.material = Array.isArray(node.material) ? node.material.map(prepare) : prepare(node.material);
        });
        root.add(visual);

        const mixer = new THREE.AnimationMixer(model);
        const walkClip = animations.find(clip => /walk/i.test(clip.name));
        const idleClip = animations.find(clip => /idle|stand/i.test(clip.name));
        return {
          mixer,
          visual,
          shoes,
          baseVisualY: visual.position.y,
          walk: walkClip ? mixer.clipAction(walkClip) : null,
          idle: idleClip && idleClip !== walkClip ? mixer.clipAction(idleClip) : null,
        };
      }).catch(error => {
        loadPromise = null;
        loadPercent = null;
        throw error;
      });
      character = await loadPromise;
      if (id !== requestId) return;
      if (!allowed()) {
        stop();
        return;
      }

      savedCamera = {
        position: camera.position.clone(),
        target: controls.target.clone(),
      };
      world.worldToLocal(root.position.copy(controls.target));
      root.position.set(THREE.MathUtils.clamp(root.position.x + 8, -32, 32), groundLevel,
        THREE.MathUtils.clamp(root.position.z, -52, HQ_BORDER_Z - MUSEUM_SPAWN_CLEARANCE));
      // Frame the full playable model immediately, even before the first step.
      cameraShift.copy(savedCamera.position).sub(savedCamera.target);
      cameraShift.y = 0;
      if (cameraShift.lengthSq() < 0.001) cameraShift.set(0, 0, 1);
      root.rotation.y = Math.atan2(cameraShift.x, cameraShift.z);
      cameraShift.setLength(MIN_CAMERA_DISTANCE);
      cameraShift.y = PLAYER_HEIGHT * 0.3;
      root.getWorldPosition(controls.target);
      controls.target.y += PLAYER_HEIGHT * 0.55;
      camera.position.copy(controls.target).add(cameraShift);
      root.visible = true;
      controls.update();
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        showWalkingInstructions();
      } else {
        entranceCamera = {
          elapsed: 0,
          angle: root.rotation.y,
          controlsEnabled: controls.enabled,
        };
        controls.enabled = false;
        status.textContent = '';
        updateEntranceCamera(0);
      }
    } catch (error) {
      if (id !== requestId) return;
      stop();
      status.textContent = 'Playable Idia couldn’t load.';
      console.warn('Could not load playable Idia:', error);
    }
  }

  function showWalkingInstructions() {
    status.textContent = '';
    if (instructionSlides) instructionSlides.hidden = false;
  }

  function updateEntranceCamera(delta) {
    const shot = entranceCamera;
    shot.elapsed += delta;
    const orbit = Math.min(1, shot.elapsed / ENTRANCE_ORBIT_SECONDS);
    const panEnd = ENTRANCE_ORBIT_SECONDS + ENTRANCE_PAN_SECONDS;
    const pan = THREE.MathUtils.smoothstep(shot.elapsed, ENTRANCE_ORBIT_SECONDS, panEnd);
    const pullback = THREE.MathUtils.smoothstep(shot.elapsed, panEnd, panEnd + ENTRANCE_PULLBACK_SECONDS);
    const angle = shot.angle + Math.PI * 2 * THREE.MathUtils.smoothstep(orbit, 0, 1)
      + ENTRANCE_END_ANGLE * pullback;
    const orbitHeight = THREE.MathUtils.lerp(0.2, 0.88, orbit) * PLAYER_HEIGHT;
    const height = THREE.MathUtils.lerp(orbitHeight, MAX_CAMERA_TARGET_HEIGHT, pan);
    const orbitRadius = THREE.MathUtils.lerp(MIN_CAMERA_DISTANCE - 4, ENTRANCE_END_RADIUS, pullback);

    root.getWorldPosition(controls.target);
    controls.target.y += height;
    camera.position.copy(controls.target);
    camera.position.x += Math.sin(angle) * orbitRadius;
    camera.position.z += Math.cos(angle) * orbitRadius;
    camera.position.y += PLAYER_HEIGHT * 0.14;
    controls.update();

    if (pullback === 1) {
      controls.enabled = shot.controlsEnabled;
      entranceCamera = null;
      showWalkingInstructions();
    }
  }

  function aimFillLight() {
    root.getWorldPosition(followTarget);
    cameraShift.copy(camera.position).sub(followTarget);
    cameraShift.y = 0;
    followTarget.add(cameraShift.setLength(8));
    followTarget.y += PLAYER_HEIGHT * 0.7;
    fillLight.position.copy(root.worldToLocal(followTarget));
  }

  controls.addEventListener('change', () => {
    if (!root.visible || entranceCamera) return;
    const floorY = root.getWorldPosition(followTarget).y;
    const targetY = THREE.MathUtils.clamp(
      controls.target.y,
      floorY + PLAYER_HEIGHT * 0.2,
      floorY + MAX_CAMERA_TARGET_HEIGHT,
    );
    // Move the camera and target together to keep the current viewing angle.
    camera.position.y += targetY - controls.target.y;
    controls.target.y = targetY;
  });

  instructionSlides?.addEventListener('animationend', event => {
    if (event.target === instructionSlides.lastElementChild) instructionSlides.hidden = true;
  });

  window.addEventListener('keydown', event => {
    if (!requested || !canMove() || event.ctrlKey || event.metaKey || event.altKey ||
        event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (event.repeat) return;
      if (instructionSlides && !instructionSlides.hidden) {
        instructionSlides.hidden = true;
      } else {
        stop();
      }
      return;
    }
    if (!root.visible || (event.code === 'Space' && event.target?.closest?.('.episode-camera-view-focus button'))) return;
    if (entranceCamera) {
      if (event.code === 'Space' || movementKeys.has(event.code)) event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat && crossingElapsed === null) {
        jumpRequested = true;
        crossingElapsed = 0;
      }
      return;
    }
    if (!movementKeys.has(event.code)) return;
    event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  function update(delta) {
    const available = allowed();
    if (!available && (requested || status.textContent)) stop();
    if (!canMove()) keys.clear();
    if (!root.visible || !canMove() || delta <= 0) return;
    if (entranceCamera) {
      const step = Math.min(delta, 0.05);
      character.idle?.play();
      character.mixer.update(step);
      updateEntranceCamera(step);
      aimFillLight();
      return;
    }

    const held = new Set();
    for (const key of keys) held.add(movementKeys.get(key));
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 0.0001) forward.set(0, 0, -1);
    forward.normalize();
    right.set(-forward.z, 0, forward.x);
    movement.copy(forward).multiplyScalar(Number(held.has('forward')) - Number(held.has('backward')));
    movement.addScaledVector(right, Number(held.has('right')) - Number(held.has('left')));
    const step = Math.min(delta, 0.05);
    movement.normalize();
    nextPosition.copy(root.position).addScaledVector(movement, step * WALK_SPEED);
    nextPosition.x = THREE.MathUtils.clamp(nextPosition.x, -PLAYER_WALK_LIMIT, PLAYER_WALK_LIMIT);
    nextPosition.z = THREE.MathUtils.clamp(nextPosition.z, -PLAYER_WALK_LIMIT, PLAYER_WALK_LIMIT);
    movement.subVectors(nextPosition, root.position);
    const distanceTraveled = movement.length();
    if (distanceTraveled > 0) {
      hasWalked = true;
      const targetYaw = Math.atan2(movement.x, movement.z);
      const turn = targetYaw - root.rotation.y;
      root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * step));
      root.position.copy(nextPosition);
      character.idle?.stop();
      character.walk?.setEffectiveTimeScale(distanceTraveled / (step * WALK_SPEED)).play();
    } else {
      character.walk?.stop();
      character.idle?.play();
    }
    const enteringHQ = root.position.z >= HQ_BORDER_Z;
    if (crossingElapsed === null && enteringHQ !== atHQ) crossingElapsed = 0;
    if (crossingElapsed !== null) {
      const previousElapsed = crossingElapsed;
      crossingElapsed += step;
      if (previousElapsed < CROSSING_FADE_SECONDS && crossingElapsed >= CROSSING_FADE_SECONDS) {
        // Swap the scene at full fade while keeping Idia's position and camera framing.
        crossingElapsed = CROSSING_FADE_SECONDS;
        if (jumpRequested || enteringHQ !== atHQ) {
          const previousPosition = root.getWorldPosition(followTarget);
          if (jumpRequested) {
            atHQ = !atHQ;
            root.position.z = HQ_BORDER_Z + (atHQ ? 1 : -1) * JUMP_LANDING_DISTANCE;
            touchingBoundary = false;
          } else {
            atHQ = enteringHQ;
          }
          if (atHQ) onArriveAtHQ(jumpRequested);
          else onArriveAtMuseum(jumpRequested);
          jumpRequested = false;
          root.getWorldPosition(cameraShift).sub(previousPosition);
          camera.position.add(cameraShift);
          controls.target.add(cameraShift);
        }
      }
      const fadeProgress = Math.max(0, 1 - Math.abs(crossingElapsed / CROSSING_FADE_SECONDS - 1));
      crossingFade.style.opacity = String(fadeProgress * fadeProgress * (3 - 2 * fadeProgress));
      if (crossingElapsed >= CROSSING_FADE_SECONDS * 2) crossingElapsed = null;
    }

    const atBoundary = Math.abs(root.position.x) === PLAYER_WALK_LIMIT ||
      Math.abs(root.position.z) === PLAYER_WALK_LIMIT;
    if (atBoundary && !touchingBoundary) onBoundaryContact();
    touchingBoundary = atBoundary;

    character.mixer.update(step);

    const { visual, shoes, baseVisualY } = character;
    // The animated soles can dip below the bounds measured when the model loads.
    let lift = SHOE_CLEARANCE;
    if (shoes.length) {
      const floorY = root.getWorldPosition(followTarget).y;
      root.updateMatrixWorld(true);
      shoeBounds.makeEmpty();
      for (const shoe of shoes) shoeBounds.expandByObject(shoe, true);
      if (!shoeBounds.isEmpty()) {
        const soleAtBaseHeight = shoeBounds.min.y - (visual.position.y - baseVisualY);
        lift = Math.max(SHOE_CLEARANCE, floorY + SHOE_CLEARANCE - soleAtBaseHeight);
      }
    }
    visual.position.y = baseVisualY + lift;

    followTarget.copy(root.position);
    world.localToWorld(followTarget);
    // Track playable Idia across the floor while preserving the current camera height and pitch.
    cameraShift.copy(followTarget).sub(controls.target);
    cameraShift.y = 0;
    cameraShift.setLength(Math.max(0, cameraShift.length() - CAMERA_FOLLOW_RADIUS));
    cameraShift.multiplyScalar(1 - Math.exp(-5 * step));
    controls.target.add(cameraShift);
    camera.position.add(cameraShift);
    cameraShift.copy(camera.position).sub(controls.target);
    const distance = cameraShift.length();
    if (distance > 0 && distance < MIN_CAMERA_DISTANCE) {
      // Move the camera back on its sightline without tilting it toward the floor.
      camera.position.addScaledVector(cameraShift, MIN_CAMERA_DISTANCE / distance - 1);
    }

    aimFillLight();
  }

  return {
    start, stop, update,
    getPaparazziCloseUp(target, position) {
      if (!root.visible) return false;
      root.getWorldPosition(target);
      target.y += PLAYER_HEIGHT * 0.74;
      position.copy(camera.position).sub(target);
      position.y = 0;
      if (position.lengthSq() < 0.001) position.set(0, 0, 1);
      position.setLength(PLAYER_HEIGHT * 0.95).add(target);
      position.y += PLAYER_HEIGHT * 0.1;
      return true;
    },
    get loadPercent() { return loadPercent; },
    get loading() { return requested && !root.visible; },
    get hasWalked() { return hasWalked; },
    get active() { return root.visible; },
    get entranceCameraActive() { return entranceCamera !== null; },
    get presenting() { return entranceCamera !== null || Boolean(instructionSlides && !instructionSlides.hidden); },
    get atHQ() { return atHQ; },
    get visibleModel() { return root.visible ? root : null; },
  };
}
