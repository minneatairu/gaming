import { finishes, jewelryOptions, options } from './style-options.js?v=steady-v1';
import { PRINT_SAMPLED } from './seamless-print.js?v=steady-v1';

const storageKey = 'bbl.venus.style.v1';
const defaults = Object.fromEntries(Object.entries(options).map(([key, list]) => [key, list[0].id]));
defaults.jewelry = Object.fromEntries(jewelryOptions.map(({ id }) => [id, true]));

export function readStyle() {
  const style = { ...defaults, jewelry: { ...defaults.jewelry } };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    for (const [key, choices] of Object.entries(options)) {
      if (choices.some(choice => choice.id === saved?.[key])) style[key] = saved[key];
    }
    for (const { id } of jewelryOptions) {
      if (typeof saved?.jewelry?.[id] === 'boolean') style.jewelry[id] = saved.jewelry[id];
    }
  } catch { /* Storage may be disabled. */ }
  return style;
}

// Paints her nails. The polish glows a little of its own colour so it reads at night; chrome only reflects.
export function paintNails(material, { color, chrome = false }) {
  material.color.set(color);
  material.emissive.set(color);
  material.emissiveIntensity = chrome ? 0 : .1;
  material.metalness = chrome ? 1 : 0;
  material.envMapIntensity = chrome ? 1 : .2;
}

// Recolor only the sampled fur. The existing head shader mixes bronze in afterwards.
export function tintPrint(material, uniform) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-venus-print';
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.venusTint = uniform;
    const sampled = shader.fragmentShader.includes(PRINT_SAMPLED) ? PRINT_SAMPLED : '#include <map_fragment>';
    shader.fragmentShader = 'uniform vec3 venusTint;\n' + shader.fragmentShader.replace(
      sampled, `${sampled}
      if (venusTint.x >= 0.0) {
        float furLight = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = furLight * venusTint;
      }`);
  };
  material.needsUpdate = true;
}

// Keep the animated originals as the sole-height proxies. Only the visible
// geometry changes. A replacement uses its matching original's live skeleton.
export function fitShoes(THREE, originals, asset) {
  const pairs = originals.map(original => {
    const source = asset.getObjectByName(original.name);
    if (!original.name || !source?.isMesh || !!original.isSkinnedMesh !== !!source.isSkinnedMesh)
      throw new Error('Expected matching shoe meshes');
    if (original.isSkinnedMesh) {
      const bones = original.skeleton.bones;
      if (bones.length !== source.skeleton.bones.length ||
          bones.some((bone, i) => bone.name !== source.skeleton.bones[i].name))
        throw new Error('Incompatible shoe rig');
    }
    const replacement = original.isSkinnedMesh
      ? new THREE.SkinnedMesh(source.geometry, original.material)
      : new THREE.Mesh(source.geometry, original.material);
    if (original.isSkinnedMesh) replacement.bind(original.skeleton, original.bindMatrix);
    // Mirror animated local transforms without touching collision/grounding meshes.
    replacement.matrixAutoUpdate = false;
    replacement.matrix = original.matrix;
    replacement.castShadow = original.castShadow;
    replacement.receiveShadow = original.receiveShadow;
    replacement.visible = false;
    return { original, replacement };
  });
  for (const { original, replacement } of pairs) original.parent.add(replacement);
  return pairs;
}

