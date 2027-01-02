import { createWalkFootsteps } from './walk-footsteps.js';
// Society of the Home Leopards lightweight cinematic character instances.
//
// Shares Venus's GLB model geometry, textures, and animation clips across all five
// members using SkeletonUtils.clone(), while giving the other members independent:
//   - skeletons & AnimationMixers
//   - positions, rotations, and visibility / activation states
//   - two-tone leopard-print PBR materials (isolated from Venus's customizer)
//   - BBL transformation states ('B' pre-BBL biped vs 'Q' post-BBL quadruped)
//   - skeletal accessory sockets & built-in accessory visibility controls

import { createBangles } from './bangles.js?v=blue-signs-v1';
import { finishBubbleGum, findGumBone } from './bubble-gum.js?v=society-v1';
import { createHeadMask } from './idia-bodysuit.js?v=playable-head-finish';
import {
  SOCIETY_ACCESSORY_SLOTS,
  SOCIETY_MEMBER_BY_ID,
  SOCIETY_NPC_MEMBER_IDS,
  SOCIETY_PREVIEW_LINEUP_ORDER,
  SOCIETY_SKELETAL_SOCKET_DEFINITIONS,
  createDefaultAccessoryConfig,
  societyColorPresets,
} from './society-presets.js?v=society-v1';
import {
  createSocietyLeopardMaterial,
  getSharedLeopardTexture,
} from './society-leopard-material.js?v=society-v1';
import {
  createIdiaMetalGlints,
  partitionJewelryMeshes,
  getSocietyMemberGlintProfile,
  buildJewelryGlintSlots,
  getSharedStarGlintLengthTextures,
} from './idia-metal-glints.js?v=society-v1';

const PLAYER_HEIGHT = 11;
const QUADRUPED_HEIGHT_SCALE = 1.85;
const SHOE_CLEARANCE = 0.015;
const HEAD_BONE_PATTERN = /^(?:mixamorig\d*|def|bip01)?headx?$/;
const SILVER_ACCESSORY_PATTERN = /^(?:shoes?(?:one|two|three|four|left|right|l|r)?|glass(?:es)?|ears?(?:rings?|left|right|l|r)?|neck(?:lace)?|model002|bangles?)(?:\d+)?$/i;
const SHOE_NAME_PATTERN = /^shoes?(?:one|two|three|four|left|right|l|r)?\d*$/i;
const BODYSUIT_NAME_PATTERN = /^muse(?:one|two|three)?\d*$/i;

function normalizeNodeName(name) {
  return String(name || '').replace(/[\s_.-]/g, '').toLowerCase();
}

const WALK_LEG_OR_ROOT_TRACK_PATTERN = /(?:^|\.)(?:root\.x|thigh_stretch\.[lr]|leg_stretch\.[lr]|foot\.[lr]|toes_01\.[lr])\.(?:quaternion|position)$/i;

/**
 * Removes single-frame IK knee-snap spikes, quaternion hemisphere sign flips,
 * and loop-seam discontinuities from a looping Biped walk AnimationClip in place
 * on a single cloned clip shared across all character instances.
 */
export function smoothLoopingWalkClip(clip) {
  if (!clip || !Array.isArray(clip.tracks) || typeof clip.clone !== 'function') {
    return clip;
  }

  const smoothed = clip.clone();
  for (const track of smoothed.tracks) {
    if (!track || !track.times || !track.values) continue;
    const count = track.times.length;
    if (count < 8) continue;

    const stride = Math.round(track.values.length / count);
    if ((stride !== 3 && stride !== 4) || stride * count !== track.values.length) continue;

    const trackName = String(track.name || '');
    if (stride === 3 && /\.scale$/i.test(trackName)) continue;

    const passes = WALK_LEG_OR_ROOT_TRACK_PATTERN.test(trackName) ? 4 : 1;
    const cycleLen = count - 1;
    const vals = track.values;

    if (stride === 4) {
      // Enforce continuous quaternion hemisphere across all samples first.
      for (let i = 1; i < count; i++) {
        const o0 = (i - 1) * 4;
        const o1 = i * 4;
        const dot =
          vals[o0] * vals[o1] +
          vals[o0 + 1] * vals[o1 + 1] +
          vals[o0 + 2] * vals[o1 + 2] +
          vals[o0 + 3] * vals[o1 + 3];
        if (dot < 0) {
          vals[o1] = -vals[o1];
          vals[o1 + 1] = -vals[o1 + 1];
          vals[o1 + 2] = -vals[o1 + 2];
          vals[o1 + 3] = -vals[o1 + 3];
        }
      }

      const next = new Float32Array(cycleLen * 4);
      for (let p = 0; p < passes; p++) {
        for (let i = 0; i < cycleLen; i++) {
          const ip = (i - 1 + cycleLen) % cycleLen;
          const inx = (i + 1) % cycleLen;
          const o = i * 4;
          const op = ip * 4;
          const on = inx * 4;

          const cx = vals[o], cy = vals[o + 1], cz = vals[o + 2], cw = vals[o + 3];
          let px = vals[op], py = vals[op + 1], pz = vals[op + 2], pw = vals[op + 3];
          let nx = vals[on], ny = vals[on + 1], nz = vals[on + 2], nw = vals[on + 3];

          if (cx * px + cy * py + cz * pz + cw * pw < 0) {
            px = -px; py = -py; pz = -pz; pw = -pw;
          }
          if (cx * nx + cy * ny + cz * nz + cw * nw < 0) {
            nx = -nx; ny = -ny; nz = -nz; nw = -nw;
          }

          const x = 0.25 * px + 0.5 * cx + 0.25 * nx;
          const y = 0.25 * py + 0.5 * cy + 0.25 * ny;
          const z = 0.25 * pz + 0.5 * cz + 0.25 * nz;
          const w = 0.25 * pw + 0.5 * cw + 0.25 * nw;
          const len = Math.hypot(x, y, z, w) || 1;
          next[o] = x / len;
          next[o + 1] = y / len;
          next[o + 2] = z / len;
          next[o + 3] = w / len;
        }

        for (let k = 0; k < next.length; k++) vals[k] = next[k];
        for (let i = 1; i < cycleLen; i++) {
          const o0 = (i - 1) * 4;
          const o1 = i * 4;
          const dot =
            vals[o0] * vals[o1] +
            vals[o0 + 1] * vals[o1 + 1] +
            vals[o0 + 2] * vals[o1 + 2] +
            vals[o0 + 3] * vals[o1 + 3];
          if (dot < 0) {
            vals[o1] = -vals[o1];
            vals[o1 + 1] = -vals[o1 + 1];
            vals[o1 + 2] = -vals[o1 + 2];
            vals[o1 + 3] = -vals[o1 + 3];
          }
        }
      }

      // Close loop seam seamlessly: end frame matches start frame in nearest hemisphere.
      const lastPrev = (cycleLen - 1) * 4;
      const last = cycleLen * 4;
      const seamSign =
        (vals[lastPrev] * vals[0] +
          vals[lastPrev + 1] * vals[1] +
          vals[lastPrev + 2] * vals[2] +
          vals[lastPrev + 3] * vals[3]) < 0
          ? -1
          : 1;
      vals[last] = vals[0] * seamSign;
      vals[last + 1] = vals[1] * seamSign;
      vals[last + 2] = vals[2] * seamSign;
      vals[last + 3] = vals[3] * seamSign;
    } else {
      const next = new Float32Array(cycleLen * 3);
      for (let p = 0; p < passes; p++) {
        for (let i = 0; i < cycleLen; i++) {
          const ip = (i - 1 + cycleLen) % cycleLen;
          const inx = (i + 1) % cycleLen;
          const o = i * 3;
          const op = ip * 3;
          const on = inx * 3;
          next[o] = 0.25 * vals[op] + 0.5 * vals[o] + 0.25 * vals[on];
          next[o + 1] = 0.25 * vals[op + 1] + 0.5 * vals[o + 1] + 0.25 * vals[on + 1];
          next[o + 2] = 0.25 * vals[op + 2] + 0.5 * vals[o + 2] + 0.25 * vals[on + 2];
        }
        for (let k = 0; k < next.length; k++) vals[k] = next[k];
      }
      const last = cycleLen * 3;
      vals[last] = vals[0];
      vals[last + 1] = vals[1];
      vals[last + 2] = vals[2];
    }
  }

  return smoothed;
}

