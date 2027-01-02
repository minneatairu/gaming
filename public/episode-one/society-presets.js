// Central Society of the Home Leopards character definitions, two-tone leopard-print
// clothing presets, and future skeletal accessory slot descriptors.
//
// Preserves Venus's existing customizable leopard-print colorways exclusively for VENUS
// while supplying independently configurable base + spot colors for the other members.

export const SOCIETY_MEMBER_IDS = Object.freeze([
  'society-venus',
  'society-spenda',
  'society-cash',
  'society-xcessive',
  'society-envy',
]);

export const SOCIETY_NPC_MEMBER_IDS = Object.freeze([
  'society-spenda',
  'society-cash',
  'society-xcessive',
  'society-envy',
]);

// Symmetric lineup order placing VENUS centrally among the five members.
export const SOCIETY_PREVIEW_LINEUP_ORDER = Object.freeze([
  'society-spenda',
  'society-cash',
  'society-venus',
  'society-xcessive',
  'society-envy',
]);

export const SOCIETY_PERMANENT_MEMBERS = Object.freeze([
  Object.freeze({
    id: 'society-venus',
    displayName: 'VENU$',
    role: 'Leader',
    isPlayableLeader: true,
    usesPlayerCustomizer: true,
  }),
  Object.freeze({
    id: 'society-spenda',
    displayName: '$PENDA',
    role: 'Member',
    isPlayableLeader: false,
    usesPlayerCustomizer: false,
  }),
  Object.freeze({
    id: 'society-cash',
    displayName: 'CA$H',
    role: 'Member',
    isPlayableLeader: false,
    usesPlayerCustomizer: false,
  }),
  Object.freeze({
    id: 'society-xcessive',
    displayName: 'XCE$$IVE',
    role: 'Member',
    isPlayableLeader: false,
    usesPlayerCustomizer: false,
  }),
  Object.freeze({
    id: 'society-envy',
    displayName: 'ENV££',
    role: 'Member',
    isPlayableLeader: false,
    usesPlayerCustomizer: false,
  }),
]);

export const SOCIETY_MEMBER_BY_ID = new Map(
  SOCIETY_PERMANENT_MEMBERS.map(member => [member.id, member]),
);

// Fixed default two-tone leopard-print colorways for the other members.
// Base color and leopard spots are independently configurable for future adjustments.
export const DEFAULT_SOCIETY_COLOR_PRESETS = Object.freeze({
  'society-spenda': Object.freeze({
    memberId: 'society-spenda',
    displayName: '$PENDA',
    baseLabel: 'Bubblegum pink',
    baseColor: '#F65AB0',
    spotLabel: 'Cobalt blue',
    spotColor: '#3154A5',
  }),
  'society-cash': Object.freeze({
    memberId: 'society-cash',
    displayName: 'CA$H',
    baseLabel: 'Cyan',
    baseColor: '#19D5E6',
    spotLabel: 'Copper orange',
    spotColor: '#B45D23',
  }),
  'society-xcessive': Object.freeze({
    memberId: 'society-xcessive',
    displayName: 'XCE$$IVE',
    baseLabel: 'Canary yellow',
    baseColor: '#FFDF36',
    spotLabel: 'Deep teal',
    spotColor: '#176A75',
  }),
  'society-bliss': Object.freeze({
    memberId: 'society-bliss',
    displayName: 'BLI$$',
    baseLabel: 'Chartreuse',
    baseColor: '#B6C75A',
    spotLabel: 'Hot pink',
    spotColor: '#E85B9D',
  }),
  'society-desire': Object.freeze({
    memberId: 'society-desire',
    displayName: 'DE$IRE',
    baseLabel: 'Apricot',
    baseColor: '#EBA16E',
    spotLabel: 'Royal blue',
    spotColor: '#244B83',
  }),
  'society-envy': Object.freeze({
    memberId: 'society-envy',
    displayName: 'ENV££',
    baseLabel: 'Midnight blue',
    baseColor: '#273B56',
    spotLabel: 'Marigold',
    spotColor: '#E7B953',
  }),
});

