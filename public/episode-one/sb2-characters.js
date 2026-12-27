// SB² (Sisterhood of Benin Babes) lightweight cinematic character instances.
//
// Shares Venus's GLB model geometry, textures, and animation clips across all seven
// members using SkeletonUtils.clone(), while giving SB²-2 through SB²-7 independent:
//   - skeletons & AnimationMixers
//   - positions, rotations, and visibility / activation states
//   - two-tone leopard-print PBR materials (isolated from Venus's customizer)
//   - BBL transformation states ('B' pre-BBL biped vs 'Q' post-BBL quadruped)
//   - skeletal accessory sockets & built-in accessory visibility controls

import { createHeadMask } from './idia-bodysuit.js?v=playable-head-finish';
import {
  SB2_ACCESSORY_SLOTS,
  SB2_MEMBER_BY_ID,
  SB2_NPC_MEMBER_IDS,
  SB2_PREVIEW_LINEUP_ORDER,
  SB2_SKELETAL_SOCKET_DEFINITIONS,
  createDefaultAccessoryConfig,
  sb2ColorPresets,
} from './sb2-presets.js?v=sb2-characters-v1';
import {
  createSb2LeopardMaterial,
  getSharedLeopardTexture,
} from './sb2-leopard-material.js?v=sb2-characters-v1';

const PLAYER_HEIGHT = 11;
const SHOE_CLEARANCE = 0.015;
const HEAD_BONE_PATTERN = /^(?:mixamorig\d*|def|bip01)?headx?$/;
const SILVER_ACCESSORY_PATTERN = /^(?:shoes?(?:one|two|three|four|left|right|l|r)?|glass(?:es)?|ears?(?:rings?|left|right|l|r)?|neck(?:lace)?|bangles?)(?:\d+)?$/i;
const SHOE_NAME_PATTERN = /^shoes?(?:one|two|three|four|left|right|l|r)?\d*$/i;
const BODYSUIT_NAME_PATTERN = /^muse(?:one|two|three)?\d*$/i;

