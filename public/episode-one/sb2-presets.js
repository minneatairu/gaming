// Central SB² (Sisterhood of Benin Babes) character definitions, two-tone leopard-print
// clothing presets, and future skeletal accessory slot descriptors.
//
// Preserves VENUS's existing customizable leopard-print colorways exclusively for VENUS
// while supplying independently configurable base + spot colors for SB²-2 through SB²-7.

export const SB2_MEMBER_IDS = Object.freeze([
  'sb2-venus',
  'sb2-2',
  'sb2-3',
  'sb2-4',
  'sb2-5',
  'sb2-6',
  'sb2-7',
]);

export const SB2_NPC_MEMBER_IDS = Object.freeze([
  'sb2-2',
  'sb2-3',
  'sb2-4',
  'sb2-5',
  'sb2-6',
  'sb2-7',
]);

// Symmetric lineup order placing VENUS centrally among the seven members.
export const SB2_PREVIEW_LINEUP_ORDER = Object.freeze([
  'sb2-2',
  'sb2-3',
  'sb2-4',
  'sb2-venus',
  'sb2-5',
  'sb2-6',
  'sb2-7',
]);

export const SB2_PERMANENT_MEMBERS = Object.freeze([
  Object.freeze({
    id: 'sb2-venus',
    displayName: 'VENUS',
    role: 'Leader',
    isPlayableLeader: true,
    usesPlayerCustomizer: true,
  }),
  Object.freeze({
    id: 'sb2-2',
    displayName: 'SB²-2',
    role: 'Member',
    isPlayableLeader: false,
    usesPlayerCustomizer: false,
  }),
  Object.freeze({
    id: 'sb2-3',
    displayName: 'SB²-3',
    role: 'Member',
    isPlayableLeader: false,
    usesPlayerCustomizer: false,
  }),
  Object.freeze({
    id: 'sb2-4',
    displayName: 'SB²-4',
    role: 'Member',
    isPlayableLeader: false,
    usesPlayerCustomizer: false,
  }),
  Object.freeze({
    id: 'sb2-5',
    displayName: 'SB²-5',
    role: 'Member',
    isPlayableLeader: false,
    usesPlayerCustomizer: false,
  }),
  Object.freeze({
    id: 'sb2-6',
    displayName: 'SB²-6',
    role: 'Member',
    isPlayableLeader: false,
    usesPlayerCustomizer: false,
  }),
  Object.freeze({
    id: 'sb2-7',
    displayName: 'SB²-7',
    role: 'Member',
    isPlayableLeader: false,
    usesPlayerCustomizer: false,
  }),
]);

export const SB2_MEMBER_BY_ID = new Map(
  SB2_PERMANENT_MEMBERS.map(member => [member.id, member]),
);

// Fixed default two-tone leopard-print colorways for SB²-2 through SB²-7.
// Base color and leopard spots are independently configurable for future adjustments.
export const DEFAULT_SB2_COLOR_PRESETS = Object.freeze({
  'sb2-2': Object.freeze({
    memberId: 'sb2-2',
    displayName: 'SB²-2',
    baseLabel: 'Bubblegum pink',
    baseColor: '#F65AB0',
    spotLabel: 'Cobalt blue',
    spotColor: '#3154A5',
  }),
  'sb2-3': Object.freeze({
    memberId: 'sb2-3',
    displayName: 'SB²-3',
    baseLabel: 'Cyan',
    baseColor: '#19D5E6',
    spotLabel: 'Copper orange',
    spotColor: '#B45D23',
  }),
  'sb2-4': Object.freeze({
    memberId: 'sb2-4',
    displayName: 'SB²-4',
    baseLabel: 'Canary yellow',
    baseColor: '#FFDF36',
    spotLabel: 'Deep teal',
    spotColor: '#176A75',
  }),
  'sb2-5': Object.freeze({
    memberId: 'sb2-5',
    displayName: 'SB²-5',
    baseLabel: 'Chartreuse',
    baseColor: '#B6C75A',
    spotLabel: 'Hot pink',
    spotColor: '#E85B9D',
  }),
  'sb2-6': Object.freeze({
    memberId: 'sb2-6',
    displayName: 'SB²-6',
    baseLabel: 'Apricot',
    baseColor: '#EBA16E',
    spotLabel: 'Royal blue',
    spotColor: '#244B83',
  }),
  'sb2-7': Object.freeze({
    memberId: 'sb2-7',
    displayName: 'SB²-7',
    baseLabel: 'Midnight blue',
    baseColor: '#273B56',
    spotLabel: 'Marigold',
    spotColor: '#E7B953',
  }),
});