/**
 * Loads each shared character GLB once (Biped 'B', Quadruped 'Q') and produces
 * skeleton-aware clones sharing all underlying BufferGeometries and AnimationClips.
 */
export function createSharedCharacterAssetStore({
  loader,
  SkeletonUtils,
  modelUrls,
}) {
  const masters = new Map();
  const pending = new Map();
  let cloneCount = 0;

  function loadMaster(form, onProgress) {
    const key = form === 'Q' ? 'Q' : 'B';
    if (masters.has(key)) return Promise.resolve(masters.get(key));
    if (!pending.has(key)) {
      const url = modelUrls?.[key];
      if (!url) {
        return Promise.reject(new Error(`Missing shared model URL for form "${key}"`));
      }
      const promise = loader.loadAsync(url, onProgress).then(gltf => {
        const rawAnimations = Array.isArray(gltf.animations) ? gltf.animations : [];
        const animations = key === 'B'
          ? rawAnimations.map(clip => {
            const clipName = String(clip?.name || '');
            const tail = clipName.split('|').pop().trim();
            return (/^walk$/i.test(tail) || /walk/i.test(clipName))
              ? smoothLoopingWalkClip(clip)
              : clip;
          })
          : rawAnimations;
        const record = {
          form: key,
          url,
          scene: gltf.scene,
          animations,
        };
        masters.set(key, record);
        return record;
      }).finally(() => {
        pending.delete(key);
      });
      pending.set(key, promise);
    }
    return pending.get(key);
  }

  async function acquireClone(form, onProgress) {
    const master = await loadMaster(form, onProgress);
    const clonedScene = SkeletonUtils.clone(master.scene);
    cloneCount += 1;
    return {
      form: master.form,
      scene: clonedScene,
      animations: master.animations,
    };
  }

  return {
    loadMaster,
    acquireClone,
    hasMaster: form => masters.has(form === 'Q' ? 'Q' : 'B'),
    getLoadedForms: () => Array.from(masters.keys()),
    getStats: () => ({
      loadedMasters: masters.size,
      loadedForms: Array.from(masters.keys()),
      clonesIssued: cloneCount,
    }),
  };
}

/**
 * Inspects a cloned Venus GLB rig to catalog built-in accessory meshes and create
 * named skeletal attachment sockets for future personalized accessories (earrings,
 * hairstyles, sunglasses, handbags, shoes, bracelets, necklaces).
 */
export function buildAccessoryRig(THREE, model) {
  const builtInMeshes = new Map(Object.keys(SOCIETY_ACCESSORY_SLOTS).map(slot => [slot, []]));
  const bonesBySocketId = new Map();
  const sockets = new Map();
  const shoes = [];
  let faceBone = null;

  model.traverse(node => {
    if (node.isBone) {
      const clean = normalizeNodeName(node.name);
      if (/^(?:mixamorig\d*|def|bip01)?headx$/.test(clean)) faceBone = node;
      else if (!faceBone && /^(?:mixamorig\d*|def|bip01)?head$/.test(clean)) faceBone = node;

      for (const def of SOCIETY_SKELETAL_SOCKET_DEFINITIONS) {
        if (bonesBySocketId.has(def.id)) continue;
        if (def.patterns.some(pattern => pattern.test(clean))) {
          bonesBySocketId.set(def.id, node);
        }
      }
      return;
    }

    if (!node.isMesh) return;
    for (let part = node; part && part !== model; part = part.parent) {
      if (part.isBone) break;
      const clean = normalizeNodeName(part.name);
      if (SHOE_NAME_PATTERN.test(clean) && !shoes.includes(node)) {
        shoes.push(node);
      }
      for (const [slotKey, spec] of Object.entries(SOCIETY_ACCESSORY_SLOTS)) {
        if (spec.builtInPattern.test(clean)) {
          const list = builtInMeshes.get(slotKey);
          if (!list.includes(node)) list.push(node);
        }
      }
    }
  });

  // Create reusable empty Group anchors on discovered skeletal bones so future
  // accessory meshes can attach without re-exporting or modifying the base GLB.
  for (const [socketId, bone] of bonesBySocketId) {
    const anchor = new THREE.Group();
    anchor.name = `society-socket-${socketId}`;
    bone.add(anchor);
    sockets.set(socketId, anchor);
  }

  // Resolve preferred default socket per logical accessory slot.
  const slotToSocket = {
    earrings: 'head',
    hairstyle: 'head',
    sunglasses: 'head',
    necklace: sockets.has('neck') ? 'neck' : 'chest',
    bracelet: sockets.has('rightForearm') ? 'rightForearm' : 'rightHand',
    handbag: sockets.has('rightHand') ? 'rightHand' : 'rightForearm',
    shoes: sockets.has('leftFoot') ? 'leftFoot' : 'hips',
  };

  return {
    builtInMeshes,
    bonesBySocketId,
    sockets,
    slotToSocket,
    shoes,
    faceBone,
  };
}

