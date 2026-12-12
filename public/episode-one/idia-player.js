import { finishUnlockedPlayer } from '/episode-one/cast.js?v=player-gold';
import { applyIdiaSilver, applyIdiaFit } from '/episode-one/idia-fits.js?v=q-materials';
import { applyBodysuitHead, createHeadMask } from '/episode-one/idia-bodysuit.js?v=playable-head-finish';

const Q_MODEL_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/idiaqgame.glb';
const MODEL_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/idiahumanly.glb';

export const PLAYER_HEIGHT = 11;
export const PLAYER_WALK_LIMIT = 72;
const MIN_CAMERA_DISTANCE = 32;
const ENTRANCE_ORBIT_SECONDS = 4;
const ENTRANCE_PAN_SECONDS = 0.9;
const ENTRANCE_PULLBACK_SECONDS = 1.8;
const ENTRANCE_END_RADIUS = 44;
const ENTRANCE_END_ANGLE = Math.PI / 10;
const MAX_CAMERA_TARGET_HEIGHT = PLAYER_HEIGHT * 1.65;
const WALK_SPEED = 6.5;
const JUMP_DURATION = 0.65;
const SHOE_CLEARANCE = 0.06;

const movementKeys = new Map([
  ['KeyW', 'forward'], ['ArrowUp', 'forward'],
  ['KeyS', 'backward'], ['ArrowDown', 'backward'],
  ['KeyA', 'left'], ['ArrowLeft', 'left'],
  ['KeyD', 'right'], ['ArrowRight', 'right'],
]);

