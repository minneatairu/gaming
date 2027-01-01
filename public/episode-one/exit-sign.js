// The way out of home: the letters of a classic exit sign, tall and narrow, bent from red neon tube.
// Below it one thin line of the same light draws the doorway. There is no box and no door, only the light.
const WIDE = 0.43, STROKE = 0.14, GAP = 0.17, BEND = 0.022;
const s = STROKE, w = WIDE, mid = 0.5;
// Each letter is one closed run of tube round its outline, one unit tall.
const E = [[0, 0], [w, 0], [w, s], [s, s], [s, mid - s / 2], [w * 0.88, mid - s / 2], [w * 0.88, mid + s / 2], [s, mid + s / 2], [s, 1 - s], [w, 1 - s], [w, 1], [0, 1]];
const X = [[0, 0], [s * 1.08, 0], [w / 2, 0.31], [w - s * 1.08, 0], [w, 0], [w / 2 + s * 0.53, mid], [w, 1], [w - s * 1.08, 1], [w / 2, 0.69], [s * 1.08, 1], [0, 1], [w / 2 - s * 0.53, mid]];
const I = [[0, 0], [s, 0], [s, 1], [0, 1]];
const T = [[w / 2 - s / 2, 0], [w / 2 + s / 2, 0], [w / 2 + s / 2, 1 - s], [w, 1 - s], [w, 1], [0, 1], [0, 1 - s], [w / 2 - s / 2, 1 - s]];

/** The four letters, side by side about the middle, and how wide they are together. */
export function exitLetters() {
  const runs = [[E, w], [X, w], [I, s], [T, w]];
  const width = runs.reduce((sum, [, across]) => sum + across, 0) + GAP * 3;
  let from = -width / 2;
  return { width, letters: runs.map(([points, across]) => {
    const placed = points.map(([x, y]) => [from + x, y]);
    from += across + GAP;
    return placed;
  }) };
}
/** Glass can't be folded, so every corner is a small bend. */
export function bendCorners(points, bend = BEND, steps = 3) {
  const out = [];
  points.forEach((at, n) => {
    const toward = other => {
      const x = other[0] - at[0], y = other[1] - at[1], far = Math.hypot(x, y), step = Math.min(bend, far / 2.5) / far;
      return [at[0] + x * step, at[1] + y * step];
    };
    const a = toward(points.at(n - 1)), b = toward(points[(n + 1) % points.length]);
    for (let n = 0; n <= steps; n++) { const t = n / steps; out.push([0, 1].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * at[k] + t * t * b[k])); }
  });
  return out;
}

/** The line of the doorway: up from the floor, over and down again, with a gentler bend at the top corners. */
export function doorLine({ width, height }) {
  const x = width / 2, points = [[-x, 0], [-x, height], [x, height], [x, 0]], steps = 10, bent = bendCorners(points, width * 0.08, steps);
  return [points[0], ...bent.slice(steps + 1, (steps + 1) * 3), points[3]];
}

