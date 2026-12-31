export const DEFAULT_WALKING_STYLE = 'hot-girl';
export const WALKING_STYLES = Object.freeze([
  { id: DEFAULT_WALKING_STYLE, name: 'Hot Girl Walk', pace: 'Slow', speed: 2.4 },
  { id: 'city', name: 'City Walk', pace: 'Moderate', speed: 2.65 },
  { id: 'turbo', name: 'Turbo Walk', pace: 'Fast', speed: 3.1 },
]);

export function getWalkingStyle(id) {
  return WALKING_STYLES.find(style => style.id === id) ?? WALKING_STYLES[0];
}

export const defaults = {
  walkingStyle: DEFAULT_WALKING_STYLE,
  master: 100, auctioneer: 100, music: 100, effects: 100, breath: 70, sensitivity: 100,
  streetSound: true, ambience: 65, horns: 65, streetActivity: true,
  cameraDistance: 'Medium',
  quality: 'High', fullscreen: false, shadows: true, visuals: true,
  captions: true, hints: true, reduced: false, minimap: true,
  // Renamed from restitutionFm so that previously saved choices reset to off.
  fmGameplay: false, oldRadio: true,
};

const key = 'bbl-preferences-v1';

export function readPreferences() {
  const settings = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    for (const [name, initial] of Object.entries(defaults)) {
      const value = saved?.[name];
      if (typeof value !== typeof initial) continue;
      if (name === 'walkingStyle' && getWalkingStyle(value).id !== value) continue;
      if (name === 'cameraDistance' && !['Near', 'Medium', 'Far'].includes(value)) continue;
      if (name === 'quality' && !['Low', 'Medium', 'High'].includes(value)) continue;
      if (typeof value === 'number' && (!Number.isInteger(value) ||
          (name === 'sensitivity' ? value < 10 || value > 200 : value < 0 || value > 100))) continue;
      settings[name] = value;
    }
  } catch { /* Storage can be blocked or contain invalid JSON. */ }
  return settings;
}

export function savePreferences(settings) {
  try { localStorage.setItem(key, JSON.stringify(settings)); } catch { /* Session only. */ }
}

export function volume(settings, channel) {
  return settings.master * settings[channel] / 10000;
}
