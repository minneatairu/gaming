// The street's own light on the CUPIDs. The street is drawn by its own shader, so its lamps, bulbs,
// signs and headlights reach these characters only by being handed over here, a few at a time.
export const CUPID_LIGHTS = 4;
const STRONGEST = 1.5;

// Keeps the strongest few. Each fades out as it nears the first one left out, so that none pops
// in or out as the CUPID walks from lamp to lamp.
export function chooseLights(lights, count = CUPID_LIGHTS) {
  const sorted = lights.filter(light => light.power > 0.01).sort((a, b) => b.power - a.power);
  const next = sorted[count]?.power ?? 0;
  return sorted.slice(0, count).map(light => {
    const t = Math.min(1, (light.power - next) / (light.power * 0.35));
    return { ...light, power: Math.min(STRONGEST, light.power) * t * t * (3 - 2 * t) };
  });
}

/** Adds the street's light to a material. In the dark it changes nothing, so the CUPIDs keep their glow. */
export function createCupidLight(THREE, material) {
  const places = Array.from({ length: CUPID_LIGHTS }, () => new THREE.Vector3());
  const colors = Array.from({ length: CUPID_LIGHTS }, () => new THREE.Color(0, 0, 0));
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-street-light';
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.streetPlaces = { value: places };
    shader.uniforms.streetColors = { value: colors };
    shader.fragmentShader = `uniform vec3 streetPlaces[${CUPID_LIGHTS}];\nuniform vec3 streetColors[${CUPID_LIGHTS}];\n` +
      shader.fragmentShader.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
      {
        vec3 streetDiffuse = vec3(0.0), streetShine = vec3(0.0);
        float streetLit = 0.0;
        float edge = pow(1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0), 2.5);
        float under = clamp(0.3 - 0.9 * dot(geometryNormal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0);
        for (int i = 0; i < ${CUPID_LIGHTS}; i++) {
          vec3 sent = streetColors[i];
          float strength = max(sent.r, max(sent.g, sent.b));
          if (strength <= 0.0) continue;
          vec3 toLight = normalize((viewMatrix * vec4(streetPlaces[i], 1.0)).xyz - geometryPosition);
          float facing = dot(geometryNormal, toLight);
          float lit = clamp(facing, 0.0, 1.0);
          float glance = max(dot(geometryNormal, normalize(toLight + geometryViewDir)), 0.0);
          streetLit += strength;
          streetDiffuse += sent * lit;
          // A satin skin: a broad shine, a tight highlight inside it, and light caught along the edge.
          streetShine += sent * (smoothstep(0.0, 0.25, facing) * (0.34 * pow(glance, 9.0) + 1.0 * pow(glance, 90.0))
            + 0.75 * edge * smoothstep(-0.35, 0.5, facing));
          // The floor throws some of it back up, under the chin and belly.
          streetShine += sent * under * (0.10 + 0.25 * edge);
        }
        // The even studio light steps back where the street has light of its own, which gives the body a lit and a shaded side.
        reflectedLight.directDiffuse *= 1.0 - 0.72 * clamp(streetLit * 0.8, 0.0, 1.0);
        reflectedLight.directDiffuse += streetDiffuse * (material.diffuseColor * 0.42 + 0.02);
        // Held back where lights pile up, so headlights gleam without bleaching the skin.
        reflectedLight.directSpecular += streetShine / (1.0 + 1.6 * max(streetShine.r, max(streetShine.g, streetShine.b)));
      }`);
  };
  return {
    set(lights) {
      const chosen = chooseLights(lights);
      for (let i = 0; i < CUPID_LIGHTS; i++) {
        const light = chosen[i];
        if (!light) { colors[i].setRGB(0, 0, 0); continue; }
        places[i].copy(light);
        // A little richer than it is, because warm skin swallows a faint tint.
        colors[i].setRGB(...light.color.map(value => value ** 1.7)).multiplyScalar(light.power);
      }
    },
  };
}
