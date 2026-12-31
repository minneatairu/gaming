// Venus's bubble gum. The model carries a plain ball that only scales up from her lips; this
// gives it the shape and skin of a real bubble in its own shader, so nothing is added to draw.
const smooth = (n, a, b) => { const t = Math.max(0, Math.min(1, (n - a) / (b - a))); return t * t * (3 - 2 * t); };

// Follows one bubble: how far it is blown, its own lumps, its quiver and how it trails her movement.
export function createGumMotion(random = Math.random) {
  const lag = [0, 0, 0], pace = [0, 0, 0];
  let last = null, small = true;
  const state = { grow: 0, quiver: 0, time: 0, seed: random() * 40, lag };
  return Object.assign(state, {
    // `place` is where her mouth is and `turn(vector)` brings a world vector into her own frame.
    update(delta, size, place, turn = v => v, still = false) {
      const step = Math.min(.05, Math.max(0, delta));
      if (!step) return state;
      const grow = smooth(size, .16, .8);
      // Every bubble is blown a little differently.
      if (size < .05) small = true;
      else if (small && size > .2) { small = false; state.seed = random() * 40; }
      state.time += step;
      state.quiver = still ? 0 : state.quiver + (Math.min(1, Math.max(0, grow - state.grow) / step * .35) + .25 - state.quiver) * (1 - Math.exp(-step * 9));
      state.grow = grow;
      let push = [0, 0, 0];
      if (last && !still) {
        const moved = place.map((n, i) => n - last[i]);
        // A cut or a teleport is not a shove.
        if (Math.hypot(...moved) < step * 12) push = turn(moved.map(n => n / step));
      }
      last = place.slice();
      for (let i = 0; i < 3; i++) {
        const rest = Math.max(-.16, Math.min(.16, -push[i] * .05));
        pace[i] += ((rest - lag[i]) * 160 - pace[i] * 9) * step;
        lag[i] = Math.max(-.22, Math.min(.22, lag[i] + pace[i] * step));
      }
      return state;
    },
  });
}

const shape = /* glsl */`
uniform vec4 gumState; // blown, quiver, time, seed
uniform vec3 gumLag, gumCentre, gumRadius;
// d: a point on the unit ball, +z away from her lips. Returns the bubble in the same units.
vec3 gumShape(vec3 d) {
  float blown = gumState.x, t = gumState.z, s = gumState.w, front = d.z * .5 + .5;
  // Pinched at the lips and fullest past the middle, like a pear.
  float neck = mix(1., .32 + .72 * sin(1.5708 * min(1., front * 1.25)), blown);
  float lumps = sin(d.x * 2.3 + s) * sin(d.y * 2.7 + s * 1.7) * .6 + sin(d.z * 3.1 + d.x * 1.9 + s * 2.3) * .4;
  float quiver = sin(t * 17. + d.y * 3. + s) * sin(d.x * 2.6 + t * 6.) + .6 * sin(t * 23. + d.z * 4.);
  vec3 p = d * (1. + (lumps * .15 * front + quiver * .03 * gumState.y * front) * blown);
  p.xy *= neck;
  p.x *= 1. + .09 * sin(s * 3.1) * blown;
  p.xy += vec2(sin(s * 1.3), cos(s * 2.1)) * .09 * front * front * blown;
  // Its own weight: it hangs from the lips and gathers underneath.
  p.y -= (.2 * front * front + .07 * front * smoothstep(.1, -.9, d.y)) * blown;
  return p + gumLag * front * front * blown * 1.6;
}`;

