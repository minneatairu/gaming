import { PUSH, pushShot } from './exit-push.js?v=push-v1';
import { createVenusLounge } from './venus-lounge.js?v=lounge-v2';
import { createVenusReact } from './venus-react.js?v=react-v2';
import { createVenusFuss } from './venus-fuss.js?v=falls-v1';
import { createBangles } from './bangles.js?v=falls-v1';
import { addCapri } from './venus-capri.js?v=falls-v1';
import { VENUS_URL, wakeVenus } from './venus-model.js?v=react-v2';
import { seamlessPrint } from './seamless-print.js?v=baked-v1';
import { createRoofIdleDelay } from './venus-roof-balance.js?v=lounge-v2';
import { createRoofKnock, ROOF_DEPARTURE_DELAY } from './roof-knock.js?v=boarding-response-v1';
import { finishBubbleGum, findGumBone } from './bubble-gum.js?v=society-v1';
import { createArmDrift } from './venus-arm-drift.js?v=falls-v1';
import { createVenusClimb } from './venus-climb.js?v=falls-v1';
import { createVenusFall } from './venus-fall.js?v=falls-v1';
import { createVenusJumpPose } from './venus-jump-pose.js?v=lounge-v2';
import { createPlayerGamepadInput } from './player-gamepad.js?v=controls-v1';
import { actionText } from './input-labels.js?v=controls-v1';
import { createWalkFootsteps } from './walk-footsteps.js?v=vehicle-damage-v1';
import { createVenusProcessionPose } from './venus-procession-pose.js';
import { createVenusSquatPose } from './venus-squat-pose.js?v=no-recline-v1';
import { createVenusVehicleResponse } from './venus-vehicle-response.js?v=hand-room-v1';
import { playerFootprint } from './character-contacts.js';
import { createVenusHeadTracker, resolveHeadNeckBones, clipTargetsBoneRotation } from './venus-head-tracking.js?v=home-leopard-v1';
import {
  createIdiaMetalGlints,
  jewelryMeshes,
  partitionJewelryMeshes,
  getSocietyMemberGlintProfile,
  buildJewelryGlintSlots,
  getSharedStarGlintLengthTextures,
  shoeMeshes,
  legFootFocusFactor,
} from '/episode-one/idia-metal-glints.js?v=bliss-v1';
import { finishUnlockedPlayer } from '/episode-one/cast.js?v=chameleon-cupid-color-v1';
import { applyIdiaSilver, applyIdiaFit } from '/episode-one/idia-fits.js?v=soft-shadows-v1';
import { applyBodysuitHead, createHeadMask } from '/episode-one/idia-bodysuit.js?v=playable-head-finish';

export const Q_MODEL_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/quaddd.glb';
import { MODEL_URL } from './venus-source.js';
export { MODEL_URL };

import { PLAYER_HEIGHT } from './architecture-scale.js';
export { PLAYER_HEIGHT } from './architecture-scale.js';
const WALK_SPEED = 2.4; // metres per second
export const QUADRUPED_HEIGHT_SCALE = 1.85;
const MIN_CAMERA_DISTANCE = 32;
const ENTRANCE_ENTRY_SECONDS = 0.75;
const ENTRANCE_TOTAL_SECONDS = 5.2;

const SHOE_CLEARANCE = 0.015;
const GUM_ZOOM_DELAY = 120;
const GUM_POP_PEAK = 0.2;
const LEVITATION_BASE_HEIGHT = 2.75;
const LEVITATION_BOB_AMP = 0.38;
const LEVITATION_BOB_SECONDARY = 0.14;
const LEVITATION_SPIN_SPEED = 0.85;

const movementKeys = new Map([
  ['ShiftLeft', 'shift'], ['ShiftRight', 'shift'],
  ['KeyW', 'forward'], ['ArrowUp', 'forward'],
  ['KeyS', 'backward'], ['ArrowDown', 'backward'],
  ['KeyA', 'left'], ['ArrowLeft', 'left'],
  ['KeyD', 'right'], ['ArrowRight', 'right'],
]);