export function createVenusStyle(THREE, loader, preview, cupidGold) {
  const panel = document.getElementById('venus-style');
  const buttons = [...panel.querySelectorAll('[data-style]')];
  const jewelryButtons = [...panel.querySelectorAll('[data-jewelry]')];
  const note = document.getElementById('players-dialog')?.querySelector('[data-style-note]') ?? panel.querySelector('[data-style-note]');
  const tint = { value: new THREE.Vector3() };
  const cache = new WeakMap();
  const maps = new WeakMap();
  const textures = new WeakMap();

  const listeners = new Set();
  function getSignature() {
    const jewelrySig = jewelryOptions.map(({ id }) => `${id}:${style.jewelry[id] ? 1 : 0}`).join(',');
    return `${style.outfit}|${style.print}|${style.metal}|${style.nails}|${style.shoes}|${Object.keys(finishes).map(key => style[key]).join('|')}|${jewelrySig}`;
  }
  function notifyStyleChange() {
    const signature = getSignature();
    for (const listener of listeners) {
      try {
        listener({ style: { ...style, jewelry: { ...style.jewelry } }, signature });
      } catch { /* Ignore subscriber errors. */ }
    }
  }

  function applyPrint(material, print) {
    if (!maps.has(material)) {
      tintPrint(material, tint);
      const base = material.map;
      base.onUpdate = preview.invalidate;
      maps.set(material, base);
    }
    const base = maps.get(material);
    material.map = base;
    if (!print.texture) return;
    if (!textures.has(base)) textures.set(base, new Map());
    const variants = textures.get(base);
    if (!variants.has(print.texture)) {
      const texture = new THREE.TextureLoader().load(print.texture, () => {
        preview.invalidate();
        notifyStyleChange();
      }, undefined, () => {
        variants.delete(print.texture);
        if (style.print === print.id) save({ ...style, print: defaults.print });
      });
      for (const key of ['colorSpace', 'flipY', 'wrapS', 'wrapT', 'anisotropy']) texture[key] = base[key];
      texture.repeat.copy(base.repeat);
      variants.set(print.texture, texture);
    }
    material.map = variants.get(print.texture);
  }

  let style = readStyle();
  let active;
  let revision = 0;

  function refresh() {
    const id = ++revision;
    const character = active;
    const variant = character?.variant;
    const supported = variant === 'B' || variant === 'Q';
    const shoeAvailable = item => item.id === defaults.shoes ||
      (character?.shoes.length && (item.models[variant] || character.shoeMakers?.[item.made]));
    const shoes = options.shoes.find(item => item.id === style.shoes && shoeAvailable(item)) || options.shoes[0];
    for (const button of buttons) {
      const key = button.dataset.style;
      const choice = options[key].find(item => item.id === button.value);
      const row = finishes[key]; // Only while she wears the shoes it is for.
      const away = Boolean(row) && (!supported || row.shoes !== shoes.id);
      const group = row && button.closest?.('[data-finish]');
      if (group) group.hidden = away;
      button.disabled = !supported || away || (key === 'shoes' && !shoeAvailable(choice)) || (key === 'nails' && !character.nails) || (key === 'outfit' && !character.wear);
      button.setAttribute('aria-pressed', String(!((key === 'nails' || key === 'outfit' || row) && button.disabled) && supported && button.value === (key === 'shoes' ? shoes.id : style[key])));
      button.title = button.disabled ? choice.label + ' · Unavailable' : choice.label;
    }
    for (const button of jewelryButtons) {
      const available = supported && Boolean(character.jewelry?.get(button.value)?.length);
      button.disabled = !available;
      button.setAttribute('aria-pressed', String(available && style.jewelry[button.value]));
      button.title = button.disabled ? button.getAttribute('aria-label') + ' · Unavailable' : button.getAttribute('aria-label');
    }
    note.textContent = supported ? '' : 'Select Biped or Quadruped to style Venus.';
    preview.showLook?.(Object.keys(options).some(key => style[key] !== defaults[key]) ||
      jewelryOptions.some(({ id }) => !style.jewelry[id] && character?.jewelry?.get(id)?.length));
    preview.invalidate();
    if (!supported) {
      notifyStyleChange();
      return;
    }
    const { prints, metals, jewelry } = character;
    for (const [id, meshes] of jewelry ?? []) {
      for (const mesh of meshes) mesh.visible = style.jewelry[id];
    }
    const print = options.print.find(item => item.id === style.print);
    tint.value.fromArray(print.tint || [-1, 0, 0]);
    for (const [mesh, silver] of metals) {
      mesh.material = style.metal === 'gold'
        ? (Array.isArray(silver) ? silver.map(() => cupidGold) : cupidGold)
        : silver;
    }
    if (character.nails) paintNails(character.nails.material, options.nails.find(item => item.id === style.nails));
    for (const material of prints) applyPrint(material, print);
    character.wear?.(options.outfit.find(item => item.id === style.outfit), print.id === defaults.print);
    if (!cache.has(character)) cache.set(character, new Map());
    const assets = cache.get(character);
    function display(pairs = []) {
      for (const shoe of character.shoes) shoe.visible = !pairs.length;
      for (const entry of assets.values()) {
        for (const { original, replacement } of entry.pairs || []) {
          const part = replacement.userData?.metal; // Which of a made pair's materials follows her metal, if any.
          if (!entry.made) replacement.material = original.material;
          else if (part !== undefined) replacement.material[part] = original.material;
          replacement.visible = entry.pairs === pairs;
          const finish = Object.keys(finishes).find(key => finishes[key].shoes === shoes.id);
          if (replacement.visible && finish) replacement.userData?.finish?.(options[finish].find(item => item.id === style[finish]));
        }
      }
      preview.invalidate();
      notifyStyleChange();
    }
    const make = character.shoeMakers?.[shoes.made];
    if (make) {
      if (!assets.has(shoes.made)) {
        const replacement = make(() => { preview.invalidate(); notifyStyleChange(); });
        assets.set(shoes.made, { made: true, pairs: replacement ? [{ original: character.shoes[0], replacement }] : [] });
      }
      return display(assets.get(shoes.made).pairs);
    }
    const url = shoes.models[variant];
    if (!url) return display();
    let entry = assets.get(url);
    if (!entry) {
      entry = {};
      assets.set(url, entry);
      entry.ready = loader.loadAsync(url).then(({ scene }) => {
        entry.pairs = fitShoes(THREE, character.shoes, scene);
      });
    }
    if (entry.pairs) return display(entry.pairs);
    note.textContent = 'Loading shoes…';
    entry.ready.then(() => {
      if (id !== revision) return;
      display(entry.pairs);
      note.textContent = '';
    }).catch(() => {
      assets.delete(url);
      if (id !== revision) return;
      save({ ...style, shoes: defaults.shoes });
      note.textContent = 'Shoes unavailable. Original shoes restored.';
    });
  }

  function save(next) {
    style = next;
    try { localStorage.setItem(storageKey, JSON.stringify(style)); } catch { /* Session only. */ }
    refresh();
  }
  for (const button of buttons) {
    button.onclick = () => {
      const key = button.dataset.style, next = { ...style, [key]: button.value };
      if (key === 'outfit') next.shoes = options.outfit.find(item => item.id === button.value).shoes;
      save(next);
    };
  }
  for (const button of jewelryButtons) {
    button.onclick = () => {
      if (button.disabled) return;
      const id = button.value;
      save({ ...style, jewelry: { ...style.jewelry, [id]: !style.jewelry[id] } });
    };
  }
  panel.querySelector('[data-reset-style]').onclick = () => save({ ...defaults });
  return {
    equip(character) {
      active = character;
      preview.setModel(character.visual, character.variant);
      refresh();
    },
    show: preview.show,
    getSignature,
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