export function createIdiaPlayer({ THREE, loader, world, camera, controls, groundLevel, silverEnvMap, createMetalEnvMap, applyRimGlow, allowed, canMove, status, onTravel, onHeelStrike, instructionSlides }) {
  const root = new THREE.Group();
  root.visible = false;
  world.add(root);

  const fillLight = new THREE.PointLight(0xfff6ed, 320, 22, 2);
  fillLight.position.set(0, PLAYER_HEIGHT * 0.7, 8);

  const keys = new Set();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const directions = document.getElementById('idia-directions');
  for (const button of directions.querySelectorAll('[data-move]')) {
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      keys.add(button.dataset.move);
    });
    button.addEventListener('lostpointercapture', () => keys.delete(button.dataset.move));
  }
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
  let hasWalked = false;

  let jumpTime = null;
  let untilHeelStrike = 0;

  function resetJump() {
    if (jumpTime === null) return;
    character.visual.position.y = character.baseVisualY + SHOE_CLEARANCE;
    jumpTime = null;
  }

  function stop() {
    untilHeelStrike = 0;
    resetJump();
    requestId++;
    requested = false;
    keys.clear();
    if (instructionSlides) instructionSlides.hidden = true;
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
  let gold;

  function prepare(model, animations, variant) {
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
    if (variant === 'mother' || variant === 'walker') {
      if (!gold) {
        gold = new THREE.MeshStandardMaterial({
          name: 'Gold', color: 0xffaa00, metalness: 1, roughness: 0.25,
          envMap: createMetalEnvMap(), envMapIntensity: 1.2,
        });
        gold.userData.isGolden = true;
        applyRimGlow(gold, 0xcc7700);
      }
      finishUnlockedPlayer(model, variant, gold, applyRimGlow);
    } else {
      const silver = new THREE.MeshStandardMaterial({ fog: false });
      applyIdiaSilver(silver, silverEnvMap);
      const leopardMap = new THREE.TextureLoader().load('/leopard-fur.png');
      leopardMap.colorSpace = THREE.SRGBColorSpace;
      leopardMap.flipY = false;
      leopardMap.wrapS = leopardMap.wrapT = THREE.RepeatWrapping;
      leopardMap.anisotropy = 4;
      if (variant === 'Q') leopardMap.repeat.set(3, 3);
      const leopard = leopardMap && new THREE.MeshStandardMaterial({
        map: leopardMap,
        metalness: 0,
        roughness: 0.85,
        fog: false,
      });
      const headBone = /^(?:mixamorig\d*|def|bip01)?headx?$/;
      const shoeName = /^shoes?(?:one|two|three|four|left|right|l|r)?\d*$/i;
      const silverAccessory = /^(?:shoes?(?:one|two|three|four|left|right|l|r)?|glass(?:es)?|ears?(?:rings?|left|right|l|r)?|neck(?:lace)?)(?:\d+)?$/i;
      model.traverseVisible(node => {
        if (!node.isMesh) return;
        if (variant === 'Q') {
          node.castShadow = node.receiveShadow = true;
          let finish = 'leopard';
          for (let part = node; part && part !== model; part = part.parent) {
            if (/^(shoeone|shoetwo|shoethree|shoefour|earrings|necklace|glasses)$/i.test(part.name)) {
              finish = 'silver';
              if (shoeName.test(part.name)) shoes.push(node);
              break;
            }
          }
          const prepare = material => {
            const copy = material.clone();
            copy.fog = false;
            if (finish === 'silver') applyIdiaSilver(copy, silverEnvMap);
            else applyIdiaFit(THREE, node, copy, leopardMap);
            return copy;
          };
          node.material = Array.isArray(node.material) ? node.material.map(prepare) : prepare(node.material);
          return;
        }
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
    }
    const mixer = new THREE.AnimationMixer(model);
    const walkClip = animations.find(clip => /^walk$/i.test(clip.name.split('|').pop().trim()) || (variant !== 'Q' && /walk/i.test(clip.name)))
      ?? (variant === 'walker' || variant === 'mother' ? animations[0] : null);
    const idleClip = animations.find(clip => /idle|stand|rest/i.test(clip.name));
    return {
      variant,
      height: playerHeight,
      mixer,
      visual,
      shoes,
      baseVisualY: visual.position.y,
      walk: walkClip ? mixer.clipAction(walkClip) : null,
      idle: idleClip && idleClip !== walkClip ? mixer.clipAction(idleClip) : null,
    };
  }

  async function switchPlayer(key) {
    if (!root.visible || entranceCamera) throw new Error('Player is not ready');
    let next = players.get(key);
    if (!next) {
      const files = {
        walker: ['walker.glb', 'walkerwithcowrieanklet.glb'],
        mother: ['mothershipwithrest.glb', 'mothership.glb'],
      }[key];
      const load = file => loader.loadAsync(new URL(file, MODEL_URL).href);
      const asset = await load(files[0]).catch(() => load(files[1]));
      next = prepare(asset.scene, asset.animations, key);
      players.set(key, next);
    }
    untilHeelStrike = 0;
    resetJump();
    character.mixer.stopAllAction();
    root.remove(character.visual);
    if (key === 'original') root.remove(fillLight);
    else if (!fillLight.parent) root.add(fillLight);
    character = next;
    root.add(character.visual);
    character.idle?.play();
    keys.clear();
  }

  async function start(variant) {
    if (requested || !allowed() || !canMove()) return;
    requested = true;
    const id = ++requestId;
    try {
      loadPromise ??= loader.loadAsync(variant === 'Q' ? Q_MODEL_URL : MODEL_URL, ({ loaded, total }) => {
        if (total > 0) loadPercent = Math.min(100, Math.floor(100 * loaded / total));
      }).then(({ scene: model, animations }) => {
        const initial = prepare(model, animations, variant);
        players.set('original', initial);
        root.add(initial.visual);
        return initial;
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
      root.position.set(0, groundLevel, 0);
      // Frame the full playable model immediately, even before the first step.
      cameraShift.copy(savedCamera.position).sub(savedCamera.target);
      cameraShift.y = 0;
      if (cameraShift.lengthSq() < 0.001) cameraShift.set(0, 0, 1);
      root.rotation.y = Math.atan2(cameraShift.x, cameraShift.z);
      cameraShift.setLength(MIN_CAMERA_DISTANCE);
      cameraShift.y = character.height * 0.3;
      root.getWorldPosition(controls.target);
      controls.target.y += character.height * 0.55;
      camera.position.copy(controls.target).add(cameraShift);
      root.visible = true;
      controls.update();
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
  }

  function showWalkingInstructions() {
    if (root.visible && instructionSlides) instructionSlides.hidden = false;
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
    const orbitHeight = THREE.MathUtils.lerp(0.2, 0.88, orbit) * character.height;
    const height = THREE.MathUtils.lerp(orbitHeight, MAX_CAMERA_TARGET_HEIGHT, pan);
    const orbitRadius = THREE.MathUtils.lerp(MIN_CAMERA_DISTANCE - 4, ENTRANCE_END_RADIUS, pullback);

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

  function aimFillLight() {
    if (!fillLight.parent) return;
    root.getWorldPosition(followTarget);
    cameraShift.copy(camera.position).sub(followTarget);
    cameraShift.y = 0;
    followTarget.add(cameraShift.setLength(8));
    followTarget.y += PLAYER_HEIGHT * 0.7;
    fillLight.position.copy(root.worldToLocal(followTarget));
  }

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
    if (!root.visible) return;
    if (entranceCamera) {
      if (movementKeys.has(event.code)) event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      if (event.defaultPrevented || event.target?.closest?.('button, summary, a[href], [role="button"]')) return;
      if (character !== players.get('original')) return;
      event.preventDefault();
      if (!event.repeat && jumpTime === null) jumpTime = 0;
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
      if (character.variant !== 'Q') {
        character.idle?.play();
        character.mixer.update(step);
      }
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
    if (distanceTraveled > 0 && jumpTime === null && character === players.get('original')) {
      untilHeelStrike -= distanceTraveled;
      if (untilHeelStrike <= 0) {
        onHeelStrike?.();
        const stride = character.walk?.getClip().duration || 0.84;
        untilHeelStrike += WALK_SPEED * THREE.MathUtils.clamp(stride / 2, 0.3, 0.55);
      }
    } else {
      untilHeelStrike = 0;
    }
    if (distanceTraveled > 0) {
      onTravel?.(distanceTraveled);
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
    // Keep the movement root and camera grounded throughout the jump.
    if (jumpTime !== null) {
      jumpTime += step;
      const t = Math.min(1, jumpTime / JUMP_DURATION);
      lift += character.height * 0.45 * 4 * t * (1 - t);
      if (t === 1) jumpTime = null;
    }
    visual.position.y = baseVisualY + lift;

    // Follow each step without undoing the viewer’s pan offset.
    cameraShift.copy(movement).applyQuaternion(world.quaternion);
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
    start, stop, update, switchPlayer, showWalkingInstructions,
    get height() { return character?.height ?? PLAYER_HEIGHT; },
    get loadPercent() { return loadPercent; },
    get loading() { return requested && !root.visible; },
    get active() { return root.visible; },
    get hasWalked() { return hasWalked; },
    get entranceCameraActive() { return entranceCamera !== null; },
    get presenting() { return entranceCamera !== null || Boolean(instructionSlides && !instructionSlides.hidden); },
    get visibleModel() { return root.visible ? root : null; },
  };
}