// Six times the enclosed volume: negative when the triangles are wound to face inward.
export function windingVolume(position, index) {
  const at = i => { const n = index ? index.getX(i) : i; return [position.getX(n), position.getY(n), position.getZ(n)]; };
  const o = at(0);
  let volume = 0;
  for (let i = 0; i < (index ? index.count : position.count); i += 3) {
    const [a, b, c] = [at(i), at(i + 1), at(i + 2)].map(p => p.map((n, k) => n - o[k]));
    volume += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return volume;
}

export function finishBubbleGum(THREE, mesh, { still = () => false } = {}) {
  const geometry = mesh.geometry;
  geometry.computeBoundingBox();
  const centre = geometry.boundingBox.getCenter(new THREE.Vector3());
  const radius = geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.5);
  const material = new THREE.MeshStandardMaterial({ color: 0xff77bc, roughness: .35, fog: false });
  // The model's ball is wound inside out, which showed its far wall, lips and all.
  const inward = windingVolume(geometry.attributes.position, geometry.index) < 0;
  if (inward) material.side = THREE.BackSide;
  const uniforms = {
    gumState: { value: new THREE.Vector4() }, gumLag: { value: new THREE.Vector3() },
    gumCentre: { value: centre }, gumRadius: { value: radius },
  };
  material.customProgramCacheKey = () => 'bubble-gum' + inward;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shape + '\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `
        vec3 gumDir = normalize((position - gumCentre) / gumRadius);
        vec3 gumSide = normalize(cross(abs(gumDir.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), gumDir));
        vec3 gumUp = cross(gumDir, gumSide), gumAt = gumShape(gumDir) * gumRadius;
        vec3 objectNormal = ${inward ? '-' : ''}normalize(cross(
          gumShape(normalize(gumDir + gumSide * .06)) * gumRadius - gumAt,
          gumShape(normalize(gumDir + gumUp * .06)) * gumRadius - gumAt));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = gumCentre + gumAt;');
    shader.fragmentShader = 'uniform vec4 gumState;\n' + shader.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        // Blown thin, the skin pales where she looks straight through it and stays deep at the edge.
        float gumFacing = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
        vec3 gumThin = mix(diffuseColor.rgb * vec3(.92, .5, .72), mix(diffuseColor.rgb, vec3(1., .7, .83), .6), smoothstep(.12, .95, gumFacing));
        diffuseColor.rgb = mix(diffuseColor.rgb, gumThin, gumState.x);
        roughnessFactor = mix(roughnessFactor, .2, gumState.x);`)
      .replace('#include <opaque_fragment>', `
        // A wet highlight that rides over the lumps, only as bright as the light on her.
        float gumWet = pow(max(dot(normal, normalize(vec3(-.42, .6, .75))), 0.), 70.) + .16 * pow(max(dot(normal, normalize(vec3(.6, -.45, .6))), 0.), 14.);
        outgoingLight += vec3(1., .94, .97) * gumWet * dot(totalDiffuse, vec3(.4)) * (.35 + .75 * gumState.x);
        #include <opaque_fragment>`);
  };
  mesh.material = material;

  const motion = createGumMotion(), place = new THREE.Vector3(), scale = new THREE.Vector3();
  const spin = new THREE.Quaternion(), way = new THREE.Vector3();
  let bone = null, unit = 1, clock = null;
  // Runs just before it is drawn, so play and cutscenes are covered alike.
  mesh.onBeforeRender = () => {
    if (!bone) return;
    const now = performance.now(), delta = clock === null ? 0 : (now - clock) / 1000;
    if (clock !== null && delta < .004) return; // A second view of the same frame.
    clock = now;
    bone.parent.matrixWorld.decompose(place, spin, scale);
    unit = scale.y || 1;
    place.setFromMatrixPosition(bone.matrixWorld);
    mesh.getWorldQuaternion(spin).invert();
    const size = Math.min(Math.abs(bone.scale.x), Math.abs(bone.scale.y), Math.abs(bone.scale.z));
    const s = motion.update(delta, size, place.toArray().map(n => n / unit), v => way.fromArray(v).applyQuaternion(spin).toArray(), still());
    uniforms.gumState.value.set(s.grow, s.quiver, s.time, s.seed);
    uniforms.gumLag.value.fromArray(s.lag);
  };
  return { material, follow(target) { bone = target; } };
}

// The bone that blows the bubble up.
export function findGumBone(mesh) {
  const bones = mesh?.skeleton?.bones;
  const indices = mesh?.geometry?.attributes?.skinIndex;
  const weights = mesh?.geometry?.attributes?.skinWeight;
  if (!bones?.length || !indices || !weights) return null;
  const totals = new Float32Array(bones.length);
  const add = (j, w) => {
    if (w > 0 && j >= 0 && j < totals.length) totals[j] += w;
  };
  for (let i = 0; i < indices.count; i++) {
    add(indices.getX(i), weights.getX(i));
    add(indices.getY(i), weights.getY(i));
    add(indices.getZ(i), weights.getZ(i));
    add(indices.getW(i), weights.getW(i));
  }
  let best = -1, bestWeight = 0;
  for (let j = 0; j < totals.length; j++) {
    if (totals[j] > bestWeight) { bestWeight = totals[j]; best = j; }
  }
  return best >= 0 ? bones[best] : null;
}
