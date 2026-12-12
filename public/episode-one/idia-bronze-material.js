export const IDIA_BRONZE_COLOR = '#a66d43';

export function applyIdiaBronzeMaterial(material, envMap, bounds = null) {
  material.color?.set(IDIA_BRONZE_COLOR);
  material.map = null; material.metalnessMap = null;
  material.normalMap = null; material.bumpMap = null; material.roughnessMap = null;
  material.emissiveMap = null; material.emissive?.set(0x000000);
  material.metalness = .45; material.roughness = .6;
  material.envMap = envMap; material.envMapIntensity = 1;
  if ('clearcoat' in material) material.clearcoat = 0;
  // Broad tonal variation in rest coordinates: no image maps, grain, or bump.
  // Capture position before skinning so the finish moves with her animation.
  const min = bounds?.min || { x: 0, y: 0, z: 0 };
  const max = bounds?.max || { x: 1, y: 1, z: 1 };
  const span = { x: Math.max(max.x - min.x, .001), y: Math.max(max.y - min.y, .001), z: Math.max(max.z - min.z, .001) };
  material.onBeforeCompile = shader => {
    shader.uniforms.idiaBronzeMin = { value: min };
    shader.uniforms.idiaBronzeSpan = { value: span };
    shader.vertexShader = 'varying vec3 vIdiaBronzePosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvIdiaBronzePosition = position;');
    shader.fragmentShader = 'varying vec3 vIdiaBronzePosition;\nuniform vec3 idiaBronzeMin;\nuniform vec3 idiaBronzeSpan;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 bronzeP = (vIdiaBronzePosition - idiaBronzeMin) / idiaBronzeSpan;
      float bronzeWave = sin(bronzeP.x * 11.0 + bronzeP.y * 5.0 + sin(bronzeP.z * 8.0))
        * sin(bronzeP.y * 9.0 - bronzeP.z * 6.0 + 1.3);
      float bronzeBlend = smoothstep(-0.65, 0.65, bronzeWave);
      // Retain brown in the dark finish rather than crushing it to black.
      diffuseColor.rgb *= mix(vec3(0.48, 0.40, 0.36), vec3(1.15, 1.02, 0.88), bronzeBlend);
    `);
  };
  material.customProgramCacheKey = () => 'idia-restored-warm-bronze-v6';
  material.needsUpdate = true;
  return material;
}