// Structured accessory catalog aligned with Venus's existing GLB mesh names and skeletal rig.
// Allows future per-member earrings, hairstyles, sunglasses, handbags, shoes, and jewelry
// to attach to existing bones or toggle built-in GLB meshes without re-exporting the model.
export const SB2_ACCESSORY_SLOTS = Object.freeze({
  earrings: Object.freeze({
    slot: 'earrings',
    label: 'Earrings',
    builtInPattern: /^ears?(?:rings?)?(?:left|right|l|r)?(?:\d+)?$/i,
    boneCandidates: ['head', 'headx'],
    socketName: 'sb2-socket-earrings',
  }),
  hairstyle: Object.freeze({
    slot: 'hairstyle',
    label: 'Hairstyle',
    builtInPattern: /^hair(?:style|bun|braids|locks|wig)?(?:\d+)?$/i,
    boneCandidates: ['head', 'headx'],
    socketName: 'sb2-socket-hairstyle',
  }),
  sunglasses: Object.freeze({
    slot: 'sunglasses',
    label: 'Sunglasses',
    builtInPattern: /^glass(?:es)?(?:\d+)?$/i,
    boneCandidates: ['head', 'headx'],
    socketName: 'sb2-socket-sunglasses',
  }),
  necklace: Object.freeze({
    slot: 'necklace',
    label: 'Necklace',
    builtInPattern: /^neck(?:laces?)?(?:\d+)?$/i,
    boneCandidates: ['neck', 'neckx', 'spine2', 'chest', 'upperchest'],
    socketName: 'sb2-socket-necklace',
  }),
  bracelet: Object.freeze({
    slot: 'bracelet',
    label: 'Bracelets / Bangles',
    builtInPattern: /^(?:bangles?|bracelets?)(?:left|right|l|r)?(?:\d+)?$/i,
    boneCandidates: ['rightforearm', 'forearmr', 'righthand', 'handr', 'leftforearm', 'forearml'],
    socketName: 'sb2-socket-bracelet',
  }),
  handbag: Object.freeze({
    slot: 'handbag',
    label: 'Handbag',
    builtInPattern: /^(?:handbag|bag|purse)(?:\d+)?$/i,
    boneCandidates: ['righthand', 'handr', 'rightforearm', 'forearmr', 'lefthand', 'handl'],
    socketName: 'sb2-socket-handbag',
  }),
  shoes: Object.freeze({
    slot: 'shoes',
    label: 'Shoes',
    builtInPattern: /^shoes?(?:one|two|three|four|left|right|l|r)?\d*$/i,
    boneCandidates: ['leftfoot', 'footl', 'rightfoot', 'footr'],
    socketName: 'sb2-socket-shoes',
    skinnedReplacementSupported: true,
  }),
});

