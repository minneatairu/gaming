import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { ledPanelShader } from '../public/episode-one/led-signs.js';

const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');

test('vehicle headlight fragment shader compiles cleanly with balanced syntax and declared uniforms', () => {
  const fsStart = streetSource.indexOf('const fs =');
  const fsEnd = streetSource.indexOf('function compileShaderAsync', fsStart);
  assert.ok(fsStart > 0 && fsEnd > fsStart, 'Expected fragment shader source in igun-street.js');
  const fsSnippet = streetSource.slice(fsStart, fsEnd);

  // Evaluate template literal with sample N=16 and highp precision
  const glsl = vm.runInNewContext(
    `const header = 'precision highp float;\\nprecision mediump int;\\n';
     const vary = 'varying highp vec3 p,n;varying highp vec4 c;varying highp vec2 uv;varying highp float depth;varying highp vec3 localPos;uniform highp vec3 eye;uniform highp vec2 shift,clipDepth;';
     const N = 16;
     ${fsSnippet}
     fs`, { ledPanelShader },
  );

  // Check balanced braces and parentheses
  let braces = 0;
  let parens = 0;
  for (const ch of glsl) {
    if (ch === '{') braces++;
    else if (ch === '}') braces--;
    else if (ch === '(') parens++;
    else if (ch === ')') parens--;
    assert.ok(braces >= 0, 'Unbalanced closing brace in fragment shader');
    assert.ok(parens >= 0, 'Unbalanced closing paren in fragment shader');
  }
  assert.equal(braces, 0, 'Expected balanced braces in fragment shader');
  assert.equal(parens, 0, 'Expected balanced parens in fragment shader');

  // Verify new lighting features and uniforms exist
  assert.match(glsl, /uniform float [^;]*windTime/, 'Fragment shader must declare windTime uniform');
  assert.match(glsl, /uniform float [^;]*beamClip/, 'Fragment shader must declare beamClip uniform');
  assert.match(glsl, /if\(mode==15\)/, 'Fragment shader must implement volumetric beam pass (mode 15)');
  assert.match(glsl, /if\(mode==16\)/, 'Fragment shader must implement projected ground beam pass (mode 16)');
  assert.match(glsl, /if\(mode==17\)/, 'Fragment shader must implement universal streetlight ground pools (mode 17)');
  assert.match(glsl, /if\(mode==18\)/, 'Fragment shader must implement downward streetlight mist cones (mode 18)');
  assert.match(glsl, /if\(mode==19\)/, 'Fragment shader must implement rectangular neon bloom auras (mode 19)');
  assert.match(glsl, /bool isNeon=c\.a<\.55/, 'Mode 17 must support saturated colored neon ground pools');
  assert.match(glsl, /hotCore[\s\S]*bleed[\s\S]*glassRefl/, 'Mode 13 neon signs must compute hot diode cores, internal scatter, and smoked acrylic reflections');
  assert.match(glsl, /if\(headLens\)/, 'Fragment shader must implement physical headlight lens optics');
  assert.match(glsl, /coreCone[\s\S]*spillCone/, 'Dynamic light loop must compute dual-lobe directional spotlight cone');
  assert.match(glsl, /hood=smoothstep/, 'Streetlights must enforce downward cobra-head hood cutoff');
  assert.match(glsl, /litDiffuser/, 'Luminaire lens must render frosted downward-bright prismatic glass');
  assert.match(glsl, /carRoadSpec/, 'Ground shader must accumulate directional vehicle grazing road specular');
  assert.match(glsl, /baseAO/, 'Architecture shader must apply ground-contact vertical AO');
  assert.match(glsl, /smoothstep\(beamClip/, 'Volumetric and ground beams must clip smoothly at beamClip');

  // Verify UNIFORM_NAMES includes windTime and beamClip
  const uniformStart = streetSource.indexOf('const UNIFORM_NAMES = [');
  const uniformEnd = streetSource.indexOf('];', uniformStart);
  const uniformList = streetSource.slice(uniformStart, uniformEnd);
  assert.match(uniformList, /'windTime'/, 'UNIFORM_NAMES must include windTime');
  assert.match(uniformList, /'beamClip'/, 'UNIFORM_NAMES must include beamClip');
});

test('volumetric and ground-projected vehicle beam builders produce valid directional meshes', () => {
  const start = streetSource.indexOf('function vehicleVolumetricBeams(');
  const end = streetSource.indexOf('const busVolBeam =', start);
  assert.ok(start > 0 && end > start, 'Expected beam geometry builders in igun-street.js');
  const snippet = streetSource.slice(start, end);

  const face = (pts, col, m = 0, uv = null, out = []) => {
    const a = pts[0];
    for (let i = 1; i < pts.length - 1; i++) {
      const b = pts[i], d = pts[i + 1];
      out.push(
        a[0], a[1], a[2], col[0], col[1], col[2], m, uv ? uv[0][0] : 0, uv ? uv[0][1] : 0, 0, 1, 0,
        b[0], b[1], b[2], col[0], col[1], col[2], m, uv ? uv[i][0] : 0, uv ? uv[i][1] : 0, 0, 1, 0,
        d[0], d[1], d[2], col[0], col[1], col[2], m, uv ? uv[i + 1][0] : 0, uv ? uv[i + 1][1] : 0, 0, 1, 0,
      );
    }
  };
  const { vehicleVolumetricBeams, vehicleGroundBeams } = vm.runInNewContext(
    `${snippet}\n({ vehicleVolumetricBeams, vehicleGroundBeams })`,
    {
      PI: Math.PI,
      UV: [[0, 0], [1, 0], [1, 1], [0, 1]],
      face,
      mesh: (arr) => arr,
      vehicleWarp: (p) => p,
    },
  );

  const busVol = vehicleVolumetricBeams(
    [{ p: [-0.675, 0.766, -2.08], kind: 2 }, { p: [0.675, 0.766, -2.08], kind: 2 }, { p: [0.73, 0.75, 1.95], kind: 3 }],
    'bus',
  );
  assert.ok(busVol.length > 0 && busVol.length % 36 === 0, 'Volumetric bus beam must contain complete triangles');
  let minZ = Infinity, maxZ = -Infinity, minY = Infinity;
  for (let i = 0; i < busVol.length; i += 12) {
    const [x, y, z, , , , alpha, u, v, nx, ny, nz] = busVol.slice(i, i + 12);
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), 'Beam vertex coordinates must be finite');
    assert.ok(alpha > 0 && alpha < 0.3, `Expected restrained volumetric opacity, got ${alpha}`);
    assert.ok(u >= 0 && u <= 1, `Expected axial t in [0,1], got ${u}`);
    assert.ok(v === 0 || v === 1, `Expected shell layer 0 or 1, got ${v}`);
    const nLen = Math.hypot(nx, ny, nz);
    assert.ok(Math.abs(nLen - 1) < 1e-4, `Expected unit outward normal, got length ${nLen}`);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
    minY = Math.min(minY, y);
  }
  assert.ok(maxZ < -2.0, `Headlight cones should originate at the front nose, got maxZ=${maxZ}`);
  assert.ok(minZ < -9.5, `Bus volumetric cones should project forward along -Z, got minZ=${minZ}`);
  assert.ok(minY >= 0.03 - 1e-6, `Volumetric cones should stay gently above ground plane, got minY=${minY}`);

  const busGround = vehicleGroundBeams(true);
  const kekeGround = vehicleGroundBeams(false);
  // 2 quads (forward + rear) * 2 triangles * 3 vertices * 12 floats = 144 floats
  assert.equal(busGround.length, 144);
  assert.equal(kekeGround.length, 144);
});

