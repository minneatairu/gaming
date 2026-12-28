export type ControllerKind = 'none' | 'xbox' | 'playstation' | 'nintendo' | 'generic';

const PLAYSTATION_PATTERN = /dualshock|dualsense|playstation|sony|054c|ps[45]|^wireless controller/i;
const NINTENDO_PATTERN = /nintendo|switch|joy-?con|pro controller|057e/i;
const XBOX_PATTERN = /xbox|xinput|microsoft|045e/i;

const IGNORED_KEYS = new Set([
  'Tab',
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'AltGraph',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'Escape',
  'ContextMenu',
  'PrintScreen',
  'Pause',
  'Dead',
  'Process',
  'Unidentified',
]);

export function detectControllerKind(
  pads: ArrayLike<Gamepad | null | undefined> | null | undefined,
): ControllerKind {
  if (!pads) return 'none';
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (!pad?.connected) continue;
    const id = (pad.id || '').trim();
    if (XBOX_PATTERN.test(id)) return 'xbox';
    if (NINTENDO_PATTERN.test(id)) return 'nintendo';
    if (PLAYSTATION_PATTERN.test(id)) return 'playstation';
    return 'generic';
  }
  return 'none';
}

export function getTitleStartPrompt(controller: ControllerKind): string {
  switch (controller) {
    case 'playstation':
      return 'PRESS ✕ TO START';
    case 'xbox':
    case 'nintendo':
    case 'generic':
      return 'PRESS A TO START';
    default:
      return 'PRESS ANY KEY TO START';
  }
}

export function isTitleStartKey(
  event: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat' | 'defaultPrevented'>,
): boolean {
  if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return false;
  }
  const key = event.key || '';
  if (!key || IGNORED_KEYS.has(key)) return false;
  if (/^F(?:[1-9]|1[0-2])$/.test(key)) return false;
  if (key.startsWith('AudioVolume') || key.startsWith('Media')) return false;
  return true;
}

function isProtectedElement(node: unknown): boolean {
  if (!node || typeof (node as Element).closest !== 'function') return false;
  const el = node as Element;
  return Boolean(
    el.closest('.title-footer-links, dialog, input, textarea, select, [contenteditable], a[href], button:not(#title-play)'),
  );
}

export function shouldIgnoreTitleStartTarget(
  target: EventTarget | null,
  activeElement?: Element | null,
): boolean {
  return isProtectedElement(target) || isProtectedElement(activeElement);
}

/**
 * Computes the exact font-size for a stacked title line so its rendered
 * horizontal width matches a reference line purely through font-size scaling.
 */
export function computeMatchedLineFontSize(
  targetWidth: number,
  currentWidth: number,
  currentFontSize: number,
): number | null {
  if (
    !Number.isFinite(targetWidth) ||
    !Number.isFinite(currentWidth) ||
    !Number.isFinite(currentFontSize) ||
    targetWidth <= 0 ||
    currentWidth <= 0 ||
    currentFontSize <= 0
  ) {
    return null;
  }
  return currentFontSize * (targetWidth / currentWidth);
}

