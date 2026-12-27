// Shared two-tone leopard-print PBR material system for SB²-2 through SB²-7.
//
// Recolors background fur and leopard spots independently in the fragment shader
// using the existing /leopard-fur.png texture (loaded once and shared by all members),
// preserving pattern scale, fur micro-grain, rosette transitions, PBR roughness/lighting,
// and the skin-weighted bronze head neckline transition.

const sharedLeopardTextures = new WeakMap();

/**
 * Loads /leopard-fur.png once per THREE instance and caches repeat variants cleanly
 * (repeat=1 for Biped, repeat=3 for Quadruped), reusing the underlying source image
 * so zero redundant texture files are downloaded or duplicated per SB² member.
 */
export function getSharedLeopardTexture(THREE, repeat = 1, textureUrl = '/leopard-fur.png') {
  if (!sharedLeopardTextures.has(THREE)) {
    sharedLeopardTextures.set(THREE, new Map());
  }
  const cache = sharedLeopardTextures.get(THREE);
  const key = `${textureUrl}@${repeat}`;
  if (cache.has(key)) return cache.get(key);

  const baseKey = `${textureUrl}@1`;
  let texture;
  if (repeat !== 1 && cache.has(baseKey)) {
    // Share the decoded image/source while using the Quadruped repeat tiling.
    texture = cache.get(baseKey).clone();
    texture.repeat.set(repeat, repeat);
    texture.needsUpdate = true;
  } else {
    texture = new THREE.TextureLoader().load(textureUrl);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    texture.repeat.set(repeat, repeat);
  }
  cache.set(key, texture);
  return texture;
}

/**
 * Pure shader chunk helper exported for unit testing and material composition.
 * Separates dark leopard spots from golden background fur in perceptual luminance
 * space while preserving fine directional hair texture on both regions, so both
 * dark-on-light (e.g. Cobalt on Bubblegum) and light-on-dark (e.g. Marigold on
 * Midnight blue) pairings stay vibrant, crisp, and true to the leopard pattern.
 */
export const SB2_TWO_TONE_LEOPARD_GLSL = `
  // Decode linear albedo luminance to perceptual sRGB luminance to match
  // the bimodal leopard-fur.png distribution (spots ~0.04..0.22, fur ~0.50..0.78).
  float sb2LinLum = clamp(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
  float sb2Luma = pow(sb2LinLum, 0.45454545);

  // Soft feathery spot mask: 1.0 inside leopard spots, 0.0 on background fur.
  float sb2SpotMask = 1.0 - smoothstep(0.18, 0.46, sb2Luma);

  // Preserve organic fur hair-strand micro-variation independently for base and spots
  // so light spot colors (e.g., Marigold, Hot pink) render accurately without turning muddy.
  float sb2BaseGrain = clamp(0.76 + (sb2Luma - 0.56) * 1.18, 0.68, 1.18);
  float sb2SpotGrain = clamp(0.78 + sb2Luma * 1.65, 0.72, 1.12);

  vec3 sb2RecoloredBase = uSb2BaseColor * sb2BaseGrain;
  vec3 sb2RecoloredSpot = uSb2SpotColor * sb2SpotGrain;
  diffuseColor.rgb = mix(sb2RecoloredBase, sb2RecoloredSpot, sb2SpotMask);
`;

/**
 * Applies two-tone leopard recoloring (and optional skin-weighted bronze head blend)
 * to a cloned MeshStandardMaterial via onBeforeCompile.
 * All SB² members share the exact same compiled WebGL shader program cache key;
 * only the two Color uniforms differ per member.
 */
export function applyTwoToneLeopardShader(
  THREE,
  material,
  {
    baseColor,
    spotColor,
    headMask = null,
    mesh = null,
  } = {},
) {
  const uniforms = {
    uSb2BaseColor: { value: new THREE.Color(baseColor || '#F65AB0') },
    uSb2SpotColor: { value: new THREE.Color(spotColor || '#3154A5') },
    idiaHeadBronze: { value: new THREE.Color('#52311B') },
  };

  const hasHeadMask = Boolean(headMask && mesh?.geometry);
  if (hasHeadMask && !mesh.geometry.getAttribute('idiaHeadMask')) {
    mesh.geometry.setAttribute('idiaHeadMask', new THREE.BufferAttribute(headMask, 1));
  }

  material.customProgramCacheKey = () =>
    hasHeadMask ? 'sb2-leopard-two-tone-head-v1' : 'sb2-leopard-two-tone-v1';

  material.onBeforeCompile = shader => {
    shader.uniforms.uSb2BaseColor = uniforms.uSb2BaseColor;
    shader.uniforms.uSb2SpotColor = uniforms.uSb2SpotColor;
    if (hasHeadMask) {
      shader.uniforms.idiaHeadBronze = uniforms.idiaHeadBronze;
      shader.vertexShader =
        'attribute float idiaHeadMask;\nvarying float vIdiaHeadMask;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvIdiaHeadMask = idiaHeadMask;',
      );
      shader.fragmentShader =
        'varying float vIdiaHeadMask;\nuniform vec3 idiaHeadBronze;\nuniform vec3 uSb2BaseColor;\nuniform vec3 uSb2SpotColor;\n' +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n${SB2_TWO_TONE_LEOPARD_GLSL}\n` +
        `float bronzeHead = smoothstep(0.15, 0.85, vIdiaHeadMask);\n` +
        `diffuseColor.rgb = mix(diffuseColor.rgb, idiaHeadBronze, bronzeHead);\n`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.35, bronzeHead);\n',
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1.0, bronzeHead);\n',
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - bronzeHead;\n',
      );
    } else {
      shader.fragmentShader =
        'uniform vec3 uSb2BaseColor;\nuniform vec3 uSb2SpotColor;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n${SB2_TWO_TONE_LEOPARD_GLSL}\n`,
      );
    }
  };

  material.userData.sb2TwoTone = {
    uniforms,
    setColors({ baseColor: nextBase, spotColor: nextSpot } = {}) {
      if (nextBase) uniforms.uSb2BaseColor.value.set(nextBase);
      if (nextSpot) uniforms.uSb2SpotColor.value.set(nextSpot);
    },
    getColors() {
      return {
        baseColor: '#' + uniforms.uSb2BaseColor.value.getHexString().toUpperCase(),
        spotColor: '#' + uniforms.uSb2SpotColor.value.getHexString().toUpperCase(),
      };
    },
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Creates a cloned PBR MeshStandardMaterial for a single SB² member's bodysuit
 * matching Venus's exact roughness, metalness, and UV repeat for Biped ('B') or Quadruped ('Q').
 */
export function createSb2LeopardMaterial(
  THREE,
  {
    variant = 'B',
    baseColor,
    spotColor,
    leopardMap = null,
    headMask = null,
    mesh = null,
  } = {},
) {
  const repeat = variant === 'Q' ? 3 : 1;
  const map = leopardMap || getSharedLeopardTexture(THREE, repeat);
  const material = new THREE.MeshStandardMaterial({
    map,
    metalness: variant === 'Q' ? 0.1 : 0,
    roughness: variant === 'Q' ? 0.4 : 0.85,
    fog: false,
  });
  return applyTwoToneLeopardShader(THREE, material, {
    baseColor,
    spotColor,
    headMask,
    mesh,
  });
}