function selectAnimationClips(animations, form) {
  const hoppingClip = form === 'Q'
    ? animations.find(clip => /^hopping$/i.test(clip.name.split('|').pop().trim()))
    : null;
  const walkClip = hoppingClip
    ?? animations.find(clip =>
      /^walk$/i.test(clip.name.split('|').pop().trim()) ||
      (form !== 'Q' && /walk/i.test(clip.name)))
    ?? null;
  const bubbleIdleClip = form === 'B'
    ? animations.find(clip => /\bidle\s*bubble\b/i.test(clip.name.replace(/[._-]/g, ' ')))
    : null;
  const idleClip = bubbleIdleClip ?? animations.find(clip => /idle|stand|rest/i.test(clip.name)) ?? null;
  return {
    walkClip,
    idleClip: idleClip && idleClip !== walkClip ? idleClip : null,
    hopClip: hoppingClip,
  };
}

/**
 * Prepares a single lightweight cloned form ('B' or 'Q') for a Society member.
 * Clones ONLY the member's two-tone leopard material; shares geometry, textures,
 * silver accessory material, and animation clips. Gum and bangles move, so each member has her own.
 */
function prepareMemberForm({
  THREE,
  model,
  animations,
  form,
  colors,
  sharedMaterials,
  castShadow = false,
  receiveShadow = false,
  reducedMotion = () => false,
}) {
  const bounds = new THREE.Box3().setFromObject(model, true);
  const rawHeight = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(rawHeight) || rawHeight <= 0) {
    throw new Error(`Society cloned model (${form}) has invalid bounds.`);
  }

  const visual = new THREE.Group();
  visual.add(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const targetHeight = form === 'Q' ? PLAYER_HEIGHT * QUADRUPED_HEIGHT_SCALE : PLAYER_HEIGHT;
  visual.scale.setScalar(targetHeight / rawHeight);
  visual.position.set(-center.x, -bounds.min.y, -center.z).multiplyScalar(visual.scale.x);

  const accessoryRig = buildAccessoryRig(THREE, model);
  const leopardMap = getSharedLeopardTexture(THREE, form === 'Q' ? 3 : 1);
  const memberPrintMaterials = [];
  const headMaskByGeo = new WeakMap();

  // Create at most one two-tone material per head-mask configuration on this form.
  let plainLeopardMat = null;
  const getPlainLeopard = () => {
    if (!plainLeopardMat) {
      plainLeopardMat = createSocietyLeopardMaterial(THREE, {
        variant: form,
        baseColor: colors.baseColor,
        spotColor: colors.spotColor,
        leopardMap,
      });
      memberPrintMaterials.push(plainLeopardMat);
    }
    return plainLeopardMat;
  };

  let gum = null;
  model.traverseVisible(node => {
    if (!node.isMesh) return;
    node.castShadow = castShadow;
    node.receiveShadow = receiveShadow;

    // Standalone masks retain their imported finish.
    for (let part = node; part && part !== model; part = part.parent) {
      if (/mask/i.test(part.name)) return;
    }

    if (form === 'B' &&
        (node.name === 'Circle' || node.geometry?.name === 'Circle' || node.parent?.name === 'Circle')) {
      gum = finishBubbleGum(THREE, node, { still: reducedMotion });
      gum.follow(findGumBone(node) ?? node);
      return;
    }

    // Silver accessories (shoes, glasses, earrings, necklace, bangles) share one metallic material.
    let isSilverAccessory = false;
    let isLeopardBodysuit = form === 'Q';
    for (let part = node; part && part !== model; part = part.parent) {
      const clean = normalizeNodeName(part.name);
      if (SILVER_ACCESSORY_PATTERN.test(clean)) {
        isSilverAccessory = true;
        break;
      }
      if (BODYSUIT_NAME_PATTERN.test(clean)) {
        isLeopardBodysuit = true;
      }
    }

    if (isSilverAccessory) {
      node.material = sharedMaterials.silver;
      return;
    }

    if (isLeopardBodysuit) {
      let headMask = headMaskByGeo.get(node.geometry);
      if (headMask === undefined) {
        headMask = createHeadMask(node.geometry, node.skeleton, HEAD_BONE_PATTERN);
        headMaskByGeo.set(node.geometry, headMask);
      }
      if (headMask) {
        const headedMat = createSocietyLeopardMaterial(THREE, {
          variant: form,
          baseColor: colors.baseColor,
          spotColor: colors.spotColor,
          leopardMap,
          headMask,
          mesh: node,
        });
        memberPrintMaterials.push(headedMat);
        node.material = headedMat;
      } else {
        node.material = getPlainLeopard();
      }
      return;
    }

    // Any remaining body/skin/hair meshes keep their shared material properties with fog disabled
    // without touching Venus's materials.
    const prepareOther = mat => {
      if (!mat) return mat;
      if (mat.fog !== false) {
        const copy = mat.clone();
        copy.fog = false;
        if (copy.emissive?.getHex?.() === 0 && !copy.emissiveMap) {
          copy.emissive.copy(copy.color);
          copy.emissiveMap = copy.map;
          copy.emissiveIntensity = 0.4;
        }
        return copy;
      }
      return mat;
    };
    node.material = Array.isArray(node.material)
      ? node.material.map(prepareOther)
      : prepareOther(node.material);
  });

  // Loose rings take the place of the cuff the model carries, as they do on Venus.
  const cuff = accessoryRig.builtInMeshes.get('bracelet');
  const bangles = form === 'B' && cuff?.length ? createBangles({ THREE, model, material: sharedMaterials.silver }) : null;
  if (bangles) {
    bangles.mesh.castShadow = castShadow;
    for (const part of cuff) part.visible = false;
    accessoryRig.builtInMeshes.set('bracelet', [bangles.mesh]);
  }

  const mixer = new THREE.AnimationMixer(model);
  const { walkClip, idleClip, hopClip } = selectAnimationClips(animations, form);

  return {
    form,
    height: targetHeight,
    visual,
    model,
    baseVisualY: visual.position.y,
    walkGroundLift: null,
    idleGroundLift: null,
    mixer,
    walk: walkClip ? mixer.clipAction(walkClip) : null,
    idle: idleClip ? mixer.clipAction(idleClip) : null,
    hop: hopClip ? mixer.clipAction(hopClip) : null,
    printMaterials: memberPrintMaterials,
    accessoryRig,
    gum,
    bangles,
    customAttachments: new Map(),
  };
}

