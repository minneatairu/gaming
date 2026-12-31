// How the street's light falls on Venus. The nearest lamps, signs and headlights trace her outline
// from wherever they really are, and in a blackout a faint sheen of her own rises along her edges.
// It is worked out in her own shader, so no lights are added to the scene.
export const AURA_LIGHTS = 3;
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const toward = (from, to, step, rate) => from + (to - from) * (1 - Math.exp(-step * rate));

// Lights behind her count for most, as those are what draw an outline.
export function backScore(light, at, eye) {
  const lx = light.x - at.x, ly = light.y - at.y, lz = light.z - at.z, ex = eye.x - at.x, ey = eye.y - at.y, ez = eye.z - at.z;
  const facing = (lx * ex + ly * ey + lz * ez) / ((Math.hypot(lx, ly, lz) || 1) * (Math.hypot(ex, ey, ez) || 1));
  return light.w * (.3 + clamp(.4 - facing));
}

// Each slot stays with one light, and fades it out before taking another, so nothing pops.
export function createLightSlots(count = AURA_LIGHTS) {
  const slots = Array.from({ length: count }, () => ({ id: null, x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, w: 0 }));
  return {
    slots,
    update(step, lights, at, eye) {
      const best = lights.map(light => ({ light, score: backScore(light, at, eye) }))
        .sort((a, b) => b.score - a.score).slice(0, count).map(({ light }) => light);
      for (const slot of slots) {
        let light = best.find(l => l.id === slot.id);
        if (!light && slot.w < .02) {
          light = best.find(l => !slots.some(s => s.id === l.id));
          slot.id = light?.id ?? null;
        }
        if (light) { const { x, y, z, r, g, b } = light; Object.assign(slot, { x, y, z, r, g, b }); }
        slot.w = toward(slot.w, light?.w ?? 0, step, 8);
      }
      return slots;
    },
  };
}

// Her own light: it gathers as she glides, flares when she leaps or lands, and breathes when still.
export function createAuraMood() {
  let last = null, rise = 0;
  const mood = { dark: 0, energy: 0, flare: 0, glow: 0, front: .8, time: 0 };
  return Object.assign(mood, {
    // `power` is how much of the street's supply reaches her; `lit` how much light falls on her.
    update(step, at, height, power, lit, calm = false) {
      if (!(step > 0)) return mood;
      const dark = clamp(1 - power * 1.4);
      mood.dark = toward(mood.dark, dark, step, dark > mood.dark ? .75 : 2.5);
      let speed = 0, climb = 0, sudden = 0;
      if (last) {
        const dx = (at.x - last.x) / step / height, dz = (at.z - last.z) / step / height;
        climb = (at.y - last.y) / step / height;
        speed = Math.hypot(dx, dz);
        // A cut to somewhere else is not movement.
        if (speed > 12 || Math.abs(climb) > 12) speed = climb = 0;
        else sudden = rise < -1.2 && climb > -.3 ? -rise * .28 : climb > 1 && rise < .4 ? .6 : 0;
      }
      rise = climb;
      last = { x: at.x, y: at.y, z: at.z };
      mood.energy = toward(mood.energy, clamp(speed / 3), step, speed / 3 > mood.energy ? 1.6 : .7);
      mood.flare = calm ? 0 : Math.max(mood.flare * Math.exp(-step * 1.5), clamp(sudden));
      if (!calm) mood.time += step;
      const breath = calm ? 0 : .1 * Math.sin(mood.time * 1.5) * (1 - mood.energy);
      const moved = calm ? .3 : mood.energy;
      mood.glow = mood.dark * (.6 + .3 * moved + .55 * mood.flare + breath) + (1 - mood.dark) * (.1 * moved + .25 * mood.flare);
      // The flat front light gives way in the dark stretches between lamps.
      mood.front = toward(mood.front, .5 + .34 * clamp(lit), step, 3);
      return mood;
    },
  });
}