test('streetlight ground pool and downward cone builders produce valid static meshes with shielded glare', () => {
  const start = streetSource.indexOf('function buildStreetLightPools(');
  const end = streetSource.indexOf('const streetLightPools =', start);
  assert.ok(start > 0 && end > start, 'Expected streetlight pool & cone builders in igun-street.js');
  const snippet = streetSource.slice(start, end);

  const { buildStreetLightPools, buildStreetLightCones, buildNeonSignGlows } = vm.runInNewContext(
    `${snippet}\n({ buildStreetLightPools, buildStreetLightCones, buildNeonSignGlows })`,
    {
      PI: Math.PI,
      mesh: (arr) => arr,
      rgb: (hex) => [1, 0.5, 0.8],
    },
  );

  const sampleNeon = [{
    spec: { color: '#FF78BC', light: 7 },
    side: 1,
    front: 6.2,
    z: 24,
    bottom: 3.1,
    top: 3.7,
    faces: [{ point: [6.2, 3.4, 24], normal: [-1, 0], width: 4.0, height: 0.6, slope: 0 }],
  }];
  const sampleRadio = {
    onAirTicker: { spec: { color: '#FF3B30', light: 5 } },
    onAirSignBounds: { front: 7.4, bottom: 2.3, top: 2.75, width: 1.4, height: 0.45, z: 42 },
  };
  const pools = buildStreetLightPools([[4.8, 6.37, 9]], [[-7.26, 3.1, 12]], sampleNeon, sampleRadio);
  // 4 quads (1 lamp + 1 stall + 1 neon + 1 ON AIR) * 2 triangles * 3 vertices * 12 floats = 288 floats
  assert.equal(pools.length, 288);
  // First quad encodes exact 3D lamp coordinates in vertex normal slots (indices 9..11)
  assert.deepEqual(Array.from(pools.slice(9, 12)), [4.8, 6.37, 9]);
  assert.equal(pools[1], -0.0125);
  assert.equal(pools[6], 1.0);
  // Second quad encodes stall lamp position and stall alpha tag (0.55..0.80)
  assert.deepEqual(Array.from(pools.slice(72 + 9, 72 + 12)), [-7.26, 3.1, 12]);
  assert.ok(pools[72 + 6] > 0.55 && pools[72 + 6] < 0.80);
  // Third & fourth quads encode neon sign ground pools with alpha tag < 0.55
  assert.ok(pools[144 + 6] < 0.55);
  assert.ok(pools[216 + 6] < 0.55);

  const glows = buildNeonSignGlows(sampleNeon, sampleRadio);
  // 2 faces * 9-slice (18 triangles) * 3 vertices * 12 floats = 1296 floats
  assert.equal(glows.length, 1296);
  for (let i = 0; i < glows.length; i += 12) {
    const [x, y, z, , , , alpha, u, v, nx, ny, nz] = glows.slice(i, i + 12);
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
    assert.ok(alpha > 0 && alpha <= 0.5);
    assert.ok(Math.abs(u) <= 1 && Math.abs(v) <= 1, `Expected normalized 9-slice bloom UVs in [-1,1], got (${u},${v})`);
    assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-4, 'Expected unit face normal on neon aura');
  }

  const cones = buildStreetLightCones([[4.8, 6.37, 9]], [[-7.26, 3.1, 12]]);
  assert.ok(cones.length > 0 && cones.length % 36 === 0, 'Streetlight cones must contain complete triangles');
  let maxY = -Infinity, minY = Infinity, sawLayer0 = false, sawLayer1 = false;
  for (let i = 0; i < cones.length; i += 12) {
    const [x, y, z, , , , alpha, t, layer, nx, ny, nz] = cones.slice(i, i + 12);
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
    assert.ok(alpha > 0 && alpha <= 0.30, `Streetlight mist cone alpha should stay balanced, got ${alpha}`);
    assert.ok(t >= 0 && t <= 1);
    if (layer === 0) sawLayer0 = true;
    if (layer === 1) sawLayer1 = true;
    const nLen = Math.hypot(nx, ny, nz);
    assert.ok(Math.abs(nLen - 1) < 1e-4, `Expected unit outward normal on cone, got ${nLen}`);
    assert.ok(ny > 0, `Outward normal of downward frustum should tilt slightly upward, got ny=${ny}`);
    maxY = Math.max(maxY, y);
    minY = Math.min(minY, y);
  }
  assert.ok(sawLayer0 && sawLayer1, 'Streetlight cones should include inner core and outer scatter shells');
  assert.ok(maxY < 6.37 && maxY > 6.2, `Cone should start just under the luminaire hood, got maxY=${maxY}`);
  assert.ok(minY >= 0.10 && minY <= 0.30, `Cone should reach down into the ground pool, got minY=${minY}`);
  assert.match(streetSource, /float horizNdv=/, 'Mode 18 should use horizontal radial normal for upward-angled camera visibility');

  // Verify streetLightPools draws before streetShadows, both draw before depth-only ground (zero Z-fighting), and giant 1.55 halo is gone
  const poolsDrawIdx = streetSource.indexOf('draw(streetLightPools, 17)');
  const shadowsDrawIdx = streetSource.indexOf('draw(streetShadows, 5)');
  const groundDepthIdx = streetSource.indexOf('draw(ground, 7)');
  assert.ok(poolsDrawIdx > 0 && shadowsDrawIdx > poolsDrawIdx, 'streetLightPools must render before streetShadows');
  assert.ok(groundDepthIdx > shadowsDrawIdx, 'Flat floor pools and shadows must draw with depth test off before depth-only ground');
  assert.match(streetSource, /draw\(streetLightCones, 18\)/);
  assert.match(streetSource, /draw\(neonSignGlows, 19\)/);
  assert.doesNotMatch(streetSource, /for \(const p of lamps\) a\.push\(\{[^}]*r:\s*1\.55/, 'Giant 1.55m circular streetlight halo must be removed');
  assert.doesNotMatch(streetSource, /gl\.blendFunc\(gl\.SRC_ALPHA,\s*gl\.ONE\)/, 'Sky-overlapping additive passes must use blendFuncSeparate to keep premultiplied alpha valid');
  assert.equal((streetSource.match(/gl\.blendFuncSeparate\(gl\.SRC_ALPHA,\s*gl\.ONE,\s*gl\.ONE,\s*gl\.ONE\)/g) || []).length, 3);
});

