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
  return random() < 0.5 ? 2 : 3;
}

// Keep every marketplace in the conversation even when the smaller cast is chosen.
export function adaptDialogueToCast(exchange, availableIds) {
  if (!exchange?.lines || !availableIds.length) return exchange;
  const resolve = id => availableIds.includes(id) ? id : availableIds[availableIds.length - 1];
  const assignedCupid = resolve(exchange.assignedCupid);
  const otherCupid = availableIds.find(id => id !== assignedCupid);
  const names = ['CUPID-I', 'CUPID-II', 'CUPID-III', 'CUPID-IV'];
  const rename = text => String(text).replace(/\bCUPID-(IV|III|II|I)\b/g, name => names[resolve(names.indexOf(name))]);
  return {
    ...exchange,
    assignedCupid,
    lines: exchange.lines.map(line => {
      const speaker = resolve(line.speaker);
      return {
        ...line,
        speaker: line.detailQuestion && speaker === assignedCupid && otherCupid != null ? otherCupid : speaker,
        text: rename(line.text),
      };
    }),
  };
}

export function createCupidFinishes(THREE, color) {
  return {
    body: new THREE.MeshStandardMaterial({ color, roughness: 0.7 }),
    ear: new THREE.MeshStandardMaterial({ name: 'Gold', color: 0xffd700, metalness: 0.85, roughness: 0.25 }),
  };
}

export function finishCupidMesh(node, finishes) {
  // GLTFLoader may split a named mesh into a group of material primitives.
  for (let part = node; part; part = part.parent) {
    for (const name of [part.name, part.geometry?.name]) {
      const label = /^(body|ear)(?:[._-]?\d+)*$/i.exec(name?.trim());
      if (!label) continue;
      const finish = finishes[label[1].toLowerCase()];
      node.material = Array.isArray(node.material) ? node.material.map(() => finish) : finish;
      return;
    }
  }
}
