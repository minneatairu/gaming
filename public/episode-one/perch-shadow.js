// Catches Venus's shadow on verandas, steps, stall roofs and vehicles. The flat ground
// already has its own shadow plane, so only raised surfaces are drawn here.
//
// The patch is draped over the surface in that surface's own frame. It is rebuilt when
// she has moved a little and simply carried along while a vehicle drives.

const CELL = 1 / 16, HALF = 14, SNAP = 3 / 16, SPLIT = 4; // Street units; cells across half the patch; rebuild distance; edge refinement.
const LIFT = 0.007;
const MAX_VERTICES = 24000;

// Appends triangles as x, y, z. sample(u, w) gives a height, or null where there is no surface.
// Cells that straddle an edge are split up so the shadow stops at the edge, not past it.
export function drapePatch(sample, centerU, centerW, out, { cell = CELL, half = HALF, split = SPLIT, limit = out.length } = {}) {
  let count = 0;
  const quad = (u, w, size, a, b, c, d) => {
    if (count + 18 > limit) return;
    const u1 = u + size, w1 = w + size;
    for (const [x, y, z] of [[u, a, w], [u1, b, w], [u1, d, w1], [u, a, w], [u1, d, w1], [u, c, w1]]) {
      out[count++] = x; out[count++] = y; out[count++] = z;
    }
  };
  // Continuous surface, including slopes and cargo, but not the drop at an edge or a step.
  const joined = (a, b, c, d, size) => a !== null && b !== null && c !== null && d !== null &&
    Math.max(a, b, c, d) - Math.min(a, b, c, d) <= size * 1.1;
  const across = half * 2 + 1, rows = [];
  for (let j = 0; j < across; j++) {
    const row = [];
    for (let i = 0; i < across; i++) row.push(sample(centerU + (i - half) * cell, centerW + (j - half) * cell));
    rows.push(row);
  }
  const small = cell / split;
  for (let j = 0; j < across - 1; j++) {
    for (let i = 0; i < across - 1; i++) {
      const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i], d = rows[j + 1][i + 1];
      if (a === null && b === null && c === null && d === null) continue;
      const u = centerU + (i - half) * cell, w = centerW + (j - half) * cell;
      if (joined(a, b, c, d, cell)) { quad(u, w, cell, a, b, c, d); continue; }
      const fine = [];
      for (let q = 0; q <= split; q++) for (let p = 0; p <= split; p++) fine.push(sample(u + p * small, w + q * small));
      for (let q = 0; q < split; q++) for (let p = 0; p < split; p++) {
        const at = q * (split + 1) + p;
        const e = fine[at], f = fine[at + 1], g = fine[at + split + 1], h = fine[at + split + 2];
        if (joined(e, f, g, h, small)) quad(u + p * small, w + q * small, small, e, f, g, h);
      }
    }
  }
  return count;
}

export function createPerchShadow({ THREE, world, material, scale, entranceZ, groundLevel }) {
  const positions = new Float32Array(MAX_VERTICES * 3), normals = new Float32Array(MAX_VERTICES * 3);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3);
  attribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attribute);
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 1;
  world.add(mesh);
  let lastKey = null, lastU = NaN, lastW = NaN, lastLimit = NaN, count = 0;

  return {
    mesh,
    // surface comes from the player's motion; lightOffset points from her to the light.
    update(surface, lightOffset, height) {
      if (!surface) { mesh.visible = false; lastKey = null; return; }
      const { key, x, y, z, a, u, w } = surface;
      // Her shadow stretches away from the light, so centre the patch halfway along it.
      const reach = Math.min(1.4, height / Math.max(1, lightOffset.y)) / 2;
      const dx = -lightOffset.x * reach / scale, dz = lightOffset.z * reach / scale;
      const c = Math.cos(a), s = Math.sin(a);
      const atU = Math.round((u + dx * c - dz * s) / SNAP) * SNAP;
      const atW = Math.round((w + dx * s + dz * c) / SNAP) * SNAP;
      if (key !== lastKey || atU !== lastU || atW !== lastW || surface.limit !== lastLimit) {
        lastKey = key; lastU = atU; lastW = atW; lastLimit = surface.limit;
        count = drapePatch(surface.near(atU, atW, HALF * CELL * 1.5), atU, atW, positions);
        for (let i = 0; i < count; i += 3) {
          positions[i] *= scale;
          positions[i + 1] = (positions[i + 1] + LIFT) * scale;
          positions[i + 2] *= -scale;
        }
        attribute.clearUpdateRanges?.();
        attribute.addUpdateRange?.(0, count);
        attribute.needsUpdate = count > 0;
        geometry.setDrawRange(0, count / 3);
      }
      mesh.visible = count > 0;
      mesh.position.set(x * scale, groundLevel + y * scale, (entranceZ - z) * scale);
      // Vehicle bodies tilt on their springs, and the shadow has to tilt with the roof.
      const [lift, pitch, roll] = surface.sway ?? [0, 0, 0];
      mesh.position.y += lift * scale;
      mesh.rotation.set(pitch, -a, roll, 'YXZ');
    },
  };
}