export function createIdiaPlayer({ THREE, loader, loadSharedAsset = null, world, camera, controls, groundLevel, silverEnvMap, createMetalEnvMap, applyRimGlow, applyCastFill, cupidColor, reducedMotion = () => false, allowed, canMove, ownsCamera = () => true, street, roofCargoHeight, jumpBoost, isEncircled = () => false, getThreatContext = null, getAmbientTargets, getNotice, getMirror, contacts, onRelocate, status, onTravel, onHeelStrike, onRoofKnock, onBodyFall, onBump, onLegSwing, onGumSound, onGameplayAction, onInputDevice, getInputDevice = () => 'keyboard', invertLook = () => false, onTutorialSkip, style, visuals = () => true }) {
  const root = new THREE.Group();
  root.visible = false;
  world.add(root);
  const headTracker = createVenusHeadTracker({ THREE });


  const keys = new Set();
  const motion = street.createPlayer(roofCargoHeight, jumpBoost);
  const pollGamepad = createPlayerGamepadInput();
  let cameraTravel = 0;
  const lookDistance = (a, b) => Math.hypot(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)), b.pitch - a.pitch);
  function dragCamera(dx, dy) {
    const before = motion.lookAngles;
    motion.drag(dx, invertLook() ? -dy : dy);
    cameraTravel += lookDistance(before, motion.lookAngles);
  }
  const canvas = controls.domElement;
  const directions = document.getElementById('idia-directions');
  const initialFov = camera.fov;
  let jumpRequested = false;
  let keyboardJump = false;
  let mantleRequested = false;
  let climbKey = false; // Held in the air, it catches the first edge or pole in reach.
  const mantlePrompt = 'G · Climb onto roof';
  const polePrompt = 'G · Climb pole';
  const ledgePrompt = 'G · Climb ledge';
  const poleActivePrompt = 'W/S · Climb pole · A/D · Turn · Space · Jump off · G · Drop';
  const hangPrompt = 'W · Pull up · A/D · Move along · S · Drop · Space · Leap';
  const descentPrompt = 'G · Climb down';
  const roofKnock = createRoofKnock();
  let legSwingClock = 0;
  const roofIdle = createRoofIdleDelay();
  let seatRequested = false;
  // Touch controls: a thumbstick for walking, with Run staying on until it is tapped again.
  const stick = document.getElementById('idia-stick');
  const stickHeld = new Set();
  let stickPointer = null, runLocked = false;
  const climbButton = directions.querySelector?.('[data-player-hold="climb"]') ?? null;
  const sitButton = directions.querySelector?.('[data-player-action="sit"]') ?? null;
  let shownHint = '';
  let chairSeat = null, standingFromChair = null;
  const chairPrompt = 'X · Sit in chair';
  const standPrompt = 'X · Stand up';
  let approachingSeat = false;
  let seatSearchDelay = 0;
  let platformSeatCheck = 0, platformSeatNear = false;
  let bubblePeak = 0, gumClipTime = 0, gumPopped = false;
  const idleBubble = createIdleBubbleVariation();
  let gumIdleTime = 0, gumZoomBlend = 0;
  let levitationBlend = 0, levitationTime = 0, levitationOffset = 0, levitationSpin = 0;
  const gumFocus = new THREE.Vector3();
  const gumCameraPos = new THREE.Vector3();
  const followPos = new THREE.Vector3();
  const glintProbe = new THREE.Vector3();
  const shoeGlintProbe = new THREE.Vector3();
  let drag = null;
  let placement = null;

  function resetGumZoom() {
    gumIdleTime = 0;
    gumZoomBlend = 0;
  }

  function resetLevitation() {
    levitationBlend = 0;
    levitationTime = 0;
    levitationOffset = 0;
    levitationSpin = 0;
    character?.motionVisual.position.set(0, 0, 0);
    character?.motionVisual.rotation.set(0, 0, 0);
  }

  function clearInput(preserveGumAudio = false) {
    idleBubble.restore();
    climbKey = false;
    motion.clearMomentum();
    motion.flick?.(0, 0);
    cameraTravel = 0;
    pollGamepad(false);
    if (!preserveGumAudio) {
      onGumSound?.(null);
      gumPopped = false;
      bubblePeak = 0;
      gumClipTime = 0;
    }
    gumIdleTime = 0;
    keys.clear();
    releaseStick();
    jumpRequested = false;
    keyboardJump = false;
    mantleRequested = false;
    seatRequested = false;
    roofKnock.cancel();
    roofIdle.update(0, null, false);
    approachingSeat = false;
    seatSearchDelay = 0;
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
  function releaseStick() {
    stickPointer = null;
    stickHeld.clear();
    stick?.style.removeProperty('--stick-x');
    stick?.style.removeProperty('--stick-y');
  }
  function pushStick(event) {
    const box = stick.getBoundingClientRect(), reach = box.width / 2;
    let x = (event.clientX - box.left) / reach - 1, y = (event.clientY - box.top) / reach - 1;
    const push = Math.hypot(x, y);
    if (push > 1) { x /= push; y /= push; }
    stick.style.setProperty('--stick-x', x.toFixed(3));
    stick.style.setProperty('--stick-y', y.toFixed(3));
    stickHeld.clear();
    for (const direction of stickDirections(x, y)) stickHeld.add(direction);
    gumIdleTime = 0;
  }
  stick?.addEventListener('pointerdown', event => {
    if (!playing() || stickPointer !== null) return;
    event.preventDefault();
    stick.setPointerCapture(event.pointerId);
    stickPointer = event.pointerId;
    pushStick(event);
  });
  stick?.addEventListener('pointermove', event => { if (event.pointerId === stickPointer) pushStick(event); });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick?.addEventListener(name, event => { if (event.pointerId === stickPointer) releaseStick(); });
  }
  climbButton?.addEventListener('pointerdown', event => {
    if (!playing() || character?.variant !== 'B') return;
    event.preventDefault();
    climbButton.setPointerCapture(event.pointerId);
    mantleRequested = climbKey = true;
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    climbButton?.addEventListener(name, () => { climbKey = false; });
  }
  /** Sit, stand, or knock for the driver. False when there is nothing here to sit on. */
  function requestSeat() {
    if (!character?.jumpPose || !(motion.player.ride || motion.player.stallRoof || motion.player.platform || chairSeat ||
        (!motion.airborne && street.nearbyChair?.(motion.player.x, motion.player.z)))) return false;
    const vehicle = motion.player.ride;
    if (vehicle && street.canSignalDriver(vehicle) && character.jumpPose.seated &&
        motion.sittingEdge?.handSupports && !motion.sittingEdge?.feet) {
      if (roofKnock.press(vehicle, performance.now())) street.signalVehicleDeparture(vehicle, ROOF_DEPARTURE_DELAY);
    } else { roofKnock.cancel(); seatRequested = true; }
    return true;
  }
  for (const button of document.querySelectorAll('[data-player-action]')) {
    button.addEventListener('click', () => {
      if (!root.visible || entranceCamera) return;
      gumIdleTime = 0;
      switch (button.dataset.playerAction) {
        case 'view': toggleView(); break;
        case 'center': motion.recenter(); break;
        case 'jump': if (playing()) jumpRequested = true; break;
        case 'sit': if (playing()) requestSeat(); break;
        case 'run':
          runLocked = !runLocked;
          button.setAttribute('aria-pressed', String(runLocked));
          break;
        default: selectPlacement(placement === button.dataset.playerAction ? null : button.dataset.playerAction);
      }
    });
  }
  const cameraZoom = bindCameraZoom(canvas, playing, motion, () => { gumIdleTime = 0; });
  canvas.addEventListener('pointerdown', event => {
    // Two fingers zoom. One turns the view, even while another is on the thumbstick.
    const touch = event.pointerType === 'touch';
    if (touch && cameraZoom.fingers > 1) { drag = null; return; }
    // Either button turns the view; only the left one also picks things.
    if (!playing() || (!touch && !event.isPrimary) || (event.button !== 0 && event.button !== 2)) return;
    motion.flick?.(0, 0);
    gumIdleTime = 0;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, speedX: 0, speedY: 0 };
  });
  canvas.addEventListener('pointermove', event => {
    if (!playing() || drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 2) gumIdleTime = 0;
    dragCamera(dx * controls.rotateSpeed, dy * controls.rotateSpeed);
    const elapsed = Math.max(1, event.timeStamp - drag.at) / 1000, share = 1 - Math.exp(-elapsed / 0.03);
    drag.speedX += (dx / elapsed - drag.speedX) * share;
    drag.speedY += (dy / elapsed - drag.speedY) * share;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.at = event.timeStamp;
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (drag?.id !== event.pointerId) return;
    // Released on the move, it glides a little; held still first, it stays where it was put.
    if (playing() && !reducedMotion() && event.timeStamp - drag.at < 60) {
      const speed = Math.hypot(drag.speedX, drag.speedY), ease = .5 * controls.rotateSpeed * Math.min(1, 2200 / (speed || 1));
      motion.flick?.(drag.speedX * ease, drag.speedY * (invertLook() ? -ease : ease));
    }
    drag = null;
  });
  canvas.addEventListener('contextmenu', event => { if (playing()) event.preventDefault(); });
  const followTarget = new THREE.Vector3();
  const cameraShift = new THREE.Vector3();
  const entranceRootPos = new THREE.Vector3();
  const entranceOrbitPos = new THREE.Vector3();
  const entranceOrbitTarget = new THREE.Vector3();
  const shoeBounds = new THREE.Box3();
  let loadPromise;
  let loadPercent = null;
  let requested = false;
  let requestId = 0;
  let character;
  function syncMotionHeight() {
    const scaledHeight = (character?.height ?? PLAYER_HEIGHT) / street.scale;
    motion.setActorHeight?.(scaledHeight);
    return scaledHeight;
  }
  syncMotionHeight();
  let savedCamera;
  let entranceCamera = null;
  let hasWalked = false;


  const vehicleResponses = new WeakMap();
  function getVehicleResponse(target = character) {
    if (!target || target.variant !== 'B') return null;
    let response = vehicleResponses.get(target);
    if (!response) {
      response = createVenusVehicleResponse(THREE, root, target);
      vehicleResponses.set(target, response);
    }
    return response;
  }
  const squatPoses = new WeakMap();
  function getSquatPose(target = character) {
    if (!target || target.variant === 'walker' || target.variant === 'mother') return null;
    let pose = squatPoses.get(target);
    if (!pose) {
      pose = createVenusSquatPose(THREE, root, target);
      squatPoses.set(target, pose);
    }
    return pose;
  }
  function resetSquatPose(target = character) {
    squatPoses.get(target)?.reset();
  }

  const footWorldPoint = new THREE.Vector3();
  const cachedFootBones = new WeakMap();
  function getCharacterFootBones(target) {
    if (!target?.motionVisual) return [];
    let bones = cachedFootBones.get(target);
    if (!bones) {
      bones = [];
      target.motionVisual.traverse(node => {
        const name = (node.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (node.isBone && /^(?:mixamorig\d*|def|bip01)?(?:leftfoot|rightfoot|foot[lr]|[lr]foot)$/.test(name)) {
          bones.push(node);
        }
      });
      cachedFootBones.set(target, bones);
    }
    return bones;
  }

  let rideLift = 0, ridingFor = 0;
  function emitFootstepAudio(action = 'walk', overrides = {}) {
    const isQuad = character?.variant === 'Q';
    const material = overrides.material ?? motion.surfaceMaterial?.(isQuad) ?? 'ground';
    const pressure = overrides.pressure ?? (
      action === 'run' ? 0.82
        : action === 'land' ? 0.90
        : action === 'jump' ? 0.56
        : action === 'descend' ? 0.60
        : action === 'ascend' ? 0.52
        : 0.50
    );
    onHeelStrike?.({
      material,
      action,
      pressure,
      twoFoot: Boolean(overrides.twoFoot),
      variant: character?.variant || 'B',
    });
    if (character?.variant === 'B' && ['walk', 'land'].includes(action)) {
      const feet = overrides.foot
        ? [overrides.foot]
        : (action === 'land' ? getCharacterFootBones(character) : []);
      const facing = Number.isFinite(motion.player?.a) ? motion.player.a : 0;
      const dirX = Math.sin(facing);
      const dirZ = Math.cos(facing);
      for (const foot of feet.length ? feet : [null]) {
        const point = foot?.getWorldPosition?.(footWorldPoint);
        const boneName = (foot?.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const side = /right|footr|rfoot/.test(boneName) ? 'R' : /left|footl|lfoot/.test(boneName) ? 'L' : null;
        street.damageVehicleAtContact?.({
          x: point ? point.x / street.scale : motion.player.x,
          z: point ? street.entranceZ - point.z / street.scale : motion.player.z,
          action,
          impactVelocity: overrides.impactVelocity ?? 0,
          dirX,
          dirZ,
          side,
        });
      }
    }
  }

  const footsteps = new WeakMap();
  function emitWalkFootsteps(previousTime, delta, enabled, walkAction = character.walk) {
    let emit = footsteps.get(character);
    if (!emit) {
      emit = createWalkFootsteps(THREE, character.motionVisual, character.mixer, (foot) => {
        const p = motion.player;
        const walkPressure = p.reverse ? 0.40 : p.running ? 0.72 : 0.48;
        emitFootstepAudio('walk', { pressure: walkPressure, foot });
      });
      footsteps.set(character, emit);
    }
    emit(walkAction, previousTime, delta, enabled);
  }

  let glints;
  let shoeGlints;
  function clearGlints() {
    glints?.dispose();
    glints = undefined;
    shoeGlints?.dispose();
    shoeGlints = undefined;
  }

  function updateGlints(step) {
    if (!visuals() || reducedMotion()) {
      clearGlints();
      return;
    }
    const flareVisible = (from, point) => (
      street.inspectionViewClear ? street.inspectionViewClear(from, point, motion.player.ride) : true
    );
    if (character.variant === 'B') {
      if (glints === undefined) {
        const jewelry = partitionJewelryMeshes(character);
        const meshes = jewelry.all.length ? jewelry.all : jewelryMeshes(character);
        const profile = getSocietyMemberGlintProfile('society-venus');
        const slots = jewelry.all.length ? buildJewelryGlintSlots(jewelry, profile, { includeMultipliers: true }) : null;
        // Her bangles flare like the rest: one on each arm, and a second when the light is strong.
        if (slots && character.bangles?.mesh.visible) character.bangles.flares.forEach((arm, i) => {
          const spot = { kind: 'bangles', zone: 'any', meshes: [arm], depthTest: true, cameraOffset: 0.2 };
          slots.push({ ...spot, tier: 'hero', activateAt: 0 }, { ...spot, tier: 'multiply', activateAt: 1.3 + i * 0.2, cooldownScale: 0.84 });
        });
        const lengthTextures = getSharedStarGlintLengthTextures(THREE);
        glints = meshes.length ? createIdiaMetalGlints({
          THREE,
          root,
          meshes,
          slots,
          count: slots ? slots.length : 6,
          renderOrder: 6,
          depthTest: true,
          cameraOffset: 0.34,
          isPointVisible: flareVisible,
          selfOcclusion: true,
          preserveRayWidth: Boolean(lengthTextures),
          textures: lengthTextures,
          minSize: PLAYER_HEIGHT * (profile.minSizeRatio + profile.sizeVariationRatio * 0.45),
          sizeVariation: PLAYER_HEIGHT * profile.sizeVariationRatio,
          burstIntervalMin: profile.burstIntervalMin,
          burstIntervalMax: profile.burstIntervalMax,
          burstMin: profile.burstMin,
          burstMax: profile.burstMax,
          wakeCount: profile.wakeCount,
          wakeStagger: profile.wakeStagger,
          cooldownMin: profile.cooldownMin,
          cooldownMax: profile.cooldownMax,
          durationMin: profile.durationMin,
          durationMax: profile.durationMax,
          rotationBase: profile.rotationBase,
          rotationSpread: profile.rotationSpread,
          spinRate: profile.spinRate,
          sizePulse: profile.sizePulse,
        }) : null;
      }
      const light = street.lightAt?.(facePosition(glintProbe));
      character.bangles?.facing(camera.position);
      glints?.update(step, light ? light.intensity : 1, light, camera, light);
    } else if (glints) {
      glints.dispose();
      glints = undefined;
    }

    if (shoeGlints === undefined) {
      const meshes = shoeMeshes(character);
      const h = character.height || PLAYER_HEIGHT;
      const lengthTextures = getSharedStarGlintLengthTextures(THREE);
      const leftShoePool = meshes.length >= 2 ? [meshes[0]] : meshes;
      const rightShoePool = meshes.length >= 2 ? [meshes[1]] : meshes;
      const shoeSlots = meshes.length ? [
        { kind: 'shoes', meshes: leftShoePool, zone: meshes.length >= 2 ? 'lower' : 'left-lower', depthTest: true, cameraOffset: 0.26, burstPriority: true, tier: 'hero', activateAt: 0 },
        { kind: 'shoes', meshes: rightShoePool, zone: meshes.length >= 2 ? 'lower' : 'right-lower', depthTest: true, cameraOffset: 0.26, burstPriority: true, tier: 'hero', activateAt: 0 },
        { kind: 'shoes', meshes: leftShoePool, zone: meshes.length >= 2 ? 'upper' : 'left-upper', depthTest: true, cameraOffset: 0.26, tier: 'hero', activateAt: 0 },
        { kind: 'shoes', meshes: rightShoePool, zone: meshes.length >= 2 ? 'upper' : 'right-upper', depthTest: true, cameraOffset: 0.26, tier: 'hero', activateAt: 0 },
        { kind: 'shoes', meshes, zone: 'any', depthTest: true, cameraOffset: 0.26, tier: 'hero', activateAt: 0 },
        { kind: 'shoes', meshes: leftShoePool, zone: 'any', depthTest: true, cameraOffset: 0.26, tier: 'multiply', activateAt: 1.22, cooldownScale: 0.84 },
        { kind: 'shoes', meshes: rightShoePool, zone: 'any', depthTest: true, cameraOffset: 0.26, tier: 'multiply', activateAt: 1.44, cooldownScale: 0.80 },
        { kind: 'shoes', meshes, zone: 'lower', depthTest: true, cameraOffset: 0.26, tier: 'multiply', activateAt: 1.68, cooldownScale: 0.76 },
      ] : null;
      shoeGlints = meshes.length ? createIdiaMetalGlints({
        THREE, root, meshes, slots: shoeSlots, count: shoeSlots ? shoeSlots.length : 5, renderOrder: 6,
        depthTest: true, cameraOffset: 0.26, isPointVisible: flareVisible,
        preserveRayWidth: Boolean(lengthTextures), textures: lengthTextures,
        minSize: h * 0.88, sizeVariation: h * 0.36,
        burstIntervalMin: 2.2, burstIntervalMax: 5.0,
        burstMin: 2, burstMax: 4,
        wakeCount: 3, wakeStagger: 0.12,
        cooldownMin: 0.85, cooldownMax: 2.6,
        durationMin: 0.68, durationMax: 1.38,
        spinRate: 0.16,
      }) : null;
    }
    if (shoeGlints) {
      const focus = legFootFocusFactor({
        camera,
        target: controls?.target,
        footPosition: root.position,
        characterHeight: character.height || PLAYER_HEIGHT,
      });
      shoeGlintProbe.set(root.position.x, root.position.y + 0.8, root.position.z);
      const footLight = street.lightAt?.(shoeGlintProbe);
      const baseGleam = footLight ? footLight.intensity : 0.92;
      const gleam = Math.min(1.45, Math.max(0.28, baseGleam * (1 + focus * 0.25)));
      const tint = footLight && footLight.intensity > 0.05 ? footLight : null;
      // The sparkle belongs to her metal sandals, not to whatever she wears in their place.
      const worn = !character.shoes?.length || character.shoes.some(shoe => shoe.visible);
      shoeGlints.update(step, worn ? gleam : 0, tint, camera, footLight);
    }
  }

  function stop() {
    chairSeat = standingFromChair = null;
    clearGlints();
    clearInput();
    resetGumZoom();
    resetLevitation();
    resetSquatPose();
    getVehicleResponse()?.reset();
    headTracker.reset({ immediate: true });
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
  const prepare = createPlayerPreparer({ THREE, silverEnvMap, createMetalEnvMap, applyRimGlow, applyCastFill, cupidColor, playerRoot: root, reducedMotion });

  function loadFormAsset(key, onProgress) {
    if (loadSharedAsset && key === 'Q') {
      return loadSharedAsset(key, onProgress);
    }
    return loadPlayerAsset(loader, key);
  }

  const pendingPlayers = new Map();
  function preparePlayer(key) {
    if (players.has(key)) return Promise.resolve(players.get(key));
    if (!pendingPlayers.has(key)) {
      pendingPlayers.set(key, loadFormAsset(key).then(asset => {
        const prepared = prepare(asset.scene, asset.animations, key);
        players.set(key, prepared);
        return prepared;
      }).finally(() => pendingPlayers.delete(key)));
    }
    return pendingPlayers.get(key);
  }

  async function switchPlayer(key, signal) {
    chairSeat = standingFromChair = null;
    if (!root.visible || entranceCamera) throw new Error('Player is not ready');
    if (character.variant === key) return;
    const next = await preparePlayer(key);
    if (signal?.aborted) return;
    clearInput();
    resetGumZoom();
    resetLevitation();
    resetSquatPose();
    getVehicleResponse()?.reset();
    headTracker.reset({ immediate: true });
    character.mixer.stopAllAction();
    clearGlints();
    root.remove(character.motionVisual);
    character = next;
    syncMotionHeight();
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
      const initialLoad = () => {
        const onProgress = ({ loaded, total } = {}) => {
          if (total > 0) loadPercent = Math.min(100, Math.floor(100 * loaded / total));
        };
        if (loadSharedAsset && variant === 'Q') {
          return loadSharedAsset(variant, onProgress);
        }
        return loader.loadAsync(variant === 'Q' ? Q_MODEL_URL : VENUS_URL, onProgress);
      };
      loadPromise ??= initialLoad().then(({ scene: model, animations }) => {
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
      syncMotionHeight();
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
          started: false,
          startPos: null,
          startTarget: null,
          startFov: camera.fov,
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

  function completeEntranceCamera() {
    if (!entranceCamera) return false;
    entranceCamera = null;
    enableWalkingControls();
    return true;
  }


  function updateEntranceCamera(delta) {
    const shot = entranceCamera;
    const endPose = getGameplayCameraPose();
    root.getWorldPosition(entranceRootPos);
    const endAngle = Math.atan2(
      endPose.position.x - entranceRootPos.x,
      endPose.position.z - entranceRootPos.z,
    );
    const endHorizontalRadius = Math.hypot(
      endPose.position.x - entranceRootPos.x,
      endPose.position.z - entranceRootPos.z,
    );
    const endTargetOffsetY = endPose.target.y - entranceRootPos.y;
    const endCamOffsetY = endPose.position.y - entranceRootPos.y;

    if (!shot.started) {
      shot.angle = endAngle;
      if (delta > 0) {
        shot.started = true;
        shot.startPos = camera.position.clone();
        shot.startTarget = controls.target.clone();
        shot.startFov = camera.fov;
      }
    }

    shot.elapsed += reducedMotion() ? ENTRANCE_TOTAL_SECONDS : delta;
    const progress = THREE.MathUtils.smoothstep(shot.elapsed, 0, ENTRANCE_TOTAL_SECONDS);
    const angle = shot.angle + Math.PI * 2 * progress;

    const closeRadius = Math.min(MIN_CAMERA_DISTANCE - 4, endHorizontalRadius);
    const orbitRadius = THREE.MathUtils.lerp(closeRadius, endHorizontalRadius, progress);
    const targetY = THREE.MathUtils.lerp(character.height * 0.35, endTargetOffsetY, progress);
    const startElevation = Math.atan2(character.height * 0.22, Math.max(1, closeRadius));
    const endElevation = Math.atan2(endCamOffsetY - endTargetOffsetY, Math.max(1, endHorizontalRadius));
    const elevation = THREE.MathUtils.lerp(startElevation, endElevation, progress);
    const camY = targetY + Math.tan(elevation) * orbitRadius;

    entranceOrbitTarget.set(
      THREE.MathUtils.lerp(entranceRootPos.x, endPose.target.x, progress),
      entranceRootPos.y + targetY,
      THREE.MathUtils.lerp(entranceRootPos.z, endPose.target.z, progress),
    );
    entranceOrbitPos.set(
      entranceRootPos.x + Math.sin(angle) * orbitRadius,
      entranceRootPos.y + camY,
      entranceRootPos.z + Math.cos(angle) * orbitRadius,
    );

    if (progress < 1) {
      const clearance = street.cinematicCamera?.(entranceOrbitTarget, entranceOrbitPos);
      if (typeof clearance === 'number' && clearance < 0.99) {
        const release = THREE.MathUtils.smoothstep(progress, 0.75, 1);
        const pull = THREE.MathUtils.lerp(Math.max(0.35, clearance), 1, release);
        entranceOrbitPos.lerpVectors(entranceOrbitTarget, entranceOrbitPos, pull);
      }
    }

    const entry = shot.startPos
      ? THREE.MathUtils.smoothstep(shot.elapsed, 0, ENTRANCE_ENTRY_SECONDS)
      : 1;
    if (entry < 1 && shot.startPos && shot.startTarget) {
      camera.position.lerpVectors(shot.startPos, entranceOrbitPos, entry);
      controls.target.lerpVectors(shot.startTarget, entranceOrbitTarget, entry);
    } else {
      camera.position.copy(entranceOrbitPos);
      controls.target.copy(entranceOrbitTarget);
    }

    const targetFov = THREE.MathUtils.lerp(shot.startFov ?? endPose.fov, endPose.fov, entry);
    if (Math.abs(camera.fov - targetFov) > 1e-4) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();

    if (progress === 1) {
      camera.position.copy(endPose.position);
      controls.target.copy(endPose.target);
      if (camera.fov !== endPose.fov) {
        camera.fov = endPose.fov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(controls.target);
      camera.updateMatrixWorld();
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
    gumIdleTime = 0;
    if (event.code === 'KeyV' || event.code === 'KeyR') {
      if (event.defaultPrevented) return;
      event.preventDefault();
      if (!event.repeat) {
        if (event.code === 'KeyV') toggleView();
        else motion.recenter();
      }
      return;
    }
    const focusedHud = event.target?.closest?.('button, summary, a[href], [role="button"]');
    const strayHudButton = Boolean(
      focusedHud && !focusedHud.closest?.('dialog, #world-interaction-prompt, #street-read-prompt, #idia-directions'),
    );
    if (event.code === 'KeyG' && character?.variant === 'B' && !event.defaultPrevented) {
      event.preventDefault();
      if (!event.repeat) mantleRequested = climbKey = true;
      return;
    }
    if (event.code === 'KeyX' && !event.defaultPrevented && !event.repeat && requestSeat()) {
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      if (event.defaultPrevented) return;
      if (focusedHud && !strayHudButton) return;
      if (strayHudButton) focusedHud.blur?.();
      event.preventDefault();
      if (!event.repeat) { jumpRequested = true; keyboardJump = true; }
      return;
    }
    if (event.defaultPrevented || !movementKeys.has(event.code)) return;
    if (strayHudButton) focusedHud.blur?.();
    event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener('keyup', event => { keys.delete(event.code); if (event.code === 'KeyG') climbKey = false; });
  window.addEventListener('blur', clearInput);

  function constrainStep(p, x, z, angle, foot, blocked) {
    contacts.movePlayer(character, p, x, z, angle, foot, blocked);
  }

  function update(delta) {
    idleBubble.restore();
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
    for (const direction of stickHeld) held.add(direction);
    if (runLocked && stickHeld.size) held.add('shift');
    const step = Math.min(delta, 0.1);
    const pad = pollGamepad(true);
    for (const action of pad.held) held.add(action);
    if (pad.active) { onInputDevice?.('gamepad'); gumIdleTime = 0; }
    if (pad.skipTutorial) onTutorialSkip?.();
    if (pad.jumped) jumpRequested = true;
    if (pad.viewSwitched) toggleView();
    if (pad.recentered) motion.recenter();
    if (pad.sat) requestSeat();
    if (pad.zoom) motion.zoom(pad.zoom * step * 1200);
    if (pad.climbed && character.variant === 'B') mantleRequested = true;
    if ((climbKey || pad.climbHeld) && character.variant === 'B') held.add('climb');
    if (pad.lookX || pad.lookY) dragCamera(pad.lookX * 183 * step, pad.lookY * 150 * step);
    if (placement) {
      const spawn = street.spawn(placement);
      motion.reset(spawn.x, spawn.z);
      status.textContent = "";
      onRelocate();
      selectPlacement(null);
      clearInput();
      held.clear();
    }
    character.fuss?.restore();
    character.react?.restore();
    character.lounge?.restore();
    getVehicleResponse()?.restore();
    headTracker.restorePose();
    character.climb?.restore();
    character.fall?.restore();
    character.jumpPose?.restore();
    motion.gentleFalls = reducedMotion() || character.variant !== 'B' || !character.fall;
    const danger = getThreatContext?.();
    motion.mishaps = Boolean(danger?.enabled) && !danger.encircled && !danger.harassing && !entranceCamera && levitationBlend < .01;
    if (motion.fallen) seatRequested = false;
    advancePush(step);
    // She has no say until she lands.
    const pushedOut = Boolean(pushed && pushed.time < PUSH.land);
    if (pushedOut) jumpRequested = keyboardJump = mantleRequested = seatRequested = false;
    else if (pushed && held.size) pushed.time += step; // Then any key brings the player's view back sooner.
    // At home she is a leopard, which only walks.
    if (motion.cameraStaged) { jumpRequested = keyboardJump = mantleRequested = seatRequested = false; held.delete('shift'); held.delete('climb'); }
    const { player } = motion;
    const wasRiding = !!player.ride;
    const wasOnStallRoof = !!player.stallRoof;
    const roofBeforeStep = player.ride || player.stallRoof || (!chairSeat && !standingFromChair && player.platform);
    const steering = ['forward', 'backward', 'left', 'right'].some(key => held.has(key));
    const risingToWalk = Boolean(roofBeforeStep && steering && character.jumpPose?.seated && !jumpRequested);
    const preSquatPose = getSquatPose();
    // Hold horizontal roof locomotion briefly during the initial push-off from a roof-edge seat
    // or deep squat so Venus plants her feet and shifts weight before stepping forward.
    const seatPushHold = Boolean(roofBeforeStep && character.jumpPose?.seated &&
      (character.jumpPose.seatedBlend ?? 0) > .26 && !jumpRequested && !mantleRequested &&
      (risingToWalk || !character.jumpPose.seatSelected));
    const squatPushHold = Boolean(roofBeforeStep && preSquatPose && steering && !jumpRequested && !mantleRequested &&
      preSquatPose.blend > .55);
    const stepHeld = seatPushHold || squatPushHold || pushedOut ? new Set() : held;
    const chairWasOccupied = Boolean(chairSeat);
    const leavingChair = chairWasOccupied && (steering || jumpRequested || mantleRequested || seatRequested || isEncircled());
    if (leavingChair) standingFromChair = chairSeat;
    if (jumpRequested || mantleRequested || player.ride || player.stallRoof || motion.airborne || motion.climbing) standingFromChair = null;
    if (leavingChair || player.ride || player.stallRoof || motion.airborne || motion.climbing) chairSeat = null;
    const previousFootHeight = motion.footHeight();
    let distance = 0, landed = false, hopped = false, doubleHopped = false, impactVelocity = 0, surfaceRelativeSpeed = 0;
    let landingStyle = null, landingMode = null, landingLead = 0, momentum = null;
    let landedSurface = null, takeoffSurface = null, takeoffSpeed = 0;
    let fall = null, contact = null;
    let climbStep = null, climbLanded = false, climbDescending = false;
    const count = Math.ceil(step / 0.025);
    for (let i = 0; i < count; i++) {
      const result = motion.step(step / count, stepHeld, jumpRequested, character.height / street.scale, constrainStep, character.variant === 'Q', keyboardJump, mantleRequested);
      jumpRequested = false;
      keyboardJump = false;
      mantleRequested = false;
      distance += result.distance;
      if (result.landed) {
        impactVelocity = Math.max(impactVelocity, result.impactVelocity || 0);
        surfaceRelativeSpeed = result.surfaceRelativeSpeed || 0;
        momentum = result.momentum ?? momentum;
        landingStyle = result.landingStyle || landingStyle;
        landingMode = result.landingMode || landingMode;
        landingLead = result.landingLead ?? landingLead;
        landedSurface = result.surface || landedSurface;
        climbLanded ||= Boolean(result.climbLanded);
        climbDescending ||= Boolean(result.climbDescending);
      }
      if (result.jumped && !result.doubleHop && result.takeoffSurface) {
        takeoffSurface = result.takeoffSurface;
        takeoffSpeed = Math.max(takeoffSpeed, result.takeoffSpeed || 0);
      }
      if (result.climbStep) climbStep = result.climbStep;
      fall = result.fall ?? fall;
      contact = result.contact ?? contact;
      landed ||= result.landed;
      hopped ||= result.jumped;
      doubleHopped ||= result.doubleHop;
    }
    const onRoofNow = Boolean(player.ride || player.stallRoof);
    const signalVehicle = !hopped && player.ride && character.jumpPose?.seated && motion.sittingEdge?.handSupports &&
      !motion.sittingEdge?.feet && street.canSignalDriver(player.ride) ? player.ride : null;
    // Count taps against the roof attachment. Seat geometry is checked
    // separately and can disappear when traffic passes alongside.
    const knock = roofKnock.update(signalVehicle, performance.now(), step);
    let toggleSeat = false;
    const onPlatformNow = Boolean(!onRoofNow && player.platform && !chairWasOccupied && !motion.airborne && !motion.climbing &&
      character.variant === 'B' && !isEncircled());
    const onHighRoof = onPlatformNow && motion.footHeight() > 2;
    const chairInReach = onPlatformNow && !onHighRoof && !character.jumpPose?.seated && Boolean(street.nearbyChair?.(player.x, player.z));
    if ((seatRequested || knock?.singleTap) && character.jumpPose && (onRoofNow || (onPlatformNow && !chairInReach))) {
      if (character.jumpPose.seatSelected) toggleSeat = true;
      else approachingSeat = !approachingSeat;
    }
    const availableChair = !onRoofNow && !onHighRoof && !motion.airborne && !motion.climbing && !isEncircled() &&
      character.variant === 'B' ? street.nearbyChair?.(player.x, player.z) : null;
    if (seatRequested && !chairWasOccupied && !steering && !hopped && availableChair && !character.jumpPose?.seated) {
      approachingSeat = false;
      chairSeat = availableChair;
      standingFromChair = null;
      toggleSeat = true;
    }
    seatRequested = false;
    // Steps and ledges are only offered close by. On a house roof she walks to whichever edge is nearest.
    const platformReach = onHighRoof ? 6 : 1;
    if (!(onRoofNow || onPlatformNow) || steering || hopped || roofKnock.active) approachingSeat = false;
    seatSearchDelay = approachingSeat ? Math.max(0, seatSearchDelay - step) : 0;
    // Platform seats are only offered close by, so the prompt stays quiet on wide floors.
    if (onPlatformNow && !approachingSeat && !character.jumpPose?.seated && !steering) {
      platformSeatCheck -= step;
      if (platformSeatCheck <= 0) { platformSeatCheck = .3; platformSeatNear = Boolean(motion.findSittingEdge(platformReach)); }
    } else platformSeatNear = false;
    const availableSeat = approachingSeat
      ? (seatSearchDelay === 0 ? motion.findSittingEdge(onPlatformNow ? platformReach : undefined) : null)
      : character.jumpPose?.seatSelected || character.jumpPose?.seated ? motion.sittingEdge : null;
    if (approachingSeat && availableSeat) {
      if (availableSeat.distance > .04) {
        if ((preSquatPose?.blend ?? 0) < .35) distance += motion.walkToSittingEdge(availableSeat, step);
      } else {
        toggleSeat = true;
        approachingSeat = false;
      }
    } else if (approachingSeat && seatSearchDelay === 0) seatSearchDelay = .2;
    // Her feet, hands and seat ride the roof as the body dips and leans on its springs.
    const roofLift = player.ride && !motion.airborne && !motion.climbing ? street.bodyLiftAt?.(player.ride, player.x, player.z) ?? 0 : 0;
    rideLift += (roofLift - rideLift) * (player.ride && ridingFor > .15 ? 1 : 1 - Math.exp(-step * 22));
    ridingFor = player.ride && !motion.airborne && !motion.climbing ? ridingFor + step : 0;
    const displayFoot = (motion.displayFootHeight?.() ?? motion.footHeight()) + rideLift;
    root.position.set(player.x * street.scale, groundLevel + displayFoot * street.scale,
      (street.entranceZ - player.z) * street.scale);
    root.rotation.y = Math.PI - player.a;
    const chairTransition = chairSeat ?? standingFromChair;
    const chairFrom = chairTransition && root.position.clone();
    if (chairTransition) {
      // Move the whole visual rig onto the seat as the pose blends in. Otherwise
      // the pelvis bone stretches across the standing approach gap and twists the body.
      const blend = character.jumpPose?.seatedBlend ?? 0;
      root.position.x += (chairTransition.x * street.scale - root.position.x) * blend;
      root.position.z += ((street.entranceZ - chairTransition.z) * street.scale - root.position.z) * blend;
    }
    if (wasRiding !== !!player.ride) status.textContent = player.ride ? `Riding ${player.ride.type || 'vehicle'} roof` : '';
    const levitating = isEncircled() && !onRoofNow && !motion.airborne && !motion.climbing && character.variant !== 'walker' && character.variant !== 'mother';
    const levitationRate = levitating ? 3.2 : (motion.airborne ? 5.5 : 7.5);
    levitationBlend += ((levitating ? 1 : 0) - levitationBlend) * (1 - Math.exp(-levitationRate * step));
    if (levitationBlend < 0.001 && !levitating) {
      levitationBlend = 0;
      levitationTime = 0;
      levitationOffset = 0;
      levitationSpin = 0;
    } else {
      levitationTime += step;
      const hoverWave = reducedMotion()
        ? 0
        : Math.sin(levitationTime * 2.05) * LEVITATION_BOB_AMP +
          Math.sin(levitationTime * 0.85 + 0.7) * LEVITATION_BOB_SECONDARY;
      const easedLevitation = levitationBlend * levitationBlend * (3 - 2 * levitationBlend);
      levitationOffset = Math.max(0, (LEVITATION_BASE_HEIGHT + hoverWave) * easedLevitation);
      if (reducedMotion()) {
        levitationSpin = 0;
      } else if (levitating) {
        const nextSpin = levitationSpin + step * LEVITATION_SPIN_SPEED * easedLevitation;
        levitationSpin = Math.atan2(Math.sin(nextSpin), Math.cos(nextSpin));
      } else {
        levitationSpin *= Math.exp(-8.5 * step);
      }
    }

    // Once she lets go or doubles back, she stops striding and catches herself.
    const braking = character.variant === 'B' && Boolean(motion.pace?.braking) && !motion.airborne && !motion.climbing;
    const bipedRun = character.variant === 'B' && player.running && !braking && !player.reverse &&
      !motion.airborne && !motion.climbing && !landed &&
      !character.jumpPose?.landingHoldsFeet && levitationBlend < .01 && Boolean(character.jumpPose);

    if (character.variant === 'Q' && motion.airborne) {
      character.casualChew?.stop();
      character.bubbleOverlay?.stop();
      character.walkBubble?.stop();
      character.walk?.stop();
      character.idle?.stop();
      if (hopped) character.hop?.reset().setLoop(THREE.LoopOnce, 1).play();
    } else if (distance > 0 && !braking) {
      character.casualChew?.stop();
      character.bubbleOverlay?.stop();
      character.walkBubble?.stop();
      character.hop?.stop();
      // Bus travel never counts toward walking unlocks.
      if (!motion.airborne) onTravel?.(distance * street.scale);
      hasWalked = true;
      character.idle?.stop();
      character.walk?.setEffectiveTimeScale(character.variant === 'Q'
        ? THREE.MathUtils.clamp(distance / step / (5.5 * character.height / street.scale / 5.4) * 0.75, 0.25, 2.5)
        : (player.running && !bipedRun ? 1.8 : 1) * (player.reverse ? -1 : 1)).play();
    } else {
      character.casualChew?.stop();
      character.bubbleOverlay?.stop();
      character.walkBubble?.stop();
      character.hop?.stop();
      character.walk?.stop();
      character.idle?.play();
    }
    // Restore any previous frame's procedural squat bone overrides before advancing the mixer.
    const squatPose = getSquatPose();
    squatPose?.restore();
    // Slow animation cadence subtly while suspended in the supernatural encirclement trance.
    const tranceScale = levitationBlend > 0
      ? (distance > 0.001 ? 1 - 0.16 * levitationBlend : 1 - 0.42 * levitationBlend)
      : 1;
    const previousWalkTime = character.walk?.time;
    character.mixer.update(character.variant === 'B' && (motion.airborne || motion.climbing || (character.jumpPose?.recovering && distance < .001)) ? 0 : step * tranceScale);
    character.armDrift?.update(step, distance > 0 && !reducedMotion() && !motion.airborne && !motion.climbing && Boolean(character.walk?.isRunning()));
    const canEmitFootsteps = ['B', 'Q'].includes(character.variant) && levitationBlend <= 0.2;
    if (canEmitFootsteps && landed) {
      const landingPressure = THREE.MathUtils.clamp(
        0.48 + impactVelocity * 0.072 + surfaceRelativeSpeed * 0.024,
        0.48,
        1.35,
      );
      const twoFoot = landingMode === 'two-foot' && !climbLanded && impactVelocity >= 3.0;
      emitFootstepAudio(climbLanded ? (climbDescending ? 'descend' : 'ascend') : 'land', {
        material: landedSurface ?? motion.surfaceMaterial?.(character.variant === 'Q') ?? 'ground',
        pressure: landingPressure,
        twoFoot,
        impactVelocity,
      });
    } else if (canEmitFootsteps && hopped && !doubleHopped && takeoffSurface) {
      const takeoffPressure = THREE.MathUtils.clamp(0.42 + takeoffSpeed * 0.032, 0.44, 0.78);
      emitFootstepAudio('jump', { material: takeoffSurface, pressure: takeoffPressure });
    } else if (canEmitFootsteps && climbStep) {
      emitFootstepAudio(climbStep.descending ? 'descend' : 'ascend', {
        material: climbStep.material,
        pressure: climbStep.pressure,
      });
    } else {
      emitWalkFootsteps(previousWalkTime, step * tranceScale,
        canEmitFootsteps && !bipedRun && !braking && distance > 0 && !motion.airborne && !motion.climbing);
    }
    const gumTarget = character.gumBone ?? character.gumMesh;
    if (character.variant === 'B' && gumTarget && distance < 0.001 && !motion.airborne && !isEncircled() && character.idle?.isRunning()) {
      if (character.idle.time < gumClipTime) { gumPopped = false; bubblePeak = 0; }
      gumClipTime = character.idle.time;
      const size = measureGumBubble(gumTarget);
      const startsBubble = bubblePeak < GUM_POP_PEAK;
      if (!gumPopped && bubblePeak >= GUM_POP_PEAK && size < bubblePeak * 0.55) {
        onGumSound?.('pop'); gumPopped = true; bubblePeak = size;
      } else {
        bubblePeak = Math.max(bubblePeak, size);
      }
      if (!gumPopped) idleBubble.apply(gumTarget, size, startsBubble, player.ride?.type === 'bus' ? 1.12 : 1);
      gumIdleTime += step;
    } else {
      gumPopped = false;
      bubblePeak = 0;
      gumClipTime = 0;
      gumIdleTime = 0;
    }

    // Reset visual-only offsets before measuring shoe ground clearance so levitation never skews alignment.
    character.motionVisual.position.set(0, 0, 0);
    character.motionVisual.rotation.set(0, 0, 0);
    if (character.variant === 'Q') {
      character.motionVisual.scale.setScalar(1);
    }
    const roofIsIdle = !motion.airborne && !motion.climbing && !landed &&
      !character.jumpPose?.recovering && !character.jumpPose?.seated &&
      !character.jumpPose?.seatSelected && !toggleSeat && !approachingSeat &&
      !steering && levitationBlend < .2;
    const idleSquat = roofIdle.update(step, player.ride, roofIsIdle, !landed && steering);
    squatPose?.update({
      delta: step,
      squatting: Boolean(player.ride) && idleSquat,
      moving: steering,
      urgent: motion.airborne || hopped || motion.climbing,
      reducedMotion: reducedMotion(),
    });
    alignShoesToGround();
    const worldSurface = sample => sample ? (x, z) => {
      const y = sample(x / street.scale, street.entranceZ - z / street.scale);
      return Number.isFinite(y) ? groundLevel + (y + rideLift) * street.scale : -Infinity;
    } : null;
    if (player.ride && !toggleSeat && !character.jumpPose?.seated) squatPose?.braceOnRoof?.(worldSurface(motion.rideSurface));
    const sittingEdge = chairSeat ?? standingFromChair ?? (availableSeat?.distance <= .12 ? availableSeat : null);
    // Written for the keyboard, and shown for whatever the player is holding. Null leaves the line alone.
    let hint = null;
    if (motion.poleClimbing) {
      hint = poleActivePrompt;
    } else if (motion.climbing) {
      hint = motion.hanging ? hangPrompt : '';
    } else if (onRoofNow && character.jumpPose) {
      hint = approachingSeat ? (availableSeat ? 'X · Cancel walk to edge' : 'Finding a clear seat · X to cancel')
        : character.jumpPose.seatSelected ? 'X · Stand up'
        : motion.canMantle ? 'X · Find a seat · ' + (motion.canClimbLedge ? ledgePrompt : descentPrompt) : 'X · Find a seat';
    } else if (onPlatformNow && !availableChair && (approachingSeat || character.jumpPose?.seated || platformSeatNear)) {
      hint = approachingSeat ? 'X · Cancel walk to edge' : character.jumpPose.seatSelected ? 'X · Stand up' : 'X · Find a seat';
    } else if (chairSeat || availableChair) {
      hint = chairSeat ? standPrompt : chairPrompt;
    } else if (character.variant === 'B' && motion.canMantle) {
      hint = motion.canClimbPole ? polePrompt : motion.canClimbLedge ? ledgePrompt : mantlePrompt;
    }
    const canSit = /\bX\b/.test(hint ?? '');
    if (roofKnock.active) {
      hint = 'Signaling driver';
    } else if (signalVehicle && street.hasPendingDeparture(signalVehicle) && signalVehicle.v < .12) {
      hint = 'Driver signaled · Waiting for a gap';
    } else if (signalVehicle && signalVehicle.v < .12 && !toggleSeat) {
      hint = (hint ?? '') + ' · X × 2 Signal driver';
    }
    if (hint !== null) status.textContent = shownHint = actionText(hint, getInputDevice());
    else if (shownHint) {
      if (status.textContent === shownHint) status.textContent = '';
      shownHint = '';
    }
    if (climbButton) {
      climbButton.hidden = character.variant !== 'B' || Boolean(motion.cameraStaged) ||
        !(motion.canMantle || motion.climbing || motion.airborne);
    }
    if (sitButton) {
      sitButton.hidden = !canSit;
      const label = approachingSeat ? 'Cancel' : chairSeat || character.jumpPose?.seatSelected ? 'Stand' : 'Sit';
      if (sitButton.textContent !== label) sitButton.textContent = label;
    }
    const flipProgress = motion.flipProgress;
    const flipDirection = motion.flipDirection;
    const roofPointToWorld = point => new THREE.Vector3(
      point.x * street.scale, groundLevel + (point.y + rideLift) * street.scale,
      (street.entranceZ - point.z) * street.scale,
    );
    const climbPose = c => !c ? null : c.kind === 'pole' ? {
      kind: 'pole', climbed: c.foot - c.caught, height: c.foot - c.ground, radius: c.pole.radius, standOff: c.standOff, reducedMotion: reducedMotion(),
    } : {
      kind: 'edge', phase: c.phase, s: c.s, t: c.phase === 'reach' ? c.t : 1, crouch: c.dip, lead: c.lead,
      hung: c.hung, slide: c.slide, shuffle: c.shuffle, swing: reducedMotion() ? 0 : c.swing,
      rim: roofPointToWorld(c.handTarget), normal: new THREE.Vector3(c.normal.x, 0, -c.normal.z), bulge: c.bulge,
    };
    let playedKnock = false;
    const runningPose = character.jumpPose?.apply({
      running: bipedRun, runDistance: levitationBlend < .01 ? distance * street.scale : 0,
      velocity: motion.pace && { x: motion.pace.x, z: -motion.pace.z }, braking, reversing: Boolean(motion.pace?.reversing),
      onRunStrike: () => emitFootstepAudio('run', { pressure: 0.82 }), standFromSeat: risingToWalk || Boolean(standingFromChair) || Boolean(!onRoofNow && player.platform && isEncircled()), knock: knock?.time !== undefined ? knock : null,
      onKnock: (point, strike) => {
        playedKnock = true;
        onRoofKnock?.(root.localToWorld(point), strike);
      },
      groundIdle: !entranceCamera && !reducedMotion() && levitationBlend < .01, reducedMotion: reducedMotion(), flipProgress, flipDirection, gapLeap: motion.gapLeap, landingStyle, landingMode, landingLead, previousFootHeight, departedRoof: (wasRiding || wasOnStallRoof) && !onRoofNow, toggleSeat, vault: motion.vaulting ? { ...motion.vaulting, target: new THREE.Vector3(motion.vaulting.handTarget.x * street.scale, groundLevel + motion.vaulting.handTarget.y * street.scale, (street.entranceZ - motion.vaulting.handTarget.z) * street.scale) } : null, seat: sittingEdge ? { ...sittingEdge, from: chairFrom, surface: worldSurface(sittingEdge.surfaceAt), target: roofPointToWorld(sittingEdge), handSupports: sittingEdge.handSupports.map(roofPointToWorld), handFronts: sittingEdge.handFronts?.map(roofPointToWorld), feet: sittingEdge.feet?.map(roofPointToWorld), lip: sittingEdge.lip ? roofPointToWorld(sittingEdge.lip) : null, foldedSupport: sittingEdge.foldedSupport ? roofPointToWorld(sittingEdge.foldedSupport) : null, yaw: Math.PI - sittingEdge.yaw } : null, delta: step, climb: Boolean(motion.climbing), airborne: motion.airborne, jumped: hopped, landed, impactVelocity, surfaceRelativeSpeed, momentum: momentum && { x: momentum.x, z: -momentum.z }, soft: Boolean(player.stallRoof), groundBelow: motion.airborne ? motion.supportHeightBelow?.() ?? null : null, landingSurface: landed && motion.supportHeightBelow ? worldSurface((x, z) => motion.supportHeightBelow(x, z)) : null, height: motion.footHeight(), riding: onRoofNow, vehicle: player.ride, vy: player.vy, speed: distance / Math.max(step, .001), reverse: player.reverse });
    if (character.jumpPose?.swingingLegs && !reducedMotion()) {
      legSwingClock += step;
      if (legSwingClock >= .72) {
        legSwingClock %= .72;
        onLegSwing?.(root.position);
      }
    } else legSwingClock = .72;
    if (standingFromChair && !character.jumpPose?.seated) standingFromChair = null;
    if (!playedKnock && knock?.strike != null) {
      onRoofKnock?.(root.position, knock.strike);
    }
    if (!motion.airborne && !motion.climbing && !character.jumpPose?.seated && (runningPose || character.jumpPose?.recovering || onRoofNow)) alignShoesToGround();
    character.climb?.update(step, climbPose(motion.climbing), street.scale);
    character.fall?.update(step, { slip: reducedMotion() ? null : motion.slip, fallen: levitationBlend > .05 ? null : motion.fallen ?? motion.stumbling });
    if (fall?.full) onBodyFall?.(root.position, fall);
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
    if (levitationOffset > 0 && !onRoofNow && !motion.climbing) {
      character.motionVisual.position.y = levitationOffset;
      if (!reducedMotion()) {
        character.motionVisual.rotation.y += levitationSpin;
        character.motionVisual.rotation.x += Math.sin(levitationTime * 1.35) * 0.048 * levitationBlend;
        character.motionVisual.rotation.z += Math.cos(levitationTime * 1.05) * 0.056 * levitationBlend;
      }
    }
    const seatedGaze = Boolean((onRoofNow || chairSeat || onPlatformNow) && character.jumpPose?.seatedGazeReady && !roofKnock.active);
    const traversalOwnsHead = motion.airborne || motion.climbing || (onRoofNow && !seatedGaze) || landed || character.jumpPose?.recovering || character.fall?.active;
    if (traversalOwnsHead) headTracker.reset({ immediate: true });
    else if (character.headBone) {
      const threat = typeof getThreatContext === 'function' ? getThreatContext() : null;
      const headTrackingEnabled = Boolean(
        threat?.enabled &&
        !entranceCamera &&
        gumZoomBlend < 0.01 &&
        levitationBlend < 0.25 &&
        character.variant !== 'walker' &&
        character.variant !== 'mother',
      );
      const activeClipMode = (character.variant === 'Q' && motion.airborne && character.hop?.isRunning())
        ? 'hop'
        : (distance > 0 && character.walk?.isRunning())
          ? 'walk'
          : (character.idle?.isRunning() ? 'idle' : 'none');
      const headAnimated = activeClipMode !== 'none' && Boolean(character.headTrackFlags?.[activeClipMode]);
      const neckAnimated = activeClipMode !== 'none' && Boolean(character.neckTrackFlags?.[activeClipMode]);
      headTracker.update({
        delta: step,
        enabled: headTrackingEnabled,
        reducedMotion: reducedMotion(),
        root,
        headBone: character.headBone,
        neckBone: character.neckBone,
        headAnimated,
        neckAnimated,
        venusPos: root.position,
        venusYaw: root.rotation.y + (seatedGaze ? character.motionVisual.rotation.y : 0),
        venusHeight: character.height,
        guards: threat?.guards ?? [],
        getAmbientTargets: character.variant === 'B' && getAmbientTargets
          ? () => getAmbientTargets(root.position, player.ride) : undefined,
        mirror: character.variant === 'B' ? getMirror?.() ?? null : null,
        notice: getNotice?.() ?? null,
        standing: activeClipMode === 'idle',
        running: player.running,
        seated: seatedGaze,
        encircled: Boolean(threat?.encircled),
        harassing: Boolean(threat?.harassing),
      });
    }
    const rideResponse = getVehicleResponse();
    if (player.ride && !motion.airborne && !motion.climbing && !hopped && !landed && !reducedMotion()) {
      const v = player.ride;
      const seatBlend = character.jumpPose?.seatedBlend || 0;
      const mode = seatBlend > 0.55 ? 'seated' : (squatPose?.blend > 0.4 ? 'squatting' : 'standing');
      const seatTransitioning = seatBlend > 0.02 && seatBlend < 0.98;
      rideResponse?.update({ vehicle: v, x: v.x, z: v.z, y: street.humpVehicleHeight?.(v) ?? 0,
        yaw: v.a, delta: step, mode, speed: Math.abs(v.v || 0),
        weight: roofKnock.active || character.jumpPose?.recovering || character.jumpPose?.swingingLegs ||
          toggleSeat || player.running ? 0 : (seatTransitioning ? 0.45 : 1) });
      if (!roofKnock.active) character.jumpPose?.holdHands?.();
    } else rideResponse?.reset();
    // On an edge, she makes herself comfortable.
    const perch = sittingEdge?.handSupports && sittingEdge.surfaceAt && !sittingEdge.feet && !sittingEdge.chair && character.jumpPose?.seated && !reducedMotion() ? sittingEdge : null;
    if (character.lounge) {
      character.lounge.update(step, {
        seat: perch && { target: roofPointToWorld(perch), surface: worldSurface(perch.surfaceAt) },
        settled: Boolean(character.jumpPose.seatedGazeReady) && !roofKnock.active && !knock && !character.jumpPose.thrown && levitationBlend < .01,
        free: character.jumpPose.legsResting && !character.fuss?.doing, urgent: character.jumpPose.thrown,
      });
      character.jumpPose.lounging = character.lounge.claims;
    }
    // With nothing better to do, she fixes her glasses, her jewellery, her hair, her shoes.
    const fussing = getThreatContext?.(), chased = Boolean(fussing?.encircled || fussing?.harassing);
    const free = Boolean(fussing?.enabled) && !chased && !reducedMotion() && !entranceCamera && levitationBlend < .01 && !motion.airborne && !motion.climbing &&
      !player.running && !knock && !roofKnock.active && !character.jumpPose?.recovering && !character.fall?.active && !(squatPose?.blend > .02);
    const settled = Boolean(character.jumpPose?.seatedGazeReady), rising = Boolean(character.jumpPose?.seated) && !settled;
    // What she walks into, or what walks into her or nearly does.
    const feels = Boolean(character.react) && Boolean(fussing?.enabled) && !chased && !reducedMotion() && !entranceCamera && levitationBlend < .01 && !motion.climbing && !character.fall?.active && !fall;
    if (feels && !onRoofNow && !character.jumpPose?.seated) {
      const met = contact ? { ...contact, way: new THREE.Vector3(contact.x, 0, -contact.z) } : distance === 0 && !motion.airborne ? jostled(step) : null;
      const handsFree = !motion.airborne || met?.what === 'head';
      const felt = met && character.react.hit(met, { able: handsFree });
      if (felt) {
        character.face?.face.gasp(met.what === 'pass' || met.what === 'head' || met.speed > .6 ? 1 : .5);
        onBump?.(root.position, { ...met, felt });
      }
    }
    // How fast she is really going, whatever keys are held: she may be running on the spot against a wall.
    character.react?.update(step, { pace: distance / Math.max(step, .001), able: feels && !onRoofNow && !knock && !character.jumpPose?.recovering && !character.jumpPose?.seated });
    character.fuss?.update(step, {
      idle: !character.react?.active && free && !rising && distance === 0 && !braking && (settled || !onRoofNow) && character.lounge?.fussable !== false, able: !character.react?.doing && free && !rising && (settled || !onRoofNow),
      seated: settled, mirrored: Boolean(getMirror?.()),
    });
    updateGlints(step);

    const cameraOwned = ownsCamera();
    if (cameraOwned) followCamera(step);
    onGameplayAction?.({
      delta: step, distance: distance * street.scale, running: player.running,
      cameraRadians: cameraOwned ? cameraTravel : 0, jumped: hopped, landed,
      sitting: Boolean(chairSeat || character.jumpPose?.seatSelected), riding: Boolean(player.ride),
    });
    cameraTravel = 0;
  }

  // Someone walking into her as she stands there.
  const nearby = new Map();
  function jostled(delta) {
    let met = null;
    for (const guard of getThreatContext?.()?.guards ?? []) {
      const place = guard.model?.visible && guard.state !== 'hidden' ? guard.model.position : null;
      if (!place || Math.abs(place.y - root.position.y) > character.height * .5) { nearby.delete(guard); continue; }
      const way = new THREE.Vector3(place.x - root.position.x, 0, place.z - root.position.z), away = way.length();
      const gap = away - character.footprint.radius - (guard.bodyRadius ?? guard.radius ?? 0), before = nearby.get(guard);
      nearby.set(guard, gap);
      const closing = before === undefined || !delta ? 0 : (before - gap) / delta / street.scale;
      if (gap < character.height * .02 && before >= character.height * .02 && closing > .3 && closing < 12) met = { what: 'person', way: way.divideScalar(away || 1), speed: Math.min(1, closing / 3.8) };
    }
    return met;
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
    visual.position.y = baseVisualY + lift + (character.jumpPose?.runHop ?? 0);
  }

  function facePosition(target = new THREE.Vector3()) {
    if (!character) return root.getWorldPosition(target);
    root.updateMatrixWorld(true);
    if (character.faceBone) {
      character.faceBone.getWorldPosition(target);
      // head.x sits at the base of the skull; lift slightly to the eyes/face midpoint.
      target.y += character.height * (character.variant === 'B' ? 0.055 : 0.03);
    } else {
      root.getWorldPosition(target);
      target.y += character.height * (character.variant === 'B' ? 0.80 : 0.68);
    }
    return target;
  }

  function followCamera(step) {
    syncMotionHeight();
    const view = motion.camera(step);
    const fov = (view.lens ?? THREE.MathUtils.radToDeg(2 * Math.atan(284 / (motion.perspective === 'third' ? 570 : 650)))) + 35 * (view.tight ?? 0);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    followPos.set(view.x * street.scale, groundLevel + view.y * street.scale,
      (street.entranceZ - view.z) * street.scale);
    const reach = Math.max(0.1, view.distance) * street.scale;
    followTarget.set(Math.sin(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch),
      -Math.cos(view.yaw) * Math.cos(view.pitch)).multiplyScalar(reach).add(followPos);

    const chewing = character?.variant === 'B' && character?.gumMesh &&
      !view.tight && !motion.airborne && !entranceCamera && !isEncircled() && !reducedMotion() &&
      gumIdleTime >= GUM_ZOOM_DELAY && !motion.cameraStaged;
    const targetBlend = chewing ? 1 : 0;
    const blendRate = chewing ? 3.2 : 7.5;
    gumZoomBlend += (targetBlend - gumZoomBlend) * (1 - Math.exp(-blendRate * step));
    if (gumZoomBlend < 0.001 && !chewing) gumZoomBlend = 0;

    if (gumZoomBlend > 0) {
      facePosition(gumFocus);
      // Frame a front 3/4 portrait aligned with her head turn in IDLE BUBBLE GUM.
      const portraitYaw = root.rotation.y + 0.35;
      const portraitDistance = character.height * 0.80;
      // Compensate for the gameplay camera's vertical view offset so her face stays centered.
      const viewShift = camera.view?.enabled ? camera.view.offsetY / camera.view.fullHeight : 0;
      const visibleHeight = 2 * portraitDistance * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const targetY = gumFocus.y + viewShift * visibleHeight;
      gumCameraPos.set(
        gumFocus.x + Math.sin(portraitYaw) * portraitDistance,
        targetY + character.height * 0.12,
        gumFocus.z + Math.cos(portraitYaw) * portraitDistance,
      );
      gumFocus.y = targetY;
      const clearance = street.cinematicCamera?.(gumFocus, gumCameraPos);
      if (typeof clearance === 'number' && clearance < 0.99) {
        gumCameraPos.lerpVectors(gumFocus, gumCameraPos, Math.max(0.35, clearance));
      }
      const smooth = gumZoomBlend * gumZoomBlend * (3 - 2 * gumZoomBlend);
      camera.position.lerpVectors(followPos, gumCameraPos, smooth);
      controls.target.lerpVectors(followTarget, gumFocus, smooth);
    } else {
      camera.position.copy(followPos);
      controls.target.copy(followTarget);
    }
    if (pushed) filmPush(step);
    camera.lookAt(controls.target);
    if (view.roll) camera.rotateZ(view.roll);
    camera.updateMatrixWorld();
  }

  let pushed = null;
  const GAMEPLAY_FOV = THREE.MathUtils.radToDeg(2 * Math.atan(284 / 570));
  const pushPos = new THREE.Vector3(), pushTarget = new THREE.Vector3();
  /** Brings her out of a gate at (x, z), which opens the way `heading` points, as if pushed. */
  function pushFrom({ x, z, heading }) {
    relocate({ x: x + Math.sin(heading) * PUSH.from, z: z + Math.cos(heading) * PUSH.from, heading });
    // The shot is taken from up the street, so that is where her own view waits.
    motion.setOrbitYaw(heading - Math.PI / 2 - 0.1);
    pushed = { x, z, heading, time: -PUSH.wait, gone: false };
  }
  function advancePush(step) {
    if (!pushed) return;
    pushed.time += step;
    if (pushed.time >= 0 && !pushed.gone) { pushed.gone = true; motion.push(PUSH.rise, PUSH.speed); }
  }
  function filmPush(step) {
    const { x, z, heading, time } = pushed, shot = pushShot(time), dx = Math.sin(heading), dz = Math.cos(heading), { player } = motion;
    const put = (to, px, py, pz) => to.set(px * street.scale, groundLevel + py * street.scale, (street.entranceZ - pz) * street.scale);
    put(pushTarget, player.x, motion.displayFootHeight() * 0.75 + character.height / street.scale * 0.9, player.z);
    put(pushPos, x + dx * shot.out + dz * shot.aside, shot.up, z + dz * shot.out - dx * shot.aside);
    // Should something pass between them, it is filmed from nearer.
    const clear = street.cinematicCamera?.(pushTarget, pushPos);
    pushed.near = Math.min(typeof clear === 'number' ? Math.max(0.3, clear) : 1, (pushed.near ?? 1) + step * 0.8);
    if (pushed.near < 1) pushPos.lerpVectors(pushTarget, pushPos, pushed.near);
    camera.position.lerp(pushPos, shot.share);
    controls.target.lerp(pushTarget, shot.share);
    camera.fov += (GAMEPLAY_FOV + shot.wide - camera.fov) * shot.share;
    camera.updateProjectionMatrix();
    if (time >= PUSH.end) pushed = null;
  }

  function getGameplayCameraPose() {
    const scaledHeight = syncMotionHeight();
    const view = typeof motion.cameraPose === 'function'
      ? motion.cameraPose([], scaledHeight)
      : motion.camera(0);
    const fov = (view.lens ?? THREE.MathUtils.radToDeg(2 * Math.atan(284 / (motion.perspective === 'third' ? 570 : 650)))) + 35 * (view.tight ?? 0);
    const position = new THREE.Vector3(
      view.x * street.scale,
      groundLevel + view.y * street.scale,
      (street.entranceZ - view.z) * street.scale,
    );
    const reach = Math.max(0.1, view.distance) * street.scale;
    const target = new THREE.Vector3(
      Math.sin(view.yaw) * Math.cos(view.pitch),
      Math.sin(view.pitch),
      -Math.cos(view.yaw) * Math.cos(view.pitch),
    ).multiplyScalar(reach).add(position);
    return { position, target, fov };
  }

  function prepareBriefingHandoffCamera() {
    // Start play from a three-quarter view of Venus instead of straight behind her.
    motion.setOrbitYaw?.(motion.player.a + 0.85);
  }

  function relocate({ x, z, heading, yaw = heading }) {
    chairSeat = standingFromChair = pushed = null;
    clearInput();
    resetGumZoom();
    resetLevitation();
    resetSquatPose();
    getVehicleResponse()?.reset();
    headTracker.reset({ immediate: true });
    character?.motionVisual.scale.setScalar(1);
    syncMotionHeight();
    motion.reset(x, z, heading, yaw);
    root.position.set(x * street.scale, groundLevel, (street.entranceZ - z) * street.scale);
    root.position.y += street.elevation(root.position);
    root.rotation.y = Math.PI - heading;
    status.textContent = '';
    onRelocate?.();
  }

  let processionPose;
  let cinematicWasWalking = false;
  let cinematicWalkFadeRemaining = 0;
  function clearProcessionPose() {
    processionPose?.restore();
    processionPose = null;
  }

  let briefingRidePose = null;
  function clearBriefingRidePose() {
    getVehicleResponse()?.reset();
    briefingRidePose?.();
    briefingRidePose = null;
    if (root?.rotation) root.rotation.z = 0;
  }

  function poseForBriefingMotorcycle(position, yaw, pose, fit, unit, dismount = 0, bank = 0, delta = 0, bike = null) {
    if (!character || character.variant !== 'B') return false;
    if (!briefingRidePose) {
      poseForCinematic(position, yaw, 0);
      character.mixer.stopAllAction();
      briefingRidePose = pose(THREE, root, character.visual, fit, unit);
      if (!briefingRidePose) return false;
    }
    root.position.copy(position);
    if (root.rotation.order !== 'YXZ') root.rotation.order = 'YXZ';
    root.rotation.y = yaw;
    root.rotation.z = bank * (1 - dismount);
    const response = getVehicleResponse();
    response?.restore();
    if (bike && delta > 0 && dismount < 0.8 && !reducedMotion()) response?.update({ vehicle: bike,
      x: bike.position.x / street.scale, y: bike.position.y / street.scale,
      z: bike.position.z / street.scale, yaw, delta, mode: 'motorcycle',
      speed: Math.abs(bike.userData?.speed || 1), weight: 1 - dismount });
    if (dismount > 0) briefingRidePose.blendOut?.(dismount);
    return true;
  }

  function poseForCinematic(position, yaw, delta, visible = true, walking = false, options = {}) {
    character?.react?.cancel();
    character?.fuss?.cancel();
    character?.lounge?.cancel();
    clearBriefingRidePose();
    idleBubble.restore();
    getVehicleResponse()?.reset();
    character?.climb?.reset(); character?.fall?.reset();
    character?.jumpPose?.restore();
    if (options?.processionTime == null) clearProcessionPose();
    else processionPose?.restore();
    const {
      resetIdle = false,
      gumAudio = false,
      gumPopLead = false,
      casualChew = false,
      walkBubble = false,
      walkTimeScale = 1,
      headLook = null,
    } = options || {};
    clearInput(Boolean(gumAudio && !resetIdle));
    resetGumZoom();
    resetLevitation();
    resetSquatPose();
    if (!headLook && character.headBone) {
      headTracker.applyPose?.({
        root,
        headBone: character.headBone,
        neckBone: character.neckBone,
        chestBone: character.chestBone,
        headAnimated: Boolean(character.headTrackFlags?.idle),
        neckAnimated: Boolean(character.neckTrackFlags?.idle),
        chestAnimated: Boolean(character.chestTrackFlags?.idle),
        yaw: 0,
        pitch: 0,
        roll: 0,
        chestYaw: 0,
        chestPitch: 0,
        chestRoll: 0,
      });
    }
    if (!headLook) headTracker.reset({ immediate: true });
    character.hop?.stop();
    const distance = Math.hypot(position.x - root.position.x, position.z - root.position.z);
    character.motionVisual.scale.setScalar(1);
    root.position.copy(position);
    root.rotation.y = yaw;
    character.visual.visible = visible;
    const activeWalkAction = (walking && walkBubble && character.walkBubble)
      ? character.walkBubble
      : character.walk;
    if (walking && activeWalkAction) {
      cinematicWasWalking = true;
      cinematicWalkFadeRemaining = 0;
      character.casualChew?.stop();
      character.idle?.stop();
      if (activeWalkAction !== character.walk) character.walk?.stop();
      if (activeWalkAction !== character.walkBubble) character.walkBubble?.stop();
      const effectiveScale = Number.isFinite(walkTimeScale) && walkTimeScale > 0 ? walkTimeScale : 1;
      activeWalkAction.setEffectiveTimeScale(effectiveScale).play();
      if (walkBubble && character.bubbleOverlay) {
        if (resetIdle) {
          character.bubbleOverlay.reset().play();
          if (gumPopLead) character.bubbleOverlay.time = character.gumPopStartTime ?? 0;
        } else {
          character.bubbleOverlay.play();
        }
      } else {
        character.bubbleOverlay?.stop();
      }
    } else if (casualChew && character.casualChew) {
      character.walk?.stop();
      character.walkBubble?.stop();
      character.bubbleOverlay?.stop();
      character.idle?.stop();
      if (resetIdle) {
        character.casualChew.reset().play();
      } else {
        character.casualChew.play();
      }
    } else {
      character.casualChew?.stop();
      character.walkBubble?.stop();
      character.bubbleOverlay?.stop();
      const fadeToIdle = options?.walkIdleFade && cinematicWasWalking && character.walk && character.idle
        && typeof character.idle.crossFadeFrom === 'function';
      if (fadeToIdle) {
        character.idle.reset().play().crossFadeFrom(character.walk, 0.22, false);
        cinematicWalkFadeRemaining = 0.22;
      } else if (!options?.walkIdleFade || cinematicWalkFadeRemaining <= 0) {
        character.walk?.stop();
      }
      cinematicWasWalking = false;
      if (resetIdle && character.idle) {
        character.idle.reset().play();
        if (gumPopLead) character.idle.time = character.gumPopStartTime ?? 0;
      } else {
        character.idle?.play();
      }
    }
    const previousWalkTime = activeWalkAction?.time;
    character.mixer.update(delta);
    character.armDrift?.update(delta, walking && !reducedMotion());
    if (!walking && cinematicWalkFadeRemaining > 0) {
      cinematicWalkFadeRemaining = Math.max(0, cinematicWalkFadeRemaining - delta);
      if (cinematicWalkFadeRemaining === 0) character.walk?.stop();
    }
    emitWalkFootsteps(
      previousWalkTime,
      delta,
      visible && walking && distance > 0 && ['B', 'Q'].includes(character.variant),
      activeWalkAction,
    );
    if (options?.processionTime != null) {
      processionPose ??= createVenusProcessionPose(THREE, root, character);
      processionPose.apply(options.processionTime);
    }
    const cinematicGumTarget = character.gumBone ?? character.gumMesh;
    if (casualChew && !walking && cinematicGumTarget?.scale) {
      // Never allow an exaggerated inflated bubble during casual alias chewing.
      if (measureGumBubble(cinematicGumTarget) >= 0.14) {
        cinematicGumTarget.scale.set(0.01, 0.01, 0.01);
      }
    }
    if (visible) {
      alignShoesToGround();
      if (headLook && character.headBone) {
        const headClipMode = walking ? 'walk' : 'idle';
        headTracker.applyPose?.({
          root,
          headBone: character.headBone,
          neckBone: character.neckBone,
          chestBone: character.chestBone,
          headAnimated: Boolean(character.headTrackFlags?.[headClipMode]),
          neckAnimated: Boolean(character.neckTrackFlags?.[headClipMode]),
          chestAnimated: Boolean(character.chestTrackFlags?.[headClipMode]),
          yaw: headLook.yaw ?? 0,
          pitch: headLook.pitch ?? 0,
          roll: headLook.roll ?? 0,
          headYaw: headLook.headYaw,
          headPitch: headLook.headPitch,
          headRoll: headLook.headRoll,
          neckYaw: headLook.neckYaw,
          neckPitch: headLook.neckPitch,
          neckRoll: headLook.neckRoll,
          chestYaw: headLook.chestYaw ?? 0,
          chestPitch: headLook.chestPitch ?? 0,
          chestRoll: headLook.chestRoll ?? 0,
        });
      }
      updateGlints(delta);
      const gumAction = walking
        ? (walkBubble ? character.bubbleOverlay : null)
        : character.idle;
      if (gumAudio && !casualChew && character.variant === 'B' && cinematicGumTarget && gumAction?.isRunning()) {
        if (gumAction.time < gumClipTime) { gumPopped = false; bubblePeak = 0; }
        gumClipTime = gumAction.time;
        const size = measureGumBubble(cinematicGumTarget);
        if (!gumPopped && bubblePeak >= GUM_POP_PEAK && size < bubblePeak * 0.55) {
          onGumSound?.('pop');
          gumPopped = true;
          bubblePeak = size;
        } else {
          bubblePeak = Math.max(bubblePeak, size);
        }
      }
    } else {
      glints?.update(delta, 0);
      shoeGlints?.update(delta, 0);
    }
  }

  function triggerJump() {
    if (!requested || !root.visible || entranceCamera || !canMove()) return false;
    gumIdleTime = 0;
    jumpRequested = true;
    return true;
  }

  return {
    clearProcessionPose,
    setCameraDistance: motion.setCameraDistance,
    pushFrom, get pushed() { return pushed !== null; },
    stageCamera: motion.stageCamera, stageShot: motion.stageShot, shove: motion.shove, driftCamera: motion.driftView,
    start, stop, update, switchPlayer, preparePlayer, relocate, poseForCinematic, poseForBriefingMotorcycle, clearBriefingRidePose, clearInput, followCamera, getGameplayCameraPose, prepareBriefingHandoffCamera, facePosition, triggerJump, completeEntranceCamera,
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
    get onStallRoof() { return Boolean(motion.player.stallRoof); },
    get jumping() { return motion.airborne || !!motion.player.ride || !!motion.player.stallRoof || motion.poleClimbing; },
    get footHeight() { return root.position.y; },
    get shadowSurface() {
      const surface = root.visible ? motion.shadowSurface : null;
      if (surface && surface.key !== 'street') surface.sway = street.vehicleSway?.(surface.key);
      return surface;
    },
    get supportElevation() {
      const support = motion.supportHeightBelow?.();
      return Number.isFinite(support) ? groundLevel + support * street.scale : root.position.y;
    },
    get levitationHeight() { return levitationOffset; },
    get walkSpeed() { return WALK_SPEED * street.scale; },
    get visibleModel() { return root.visible ? root : null; },
    // The lights have gone out on her.
    startle() { if (root.visible) character?.fuss?.startle(); },
    // Settles her bangles on her finished pose, and returns the ones that struck each other.
    settleBangles(delta) { return root.visible && character?.bangles?.update(delta, reducedMotion()) || []; },
  };
}


// The prologue uses the same visual and animation setup without installing gameplay controls.
export function createPlayerPreparer({ THREE, silverEnvMap, createMetalEnvMap, applyRimGlow, applyCastFill, walkerMaterial, cupidColor, playerRoot = null, reducedMotion = () => false }) {
  let gold;

  return function prepare(model, animations, variant) {
    const venus = variant === 'B' ? wakeVenus(THREE, model) : null;
    // She is measured as she was first modelled, so that longer arms change neither her size nor how close she can stand to things.
    const bounds = venus?.bounds ?? new THREE.Box3().setFromObject(model, true);
    const height = bounds.max.y - bounds.min.y;
    if (!Number.isFinite(height) || height <= 0) throw new Error('Player has invalid model bounds.');
    const visual = new THREE.Group();
    visual.add(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const playerHeight = variant === 'Q' ? PLAYER_HEIGHT * QUADRUPED_HEIGHT_SCALE : PLAYER_HEIGHT;
    visual.scale.setScalar(playerHeight / height);
    visual.position.set(-center.x, -bounds.min.y, -center.z).multiplyScalar(visual.scale.x);
    let wear = null; // Puts an outfit on her.
    const shoes = [];
    let gumMesh = null;
    let gumBone = null;
    let faceBone = null;
    model.traverse(node => {
      if (!node.isBone) return;
      const clean = node.name.replace(/[^a-z0-9]/gi, '').toLowerCase();
      if (/^(?:mixamorig\d*|def|bip01)?headx$/.test(clean)) faceBone = node;
      else if (!faceBone && /^(?:mixamorig\d*|def|bip01)?head$/.test(clean)) faceBone = node;
    });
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
      finishUnlockedPlayer(model, variant, gold, applyRimGlow, Math.random, walkerMaterial, cupidColor);
      applyCastFill(model);
    } else {
      const silver = new THREE.MeshStandardMaterial({ fog: false });
      applyIdiaSilver(silver, silverEnvMap);
      const leopardMap = new THREE.TextureLoader().load('/leopard-fur.png');
      const leopard = leopardMaterial(THREE, leopardMap, variant === 'Q' ? 3 : 1);
      const headBone = /^(?:mixamorig\d*|def|bip01)?headx?$/;
      const shoeName = /^shoes?(?:one|two|three|four|left|right|l|r)?\d*$/i;
      const silverAccessory = /^(?:shoes?(?:one|two|three|four|left|right|l|r)?|glass(?:es)?|ears?(?:rings?|left|right|l|r)?|neck(?:lace)?|model002|bangles?)(?:\d+)?$/i;
      const jewelryNames = [
        ['necklace', /^(?:neck(?:laces?)?|model002)(?:\d+)?$/i],
        ['earrings', /^ears?(?:rings?)?(?:left|right|l|r)?(?:\d+)?$/i],
        ['bracelet', /^(?:bangles?|bracelets?)(?:left|right|l|r)?(?:\d+)?$/i],
      ];
      model.traverseVisible(node => {
        if (!node.isMesh) return;
        // Standalone masks retain their imported finish. Shared body/head
        // meshes use the skin-weight mask in applyBodysuitHead.
        for (let part = node; part && part !== model; part = part.parent) {
          if (/mask/i.test(part.name)) return;
        }
        if (variant === 'B' &&
            (node.name === 'Circle' || node.geometry?.name === 'Circle' || node.parent?.name === 'Circle')) {
          gumMesh = node;
          gumBone = findGumBone(node);
          finishBubbleGum(THREE, node, { still: reducedMotion }).follow(gumBone ?? node);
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
              if (node.isSkinnedMesh) node.frustumCulled = false;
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
            // A cached skinned bounding sphere can lag behind the rooftop pose.
            // Keep attached accessories subject to normal GPU clipping and depth.
            if (node.isSkinnedMesh) node.frustumCulled = false;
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
          if (finish.map === leopardMap) {
            if (venus) {
              seamlessPrint(finish);
              if (headMask) {
                wear = addCapri(THREE, node, finish);
              }
            }
            prints.add(finish);
          }
          return finish;
        };
        node.material = Array.isArray(node.material) ? node.material.map(prepare) : prepare(node.material);
      });
    }
    model.traverse(node => { if (node.isMesh) node.castShadow = true; });
    const { nails = null, face = null } = venus?.dress(silverEnvMap) ?? {};
    face?.follow(gumBone, reducedMotion);
    // Loose rings that slide and jingle take the place of the cuff she was modelled with.
    const cuff = variant === 'B' ? jewelry.get('bracelet') : null;
    const bangles = cuff ? createBangles({ THREE, model, material: metals.get(cuff[0]) }) : null;
    if (bangles) {
      metals.set(bangles.mesh, metals.get(cuff[0]));
      for (const part of cuff) part.visible = false;
      jewelry.set('bracelet', [bangles.mesh]); // So the wardrobe's bracelet button takes these off.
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
    const {
      headBone: resolvedHeadBone,
      neckBone: resolvedNeckBone,
      chestBone: resolvedChestBone,
    } = resolveHeadNeckBones(model, faceBone);
    const headTrackFlags = {
      idle: clipTargetsBoneRotation(idleClip, resolvedHeadBone?.name),
      walk: clipTargetsBoneRotation(walkClip, resolvedHeadBone?.name),
      hop: clipTargetsBoneRotation(hoppingClip, resolvedHeadBone?.name),
    };
    const neckTrackFlags = {
      idle: clipTargetsBoneRotation(idleClip, resolvedNeckBone?.name),
      walk: clipTargetsBoneRotation(walkClip, resolvedNeckBone?.name),
      hop: clipTargetsBoneRotation(hoppingClip, resolvedNeckBone?.name),
    };
    const chestTrackFlags = {
      idle: clipTargetsBoneRotation(idleClip, resolvedChestBone?.name),
      walk: clipTargetsBoneRotation(walkClip, resolvedChestBone?.name),
      hop: clipTargetsBoneRotation(hoppingClip, resolvedChestBone?.name),
    };
    const casualChewClip = variant === 'B' && bubbleIdleClip
      ? createCasualChewClip(THREE, bubbleIdleClip, gumBone?.name ?? gumMesh?.name ?? null)
      : null;
    const casualChew = casualChewClip ? mixer.clipAction(casualChewClip) : null;
    if (casualChew) {
      if (THREE.LoopPingPong !== undefined) casualChew.setLoop(THREE.LoopPingPong, Infinity);
      casualChew.setEffectiveTimeScale?.(0.92);
    }
    const isDescendantOf = (node, ancestor) => {
      if (!node || !ancestor) return false;
      for (let cursor = node.parent; cursor; cursor = cursor.parent) {
        if (cursor === ancestor) return true;
      }
      return false;
    };
    const gumUnderHead = isDescendantOf(gumBone, faceBone) || isDescendantOf(gumBone, resolvedHeadBone);
    const walkDrivesGumTransform = Boolean(
      walkClip?.tracks?.some(track =>
        isGumTrack(track, gumBone?.name ?? null, gumMesh?.name ?? null)
        && /\.(position|quaternion)$/.test(String(track?.name || '')),
      ),
    );
    const bubbleOverlayOptions = { scaleOnly: !gumUnderHead && walkDrivesGumTransform };
    const bubbleOverlayClip = variant === 'B' && bubbleIdleClip
      ? createBubbleOverlayClip(THREE, bubbleIdleClip, gumBone?.name ?? null, gumMesh?.name ?? null, bubbleOverlayOptions)
      : null;
    const walkWithoutGumClip = variant === 'B' && walkClip && bubbleOverlayClip
      ? createWalkWithoutGumClip(THREE, walkClip, gumBone?.name ?? null, gumMesh?.name ?? null, bubbleOverlayOptions)
      : null;
    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
    const walkBubble = walkWithoutGumClip ? mixer.clipAction(walkWithoutGumClip) : walkAction;
    const bubbleOverlay = bubbleOverlayClip ? mixer.clipAction(bubbleOverlayClip) : null;
    return {
      variant,
      armDrift: variant === 'B' ? createArmDrift(THREE, motionVisual) : null,
      climb: variant === 'B' && playerRoot ? createVenusClimb(THREE, playerRoot, motionVisual) : null,
      fall: variant === 'B' && playerRoot ? createVenusFall(THREE, playerRoot, motionVisual) : null,
      jumpPose: variant === 'B' && playerRoot ? createVenusJumpPose(THREE, playerRoot, motionVisual) : null,
      height: playerHeight,
      footprint: playerFootprint(variant, (bounds.max.x - bounds.min.x) * visual.scale.x,
        (bounds.max.z - bounds.min.z) * visual.scale.z, playerHeight),
      mixer,
      motionVisual, squash: new THREE.Vector3(1, 1, 1), unitScale: new THREE.Vector3(1, 1, 1), spin: 0, spinning: false,
      visual,
      lounge: variant === 'B' && playerRoot ? createVenusLounge(THREE, playerRoot, motionVisual) : null,
      react: variant === 'B' && playerRoot ? createVenusReact(THREE, playerRoot, motionVisual) : null,
      fuss: variant === 'B' && playerRoot ? createVenusFuss(THREE, playerRoot, motionVisual, { bangles }) : null,
      shoes, prints, metals, jewelry, bangles, gumMesh, gumBone, faceBone, face, nails, wear,
      shoeMakers: venus?.shoeMakers(silverEnvMap) ?? null,
      headBone: resolvedHeadBone,
      neckBone: resolvedNeckBone,
      chestBone: resolvedChestBone,
      headTrackFlags,
      neckTrackFlags,
      chestTrackFlags,
      baseVisualY: visual.position.y,
      hop: hoppingClip ? mixer.clipAction(hoppingClip.clone()) : null,
      walk: walkAction,
      walkBubble,
      bubbleOverlay,
      idle: idleClip && idleClip !== walkClip ? mixer.clipAction(idleClip) : null,
      casualChew,
      gumPopStartTime: findGumPopStartTime(bubbleIdleClip, gumBone?.name ?? gumMesh?.name ?? null),
    };
  };
}

/** Seek just before the first real inflated-bubble collapse, using the model's own scale track. */
export function findGumPopStartTime(clip, targetName = null, leadSeconds = .18) {
  const track = clip?.tracks?.find(track => {
    const name = String(track?.name ?? '');
    return name.endsWith('.scale') && (targetName
      ? name === `${targetName}.scale` || name.endsWith(`.${targetName}.scale`)
      : /circle\.scale$/i.test(name));
  });
  if (!track?.times?.length || track.values?.length < track.times.length * 3) return 0;
  let peak = 0;
  for (let i = 0; i < track.times.length; i++) {
    const size = Math.min(...Array.from(track.values.slice(i * 3, i * 3 + 3), Math.abs));
    if (peak >= GUM_POP_PEAK && size < peak * .55) {
      return Math.max(0, track.times[i] - Math.max(.12, Math.min(.3, leadSeconds)));
    }
    peak = Math.max(peak, size);
  }
  return 0;
}

/**
 * Extracts the casual gum-chewing phase of Venus's IDLE BUBBLE GUM clip, ending cleanly
 * at the last chew collapse before the exaggerated bubble-blowing inflation begins.
 */
export function createCasualChewClip(THREE, idleClip, gumTargetName = null) {
  if (!idleClip || !Number.isFinite(idleClip.duration) || idleClip.duration <= 0.4) return null;
  if (typeof THREE?.AnimationUtils?.subclip !== 'function') return null;

  let endTime = Math.min(idleClip.duration * 0.64, 2.33);
  if (Array.isArray(idleClip.tracks)) {
    const normalizedGum = gumTargetName ? String(gumTargetName).replace(/[^a-z0-9]/gi, '').toLowerCase() : '';
    const scaleTrack = idleClip.tracks.find(track => {
      const name = String(track?.name || '');
      if (!name.endsWith('.scale')) return false;
      const trackNode = name.slice(0, -'.scale'.length).split('.').pop() || '';
      if (gumTargetName && (name === `${gumTargetName}.scale` || name.endsWith(`.${gumTargetName}.scale`))) {
        return true;
      }
      if (normalizedGum && trackNode.replace(/[^a-z0-9]/gi, '').toLowerCase() === normalizedGum) {
        return true;
      }
      return /circle\.scale$/i.test(name);
    });
    if (scaleTrack?.times?.length && scaleTrack?.values?.length >= scaleTrack.times.length * 3) {
      let inflateIdx = -1;
      for (let i = 0; i < scaleTrack.times.length; i++) {
        const sx = Math.abs(scaleTrack.values[i * 3]);
        const sy = Math.abs(scaleTrack.values[i * 3 + 1]);
        const sz = Math.abs(scaleTrack.values[i * 3 + 2]);
        if (Math.min(sx, sy, sz) >= 0.16) {
          inflateIdx = i;
          break;
        }
      }
      if (inflateIdx > 0) {
        let collapseTime = scaleTrack.times[inflateIdx - 1];
        for (let i = inflateIdx - 1; i >= 0; i--) {
          const sx = Math.abs(scaleTrack.values[i * 3]);
          const sy = Math.abs(scaleTrack.values[i * 3 + 1]);
          const sz = Math.abs(scaleTrack.values[i * 3 + 2]);
          if (Math.min(sx, sy, sz) < 0.025) {
            collapseTime = scaleTrack.times[i];
            break;
          }
        }
        if (Number.isFinite(collapseTime) && collapseTime > 0.6) {
          endTime = Math.min(collapseTime, idleClip.duration);
        }
      }
    }
  }

  const startTime = endTime > 1.25 ? 0.33 : 0;
  const fps = 30;
  const startFrame = Math.max(0, Math.round(startTime * fps));
  const endFrame = Math.max(startFrame + 6, Math.round(endTime * fps));
  try {
    return THREE.AnimationUtils.subclip(idleClip, `${idleClip.name || 'idle'}_casual_chew`, startFrame, endFrame, fps);
  } catch {
    return null;
  }
}

function isGumTrack(track, gumBoneName = null, gumMeshName = null, { scaleOnly = false } = {}) {
  const raw = String(track?.name || '');
  const propSplit = raw.lastIndexOf('.');
  if (propSplit <= 0) return false;
  const prop = raw.slice(propSplit + 1);
  if (scaleOnly && prop !== 'scale' && prop !== 'morphTargetInfluences') return false;
  const nodePath = raw.slice(0, propSplit);
  const nodeLeaf = nodePath.split('.').pop() || '';
  const normPath = nodePath.replace(/[^a-z0-9]/gi, '').toLowerCase();
  const normLeaf = nodeLeaf.replace(/[^a-z0-9]/gi, '').toLowerCase();
  const candidates = [gumBoneName, gumMeshName].filter(Boolean);
  for (const candidate of candidates) {
    const text = String(candidate);
    if (nodePath === text || nodePath.endsWith(`.${text}`)) return true;
    const normCandidate = text.replace(/[^a-z0-9]/gi, '').toLowerCase();
    if (normCandidate && (normPath === normCandidate || normLeaf === normCandidate)) return true;
  }
  return /^circle$/i.test(nodeLeaf);
}

/**
 * Extracts only the bubblegum bone/mesh tracks from Venus's IDLE BUBBLE GUM clip
 * so she can inflate and pop bubbles while her full-body walk clip drives her stride.
 */
export function createBubbleOverlayClip(THREE, idleClip, gumBoneName = null, gumMeshName = null, options = {}) {
  if (!idleClip || !Array.isArray(idleClip.tracks) || typeof THREE?.AnimationClip !== 'function') return null;
  const tracks = idleClip.tracks
    .filter(track => isGumTrack(track, gumBoneName, gumMeshName, options))
    .map(track => (typeof track?.clone === 'function' ? track.clone() : track));
  if (!tracks.length) return null;
  return new THREE.AnimationClip(
    `${idleClip.name || 'idle'}_bubble_overlay`,
    idleClip.duration,
    tracks,
  );
}

/**
 * Removes bubblegum tracks from Venus's walk clip so the walk cycle never fights
 * the layered bubblegum overlay action over the gum bone's transform/scale.
 */
export function createWalkWithoutGumClip(THREE, walkClip, gumBoneName = null, gumMeshName = null, options = {}) {
  if (!walkClip || !Array.isArray(walkClip.tracks) || typeof THREE?.AnimationClip !== 'function') return null;
  const filtered = walkClip.tracks.filter(track => !isGumTrack(track, gumBoneName, gumMeshName, options));
  if (filtered.length === walkClip.tracks.length) return null;
  return new THREE.AnimationClip(
    `${walkClip.name || 'walk'}_without_gum`,
    walkClip.duration,
    filtered.map(track => (typeof track?.clone === 'function' ? track.clone() : track)),
  );
}

export function loadPlayerAsset(loader, key) {
  const files = {
    B: [VENUS_URL],
    Q: [Q_MODEL_URL],
    walker: ['walker.glb', 'walkerwithcowrieanklet.glb'],
    mother: ['mothershipwithrest.glb', 'mothership.glb'],
  }[key];
  const load = file => loader.loadAsync(file.startsWith('/') ? file : new URL(file, MODEL_URL).href);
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


export function measureGumBubble(target) {
  if (!target?.scale) return 0;
  const { x, y, z } = target.scale;
  return Math.min(Math.abs(x), Math.abs(y), Math.abs(z));
}

export function createIdleBubbleVariation(random = Math.random) {
  let factor = 1, adjustedScale = null;
  return {
    apply(target, authoredSize, startsBubble, rideMultiplier = 1) {
      if (authoredSize < .2) return;
      if (startsBubble) factor = random() < .35 ? 1.5 + random() * .3 : 1;
      // Ease into the extra volume as the authored bubble inflates.
      const growth = Math.min(1, (authoredSize - .2) / .55);
      const multiplier = (1 + (factor - 1) * growth * growth * (3 - 2 * growth)) *
        (1 + (rideMultiplier - 1) * growth * growth * (3 - 2 * growth));
      if (multiplier === 1) return;
      target.scale.multiplyScalar(multiplier);
      adjustedScale = { scale: target.scale, multiplier };
    },
    restore() {
      if (!adjustedScale) return;
      adjustedScale.scale.multiplyScalar(1 / adjustedScale.multiplier);
      adjustedScale = null;
    },
  };
}

// Eight directions, each covering an equal slice around the thumbstick's resting middle.
export function stickDirections(x, y) {
  const push = Math.hypot(x, y), held = [];
  if (push < .25) return held;
  const slice = Math.sin(Math.PI / 8);
  if (x / push < -slice) held.push('left');
  if (x / push > slice) held.push('right');
  if (y / push < -slice) held.push('forward');
  if (y / push > slice) held.push('backward');
  return held;
}

// Chromium and Firefox send pinch as small Ctrl-wheel deltas.
// Safari reports a cumulative scale relative to gesturestart.
// Fingers on a touch screen are followed directly, so every phone zooms alike.
export function bindCameraZoom(canvas, playing, motion, onZoom) {
  let scale = null, spread = 0;
  const fingers = new Map();
  const measure = () => {
    const [a, b] = fingers.values();
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    spread = measure();
  });
  canvas.addEventListener('pointermove', event => {
    if (!fingers.has(event.pointerId)) return;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const next = measure();
    if (playing() && spread && next) { motion.zoom(1000 * Math.log(spread / next)); onZoom?.(); }
    spread = next;
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, event => { if (fingers.delete(event.pointerId)) spread = measure(); });
  }
  canvas.addEventListener('wheel', event => {
    if (!playing()) return;
    event.preventDefault();
    if (event.ctrlKey && scale !== null) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    motion.zoom(event.deltaY * unit * (event.ctrlKey ? 10 : 1));
    onZoom?.();
  }, { passive: false });

  canvas.addEventListener('gesturestart', event => {
    if (!playing()) return;
    event.preventDefault();
    scale = event.scale || 1;
  }, { passive: false });
  canvas.addEventListener('gesturechange', event => {
    if (scale === null || !playing() || !(event.scale > 0)) return;
    event.preventDefault();
    if (fingers.size > 1) { scale = event.scale; return; }
    // Invert the scale ratio for the camera's exponential distance control.
    motion.zoom(1000 * Math.log(scale / event.scale));
    scale = event.scale;
    onZoom?.();
  }, { passive: false });
  canvas.addEventListener('gestureend', () => { scale = null; });
  return { get fingers() { return fingers.size; } };
}
