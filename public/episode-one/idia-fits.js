import { applyBodysuitHead } from '/episode-one/idia-bodysuit.js?v=dark-metal-head-20261018';
import { applyIdiaBronzeMaterial } from '/episode-one/idia-bronze-material.js?v=restored-warm-bronze-20261018';

export function applyIdiaFit(THREE, mesh, material, fit, leopardMap, bronzeEnvMap) {
  // Clear the previous fit's shader before reusing the loaded model on another entrance.
  material.onBeforeCompile = () => {};
  material.customProgramCacheKey = () => 'idia-fit-standard';
  if (fit === 'bronze') {
    mesh.geometry.computeBoundingBox();
    applyIdiaBronzeMaterial(material, bronzeEnvMap, mesh.geometry.boundingBox);
  } else {
    material.color?.set(0xffffff);
    material.map = leopardMap;
    material.normalMap = null; material.bumpMap = null;
    material.metalnessMap = null; material.roughnessMap = null;
    material.emissiveMap = null; material.emissive?.set(0x000000);
    material.envMap = null;
    material.metalness = .1; material.roughness = .4;
    if ('clearcoat' in material) material.clearcoat = 0;
    applyBodysuitHead(THREE, mesh, material);
  }
  material.needsUpdate = true;
}

export function applyMuseFit(material, fit, bronzeEnvMap, silverEnvMap) {
  const bronze = fit === 'bronze';
  material.color?.set(bronze ? '#a04a07' : '#52311B');
  material.map = null;
  material.metalnessMap = null; material.roughnessMap = null;
  material.normalMap = null; material.bumpMap = null;
  material.emissiveMap = null; material.emissive?.set(0x000000);
  // Keep the plain fit matte; match the leopard head colour and surface settings.
  material.metalness = bronze ? .05 : 1;
  material.roughness = bronze ? .9 : .35;
  material.envMap = null;
  material.envMapIntensity = 0;
  if ('clearcoat' in material) material.clearcoat = 0;
  material.needsUpdate = true;
}

export function applyIdiaSilver(material, silverEnvMap) {
  material.map = null;
  material.color?.set('#d8dce2');
  material.metalnessMap = null;
  material.roughnessMap = null;
  material.envMap = silverEnvMap;
  material.envMapIntensity = 3;
  material.metalness = 1;
  material.roughness = .04;
  material.needsUpdate = true;
}

export function applyAccessoryFit(material, goldTemplate, fit, silverEnvMap) {
  material.copy(goldTemplate);
  if (fit === 'leopard') applyIdiaSilver(material, silverEnvMap);
  material.needsUpdate = true;
}
