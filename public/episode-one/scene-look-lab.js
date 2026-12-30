// Developer-only visual overrides. The scene's original values remain available for A/B.
const STORAGE_KEY = 'venus-scene-look-lab-v1';
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const ranges = {
  exposure: [0, 3, .01], contrast: [-.5, .5, .005], black: [-.3, .3, .005],
  warmth: [-.3, .3, .005], highlight: [-.3, .3, .005], grain: [0, .1, .001],
  ambient: [0, 2, .01], street: [0, 3, .01], vehicle: [0, 3, .01], nepaAmbient: [0, 2, .01],
  characterAmbient: [0, 5, .01], hemisphere: [0, 5, .01], key: [0, 8, .01],
  rim: [0, 8, .01], accent: [0, 3000, 1],
};
const sections = {
  'Color grading': ['exposure', 'toneMapping', 'contrast', 'black', 'warmth', 'highlight', 'grain'],
  'Street lighting': ['ambient', 'street', 'vehicle', 'nepaAmbient', 'previewPower'],
  'Character lighting': ['characterAmbient', 'characterAmbientColor', 'hemisphere', 'skyColor', 'groundColor', 'key', 'keyColor', 'rim', 'rimColor', 'accent', 'accentColor'],
};
const labels = {
  exposure: 'Exposure', toneMapping: 'Tone mapping', contrast: 'Contrast', black: 'Black level',
  warmth: 'Warmth', highlight: 'Highlight roll-off', grain: 'Film grain', ambient: 'Ambient intensity',
  street: 'Street light intensity', vehicle: 'Vehicle light intensity', nepaAmbient: 'NEPA ambient intensity',
  previewPower: 'NEPA preview', characterAmbient: 'Ambient intensity', characterAmbientColor: 'Ambient color',
  hemisphere: 'Hemisphere intensity', skyColor: 'Sky color', groundColor: 'Ground color',
  key: 'Key intensity', keyColor: 'Key color', rim: 'Rim intensity', rimColor: 'Rim color',
  accent: 'Pink accent intensity', accentColor: 'Pink accent color',
};