test('headlight disks supply radial UVs, halos use elliptical glare, and static street shadows draw in one batch', () => {
  assert.match(streetSource, /0\.5 \+ 0\.5 \* Math\.cos\(a1\)/, 'Headlight disks must emit radial UV coordinates');
  assert.match(streetSource, /draw\(streetShadows, 5\)/, 'Static street shadows must render in a single mode-5 draw call');
  assert.match(streetSource, /gl\.uniform1f\(U\.beamClip, v\._beamClipZ/, 'Vehicle beam passes must upload per-vehicle beamClip');
  assert.match(streetSource, /draw\(v\.type === 'bus' \? busGroundBeam : kekeGroundBeam, 16\)/);
  assert.match(streetSource, /draw\(v\.type === 'bus' \? busVolBeam : kekeVolBeam, 15\)/);
  assert.match(streetSource, /rx \*= 1\.55 \+ 0\.65 \* onAxis;/, 'Headlight glints should use subtle horizontal anamorphic flare');
});

test('shadowLightAt steers toward oncoming headlights, nearby streetlamps, and moon fallback on blackout', () => {
  const start = streetSource.indexOf('const shadowLightSample =');
  const end = streetSource.indexOf('const mapGeometry =', start);
  assert.ok(start > 0 && end > start, 'Expected shadowLightAt implementation in igun-street.js');
  const snippet = streetSource.slice(start, end);

  const makeHarness = ({ traffic = [], lamps = [], stallLights = [], nepa = false } = {}) => {
    const ctx = {
      scale: 5,
      groundLevel: 0,
      entranceZ: 0,
      VEHICLE_SCALE: 1,
      settings: { vehicle: 1, street: 1 },
      traffic,
      lamps,
      stallLights,
      nepa,
      C: (v, a, b) => Math.max(a, Math.min(b, v)),
      Math,
    };
    return vm.runInNewContext(`${snippet}\nshadowLightAt`, ctx);
  };

  // 1) Oncoming vehicle facing +Z (a = Math.PI => fx=0, fz=+1) at z=0 illuminating point at street z=+8 (Three.js z=-40)
  const withHeadlight = makeHarness({
    traffic: [{ type: 'bus', x: 0, z: 0, a: Math.PI, remove: false, extractionBike: false, lightsOff: false }],
    lamps: [[0, 6, 40]],
  });
  const headSample = { ...withHeadlight({ x: 0, y: 0, z: -40 }) };
  assert.equal(headSample.kind, 'headlight');
  // Light is at street z≈+2 while point is at street z=+8 -> bestDz = -6 -> Three.js dz = -bestDz * scale > 0
  assert.ok(headSample.dz > 0, `Expected positive Three.js dz toward oncoming light behind camera-side +Z, got ${headSample.dz}`);
  assert.ok(headSample.opacity >= 0.46 && headSample.opacity <= 0.68);

  // 2) Nearby streetlamp to the east (+X) with no oncoming vehicle
  const withLamp = makeHarness({
    lamps: [[5, 6, 0]],
  });
  const lampSample = { ...withLamp({ x: 0, y: 0, z: 0 }) };
  assert.equal(lampSample.kind, 'street');
  assert.ok(lampSample.dx > 0, `Expected light offset toward east streetlamp, got dx=${lampSample.dx}`);
  assert.ok(lampSample.dy >= 22);

  // 3) NEPA blackout with no vehicles falls back to dim moonlight
  const withBlackout = makeHarness({
    lamps: [[2, 6, 0]],
    nepa: true,
  });
  const moonSample = { ...withBlackout({ x: 0, y: 0, z: 0 }) };
  assert.equal(moonSample.kind, 'moon');
  assert.equal(moonSample.opacity, 0.24);
});

test('createIdiaShadowFollow smoothly steers light offset and remains backwards compatible', async () => {
  const { createIdiaShadowFollow } = await import('../public/episode-one/idia-shadow-follow.js');
  const vec = (x, y, z) => ({
    x, y, z,
    clone() { return vec(this.x, this.y, this.z); },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; },
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; },
  });
  const light = {
    position: vec(26, 48, 22),
    target: { position: vec(0, 0, 0), updated: 0, updateMatrixWorld() { this.updated++; } },
  };
  const follow = createIdiaShadowFollow(light);

  // Initial snap with explicit offset
  follow.update(vec(10, 0, -5), { dx: -20, dy: 30, dz: 15 }, 0.016);
  assert.equal(light.target.position.x, 10);
  assert.equal(light.position.x, -10);
  assert.equal(light.position.y, 30);
  assert.equal(light.position.z, 10);

  // Subsequent frame damps smoothly rather than snapping abruptly
  follow.update(vec(10, 0, -5), { dx: 20, dy: 30, dz: 15 }, 0.016);
  assert.ok(light.position.x > -10 && light.position.x < 30, `Expected damped x transition, got ${light.position.x}`);

  // Reset on null restores original key light position & target
  follow.update(null);
  assert.equal(light.position.x, 26);
  assert.equal(light.position.y, 48);
  assert.equal(light.target.position.x, 0);
});

test('lamps are raised silver shells with glowing outlines, and flare as stars', () => {
  // Every lamp is built from the shared shell: two on each end of a bus, and three on a keke.
  assert.equal((streetSource.match(/^\s+lampShell\(/gm) || []).length, 4);
  const start = streetSource.indexOf('function lampStar(');
  const lampStar = vm.runInNewContext(`const C=(n,a,b)=>Math.min(b,Math.max(a,n));(${streetSource.slice(start, streetSource.indexOf('\n  }\n', start) + 4)})`);
  const head = { k: 2, w: 1 }, tail = { k: 3, w: 1, brake: 0 }, braking = { k: 3, w: 1, brake: 1 };
  assert.ok(lampStar(head, 1, 12).strength > .9);
  assert.equal(lampStar(head, .3, 12), null, 'no flare from the side');
  assert.equal(lampStar({ k: 2, w: 0 }, 1, 12), null, 'no flare with the lights off');
  assert.ok(lampStar(braking, 1, 12).size > lampStar(tail, 1, 12).size, 'brakes flare up');
  assert.ok(lampStar(head, 1, 12).size > lampStar(braking, 1, 12).size);
});
