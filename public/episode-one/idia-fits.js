import { applyBodysuitHead } from '/episode-one/idia-bodysuit.js?v=dark-metal-head-20261018';

export function applyIdiaFit(THREE, mesh, material, leopardMap) {
  material.color?.set(0xffffff);
  material.map = leopardMap;
  material.normalMap = null; material.bumpMap = null;
  material.metalnessMap = null; material.roughnessMap = null;
  material.emissiveMap = null; material.emissive?.set(0x000000);
  material.envMap = null;
  material.metalness = .1; material.roughness = .4;
  if ('clearcoat' in material) material.clearcoat = 0;
  applyBodysuitHead(THREE, mesh, material);
  material.needsUpdate = true;
}

export function applyMuseFit(material) {
  material.color?.set('#52311B');
  material.map = null;
  material.metalnessMap = null; material.roughnessMap = null;
  material.normalMap = null; material.bumpMap = null;
  material.emissiveMap = null; material.emissive?.set(0x000000);
  material.metalness = 1;
  material.roughness = .35;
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
