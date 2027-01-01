// A crowd for the dancers. They come out of the mist on foot, by ones and twos, find themselves a place behind the
// others, turn and watch. Each is only a shape on two triangles, but that shape is a real leopard's, drawn
// beforehand from many sides and at many moments of her walk, so she turns and steps as a leopard does.
// Positions are in street metres, a heading of 0 looks along +z and grows toward +x.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** Rows of watchers, `[how far out, how many]`, behind the front row, who are there in the round. */
const ROWS = [[6.1, 26], [7.1, 32], [8.1, 38], [9.2, 44], [10.4, 50]];
export const CROWD = { front: 4.95, from: 15, gone: 15.5, fill: 6.5, count: ROWS.reduce((sum, [, n]) => sum + n, 0) };
const WALK = 1.55, HURRY = 1.5, SHY = 3.3, LENS_SHY = 2.6, CYCLE_LENGTH = 2.1; // The last is what one turn of her walk covers.

export function createCrowd({ random = Math.random } = {}) {
  const centre = { x: 0, z: 0 };
  let watchers = [], waiting = [], open = false, time = 0;
  function reset() { watchers = []; waiting = []; open = false; time = 0; }
  const some = (a, b) => a + random() * (b - a);
  function plan() {
    const places = ROWS.flatMap(([out, count], row) => Array.from({ length: count }, (_, n) =>
      ({ angle: (n + row * 0.5 + some(-0.2, 0.2)) / count * Math.PI * 2, out: out + some(-0.25, 0.25), row })));
    return places.filter(({ angle, out }) => !watchers.some(one => Math.hypot(one.toX - centre.x - Math.sin(angle) * out, one.toZ - centre.z - Math.cos(angle) * out) < 0.8))
      .slice(0, CROWD.count - watchers.length);
  }
  function enter(place) {
    // Not straight in, but across a little, so she is seen walking.
    const from = place.angle + (random() < 0.5 ? -1 : 1) * some(0.25, 0.6), toX = centre.x + Math.sin(place.angle) * place.out, toZ = centre.z + Math.cos(place.angle) * place.out;
    const x = centre.x + Math.sin(from) * CROWD.from, z = centre.z + Math.cos(from) * CROWD.from;
    watchers.push({ x, z, toX, toZ, heading: Math.atan2(toX - x, toZ - z), pace: some(0.85, 1.3), speed: 0, go: 1, step: random(), seed: random(), tall: some(0.9, 1.07), linger: 0, leaving: false });
  }
  return {
    get watchers() { return watchers; },
    get open() { return open; },
    centre, reset,
    /** Word gets round that somebody is dancing at `at`. */
    start(at) {
      if (open) return;
      open = true; time = 0;
      // Anyone still about turns back; the rest are new.
      if (Math.hypot(at.x - centre.x, at.z - centre.z) > 1.5) for (const one of watchers) { one.toX += at.x - centre.x; one.toZ += at.z - centre.z; }
      Object.assign(centre, { x: at.x, z: at.z });
      for (const one of watchers) one.leaving = false;
      waiting = plan();
    },
    stop() {
      if (!open) return;
      open = false; waiting = [];
      for (const one of watchers) { one.leaving = true; one.linger = some(0.6, 4.5); }
    },
    /** `looking` is the way the camera faces, so that some are always seen arriving. */
    update(delta, venus, camera = null, looking = null, passing = []) {
      time += delta;
      if (open && waiting.length) {
        // A few at first, then more and more.
        const due = Math.ceil(CROWD.count * clamp(time / CROWD.fill, 0, 1) ** 1.15);
        while (waiting.length && watchers.length < due) {
          const seen = looking !== null && random() < 0.65;
          const n = seen ? waiting.reduce((best, { angle, row }, i) => {
            const off = Math.abs(wrap(angle - looking - 0.5)) + row * 0.45;
            return off < best.off ? { i, off } : best;
          }, { i: 0, off: Infinity }).i : Math.floor(random() ** 1.6 * waiting.length); // Mostly the nearer rows first.
          enter(waiting.splice(n, 1)[0]);
        }
      }
      const others = passing.map(other => [other, 1.05]), spots = [[venus, SHY], [camera, LENS_SHY], ...others];
      for (const one of watchers) {
        let vx = 0, vz = 0, facing = Math.atan2(centre.x - one.x, centre.z - one.z);
        if (one.leaving && (one.linger -= delta) <= 0) {
          vx = -Math.sin(facing) * WALK * one.pace; vz = -Math.cos(facing) * WALK * one.pace;
        } else if (!one.leaving) {
          const dx = one.toX - one.x, dz = one.toZ - one.z, left = Math.hypot(dx, dz);
          const quick = left > (one.go < 0.05 ? 0.3 : 0.04) ? Math.min(WALK * one.pace * (1 + (HURRY - 1) * clamp((left - 1) / 2, 0, 1)), left * 2.2 + 0.1) / left : 0;
          vx = dx * quick; vz = dz * quick;
        }
        // They open up for Venus, and never come up against the camera. Whoever else is walking about they let by.
        for (const [spot, room] of spots) {
          if (!spot) continue;
          const ax = one.x - spot.x, az = one.z - spot.z, gap = Math.hypot(ax, az) || 1e-3;
          if (gap < room) { const push = Math.min(3.2, (room - gap) * 5) / gap; vx += ax * push; vz += az * push; }
        }
        // Nor through one another.
        for (const other of watchers) {
          if (other === one) continue;
          const ax = one.x - other.x, az = one.z - other.z;
          if (Math.abs(ax) > 0.75 || Math.abs(az) > 0.75) continue;
          const gap = Math.hypot(ax, az) || 1e-3;
          if (gap < 0.75) { vx += ax / gap * (0.75 - gap) * 2.5; vz += az / gap * (0.75 - gap) * 2.5; }
        }
        const want = Math.hypot(vx, vz), walking = want > 0.12;
        if (!walking) vx = vz = 0;
        const t = 1 - Math.exp(-delta * 5);
        one.vx = (one.vx ?? vx) + (vx - (one.vx ?? vx)) * t; one.vz = (one.vz ?? vz) + (vz - (one.vz ?? vz)) * t;
        one.x += one.vx * delta; one.z += one.vz * delta;
        one.speed = Math.hypot(one.vx, one.vz);
        if (walking) facing = Math.atan2(one.vx, one.vz);
        const turn = wrap(facing - one.heading);
        one.heading += clamp(turn * 5, -3, 3) * delta;
        one.go += ((one.speed > 0.15 ? 1 : 0) - one.go) * (1 - Math.exp(-delta * 7));
        one.step = (one.step + one.speed * delta / CYCLE_LENGTH) % 1;
      }
      if (watchers.some(one => one.leaving)) watchers = watchers.filter(one => !one.leaving || Math.hypot(one.x - centre.x, one.z - centre.z) < CROWD.gone);
    },
  };
}