function normalizeNodeName(name) {
  return String(name || '').replace(/[\s_.-]/g, '').toLowerCase();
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
        const record = {
          form: key,
          url,
          scene: gltf.scene,
          animations: Array.isArray(gltf.animations) ? gltf.animations : [],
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
  const builtInMeshes = new Map(Object.keys(SB2_ACCESSORY_SLOTS).map(slot => [slot, []]));
  const bonesBySocketId = new Map();
  const sockets = new Map();
  const shoes = [];
  let faceBone = null;

  model.traverse(node => {
    if (node.isBone) {
      const clean = normalizeNodeName(node.name);
      if (/^(?:mixamorig\d*|def|bip01)?headx$/.test(clean)) faceBone = node;
      else if (!faceBone && /^(?:mixamorig\d*|def|bip01)?head$/.test(clean)) faceBone = node;

      for (const def of SB2_SKELETAL_SOCKET_DEFINITIONS) {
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
      for (const [slotKey, spec] of Object.entries(SB2_ACCESSORY_SLOTS)) {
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
    anchor.name = `sb2-socket-${socketId}`;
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
 * Prepares a single lightweight cloned form ('B' or 'Q') for an SB² member.
 * Clones ONLY the member's two-tone leopard material; shares geometry, textures,
 * silver accessory material, bubblegum material, and animation clips.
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
}) {
  const bounds = new THREE.Box3().setFromObject(model, true);
  const rawHeight = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(rawHeight) || rawHeight <= 0) {
    throw new Error(`SB² cloned model (${form}) has invalid bounds.`);
  }

  const visual = new THREE.Group();
  visual.add(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const targetHeight = form === 'Q' ? PLAYER_HEIGHT * 1.25 : PLAYER_HEIGHT;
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
      plainLeopardMat = createSb2LeopardMaterial(THREE, {
        variant: form,
        baseColor: colors.baseColor,
        spotColor: colors.spotColor,
        leopardMap,
      });
      memberPrintMaterials.push(plainLeopardMat);
    }
    return plainLeopardMat;
  };

  model.traverseVisible(node => {
    if (!node.isMesh) return;
    node.castShadow = castShadow;
    node.receiveShadow = receiveShadow;

    // Standalone masks retain their imported finish.
    for (let part = node; part && part !== model; part = part.parent) {
      if (/mask/i.test(part.name)) return;
    }

    // Bubblegum mesh on Biped form shares a single lightweight material across members.
    if (form === 'B' &&
        (node.name === 'Circle' || node.geometry?.name === 'Circle' || node.parent?.name === 'Circle')) {
      node.material = sharedMaterials.bubblegum;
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
        const headedMat = createSb2LeopardMaterial(THREE, {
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

  const mixer = new THREE.AnimationMixer(model);
  const { walkClip, idleClip, hopClip } = selectAnimationClips(animations, form);

  return {
    form,
    height: targetHeight,
    visual,
    model,
    baseVisualY: visual.position.y,
    mixer,
    walk: walkClip ? mixer.clipAction(walkClip) : null,
    idle: idleClip ? mixer.clipAction(idleClip) : null,
    hop: hopClip ? mixer.clipAction(hopClip) : null,
    printMaterials: memberPrintMaterials,
    accessoryRig,
    customAttachments: new Map(),
  };
}

/**
 * Creates a complete SB² seven-member ensemble controller.
 * - VENUS ('sb2-venus') wraps the existing playable idiaPlayer (never duplicated).
 * - SB²-2..SB²-7 are lightweight cinematic NPCs created lazily from the shared GLB cache.
 * - All six NPCs start deactivated (visible = false, zero mixer updates) so ordinary
 *   gameplay has zero added cost unless a cinematic or dev preview explicitly activates them.
 */
export function createSb2Ensemble({
  THREE,
  world,
  assetStore,
  silverEnvMap,
  colorRegistry = sb2ColorPresets,
  venusAdapter = null,
  groundAt = () => 0,
}) {
  const group = new THREE.Group();
  group.name = 'sb2-ensemble-root';
  group.visible = false;
  world.add(group);

  // Single shared metallic + bubblegum materials across all six NPC instances.
  const sharedSilver = new THREE.MeshStandardMaterial({
    color: '#d8dce2',
    envMap: silverEnvMap,
    envMapIntensity: 3,
    metalness: 1,
    roughness: 0.04,
    fog: false,
  });
  const sharedBubblegum = new THREE.MeshStandardMaterial({
    color: 0xff77bc,
    roughness: 0.35,
    fog: false,
  });
  const sharedMaterials = {
    silver: sharedSilver,
    bubblegum: sharedBubblegum,
  };

  // Pre-allocated scratch helpers (zero GC in per-frame update loop).
  const _box = new THREE.Box3();
  const _worldPos = new THREE.Vector3();

  const members = new Map();

  function createNpcMemberController(memberId) {
    const meta = SB2_MEMBER_BY_ID.get(memberId);
    const root = new THREE.Group();
    root.name = `sb2-member-${memberId}`;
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

    function getCurrentColors() {
      return colorRegistry.get(memberId) || { baseColor: '#F65AB0', spotColor: '#3154A5' };
    }

    function applyColorsToAllForms(colors) {
      for (const prepared of forms.values()) {
        for (const mat of prepared.printMaterials) {
          mat.userData?.sb2TwoTone?.setColors(colors);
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

    function alignFormToGround(prepared) {
      if (!prepared || !root.visible) return;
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
            castShadow: false,
            receiveShadow: false,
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

    function setActive(nextActive) {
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
        for (const prepared of forms.values()) {
          prepared.mixer.stopAllAction();
        }
        syncGroupVisibility();
      }
    }

    async function setBblForm(form) {
      const key = form === 'Q' ? 'Q' : 'B';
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

    function setAnimation(mode = 'idle', { timeScale = 1, phaseOffset = null } = {}) {
      currentAnim = mode;
      animTimeScale = Number.isFinite(timeScale) ? timeScale : 1;
      const prepared = getActiveForm();
      if (prepared && active) {
        syncAnimationOnForm(prepared, { phaseOffset });
        prepared.mixer.update(0);
        alignFormToGround(prepared);
      }
    }

    function setPosition(x, y, z) {
      root.position.set(x, y, z);
      needsGroundAlign = true;
    }

    function setRotationY(yaw) {
      root.rotation.y = yaw;
    }

    function setBuiltInAccessoryVisible(slot, visible) {
      if (!(slot in accessoryConfig.builtInVisibility)) return false;
      accessoryConfig.builtInVisibility[slot] = Boolean(visible);
      for (const prepared of forms.values()) {
        applyAccessoryVisibilityToForm(prepared);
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
      if (dt > 0) {
        prepared.mixer.update(dt);
        if (currentAnim === 'walk' || currentAnim === 'hop' || needsGroundAlign) {
          alignFormToGround(prepared);
        }
      } else if (needsGroundAlign) {
        prepared.mixer.update(0);
        alignFormToGround(prepared);
      }
    }

    function dispose() {
      setActive(false);
      for (const prepared of forms.values()) {
        prepared.mixer.stopAllAction();
        for (const mat of prepared.printMaterials) mat.dispose?.();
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
      dispose,
      get active() { return active; },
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
      _getFormsMap: () => forms,
    };
  }

  for (const id of SB2_NPC_MEMBER_IDS) {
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
      for (const id of SB2_NPC_MEMBER_IDS) {
        const preset = colorRegistry.get(id);
        if (preset) members.get(id)?.setColors(preset);
      }
      return;
    }
    if (event.memberId && event.preset) {
      members.get(event.memberId)?.setColors(event.preset);
    }
  });

  async function ensureMembers(memberIds = SB2_NPC_MEMBER_IDS, form = 'B') {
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
   * Arranges all seven SB² members in a gentle showcase arc with VENUS centrally positioned
   * (SB²-2, SB²-3, SB²-4, VENUS, SB²-5, SB²-6, SB²-7).
   */
  async function arrangeLineup({
    center,
    facingYaw = 0,
    spacing = 7.4,
    arcDepth = 2.6,
    animation = 'idle',
    staggerWalkPhases = true,
  } = {}) {
    await ensureMembers(SB2_NPC_MEMBER_IDS, 'B');
    const rightX = Math.cos(facingYaw);
    const rightZ = -Math.sin(facingYaw);
    const fwdX = Math.sin(facingYaw);
    const fwdZ = Math.cos(facingYaw);
    const placements = [];

    for (let i = 0; i < SB2_PREVIEW_LINEUP_ORDER.length; i++) {
      const id = SB2_PREVIEW_LINEUP_ORDER[i];
      const slotOffset = i - 3; // -3, -2, -1, 0 (VENUS), +1, +2, +3
      const norm = slotOffset / 3;
      const lateral = slotOffset * spacing;
      // Gentle forward curve on the outer edges so all 7 face nicely toward the camera.
      const forward = (norm * norm) * arcDepth;
      const x = center.x + rightX * lateral + fwdX * forward;
      const z = center.z + rightZ * lateral + fwdZ * forward;
      const y = groundAt({ x, z });
      const memberYaw = facingYaw - slotOffset * 0.065;
      const phaseOffset = staggerWalkPhases ? (i * 0.17) : 0;

      if (id === 'sb2-venus') {
        venusAdapter?.setPose?.({ position: { x, y, z }, yaw: memberYaw, animation });
      } else {
        await activateMember(id, {
          position: { x, y, z },
          yaw: memberYaw,
          animation,
          phaseOffset,
        });
      }
      placements.push({ id, displayName: SB2_MEMBER_BY_ID.get(id).displayName, x, y, z, yaw: memberYaw });
    }
    return placements;
  }

  function update(dt) {
    if (!group.visible) return;
    for (const member of members.values()) {
      if (member.active) member.update(dt);
    }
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
    unsubscribePresets();
    for (const member of members.values()) member.dispose();
    members.clear();
    sharedSilver.dispose?.();
    sharedBubblegum.dispose?.();
    group.removeFromParent?.();
  }

  return {
    group,
    colorRegistry,
    getMember: id => members.get(id) || null,
    getAllNpcMembers: () => SB2_NPC_MEMBER_IDS.map(id => members.get(id)),
    ensureMembers,
    activateMember,
    deactivateMember,
    deactivateAll,
    arrangeLineup,
    setMemberColors: (id, updateObj) => colorRegistry.set(id, updateObj),
    resetColors: (id = null) => colorRegistry.reset(id),
    update,
    getActiveCount,
    getResourceStats,
    dispose,
    get hasActiveMembers() { return group.visible; },
  };
}
