export function isCupidGold(node, material) {
  if (/gold/i.test(material.name) || material.userData?.isGolden) return true;
  if (!Array.isArray(node.material) && (/gold/i.test(node.name) || node.userData?.isGoldTarget)) return true;
  // Some exporters use generic material names. Check the linear RGB metal tint.
  const { r, g, b } = material.color ?? {};
  return material.metalness >= 0.5 && r > g && g >= r * 0.4 && b < g * 0.65;
}

export function chooseCupidColor(random = Math.random) {
  return random() < 0.25 ? 0x00a86b : 0xff7700;
}

export function chooseOrangeCupidCount(random = Math.random) {
  return 4 + Math.floor(random() * 3);
}

export function createCupidFinishes(THREE, color) {
  return {
    body: new THREE.MeshStandardMaterial({ color, roughness: 0.7 }),
    ear: new THREE.MeshStandardMaterial({ name: 'Gold', color: 0xffd700, metalness: 0.85, roughness: 0.25 }),
  };
}

export function finishCupidMesh(node, finishes, colorUnnamedParts = false) {
  // GLTFLoader may split a named mesh into a group of material primitives.
  let partLabel;
  for (let part = node; part && !partLabel; part = part.parent) {
    for (const name of [part.name, part.geometry?.name]) {
      partLabel = /^(body|ear)(?:[._-]?\d+)*$/i.exec(name?.trim())?.[1].toLowerCase();
      if (partLabel) break;
    }
  }

  const finish = material => {
    if (!colorUnnamedParts) return partLabel ? finishes[partLabel] : material;
    const names = [node.name, node.geometry?.name, material?.name].filter(Boolean).join(' ');
    if (partLabel === 'ear' || /\bear[\s_-]*rings?\b/i.test(names) || (material && isCupidGold(node, material)))
      return finishes.ear;
    if (/eye|teeth|tongue|wing|hair|lash/i.test(names)) return material;
    return finishes.body;
  };
  node.material = Array.isArray(node.material) ? node.material.map(finish) : finish(node.material);
}

// GLTFLoader can split a named accessory into several child meshes.
export function finishUnlockedPlayer(model, variant, gold, applyRimGlow, random = Math.random, walkerMaterial, cupidColor) {
  const walker = variant === 'walker';
  const color = walker && !walkerMaterial
    ? (random() < 0.35 ? 0x50c878 : 0x1d8ee5)
    : (typeof cupidColor === 'number' ? cupidColor : 0x00a86b);
  const accessory = walker
    ? /shoe(?:one|two)|cowrie/i
    : /shoe(?:one|two|three|four)|cowrie|vain|neck|earring|^model001$/i;
  const matches = name => accessory.test((name || '').replace(/[\s._-]/g, ''));

  model.traverse(node => {
    if (!node.isMesh) return;
    node.layers.enable(1);
    node.castShadow = node.receiveShadow = true;
    let useGold = matches(node.geometry?.name);
    for (let part = node; part && part !== model.parent && !useGold; part = part.parent) {
      useGold = matches(part.name);
    }
    const finish = material => {
      if (useGold || matches(material.name) || isCupidGold(node, material)) return gold;
      if (walker && walkerMaterial) return walkerMaterial;
      const copy = material.clone();
      copy.color?.setHex(color);
      if (!walker) {
        copy.metalness = 0;
        copy.roughness = 0.7;
        applyRimGlow(copy, color);
      }
      return copy;
    };
    node.material = Array.isArray(node.material) ? node.material.map(finish) : finish(node.material);
  });
}
