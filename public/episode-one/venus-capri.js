// Venus's capri set: a long-sleeved top with a high neck, and leggings that stop below her knee. It is drawn on her
// skin where the print already is, leaving her hands, shins and feet in the same bronze as her face.
import { clean } from './venus-hands.js?v=steady-v1';

const HEM = .665, WAIST = 1.335, BAND = .042; // Heights in the model's own units: below her knee, and the waistband's top and depth.
const COLLAR = 1.772; // Of the high neck, in front; it is higher behind.
const CUFF = .056; // How far past her wrist the sleeves reach: halfway down her hands, just short of where her thumbs part from them.
const BRONZE = 'float bronzeHead = smoothstep(0.15, 0.85, vIdiaHeadMask);';
const BROWN = [.50, .46, .98]; // Takes the gold out of the classic print.

export function addCapri(THREE, body, material) {
  const { geometry, skeleton } = body, { skinIndex, skinWeight, position } = geometry.attributes;
  const names = skeleton.bones.map(bone => clean(bone.name)), spot = bone => new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[bone].clone().invert());
  const arms = new Float32Array(position.count), isArm = names.map(name => /^(armstretch|forearm|elbow|hand|c(index|middle|ring|pinky|thumb)\d)/.test(name) ? (name.endsWith('l') ? 1 : -1) : 0);
  for (let i = 0; i < position.count; i++) for (let k = 0; k < 4; k++) arms[i] += isArm[skinIndex.getComponent(i, k)] * skinWeight.getComponent(i, k);
  geometry.setAttribute('capriArm', new THREE.BufferAttribute(arms, 1));
  const cuffs = ['l', 'r'].map(side => {
    const hand = names.indexOf('hand' + side);
    if (hand < 0) return new THREE.Vector4(0, 0, 0, -1);
    const at = spot(hand), way = new THREE.Vector3(0, 1, 0).transformDirection(skeleton.boneInverses[hand].clone().invert()); // Along her hand.
    return new THREE.Vector4(way.x, way.y, way.z, -way.dot(at) - CUFF);
  });
  const uniforms = { capriOn: { value: 0 }, capriTone: { value: new THREE.Vector3(1, 1, 1) }, capriLeft: { value: cuffs[0] }, capriRight: { value: cuffs[1] } };
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-capri';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'attribute float capriArm;\nvarying float vCapriArm;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCapriArm = capriArm;');
    shader.fragmentShader = 'varying float vCapriArm;\nuniform float capriOn;\nuniform vec3 capriTone;\nuniform vec4 capriLeft;\nuniform vec4 capriRight;\n' + shader.fragmentShader.replace(BRONZE, `${BRONZE}
      float capriSkin = 0.0;
      if (capriOn > 0.5) {
        // How far inside the cloth this is: from the hem, or from the end of the sleeve.
        float sleeve = -dot(vec4(vPrintAt, 1.0), vCapriArm > 0.0 ? capriLeft : capriRight);
        float inside = abs(vCapriArm) > 0.5 ? sleeve : vPrintAt.y - ${HEM};
        float soft = max(fwidth(vPrintAt.y), 0.0004);
        float cloth = smoothstep(-soft, soft, inside);
        diffuseColor.rgb *= capriTone;
        // Turned hems with a line of stitching, and a waistband.
        float capriNeck = ${COLLAR} - 0.25 * (vPrintAt.z - 0.05) - vPrintAt.y;
        if (abs(vCapriArm) < 0.5 && vPrintAt.y > 1.70) { inside = capriNeck; cloth = smoothstep(-soft, soft, inside); bronzeHead = 0.0; }
        float line = 1.0 - smoothstep(0.0006, 0.0010 + soft, abs(inside - 0.014));
        line = max(line, 1.0 - smoothstep(0.0012, 0.0016 + soft, inside));
        if (abs(vCapriArm) < 0.5) {
          float band = abs(abs(vPrintAt.y - ${(WAIST - BAND / 2).toFixed(4)}) - ${(BAND / 2).toFixed(4)});
          line = max(line, 1.0 - smoothstep(0.0016, 0.0022 + soft, band));
        }
        diffuseColor.rgb *= 1.0 - 0.72 * line;
        bronzeHead = max(bronzeHead, 1.0 - cloth);
        capriSkin = vPrintAt.y > 1.70 ? 0.0 : 1.0 - cloth;
      }`).replace('#include <emissivemap_fragment>', `// Softer than her face, which catches the light far better than her shins do.
      metalnessFactor = mix(metalnessFactor, 0.30, capriSkin);
      roughnessFactor = mix(roughnessFactor, 0.46, capriSkin);
      #include <emissivemap_fragment>`).replace('#include <opaque_fragment>', `if (capriOn > 0.5) { // The cloth shades the skin just beneath its edge.
        float skinAt = abs(vCapriArm) > 0.5 ? -dot(vec4(vPrintAt, 1.0), vCapriArm > 0.0 ? capriLeft : capriRight) : vPrintAt.y - ${HEM};
        outgoingLight *= 1.0 - 0.55 * smoothstep(-0.010, 0.0, skinAt) * (1.0 - step(0.0, skinAt));
      }
      #include <opaque_fragment>`);
  };
  material.needsUpdate = true;
  return ({ capri = false }, classic) => {
    uniforms.capriOn.value = +capri;
    uniforms.capriTone.value.fromArray(capri && classic ? BROWN : [1, 1, 1]);
  };
}