export const SB2_SKELETAL_SOCKET_DEFINITIONS = Object.freeze([
  Object.freeze({ id: 'head', patterns: [/^(?:mixamorig\d*|def|bip01)?headx?$/i] }),
  Object.freeze({ id: 'neck', patterns: [/^(?:mixamorig\d*|def|bip01)?neckx?$/i] }),
  Object.freeze({ id: 'chest', patterns: [/^(?:mixamorig\d*|def|bip01)?(?:upperchest|chest|spine0?2|spine2x?)$/i] }),
  Object.freeze({ id: 'hips', patterns: [/^(?:mixamorig\d*|def|bip01)?(?:hips|pelvis|rootx?)$/i] }),
  Object.freeze({ id: 'leftShoulder', patterns: [/^(?:mixamorig\d*|def|bip01)?(?:leftshoulder|shoulderl|claviclel)$/i] }),
  Object.freeze({ id: 'rightShoulder', patterns: [/^(?:mixamorig\d*|def|bip01)?(?:rightshoulder|shoulderr|clavicler)$/i] }),
  Object.freeze({ id: 'leftForearm', patterns: [/^(?:mixamorig\d*|def|bip01)?(?:leftforearm|forearml|lowerarml)$/i] }),
  Object.freeze({ id: 'rightForearm', patterns: [/^(?:mixamorig\d*|def|bip01)?(?:rightforearm|forearmr|lowerarmr)$/i] }),
  Object.freeze({ id: 'leftHand', patterns: [/^(?:mixamorig\d*|def|bip01)?(?:lefthand|handl|wristl)$/i] }),
  Object.freeze({ id: 'rightHand', patterns: [/^(?:mixamorig\d*|def|bip01)?(?:righthand|handr|wristr)$/i] }),
  Object.freeze({ id: 'leftFoot', patterns: [/^(?:mixamorig\d*|def|bip01)?(?:leftfoot|footl|anklel)$/i] }),
  Object.freeze({ id: 'rightFoot', patterns: [/^(?:mixamorig\d*|def|bip01)?(?:rightfoot|footr|ankler)$/i] }),
]);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeHexColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toUpperCase()}`;
  return fallback;
}

/**
 * Creates a centralized, observable registry for SB²-2..SB²-7 clothing colorways.
 * Updating any preset here notifies subscribed character materials immediately
 * without altering VENUS or duplicating character assets.
 */
export function createSb2ColorPresetRegistry(initialOverrides = null) {
  const presets = new Map();
  const listeners = new Set();

  for (const id of SB2_NPC_MEMBER_IDS) {
    const def = DEFAULT_SB2_COLOR_PRESETS[id];
    const override = initialOverrides?.[id] || null;
    presets.set(id, {
      ...def,
      baseColor: normalizeHexColor(override?.baseColor, def.baseColor),
      spotColor: normalizeHexColor(override?.spotColor, def.spotColor),
    });
  }

  function emit(event) {
    for (const listener of listeners) {
      try {
        listener(event);
      } catch {
        // Keep preset notifications isolated from individual subscriber failures.
      }
    }
  }

  function get(memberId) {
    const preset = presets.get(memberId);
    return preset ? { ...preset } : null;
  }

  function getAll() {
    const result = {};
    for (const [id, preset] of presets) {
      result[id] = { ...preset };
    }
    return result;
  }

  function set(memberId, update) {
    const current = presets.get(memberId);
    if (!current || !update || typeof update !== 'object') return null;
    const nextBase = update.baseColor !== undefined
      ? normalizeHexColor(update.baseColor, current.baseColor)
      : current.baseColor;
    const nextSpot = update.spotColor !== undefined
      ? normalizeHexColor(update.spotColor, current.spotColor)
      : current.spotColor;
    if (nextBase === current.baseColor && nextSpot === current.spotColor) {
      return { ...current };
    }
    const next = {
      ...current,
      baseColor: nextBase,
      spotColor: nextSpot,
    };
    presets.set(memberId, next);
    emit({ action: 'update', memberId, preset: { ...next } });
    return { ...next };
  }

  function reset(memberId = null) {
    if (memberId) {
      const def = DEFAULT_SB2_COLOR_PRESETS[memberId];
      if (!def) return null;
      const next = { ...def };
      presets.set(memberId, next);
      emit({ action: 'reset', memberId, preset: { ...next } });
      return { ...next };
    }
    for (const id of SB2_NPC_MEMBER_IDS) {
      presets.set(id, { ...DEFAULT_SB2_COLOR_PRESETS[id] });
    }
    emit({ action: 'reset-all', presets: getAll() });
    return getAll();
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return {
    get,
    getAll,
    set,
    reset,
    subscribe,
    memberIds: SB2_NPC_MEMBER_IDS,
  };
}

// Shared singleton registry so dev preview controls and future cinematics read/update
// the exact same centralized color presets.
export const sb2ColorPresets = createSb2ColorPresetRegistry();

export function createDefaultAccessoryConfig() {
  return {
    builtInVisibility: {
      earrings: true,
      necklace: true,
      bracelet: true,
      sunglasses: true,
      shoes: true,
    },
    attachments: {},
  };
}
