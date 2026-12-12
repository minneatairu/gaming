// Skin weights provide a pose-independent neckline on the shared body mesh.
export function createHeadMask(geometry, skeleton, headBonePattern = /^headx$/) {
  const indices = geometry.getAttribute('skinIndex');
  const weights = geometry.getAttribute('skinWeight');
  if (!indices || !weights || !skeleton) return null;
  const headBones = new Set();
  skeleton.bones.forEach((bone, index) => {
    for (let ancestor = bone; ancestor; ancestor = ancestor.parent) {
      // GLTFLoader sanitises Blender's head.x to headx.
      const name = (ancestor.name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
      if (headBonePattern.test(name)) {
        headBones.add(index); break;
      }
    }
  });
  if (!headBones.size) return null;
  const mask = new Float32Array(indices.count);
  const channels = ['getX', 'getY', 'getZ', 'getW'];
  let hasHeadWeights = false;
  for (let i = 0; i < mask.length; i++) {
    let influence = 0;
    for (const get of channels) {
      if (headBones.has(indices[get](i))) influence += weights[get](i);
    }
    mask[i] = Math.min(1, influence);
    if (influence > 0) hasHeadWeights = true;
  }
  return hasHeadWeights ? mask : null;
}

export function applyBodysuitHead(THREE, mesh, material, mask = createHeadMask(mesh.geometry, mesh.skeleton)) {
  if (!mask) return;
  mesh.geometry.setAttribute('idiaHeadMask', new THREE.BufferAttribute(mask, 1));
  material.onBeforeCompile = shader => {
    shader.uniforms.idiaHeadBronze = { value: new THREE.Color('#52311B') };
    shader.vertexShader = 'attribute float idiaHeadMask;\nvarying float vIdiaHeadMask;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvIdiaHeadMask = idiaHeadMask;');
    shader.fragmentShader = 'varying float vIdiaHeadMask;\nuniform vec3 idiaHeadBronze;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float bronzeHead = smoothstep(0.15, 0.85, vIdiaHeadMask);
      diffuseColor.rgb = mix(diffuseColor.rgb, idiaHeadBronze, bronzeHead);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.35, bronzeHead);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor = mix(metalnessFactor, 1.0, bronzeHead);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance *= 1.0 - bronzeHead;
    `);
  };
  material.customProgramCacheKey = () => 'idia-dark-metal-head-v5';
  material.needsUpdate = true;
}