const pars = /* glsl */`
uniform vec4 auraAt[${AURA_LIGHTS}]; // where each light is, and how strongly it reaches her
uniform vec3 auraColor[${AURA_LIGHTS}];
uniform vec4 auraMood; // front light, her own glow, time, on
`;
const light = /* glsl */`#include <lights_fragment_end>
if (auraMood.w > .5) {
  vec3 auraView = normalize(vViewPosition);
  float auraEdge = 1. - clamp(dot(normal, auraView), 0., 1.);
  float auraRim = auraEdge * auraEdge * auraEdge, auraFine = auraRim * auraEdge;
  #ifdef SILVER_FINISH
  float auraBody = 0., auraTake = .55;
  #else
  float auraBody = .26, auraTake = 1.;
  reflectedLight.directDiffuse *= auraMood.x;
  reflectedLight.directSpecular *= auraMood.x;
  totalEmissiveRadiance *= auraMood.x;
  #endif
  for (int i = 0; i < ${AURA_LIGHTS}; i++) {
    vec3 toLight = normalize((viewMatrix * vec4(auraAt[i].xyz, 1.)).xyz + vViewPosition);
    float behind = smoothstep(.35, -.7, dot(toLight, auraView)), faces = dot(normal, toLight);
    vec3 shine = auraColor[i] * auraAt[i].w;
    reflectedLight.directSpecular += shine * auraRim * smoothstep(-.3, .6, faces) * (.22 + 1.8 * behind) * auraTake;
    reflectedLight.directDiffuse += shine * material.diffuseColor * max(faces, 0.) * auraBody;
  }
  vec3 auraPlace = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz;
  float auraUp = (vec4(normal, 0.) * viewMatrix).y * .5 + .5;
  // The sheen drifts slowly up her, silver above and bronze beneath.
  float drift = .5 + .5 * sin(auraPlace.y * .9 - auraMood.z * 1.1 + sin(auraPlace.x * .7 + auraPlace.z * .6 + auraMood.z * .4) * 1.5);
  vec3 sheen = mix(vec3(1., .6, .32), vec3(.74, .86, 1.), smoothstep(.25, .8, auraUp * .75 + drift * .25));
  reflectedLight.directSpecular += sheen * auraMood.y * auraFine * 1.5 * (.35 + .65 * auraUp) * (.55 + .6 * drift) * auraTake;
  reflectedLight.indirectDiffuse += material.diffuseColor * vec3(.5, .6, .8) * auraMood.y * (.04 + .12 * auraUp);
}`;

export function createVenusAura(THREE) {
  const lights = createLightSlots(), mood = createAuraMood(), dressed = new WeakSet();
  const at = lights.slots.map(() => new THREE.Vector4()), color = lights.slots.map(() => new THREE.Color(0, 0, 0));
  const state = new THREE.Vector4(1, 0, 0, 0);
  let check = 0;

  function dress(material) {
    if (!material?.isMeshStandardMaterial || dressed.has(material)) return;
    dressed.add(material);
    const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '-aura';
    material.onBeforeCompile = function(shader, renderer) {
      compile.call(this, shader, renderer);
      Object.assign(shader.uniforms, { auraAt: { value: at }, auraColor: { value: color }, auraMood: { value: state } });
      shader.fragmentShader = pars + shader.fragmentShader.replace('#include <lights_fragment_end>', light);
    };
    material.needsUpdate = true;
  }
  return {
    lights, mood, state,
    dress(model) { model.traverse(node => { if (node.isMesh) [node.material].flat().forEach(dress); }); },
    update(step, { model, street, place, height, eye, on = true, calm = false }) {
      state.w = on ? 1 : 0;
      if (!on) return;
      // New shoes arrive after she does.
      if ((check -= step) <= 0) { check = 1; this.dress(model); }
      const chest = { x: place.x, y: place.y + height * .6, z: place.z };
      const found = street.outlineLights?.(chest) ?? [];
      lights.update(step, found, chest, eye).forEach((slot, i) => {
        at[i].set(slot.x, slot.y, slot.z, slot.w);
        color[i].setRGB(slot.r, slot.g, slot.b);
      });
      const power = street.powerAt?.(chest).level ?? 1;
      const lit = found.reduce((sum, l) => sum + l.w, 0);
      mood.update(step, place, height, power, lit, calm);
      state.set(mood.front, mood.glow, mood.time, 1);
    },
  };
}