export function createSceneLookLab({ THREE, renderer, cinematicLook, street, lights, getActualBlackout }) {
  const toneMethods = [
    ['ACES Filmic', 'ACESFilmicToneMapping'], ['AgX', 'AgXToneMapping'],
    ['Neutral', 'NeutralToneMapping'], ['Reinhard', 'ReinhardToneMapping'],
  ].filter(([, key]) => THREE[key] !== undefined);
  const original = {
    exposure: renderer.toneMappingExposure,
    toneMapping: toneMethods.find(([, key]) => THREE[key] === renderer.toneMapping)?.[1] || 'ACESFilmicToneMapping',
    contrast: 0, black: 0, warmth: 0, highlight: 0, grain: 0,
    ...street.getLookLabDefaults(), previewPower: 'follow',
    characterAmbient: lights.ambientLight.intensity, characterAmbientColor: `#${lights.ambientLight.color.getHexString()}`,
    hemisphere: lights.hemiLight.intensity, skyColor: `#${lights.hemiLight.color.getHexString()}`,
    groundColor: `#${lights.hemiLight.groundColor.getHexString()}`,
    key: lights.keyLight.intensity, keyColor: `#${lights.keyLight.color.getHexString()}`,
    rim: lights.kickerLight.intensity, rimColor: `#${lights.kickerLight.color.getHexString()}`,
    accent: lights.accentLight.intensity, accentColor: `#${lights.accentLight.color.getHexString()}`,
  };
  const validState = value => {
    const next = { ...original };
    if (!value || typeof value !== 'object') return next;
    for (const [key, [min, max]] of Object.entries(ranges)) {
      if (typeof value[key] === 'number' && Number.isFinite(value[key])) next[key] = clamp(value[key], min, max);
    }
    for (const key of Object.keys(original).filter(k => k.endsWith('Color'))) {
      if (typeof value[key] === 'string' && /^#[0-9a-f]{6}$/i.test(value[key])) next[key] = value[key];
    }
    if (toneMethods.some(([, key]) => key === value.toneMapping)) next.toneMapping = value.toneMapping;
    if (['follow', 'on', 'outage'].includes(value.previewPower)) next.previewPower = value.previewPower;
    return next;
  };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch { /* storage optional */ }
  let experiment = validState(saved.current);
  let presets = saved.presets && typeof saved.presets === 'object' && !Array.isArray(saved.presets) ? saved.presets : {};
  let comparingOriginal = false;
  const persist = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ current: experiment, presets })); } catch { /* storage optional */ } };
  const active = () => comparingOriginal ? original : experiment;
  const refreshPower = () => {
    const mode = active().previewPower;
    const blackout = mode === 'outage' || (mode === 'follow' && getActualBlackout());
    lights.ambientLight.visible = !blackout;
    lights.hemiLight.visible = !blackout;
    lights.keyLight.visible = !blackout;
  };
  const apply = () => {
    const state = active();
    renderer.toneMapping = THREE[state.toneMapping];
    renderer.toneMappingExposure = state.exposure;
    const grade = { contrast: state.contrast, black: state.black, warmth: state.warmth, highlight: state.highlight, grain: state.grain };
    cinematicLook.controls.labGrade = Object.values(grade).some(Boolean) ? grade : null;
    street.setLookLabOverrides(comparingOriginal ? null : {
      ambient: state.ambient, street: state.street, vehicle: state.vehicle,
      nepaAmbient: state.nepaAmbient, previewPower: state.previewPower,
    });
    for (const [name, light] of [
      ['characterAmbient', lights.ambientLight], ['hemisphere', lights.hemiLight],
      ['key', lights.keyLight], ['rim', lights.kickerLight], ['accent', lights.accentLight],
    ]) light.intensity = state[name];
    lights.ambientLight.color.set(state.characterAmbientColor);
    lights.hemiLight.color.set(state.skyColor);
    lights.hemiLight.groundColor.set(state.groundColor);
    lights.keyLight.color.set(state.keyColor);
    lights.kickerLight.color.set(state.rimColor);
    lights.accentLight.color.set(state.accentColor);
    refreshPower();
  };

  const style = document.createElement('style');
  style.textContent = `
    #scene-look-lab{position:fixed;z-index:2147483000;right:14px;top:14px;width:min(320px,calc(100vw - 28px));max-height:calc(100dvh - 28px);overflow:auto;background:rgba(12,14,16,.86);color:#f2eadb;font:12px/1.4 system-ui,sans-serif;box-sizing:border-box;pointer-events:auto}
    #scene-look-lab *{box-sizing:border-box} #scene-look-lab button,#scene-look-lab input,#scene-look-lab select{font:inherit;color:inherit}
    #scene-look-lab button,#scene-look-lab select,#scene-look-lab input[type=number],#scene-look-lab input[type=text]{background:#27292b;border:1px solid #666;padding:3px 5px;border-radius:0}
    #scene-look-lab button{cursor:pointer} #scene-look-lab button:hover,#scene-look-lab button:focus-visible,#scene-look-lab input:focus-visible,#scene-look-lab select:focus-visible{outline:1px solid #e0bd75}
    #scene-look-lab header{position:sticky;top:0;background:#191b1d;z-index:1;padding:7px 9px;display:flex;justify-content:space-between;align-items:center;font-weight:700}
    #scene-look-lab details{border-top:1px solid #666;padding:0 9px} #scene-look-lab summary{cursor:pointer;padding:7px 0;font-weight:600}
    #scene-look-lab .look-row{display:grid;grid-template-columns:1fr 85px 58px;align-items:center;gap:5px;margin:5px 0}
    #scene-look-lab .look-row input[type=range]{width:100%;accent-color:#e0bd75} #scene-look-lab .look-row input[type=number]{width:58px}
    #scene-look-lab .look-row select{grid-column:2/4;width:100%} #scene-look-lab .look-row input[type=color]{grid-column:2/4;width:100%;height:25px;padding:1px;background:transparent;border:1px solid #666}
    #scene-look-lab .look-actions{border-top:1px solid #666;padding:8px 9px;display:grid;grid-template-columns:1fr 1fr;gap:5px}
    #scene-look-lab .look-actions input,#scene-look-lab .look-actions select{min-width:0;width:100%}
    #scene-look-lab .look-wide{grid-column:1/-1} #scene-look-lab[hidden],#scene-look-lab .look-body[hidden]{display:none}`;
  document.head.appendChild(style);
  const panel = document.createElement('aside');
  panel.id = 'scene-look-lab';
  panel.setAttribute('aria-label', 'Scene Look Lab');
  panel.hidden = true;
  const header = document.createElement('header');
  header.textContent = 'SCENE LOOK LAB';
  const collapse = document.createElement('button');
  collapse.type = 'button'; collapse.textContent = '−'; collapse.setAttribute('aria-label', 'Collapse Scene Look Lab');
  header.appendChild(collapse); panel.appendChild(header);
  const body = document.createElement('div'); body.className = 'look-body'; panel.appendChild(body);
  const inputs = new Map();
  const updateInputs = () => {
    for (const [key, group] of inputs) for (const input of group) input.value = experiment[key];
    compare.textContent = comparingOriginal ? 'A/B: ORIGINAL' : 'A/B: EXPERIMENT';
  };
  const edit = (key, value) => { experiment[key] = value; comparingOriginal = false; apply(); persist(); updateInputs(); };
  for (const [section, keys] of Object.entries(sections)) {
    const details = document.createElement('details'); details.open = true;
    const summary = document.createElement('summary'); summary.textContent = section; details.appendChild(summary);
    for (const key of keys) {
      const row = document.createElement('label'); row.className = 'look-row';
      const caption = document.createElement('span'); caption.textContent = labels[key]; row.appendChild(caption);
      let group;
      if (ranges[key]) {
        const [min, max, step] = ranges[key];
        const slider = document.createElement('input'); slider.type = 'range';
        const number = document.createElement('input'); number.type = 'number';
        for (const input of [slider, number]) { input.min = min; input.max = max; input.step = step; input.value = experiment[key]; }
        slider.setAttribute('aria-label', labels[key]); number.setAttribute('aria-label', `${labels[key]} value`);
        slider.addEventListener('input', () => edit(key, Number(slider.value)));
        number.addEventListener('change', () => { if (number.value !== '') edit(key, clamp(Number(number.value), min, max)); });
        row.append(slider, number); group = [slider, number];
      } else if (key.endsWith('Color')) {
        const color = document.createElement('input'); color.type = 'color'; color.value = experiment[key];
        color.addEventListener('input', () => edit(key, color.value)); row.appendChild(color); group = [color];
      } else {
        const select = document.createElement('select');
        const options = key === 'toneMapping' ? toneMethods : [['Follow game', 'follow'], ['Power on', 'on'], ['NEPA outage', 'outage']];
        for (const [name, value] of options) { const option = document.createElement('option'); option.value = value; option.textContent = name; select.appendChild(option); }
        select.value = experiment[key]; select.addEventListener('change', () => edit(key, select.value));
        row.appendChild(select); group = [select];
      }
      inputs.set(key, group); details.appendChild(row);
    }
    body.appendChild(details);
  }
  const actions = document.createElement('div'); actions.className = 'look-actions'; body.appendChild(actions);
  const button = label => { const el = document.createElement('button'); el.type = 'button'; el.textContent = label; actions.appendChild(el); return el; };
  const compare = button('A/B: EXPERIMENT');
  compare.addEventListener('click', () => { comparingOriginal = !comparingOriginal; apply(); updateInputs(); });
  button('Reset to Original').addEventListener('click', () => { experiment = { ...original }; comparingOriginal = false; apply(); persist(); updateInputs(); });
  const presetName = document.createElement('input'); presetName.type = 'text'; presetName.placeholder = 'Preset name'; presetName.maxLength = 60; presetName.setAttribute('aria-label', 'Preset name'); actions.appendChild(presetName);
  const save = button('Save Preset');
  const presetSelect = document.createElement('select'); presetSelect.setAttribute('aria-label', 'Saved presets'); actions.appendChild(presetSelect);
  const updatePresets = () => { presetSelect.replaceChildren(); for (const name of Object.keys(presets).sort()) { const option = document.createElement('option'); option.value = name; option.textContent = name; presetSelect.appendChild(option); } };
  updatePresets();
  save.addEventListener('click', () => { const name = presetName.value.trim(); if (!name) { presetName.focus(); return; } presets[name] = { ...experiment }; persist(); updatePresets(); presetSelect.value = name; });
  button('Load Preset').addEventListener('click', () => { if (!presets[presetSelect.value]) return; experiment = validState(presets[presetSelect.value]); comparingOriginal = false; apply(); persist(); updateInputs(); });
  button('Export Preset JSON').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ name: presetSelect.value || 'Scene Look Lab', settings: experiment }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'scene-look-preset.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  collapse.addEventListener('click', () => { body.hidden = !body.hidden; collapse.textContent = body.hidden ? '+' : '−'; collapse.setAttribute('aria-label', body.hidden ? 'Expand Scene Look Lab' : 'Collapse Scene Look Lab'); });
  // Keep movement keys usable while the panel is visible; only focused controls consume input.
  panel.addEventListener('keydown', event => { if (event.target !== panel) event.stopPropagation(); });
  document.body.appendChild(panel);
  const onShortcut = event => {
    if (event.code !== 'KeyL' || !event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey || event.repeat) return;
    event.preventDefault(); event.stopPropagation(); panel.hidden = !panel.hidden;
  };
  window.addEventListener('keydown', onShortcut, true);
  apply();
  return {
    refreshPower,
    dispose() { window.removeEventListener('keydown', onShortcut, true); panel.remove(); style.remove(); comparingOriginal = true; apply(); },
  };
}