/**
 * Creates a complete Society five-member ensemble controller.
 * - VENUS ('society-venus') wraps the existing playable idiaPlayer (never duplicated).
 * - the other members are lightweight cinematic NPCs created lazily from the shared GLB cache.
 * - All four NPCs start deactivated (visible = false, zero mixer updates) so ordinary
 *   gameplay has zero added cost unless a cinematic or dev preview explicitly activates them.
 */
export function createSocietyEnsemble({
  THREE,
  world,
  assetStore,
  silverEnvMap,
  colorRegistry = societyColorPresets,
  venusAdapter = null,
  groundAt = () => 0,
  onHeelStrike = null,
  lightAt = null,
  camera = null,
  isPointVisible = null,
  glintsEnabled = () => true,
  reducedMotion = () => false,
}) {
  const group = new THREE.Group();
  group.name = 'society-ensemble-root';
  group.visible = false;
  world.add(group);

  // Single shared metallic material across all four NPC instances.
  const sharedSilver = new THREE.MeshStandardMaterial({
    color: '#d8dce2',
    envMap: silverEnvMap,
    envMapIntensity: 3,
    metalness: 1,
    roughness: 0.04,
    fog: false,
  });
  sharedSilver.defines = { ...sharedSilver.defines, SILVER_FINISH: '' };
  const sharedMaterials = {
    silver: sharedSilver,
  };

  // Pre-allocated scratch helpers (zero GC in per-frame update loop).
  const _box = new THREE.Box3();
  const _worldPos = new THREE.Vector3();

  const members = new Map();
  let disposed = false;

  function createNpcMemberController(memberId) {
    const meta = SOCIETY_MEMBER_BY_ID.get(memberId);
    const root = new THREE.Group();
    root.name = `society-member-${memberId}`;
    root.visible = false;
    group.add(root);

    const forms = new Map(); // 'B' | 'Q' -> preparedForm
    const pendingForms = new Map();
    const accessoryConfig = createDefaultAccessoryConfig();

    let active = false;
    let currentForm = 'B';
    let currentAnim = 'idle';
    let animTimeScale = 1;
    let needsGroundAlign = true;
    const footsteps = new WeakMap();

    function getCurrentColors() {
      return colorRegistry.get(memberId) || { baseColor: '#F65AB0', spotColor: '#3154A5' };
    }

    function applyColorsToAllForms(colors) {
      for (const prepared of forms.values()) {
        for (const mat of prepared.printMaterials) {
          mat.userData?.societyTwoTone?.setColors(colors);
        }
      }
    }

    function applyAccessoryVisibilityToForm(prepared) {
      if (!prepared) return;
      for (const [slot, visible] of Object.entries(accessoryConfig.builtInVisibility)) {
        const meshes = prepared.accessoryRig.builtInMeshes.get(slot);
        if (!meshes) continue;
        for (const mesh of meshes) {
          mesh.visible = Boolean(visible);
        }
      }
    }

    function syncAnimationOnForm(prepared, { phaseOffset = null } = {}) {
      if (!prepared) return;
      prepared.walk?.stop();
      prepared.idle?.stop();
      prepared.hop?.stop();

      let chosen = null;
      if (currentAnim === 'walk' && prepared.walk) {
        chosen = prepared.walk;
      } else if (currentAnim === 'hop' && prepared.hop) {
        chosen = prepared.hop;
      } else {
        chosen = prepared.idle || prepared.walk;
      }

      if (chosen) {
        chosen.setEffectiveTimeScale(animTimeScale);
        chosen.play();
        if (typeof phaseOffset === 'number' && Number.isFinite(phaseOffset)) {
          const duration = chosen.getClip?.()?.duration || 0;
          if (duration > 0) {
            chosen.time = ((phaseOffset % duration) + duration) % duration;
          }
        }
      }
    }

    function measureCurrentSoleLift(prepared) {
      const { visual, accessoryRig, baseVisualY } = prepared;
      const shoes = accessoryRig.shoes;
      let lift = SHOE_CLEARANCE;
      if (shoes.length || prepared.form === 'Q') {
        const floorY = root.getWorldPosition(_worldPos).y;
        root.updateMatrixWorld(true);
        _box.makeEmpty();
        const targets = shoes.length ? shoes : [visual];
        for (let i = 0; i < targets.length; i++) {
          _box.expandByObject(targets[i], true);
        }
        if (!_box.isEmpty()) {
          const soleAtBaseHeight = _box.min.y - (visual.position.y - baseVisualY);
          lift = floorY + SHOE_CLEARANCE - soleAtBaseHeight;
        }
      }
      return lift;
    }

    // Calibrate a single constant ground offset across the entire walk cycle so the
    // lowest planted stance pins cleanly to the pavement while mid-stride heel/toe roll
    // never yanks the whole character body vertically up and down.
    function calibrateWalkGroundLift(prepared) {
      const walkAction = prepared.walk;
      const duration = walkAction?.getClip?.()?.duration || 0;
      if (!walkAction || !(duration > 0)) {
        return measureCurrentSoleLift(prepared);
      }
      const prevTime = walkAction.time;
      const hadPaused = 'paused' in walkAction;
      const hadEnabled = 'enabled' in walkAction;
      const prevPaused = walkAction.paused;
      const prevEnabled = walkAction.enabled;
      const samples = 12;
      let maxLift = -Infinity;
      if (hadEnabled) walkAction.enabled = true;
      if (hadPaused) walkAction.paused = false;
      for (let i = 0; i < samples; i++) {
        walkAction.time = (duration * i) / samples;
        prepared.mixer.update(0);
        const lift = measureCurrentSoleLift(prepared);
        if (Number.isFinite(lift) && lift > maxLift) {
          maxLift = lift;
        }
      }
      walkAction.time = prevTime;
      if (hadPaused) walkAction.paused = prevPaused;
      if (hadEnabled) walkAction.enabled = prevEnabled;
      prepared.mixer.update(0);
      return Number.isFinite(maxLift) ? maxLift : SHOE_CLEARANCE;
    }

    function alignFormToGround(prepared) {
      if (!prepared || !root.visible) return;
      const { visual, baseVisualY } = prepared;
      let lift;
      if (currentAnim === 'walk' && prepared.form !== 'Q') {
        if (prepared.walkGroundLift === null) {
          prepared.walkGroundLift = calibrateWalkGroundLift(prepared);
        }
        lift = prepared.walkGroundLift;
      } else if (currentAnim === 'idle' && prepared.form !== 'Q') {
        if (prepared.idleGroundLift === null) {
          prepared.idleGroundLift = measureCurrentSoleLift(prepared);
        }
        lift = prepared.idleGroundLift;
      } else {
        lift = measureCurrentSoleLift(prepared);
      }
      visual.position.y = baseVisualY + lift;
      needsGroundAlign = false;
    }

    async function ensureForm(form = 'B') {
      const key = form === 'Q' ? 'Q' : 'B';
      if (forms.has(key)) return forms.get(key);
      if (!pendingForms.has(key)) {
        const promise = assetStore.acquireClone(key).then(({ scene: model, animations }) => {
          const prepared = prepareMemberForm({
            THREE,
            model,
            animations,
            form: key,
            colors: getCurrentColors(),
            sharedMaterials,
            castShadow: true,
            receiveShadow: false,
            reducedMotion,
          });
          prepared.visual.visible = key === currentForm;
          root.add(prepared.visual);
          applyAccessoryVisibilityToForm(prepared);
          forms.set(key, prepared);
          if (key === currentForm && active) {
            syncAnimationOnForm(prepared);
            prepared.mixer.update(0);
            alignFormToGround(prepared);
          }
          return prepared;
        }).finally(() => {
          pendingForms.delete(key);
        });
        pendingForms.set(key, promise);
      }
      return pendingForms.get(key);
    }

    function getActiveForm() {
      return forms.get(currentForm) || null;
    }

    let restoreRidePose = null;
    function clearRidePose() {
      restoreRidePose?.();
      restoreRidePose = null;
      root.rotation.z = 0;
    }

    function getMotorcycleLegLength() {
      const prepared = forms.get('B');
      if (!prepared) return null;
      const joints = new Map();
      prepared.model.traverse(node => {
        if (node.isBone) joints.set(node.name.toLowerCase().replace(/[^a-z0-9]/g, ''), node);
      });
      const lengths = [];
      for (const side of ['l', 'r']) {
        const hip = joints.get('thighstretch' + side);
        const knee = joints.get('legstretch' + side);
        const ankle = joints.get('foot' + side);
        if (!hip || !knee || !ankle) continue;
        const joint = knee.getWorldPosition(new THREE.Vector3());
        lengths.push(joint.distanceTo(hip.getWorldPosition(new THREE.Vector3())) +
          joint.distanceTo(ankle.getWorldPosition(new THREE.Vector3())));
      }
      return lengths.length ? lengths.reduce((sum, length) => sum + length, 0) / lengths.length : null;
    }

    const _glintProbe = new THREE.Vector3();
    const _glintTint = { r: 1, g: 1, b: 1 };
    const glintProfile = getSocietyMemberGlintProfile(memberId);
    let jewelryGlints = undefined;

    function clearJewelryGlints() {
      jewelryGlints?.dispose?.();
      jewelryGlints = undefined;
    }

    function ensureJewelryGlints(prepared) {
      if (jewelryGlints !== undefined) return jewelryGlints;
      if (!prepared || prepared.form !== 'B') {
        jewelryGlints = null;
        return null;
      }
      const rawJewelry = partitionJewelryMeshes(prepared.accessoryRig);
      const jewelry = rawJewelry.all.length
        ? rawJewelry
        : partitionJewelryMeshes({ variant: 'B', visual: prepared.visual });
      const visibleEarrings = accessoryConfig.builtInVisibility.earrings !== false ? jewelry.earrings : [];
      const visibleNecklace = accessoryConfig.builtInVisibility.necklace !== false ? jewelry.necklace : [];
      const visibleAll = [...visibleEarrings, ...visibleNecklace];
      if (!visibleAll.length) {
        jewelryGlints = null;
        return null;
      }
      const activeProfileSlots = glintProfile.slots.filter(slot => (
        (slot.kind === 'earrings' && visibleEarrings.length) ||
        (slot.kind === 'necklace' && visibleNecklace.length) ||
        (slot.kind !== 'earrings' && slot.kind !== 'necklace')
      ));
      const slots = buildJewelryGlintSlots(
        { earrings: visibleEarrings, necklace: visibleNecklace, all: visibleAll },
        activeProfileSlots.length ? { ...glintProfile, slots: activeProfileSlots } : glintProfile,
        { includeMultipliers: true },
      );
      const h = prepared.height || PLAYER_HEIGHT;
      const lengthTextures = getSharedStarGlintLengthTextures(THREE);
      jewelryGlints = createIdiaMetalGlints({
        THREE,
        root,
        meshes: visibleAll,
        slots,
        renderOrder: 6,
        depthTest: true,
        cameraOffset: 0.34,
        isPointVisible,
        selfOcclusion: true,
        preserveRayWidth: Boolean(lengthTextures),
        textures: lengthTextures,
        minSize: h * (glintProfile.minSizeRatio + glintProfile.sizeVariationRatio * 0.45),
        sizeVariation: h * glintProfile.sizeVariationRatio,
        burstIntervalMin: glintProfile.burstIntervalMin,
        burstIntervalMax: glintProfile.burstIntervalMax,
        burstMin: glintProfile.burstMin,
        burstMax: glintProfile.burstMax,
        wakeCount: glintProfile.wakeCount,
        wakeStagger: glintProfile.wakeStagger,
        cooldownMin: glintProfile.cooldownMin,
        cooldownMax: glintProfile.cooldownMax,
        durationMin: glintProfile.durationMin,
        durationMax: glintProfile.durationMax,
        rotationBase: glintProfile.rotationBase,
        rotationSpread: glintProfile.rotationSpread,
        spinRate: glintProfile.spinRate,
        sizePulse: glintProfile.sizePulse,
      }) || null;
      return jewelryGlints;
    }

    function updateJewelryGlints(dt, prepared) {
      if (!prepared || prepared.form !== 'B' || !glintsEnabled()) {
        if (jewelryGlints) {
          jewelryGlints.update(0, 0, null);
        }
        return;
      }
      const controller = ensureJewelryGlints(prepared);
      if (!controller) return;
      const sample = typeof lightAt === 'function' ? lightAt(getHeadWorldPosition(_glintProbe)) : null;
      let intensity = 0.85;
      let tint = null;
      if (restoreRidePose) {
        // Motorcycle arrivals catch streetlights, neon, and their own chrome/headlight bounce
        // for dramatic contrast during brief cameos.
        if (sample && sample.intensity > 0.04) {
          intensity = Math.min(1.42, 0.46 + sample.intensity * 0.88);
          _glintTint.r = 0.36 + 0.64 * sample.r;
          _glintTint.g = 0.36 + 0.64 * sample.g;
          _glintTint.b = 0.36 + 0.64 * sample.b;
          tint = _glintTint;
        } else {
          intensity = 0.56;
          _glintTint.r = 0.90;
          _glintTint.g = 0.95;
          _glintTint.b = 1;
          tint = _glintTint;
        }
      } else if (sample) {
        intensity = sample.intensity > 0.02 ? Math.min(1.45, 0.24 + sample.intensity * 0.92) : 0;
        if (intensity > 0) {
          _glintTint.r = 0.32 + 0.68 * sample.r;
          _glintTint.g = 0.32 + 0.68 * sample.g;
          _glintTint.b = 0.32 + 0.68 * sample.b;
          tint = _glintTint;
        }
      }
      controller.update(dt, intensity, tint, camera, sample);
    }

    function setMotorcyclePose(pose, fit, unit) {
      const prepared = getActiveForm();
      if (!prepared || !active) return false;
      clearRidePose();
      prepared.mixer.stopAllAction();
      restoreRidePose = pose(THREE, root, prepared.model, fit, unit);
      if (restoreRidePose) jewelryGlints?.reset?.();
      return Boolean(restoreRidePose);
    }

    function setActive(nextActive) {
      if (!nextActive) clearRidePose();
      active = Boolean(nextActive);
      root.visible = active;
      if (active) {
        group.visible = true;
        const prepared = getActiveForm();
        if (prepared) {
          prepared.visual.visible = true;
          syncAnimationOnForm(prepared);
          prepared.mixer.update(0);
          alignFormToGround(prepared);
        }
      } else {
        jewelryGlints?.update?.(0, 0, null);
        jewelryGlints?.reset?.();
        for (const prepared of forms.values()) {
          prepared.mixer.stopAllAction();
        }
        syncGroupVisibility();
      }
    }

    async function setBblForm(form) {
      clearRidePose();
      const key = form === 'Q' ? 'Q' : 'B';
      if (key !== 'B') clearJewelryGlints();
      const prepared = await ensureForm(key);
      currentForm = key;
      for (const [fKey, fObj] of forms) {
        const isCurrent = fKey === key;
        fObj.visual.visible = isCurrent;
        if (!isCurrent) fObj.mixer.stopAllAction();
      }
      needsGroundAlign = true;
      if (active) {
        syncAnimationOnForm(prepared);
        prepared.mixer.update(0);
        alignFormToGround(prepared);
      }
      return key;
    }

    function setAnimation(mode = 'idle', { timeScale = 1, phaseOffset = null, fadeDuration = 0 } = {}) {
      clearRidePose();
      const previousMode = currentAnim;
      currentAnim = mode;
      animTimeScale = Number.isFinite(timeScale) ? timeScale : 1;
      const prepared = getActiveForm();
      if (prepared && active) {
        const previous = previousMode === 'walk' ? prepared.walk : prepared.idle;
        const next = mode === 'walk' ? prepared.walk : prepared.idle;
        if (fadeDuration > 0 && previous && next && previous !== next && typeof next.crossFadeFrom === 'function') {
          next.reset().setEffectiveTimeScale(animTimeScale).play();
          next.crossFadeFrom(previous, fadeDuration, false);
        } else {
          syncAnimationOnForm(prepared, { phaseOffset });
        }
        prepared.mixer.update(0);
        alignFormToGround(prepared);
      }
    }

    function setPosition(x, y, z) {
      root.position.set(x, y, z);
      const prepared = getActiveForm();
      const hasCachedLift = Boolean(
        prepared &&
        prepared.form !== 'Q' &&
        (
          (currentAnim === 'walk' && prepared.walkGroundLift !== null) ||
          (currentAnim === 'idle' && prepared.idleGroundLift !== null)
        ),
      );
      if (!hasCachedLift) {
        needsGroundAlign = true;
      }
    }

    function setRotationY(yaw, bank = 0) {
      if (root.rotation.order !== 'YXZ') root.rotation.order = 'YXZ';
      root.rotation.y = yaw;
      root.rotation.z = bank;
    }

    function setBuiltInAccessoryVisible(slot, visible) {
      if (!(slot in accessoryConfig.builtInVisibility)) return false;
      accessoryConfig.builtInVisibility[slot] = Boolean(visible);
      for (const prepared of forms.values()) {
        applyAccessoryVisibilityToForm(prepared);
      }
      if (slot === 'earrings' || slot === 'necklace') {
        clearJewelryGlints();
      }
      return true;
    }

    function attachAccessory(slot, object3D, {
      socket = null,
      position = null,
      rotation = null,
      scale = null,
      hideBuiltIn = false,
    } = {}) {
      const prepared = getActiveForm();
      if (!prepared || !object3D) return false;
      const resolvedSocketId = socket || prepared.accessoryRig.slotToSocket[slot] || 'head';
      const anchor = prepared.accessoryRig.sockets.get(resolvedSocketId);
      if (!anchor) return false;

      // Remove any prior attachment in the same slot on this form.
      detachAccessory(slot);

      if (position) object3D.position.set(position.x ?? 0, position.y ?? 0, position.z ?? 0);
      if (rotation) object3D.rotation.set(rotation.x ?? 0, rotation.y ?? 0, rotation.z ?? 0);
      if (scale !== null && scale !== undefined) {
        if (typeof scale === 'number') object3D.scale.setScalar(scale);
        else object3D.scale.set(scale.x ?? 1, scale.y ?? 1, scale.z ?? 1);
      }
      anchor.add(object3D);
      prepared.customAttachments.set(slot, { object3D, socketId: resolvedSocketId, anchor });
      accessoryConfig.attachments[slot] = { socketId: resolvedSocketId, attached: true };
      if (hideBuiltIn) setBuiltInAccessoryVisible(slot, false);
      return true;
    }

    function detachAccessory(slot, { restoreBuiltIn = false } = {}) {
      let removed = false;
      for (const prepared of forms.values()) {
        const record = prepared.customAttachments.get(slot);
        if (record) {
          record.object3D.removeFromParent?.();
          prepared.customAttachments.delete(slot);
          removed = true;
        }
      }
      delete accessoryConfig.attachments[slot];
      if (restoreBuiltIn) setBuiltInAccessoryVisible(slot, true);
      return removed;
    }

    function getHeadWorldPosition(target = new THREE.Vector3()) {
      const prepared = getActiveForm();
      root.updateMatrixWorld(true);
      if (prepared?.accessoryRig?.faceBone) {
        prepared.accessoryRig.faceBone.getWorldPosition(target);
        target.y += prepared.height * (currentForm === 'B' ? 0.14 : 0.12);
        return target;
      }
      root.getWorldPosition(target);
      target.y += (prepared?.height ?? PLAYER_HEIGHT) * 1.04;
      return target;
    }

    function getAccessoryManifest() {
      const prepared = getActiveForm();
      if (!prepared) {
        return {
          memberId,
          form: currentForm,
          loaded: false,
          sockets: [],
          builtInMeshes: {},
          attachments: { ...accessoryConfig.attachments },
        };
      }
      const builtInSummary = {};
      for (const [slot, list] of prepared.accessoryRig.builtInMeshes) {
        builtInSummary[slot] = {
          count: list.length,
          visible: accessoryConfig.builtInVisibility[slot] ?? true,
          meshNames: list.map(m => m.name || m.parent?.name || slot),
        };
      }
      return {
        memberId,
        form: currentForm,
        loaded: true,
        sockets: Array.from(prepared.accessoryRig.sockets.keys()),
        slotToSocket: { ...prepared.accessoryRig.slotToSocket },
        builtInMeshes: builtInSummary,
        attachments: { ...accessoryConfig.attachments },
      };
    }

    function update(dt) {
      if (!active || !root.visible) return;
      const prepared = getActiveForm();
      if (!prepared) return;
      if (!restoreRidePose) {
        const dynamicGroundAlign = currentAnim === 'hop' || prepared.form === 'Q';
        if (dt > 0) {
          const trackHeel = currentAnim === 'walk' && prepared.walk && (prepared.form === 'B' || prepared.form === 'Q');
          const previousTime = prepared.walk?.time;
          prepared.mixer.update(dt);
          if (trackHeel) {
            let emitSteps = footsteps.get(prepared);
            if (!emitSteps) {
              emitSteps = createWalkFootsteps(THREE, prepared.model, prepared.mixer, onHeelStrike);
              footsteps.set(prepared, emitSteps);
            }
            emitSteps(prepared.walk, previousTime, dt);
          }
          if (dynamicGroundAlign || needsGroundAlign) {
            alignFormToGround(prepared);
          }
        } else if (needsGroundAlign) {
          prepared.mixer.update(0);
          alignFormToGround(prepared);
        }
      }
      updateJewelryGlints(dt, prepared);
      if (!(dt > 0)) settleBangles(0); // Posed once for a still.
    }

    // Lets the rings fall where they will on her finished pose. They are silent: only Venus jingles.
    function settleBangles(dt) {
      if (active && root.visible) getActiveForm()?.bangles?.update(dt, reducedMotion());
    }

    function dispose() {
      clearJewelryGlints();
      setActive(false);
      for (const prepared of forms.values()) {
        prepared.mixer.stopAllAction();
        for (const mat of prepared.printMaterials) mat.dispose?.();
        prepared.gum?.material.dispose?.();
        prepared.bangles?.dispose();
        prepared.visual.removeFromParent?.();
      }
      forms.clear();
      root.removeFromParent?.();
    }

    return {
      id: memberId,
      displayName: meta.displayName,
      role: meta.role,
      isPlayableLeader: false,
      root,
      ensureForm,
      setActive,
      setBblForm,
      setTransformed: transformed => setBblForm(transformed ? 'Q' : 'B'),
      setAnimation,
      setMotorcyclePose,
      leaveMotorcycle() { clearRidePose(); setAnimation('walk', { timeScale: 1.8 }); },
      lookFromMotorcycle: (target, weight) => restoreRidePose?.lookAt?.(target, weight),
      stuntOnMotorcycle: (...args) => restoreRidePose?.stunt?.(...args),
      getMotorcycleLegLength,
      setPosition,
      setRotationY,
      setColors: colors => applyColorsToAllForms(colors),
      getColors: getCurrentColors,
      setBuiltInAccessoryVisible,
      attachAccessory,
      detachAccessory,
      getAccessoryManifest,
      getHeadWorldPosition,
      update,
      settleBangles,
      dispose,
      get active() { return active; },
      get riding() { return Boolean(restoreRidePose); },
      get bblForm() { return currentForm; },
      get transformed() { return currentForm === 'Q'; },
      get animation() { return currentAnim; },
      get height() { return getActiveForm()?.height ?? PLAYER_HEIGHT; },
      get loadedForms() { return Array.from(forms.keys()); },
      get printMaterials() {
        const list = [];
        for (const prepared of forms.values()) list.push(...prepared.printMaterials);
        return list;
      },
      get jewelryGlintCount() { return jewelryGlints?.count ?? 0; },
      get jewelryGlintProfile() { return glintProfile; },
      _getFormsMap: () => forms,
    };
  }

  for (const id of SOCIETY_NPC_MEMBER_IDS) {
    members.set(id, createNpcMemberController(id));
  }

  function syncGroupVisibility() {
    let anyActive = false;
    for (const member of members.values()) {
      if (member.active) {
        anyActive = true;
        break;
      }
    }
    group.visible = anyActive;
  }

  // Subscribe to central color preset registry so live edits update immediately.
  const unsubscribePresets = colorRegistry.subscribe(event => {
    if (event.action === 'reset-all') {
      for (const id of SOCIETY_NPC_MEMBER_IDS) {
        const preset = colorRegistry.get(id);
        if (preset) members.get(id)?.setColors(preset);
      }
      return;
    }
    if (event.memberId && event.preset) {
      members.get(event.memberId)?.setColors(event.preset);
    }
  });

  async function ensureMembers(memberIds = SOCIETY_NPC_MEMBER_IDS, form = 'B') {
    const requested = memberIds.filter(id => members.has(id));
    await Promise.all(requested.map(id => members.get(id).ensureForm(form)));
    return requested.map(id => members.get(id));
  }

  async function activateMember(memberId, {
    form = null,
    position = null,
    yaw = null,
    animation = 'idle',
    timeScale = 1,
    phaseOffset = null,
  } = {}) {
    const member = members.get(memberId);
    if (!member) return null;
    const targetForm = form || member.bblForm || 'B';
    await member.ensureForm(targetForm);
    if (targetForm !== member.bblForm) {
      await member.setBblForm(targetForm);
    }
    if (position) {
      member.setPosition(position.x, position.y, position.z);
    }
    if (typeof yaw === 'number' && Number.isFinite(yaw)) {
      member.setRotationY(yaw);
    }
    member.setActive(true);
    member.setAnimation(animation, { timeScale, phaseOffset });
    return member;
  }

  function deactivateMember(memberId) {
    members.get(memberId)?.setActive(false);
  }

  function deactivateAll() {
    for (const member of members.values()) {
      member.setActive(false);
    }
    group.visible = false;
  }

  /**
   * Arranges all five Society members in a gentle showcase arc with VENUS centrally positioned
   * ($PENDA, CA$H, VENU$, XCE$$IVE, ENV££).
   */
  async function arrangeLineup({
    center,
    facingYaw = 0,
    spacing = 7.4,
    arcDepth = 2.6,
    animation = 'idle',
    staggerWalkPhases = true,
  } = {}) {
    await ensureMembers(SOCIETY_NPC_MEMBER_IDS, 'B');
    const rightX = Math.cos(facingYaw);
    const rightZ = -Math.sin(facingYaw);
    const fwdX = Math.sin(facingYaw);
    const fwdZ = Math.cos(facingYaw);
    const placements = [];

    for (let i = 0; i < SOCIETY_PREVIEW_LINEUP_ORDER.length; i++) {
      const id = SOCIETY_PREVIEW_LINEUP_ORDER[i];
      const slotOffset = i - (SOCIETY_PREVIEW_LINEUP_ORDER.length - 1) / 2; // VENUS at the center
      const norm = slotOffset / ((SOCIETY_PREVIEW_LINEUP_ORDER.length - 1) / 2);
      const lateral = slotOffset * spacing;
      // Gentle forward curve on the outer edges so all 5 face nicely toward the camera.
      const forward = (norm * norm) * arcDepth;
      const x = center.x + rightX * lateral + fwdX * forward;
      const z = center.z + rightZ * lateral + fwdZ * forward;
      const y = groundAt({ x, z });
      const memberYaw = facingYaw - slotOffset * 0.065;
      const phaseOffset = staggerWalkPhases ? (i * 0.17) : 0;

      if (id === 'society-venus') {
        venusAdapter?.setPose?.({ position: { x, y, z }, yaw: memberYaw, animation });
      } else {
        await activateMember(id, {
          position: { x, y, z },
          yaw: memberYaw,
          animation,
          phaseOffset,
        });
      }
      placements.push({ id, displayName: SOCIETY_MEMBER_BY_ID.get(id).displayName, x, y, z, yaw: memberYaw });
    }
    return placements;
  }

  function update(dt) {
    if (!group.visible) return;
    for (const member of members.values()) {
      if (member.active) member.update(dt);
    }
  }

  // Call when every pose is final, just before drawing.
  function settleBangles(dt) {
    if (!group.visible) return;
    for (const member of members.values()) member.settleBangles(dt);
  }

  function getActiveCount() {
    let count = 0;
    for (const member of members.values()) {
      if (member.active) count += 1;
    }
    return count;
  }

  function getResourceStats() {
    const uniqueGeometries = new Set();
    const uniqueTextures = new Set();
    const uniqueMaterials = new Set();
    let totalSkinnedMeshes = 0;
    let totalMeshes = 0;
    let totalTriangles = 0;

    for (const member of members.values()) {
      const formsMap = member._getFormsMap();
      for (const prepared of formsMap.values()) {
        prepared.model.traverse(node => {
          if (!node.isMesh) return;
          totalMeshes += 1;
          if (node.isSkinnedMesh) totalSkinnedMeshes += 1;
          if (node.geometry) {
            uniqueGeometries.add(node.geometry);
            const idx = node.geometry.index;
            const pos = node.geometry.attributes?.position;
            if (idx) totalTriangles += idx.count / 3;
            else if (pos) totalTriangles += pos.count / 3;
          }
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const mat of mats) {
            if (!mat) continue;
            uniqueMaterials.add(mat);
            if (mat.map) uniqueTextures.add(mat.map);
            if (mat.envMap) uniqueTextures.add(mat.envMap);
          }
        });
      }
    }

    return {
      npcMemberCount: members.size,
      activeNpcCount: getActiveCount(),
      assetStore: assetStore.getStats(),
      totalMeshes,
      totalSkinnedMeshes,
      uniqueGeometryCount: uniqueGeometries.size,
      uniqueTextureCount: uniqueTextures.size,
      uniqueMaterialCount: uniqueMaterials.size,
      npcTrianglesLoaded: Math.round(totalTriangles),
    };
  }

  function dispose() {
    disposed = true;
    unsubscribePresets();
    for (const member of members.values()) member.dispose();
    members.clear();
    sharedSilver.dispose?.();
      group.removeFromParent?.();
  }

  return {
    group,
    colorRegistry,
    getMember: id => members.get(id) || null,
    getAllNpcMembers: () => SOCIETY_NPC_MEMBER_IDS.map(id => members.get(id)),
    ensureMembers,
    activateMember,
    deactivateMember,
    deactivateAll,
    arrangeLineup,
    setMemberColors: (id, updateObj) => colorRegistry.set(id, updateObj),
    resetColors: (id = null) => colorRegistry.reset(id),
    update,
    settleBangles,
    get disposed() { return disposed; },
    getActiveCount,
    getResourceStats,
    dispose,
    get hasActiveMembers() { return group.visible; },
  };
}