// The sides she is drawn from, in degrees round from her front; the other half is the same the other way about.
// They lie closest together near her front, which is what is mostly seen.
export const SIDES = [0, 9, 18, 28, 40, 56, 76, 100, 135, 180];
const STEPS = 10, CELL = 160, VIEW = 2.3; // Moments of her walk, then pixels and metres to a drawing.

/** Where between two drawings a side falls: `[which, how far to the next, whether it is turned over]`. */
export function sideAt(angle) {
  const turned = wrap(angle), degrees = Math.abs(turned) * 180 / Math.PI;
  const n = clamp(SIDES.findIndex(side => side > degrees) - 1, 0, SIDES.length - 2), from = degrees >= 180 ? SIDES.length - 2 : n;
  return [from, clamp((degrees - SIDES[from]) / (SIDES[from + 1] - SIDES[from]), 0, 1), turned < 0];
}

/** `make` gives a leopard to draw: `{ model, pose(step) }`, where a `step` of null is standing. `K` is a metre in the scene. */
export function createCrowdShapes({ THREE, K, make }) {
  const columns = SIDES.length, rows = STEPS + 1, total = columns * rows;
  let sheet = null, easel = null, print = null, sitter = null, studio = null, lens = null, drawn = 0;
  const box = new THREE.InstancedBufferGeometry(), ground = new THREE.InstancedBufferGeometry();
  const at = new THREE.InstancedBufferAttribute(new Float32Array(CROWD.count * 4), 4), how = new THREE.InstancedBufferAttribute(new Float32Array(CROWD.count * 3), 3);
  const look = new THREE.InstancedBufferAttribute(new Float32Array(CROWD.count * 3), 3);
  for (const geometry of [box, ground]) {
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('at', at); geometry.setAttribute('how', how); geometry.setAttribute('look', look);
    geometry.instanceCount = 0;
  }
  const uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), sheet: { value: null }, shine: { value: 0 }, pulse: { value: 0 } };
  const shapes = new THREE.Mesh(box, new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `attribute vec4 at; attribute vec3 how; attribute vec3 look; varying vec2 vWalk; varying vec4 vStand; varying float vGo; varying float vSeed; uniform float pulse;
#include <fog_pars_vertex>
void main() {
  // at: place and height. how: how much she walks, the moment of her walk, and her own seed. look: side, toward the next, turned over.
  vec2 away = normalize(cameraPosition.xz - at.xz);
  float bob = pulse * (1.0 - how.x), lean = sin(how.z * 6.283 + pulse * 1.3) * 0.05 * (1.0 - how.x);
  float side = position.x + lean * position.y, up = position.y * (1.0 - 0.028 * bob * (0.5 + how.z));
  vec3 p = at.xyz + (vec3(away.y, 0.0, -away.x) * side + vec3(0.0, up, 0.0)) * at.w;
  vec2 cell = vec2(1.0 / ${columns}.0, 1.0 / ${rows}.0), uv = vec2(mix(position.x, -position.x, look.z) * 0.985 + 0.5, position.y * 0.985 + 0.0075);
  vWalk = (uv + vec2(look.x, how.y)) * cell;
  vStand = vec4((uv + vec2(look.x, ${STEPS}.0)) * cell, look.y, cell.x);
  vGo = how.x; vSeed = how.z;
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `uniform sampler2D sheet; uniform float shine; varying vec2 vWalk; varying vec4 vStand; varying float vGo; varying float vSeed;
#include <common>
#include <fog_pars_fragment>
vec4 from(vec2 uv) { return mix(texture2D(sheet, uv), texture2D(sheet, uv + vec2(vStand.w, 0.0)), vStand.z); }
void main() {
  vec4 seen = vec4(0.0);
  if (vGo > 0.01) seen += from(vWalk) * vGo;
  if (vGo < 0.99) seen += from(vStand.xy) * (1.0 - vGo);
  // Between two drawings the edge lies halfway, so one shape flows into the next.
  float edge = max(fwidth(seen.r), 0.02), shape = smoothstep(0.5 - edge, 0.5 + edge, seen.r);
  if (shape < 0.01) discard;
  float glass = smoothstep(0.4, 0.6, seen.g), high = seen.b / max(seen.g, 0.05);
  float gleam = exp(-pow((high - 0.35 - (fract(shine * 1.3 + vSeed) * 5.0 - 2.5)) / 0.3, 2.0));
  vec3 silver = vec3(mix(0.16, 0.66, smoothstep(0.25, 0.75, high)) + gleam * 0.5);
  gl_FragColor = vec4(silver * glass, shape);
  #include <colorspace_fragment>
  float mist = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mist * mix(1.0, 0.6, glass));
}`,
  }));
  const shades = new THREE.Mesh(ground, new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `attribute vec4 at; varying vec2 vUv;