/** All in world units: `height` and `foot` are how tall the letters are and how far up they hang, `door` the doorway below. */
export function createExitSign({ THREE, height, foot, door, haze }) {
  const { width, letters } = exitLetters(), sign = new THREE.Group(), lit = new THREE.Group();
  // Red light carries through the haze further than anything else here, so it can always be found.
  const fade = 'float off = length(eye) * haze; float seen = max(0.72, exp(-off * off));';
  const glass = new THREE.ShaderMaterial({
    uniforms: { haze: { value: haze * 0.6 } },
    vertexShader: 'varying vec3 eye; varying vec3 facing; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); eye = p.xyz; facing = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 eye; varying vec3 facing; uniform float haze;
void main() {
  float head_on = abs(dot(normalize(facing), normalize(eye)));
  vec3 color = mix(vec3(0.78, 0.0, 0.02), vec3(1.0, 0.05, 0.05), smoothstep(0.1, 0.6, head_on));
  color = mix(color, vec3(1.0, 0.8, 0.74), smoothstep(0.86, 1.0, head_on));
  ${fade}
  gl_FragColor = vec4(mix(vec3(1.0), color, seen), 1.0);
}`,
  });
  glass.side = THREE.DoubleSide;
  // A ring of glass at every bend and none between, where the tube is straight.
  const blow = (bent, radius, closed) => {
    const around = 8, spots = [], normals = [], faces = [];
    bent.forEach((at, n) => {
      const a = closed ? bent.at(n - 1) : bent[Math.max(0, n - 1)], b = closed ? bent[(n + 1) % bent.length] : bent[Math.min(bent.length - 1, n + 1)], far = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / far, ny = (a[0] - b[0]) / far;
      for (let k = 0; k < around; k++) {
        const turn = k / around * Math.PI * 2, c = Math.cos(turn), z = Math.sin(turn);
        spots.push(at[0] + nx * c * radius, at[1] + ny * c * radius, z * radius);
        normals.push(nx * c, ny * c, z);
        if (!closed && n === bent.length - 1) continue;
        const i = n * around + k, j = n * around + (k + 1) % around, next = bent.length * around;
        faces.push(i, j, (i + around) % next, j, (j + around) % next, (i + around) % next);
      }
    });
    const tube = new THREE.BufferGeometry();
    tube.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    tube.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    tube.setIndex(faces);
    return new THREE.Mesh(tube, glass);
  };
  for (const points of letters) lit.add(blow(bendCorners(points).map(([x, y]) => [x * height, y * height]), 0.043 * height, true));
  sign.add(blow(doorLine(door), 0.018 * height, false));
  // The light just round the glass, painted once from the letters themselves.
  const canvas = document.createElement('canvas'), paint = canvas.getContext('2d'), margin = 0.35, tall = 1 + margin * 2, across = width + margin * 2;
  canvas.height = 256; canvas.width = Math.round(256 * across / tall);
  const scale = canvas.height / tall;
  const trace = aside => {
    for (const points of letters) {
      paint.beginPath();
      points.forEach(([x, y], n) => paint[n ? 'lineTo' : 'moveTo']((x + across / 2) * scale + aside, (1 + margin - y) * scale));
      paint.closePath();
      paint.fill();
    }
  };
  paint.fillStyle = '#fff'; paint.shadowColor = '#fff'; paint.shadowOffsetX = 2000;
  for (const blur of [60, 22]) { paint.shadowBlur = blur; paint.globalAlpha = 0.6; trace(-2000); }
  const softly = (geometry, alpha, map = null) => new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { haze: { value: haze * 0.6 }, map: { value: map } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 eye; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); eye = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec2 vUv; varying vec3 eye; uniform float haze; uniform sampler2D map;
void main() { ${fade} gl_FragColor = vec4(1.0, 0.07, 0.07, (${alpha}) * seen); }`,
  }));
  const glow = softly(new THREE.PlaneGeometry(across * height, tall * height), 'texture2D(map, vUv).a * 0.5', new THREE.CanvasTexture(canvas));
  glow.position.set(0, height / 2, -0.03 * height);
  lit.add(glow);
  lit.position.y = foot;
  sign.add(lit);
  // The line's own soft light, by how far each point is from it.
  const reach = 0.24 * height, halo = new THREE.PlaneGeometry(door.width + reach * 2, door.height + reach), size = `vec2(${(door.width + reach * 2).toFixed(3)}, ${(door.height + reach).toFixed(3)})`;
  const aura = softly(halo, `0.34 * pow(max(0.0, 1.0 - (vUv.y * ${(door.height + reach).toFixed(3)} > ${door.height.toFixed(3)}
    ? length(max(abs((vUv - vec2(0.5, 0.0)) * ${size}) - vec2(${(door.width / 2).toFixed(3)}, ${door.height.toFixed(3)}), 0.0))
    : min(abs(abs(vUv.x - 0.5) * ${(door.width + reach * 2).toFixed(3)} - ${(door.width / 2).toFixed(3)}), abs(vUv.x - 0.5) * ${(door.width + reach * 2).toFixed(3)} < ${(door.width / 2).toFixed(3)} ? ${door.height.toFixed(3)} - vUv.y * ${(door.height + reach).toFixed(3)} : 1e3)) / ${reach.toFixed(3)}), 2.2)`);
  aura.position.y = (door.height + reach) / 2;
  sign.add(aura);
  // And where it falls on the floor.
  const pool = softly(new THREE.PlaneGeometry(width * height * 2.1, height * 2.6), '0.42 * pow(max(0.0, 1.0 - length(vUv - 0.5) * 2.0), 1.7)');
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.02 * height;
  pool.material.polygonOffset = true; pool.material.polygonOffsetFactor = pool.material.polygonOffsetUnits = -2;
  sign.add(pool);
  return {
    sign, width: door.width,
    /** It reads the right way round from either side. It turns as it is passed, when it is only a line. */
    face(camera) { lit.rotation.y = (camera.position.z - sign.position.z) * Math.cos(sign.rotation.y) < 0 ? Math.PI : 0; },
  };
}