// Structured accessory catalog aligned with Venus's existing GLB mesh names and skeletal rig.
// Allows future per-member earrings, hairstyles, sunglasses, handbags, shoes, and jewelry
// to attach to existing bones or toggle built-in GLB meshes without re-exporting the model.
export const SOCIETY_ACCESSORY_SLOTS = Object.freeze({
  earrings: Object.freeze({
    slot: 'earrings',
    label: 'Earrings',
    builtInPattern: /^ears?(?:rings?)?(?:left|right|l|r)?(?:\d+)?$/i,
    boneCandidates: ['head', 'headx'],
    socketName: 'society-socket-earrings',
  }),
  hairstyle: Object.freeze({
    slot: 'hairstyle',
    label: 'Hairstyle',
    builtInPattern: /^hair(?:style|bun|braids|locks|wig)?(?:\d+)?$/i,
    boneCandidates: ['head', 'headx'],
    socketName: 'society-socket-hairstyle',
  }),
  sunglasses: Object.freeze({
    slot: 'sunglasses',
    label: 'Sunglasses',
    builtInPattern: /^glass(?:es)?(?:\d+)?$/i,
    boneCandidates: ['head', 'headx'],
    socketName: 'society-socket-sunglasses',
  }),
  necklace: Object.freeze({
    slot: 'necklace',
    label: 'Necklace',
    builtInPattern: /^(?:neck(?:laces?)?|model002)(?:\d+)?$/i,
    boneCandidates: ['neck', 'neckx', 'spine2', 'chest', 'upperchest'],
    socketName: 'society-socket-necklace',
  }),
  bracelet: Object.freeze({
    slot: 'bracelet',
    label: 'Bracelets / Bangles',
    builtInPattern: /^(?:bangles?|bracelets?)(?:left|right|l|r)?(?:\d+)?$/i,
    boneCandidates: ['rightforearm', 'forearmr', 'righthand', 'handr', 'leftforearm', 'forearml'],
    socketName: 'society-socket-bracelet',
  }),
  handbag: Object.freeze({
    slot: 'handbag',
    label: 'Handbag',
    builtInPattern: /^(?:handbag|bag|purse)(?:\d+)?$/i,
    boneCandidates: ['righthand', 'handr', 'rightforearm', 'forearmr', 'lefthand', 'handl'],
    socketName: 'society-socket-handbag',
  }),
  shoes: Object.freeze({
    slot: 'shoes',
    label: 'Shoes',
    builtInPattern: /^shoes?(?:one|two|three|four|left|right|l|r)?\d*$/i,
    boneCandidates: ['leftfoot', 'footl', 'rightfoot', 'footr'],
    socketName: 'society-socket-shoes',
    skinnedReplacementSupported: true,
  }),
});

export const SOCIETY_SKELETAL_SOCKET_DEFINITIONS = Object.freeze([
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
 * Creates a centralized, observable registry for the other members' clothing colorways.
 * Updating any preset here notifies subscribed character materials immediately
 * without altering VENUS or duplicating character assets.
 */
export function createSocietyColorPresetRegistry(initialOverrides = null) {
  const presets = new Map();
  const listeners = new Set();

  for (const id of SOCIETY_NPC_MEMBER_IDS) {
    const def = DEFAULT_SOCIETY_COLOR_PRESETS[id];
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
      const def = DEFAULT_SOCIETY_COLOR_PRESETS[memberId];
      if (!def) return null;
      const next = { ...def };
      presets.set(memberId, next);
      emit({ action: 'reset', memberId, preset: { ...next } });
      return { ...next };
    }
    for (const id of SOCIETY_NPC_MEMBER_IDS) {
      presets.set(id, { ...DEFAULT_SOCIETY_COLOR_PRESETS[id] });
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
    memberIds: SOCIETY_NPC_MEMBER_IDS,
  };
}

// Shared singleton registry so dev preview controls and future cinematics read/update
// the exact same centralized color presets.
export const societyColorPresets = createSocietyColorPresetRegistry();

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
