// The way out of home: one plain red line that draws a doorway. It gives no light.
const RED = 0xe0101a;

/** Rounds the corners of a run of points. */
export function bendCorners(points, bend, steps) {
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

/** In world units. `line` is half the line's thickness. */
export function createExitDoor({ THREE, width, height, line, haze }) {
  const points = doorLine({ width, height }), around = 8, spots = [], faces = [];
  // A ring at every bend and none between, where the line is straight.
  points.forEach((at, n) => {
    const a = points[Math.max(0, n - 1)], b = points[Math.min(points.length - 1, n + 1)], far = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / far, ny = (a[0] - b[0]) / far;
    for (let k = 0; k < around; k++) {
      const turn = k / around * Math.PI * 2, c = Math.cos(turn) * line;
      spots.push(at[0] + nx * c, at[1] + ny * c, Math.sin(turn) * line);
      if (n === points.length - 1) continue;
      const i = n * around + k, j = n * around + (k + 1) % around;
      faces.push(i, j, i + around, j, j + around, i + around);
    }
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  shape.setIndex(faces);
  // One flat colour, which the haze never takes completely, so the way out can always be found.
  const door = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { haze: { value: haze * 0.6 }, color: { value: new THREE.Color().setHex(RED, THREE.LinearSRGBColorSpace) } },
    vertexShader: 'varying vec3 eye; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); eye = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 eye; uniform float haze; uniform vec3 color; void main() { float off = length(eye) * haze; gl_FragColor = vec4(mix(vec3(1.0), color, max(0.72, exp(-off * off))), 1.0); }',
  }));
  return { door, width };
}