#include <fog_pars_vertex>
void main() { vUv = vec2(position.x * 2.0, position.y * 2.0 - 1.0); vec4 mvPosition = viewMatrix * vec4(at.x + vUv.x * at.w * 0.45, at.y + at.w * 0.01, at.z + vUv.y * at.w * 0.45, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>
void main() { float mist = exp(-fogDensity * fogDensity * vFogDepth * vFogDepth); gl_FragColor = vec4(vec3(0.0), 0.34 * pow(max(0.0, 1.0 - length(vUv)), 1.3) * mist); }`,
  }));
  shades.material.side = THREE.DoubleSide;
  const group = new THREE.Group();
  for (const [order, mesh] of [[1, shades], [2, shapes]]) { mesh.frustumCulled = false; mesh.renderOrder = order; group.add(mesh); }
  group.visible = false;
  const held = { clear: null };
  return {
    group,
    get ready() { return drawn >= total; },
    /** Draws a few of the shapes at a time. */
    draw(renderer, count = 8) {
      if (drawn >= total) return;
      if (!sheet) {
        sheet = new THREE.WebGLRenderTarget(columns * CELL, rows * CELL, { depthBuffer: false });
        // Each is drawn smoothly on a small easel, then copied to its place on the sheet.
        easel = new THREE.WebGLRenderTarget(CELL, CELL, { depthBuffer: true, samples: 4 });
        print = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
          uniforms: { easel: { value: easel.texture } }, depthTest: false, depthWrite: false, toneMapped: false,
          vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: 'uniform sampler2D easel; varying vec2 vUv; void main() { gl_FragColor = texture2D(easel, vUv); }',
        }));
        print.frustumCulled = false;
        uniforms.sheet.value = sheet.texture;
        sitter = make();
        studio = new THREE.Scene();
        studio.add(sitter.model);
        lens = new THREE.OrthographicCamera(-VIEW * K / 2, VIEW * K / 2, VIEW * K - 0.06 * K, -0.06 * K, 1, 20 * K);
      }
      const target = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.autoUpdate;
      held.clear = renderer.getClearColor(held.clear ?? new THREE.Color());
      renderer.autoClear = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setClearColor(0x000000, 0);
      sheet.scissorTest = true;
      for (const end = Math.min(total, drawn + count); drawn < end; drawn++) {
        const column = drawn % columns, row = Math.floor(drawn / columns), angle = SIDES[column] * Math.PI / 180;
        sitter.pose(row < STEPS ? row / STEPS : null);
        sitter.model.updateMatrixWorld(true);
        lens.position.set(Math.sin(angle) * 8 * K, 0, Math.cos(angle) * 8 * K);
        lens.lookAt(0, 0, 0);
        lens.updateMatrixWorld(true);
        sheet.viewport.set(column * CELL, row * CELL, CELL, CELL);
        sheet.scissor.copy(sheet.viewport);
        renderer.setRenderTarget(easel);
        renderer.clear();
        renderer.render(studio, lens);
        renderer.setRenderTarget(sheet);
        renderer.render(print, lens);
      }
      renderer.setRenderTarget(target);
      renderer.autoClear = auto;
      renderer.shadowMap.autoUpdate = shadows;
      renderer.setClearColor(held.clear, alpha);
      if (drawn >= total) { sitter.done?.(); easel.dispose(); print.geometry.dispose(); print.material.dispose(); sitter = studio = lens = easel = print = null; }
    },
    /** `place` puts street metres in the scene. The furthest are drawn first, each over those behind her. */
    show(watchers, { place, camera, beat, shine, still = false }) {
      group.visible = drawn >= total && watchers.length > 0;
      if (!group.visible) return;
      uniforms.shine.value = shine;
      uniforms.pulse.value = still ? 0 : 0.5 + 0.5 * Math.cos(beat * Math.PI * 2);
      const seen = watchers.map(one => { const p = place(one.x, one.z), x = camera.position.x - p.x, z = camera.position.z - p.z; return { one, p, x, z, off: x * x + z * z }; }).sort((a, b) => b.off - a.off);
      seen.forEach(({ one, p, x, z }, n) => {
        const [side, next, over] = sideAt(Math.atan2(x, z) - (Math.PI - one.heading));
        const moment = Math.floor(((one.step + (over ? 0.5 : 0)) % 1) * STEPS) % STEPS;
        at.setXYZW(n, p.x, p.y, p.z, VIEW * K * one.tall);
        how.setXYZ(n, one.go, moment, one.seed);
        look.setXYZ(n, side, next, over ? 1 : 0);
      });
      box.instanceCount = ground.instanceCount = seen.length;
      at.needsUpdate = how.needsUpdate = look.needsUpdate = true;
    },
  };
}
