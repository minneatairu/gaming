// The skin of Venus's hands, too fine to sculpt: wrinkles over the backs of her finger joints, the creases across
// the insides, a little grain, and, where they are bare, darker knuckles and paler palms. `handMark` says where on a
// finger each point is: how many joints along (her first knuckle is 1, her second 2, her fingertip 3), how far it
// faces the back of her hand (1) or her palm (-1), and whether it is her hand at all.
export function handSkin(material) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-hands';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.vertexShader = 'attribute vec3 handMark;\nvarying vec3 vHandMark;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHandMark = handMark;');
    shader.fragmentShader = `varying vec3 vHandMark;
      float handNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        #define HAND_HASH(o) fract(sin(dot(i + o, vec3(127.1, 311.7, 74.7))) * 43758.5453)
        return mix(mix(mix(HAND_HASH(vec3(0,0,0)), HAND_HASH(vec3(1,0,0)), f.x), mix(HAND_HASH(vec3(0,1,0)), HAND_HASH(vec3(1,1,0)), f.x), f.y),
          mix(mix(HAND_HASH(vec3(0,0,1)), HAND_HASH(vec3(1,0,1)), f.x), mix(HAND_HASH(vec3(0,1,1)), HAND_HASH(vec3(1,1,1)), f.x), f.y), f.z);
      }
      // How deep the skin is folded here, from 0 to 1.
      float handFold(vec3 at) {
        float joint = clamp(floor(vHandMark.x + 0.5), 1.0, 2.0);
        float off = (vHandMark.x - joint) * (joint > 1.5 ? 24.0 : 36.0); // About millimetres past the joint.
        float wave = off + 1.1 * (handNoise(at * 160.0) - 0.5), thumb = smoothstep(0.95, 0.85, vHandMark.z);
        // Folds finer than a pixel fade out rather than shimmer.
        float clear = 1.0 - smoothstep(0.35, 1.1, fwidth(off));
        float over = exp(-off * off / 11.0) * (0.25 + 0.75 * clear * (0.5 + 0.5 * cos(wave * 2.5))) * smoothstep(0.30, 0.80, vHandMark.y);
        over *= joint < 1.5 ? 1.0 - 0.75 * thumb : 0.9;
        float root = (vHandMark.x - 0.42) * 36.0 + 1.0 * (handNoise(at * 150.0) - 0.5);
        float under = (exp(-wave * wave / 0.9) * (joint < 1.5 ? 1.0 - 0.7 * thumb : 1.0) + 0.7 * (1.0 - thumb) * exp(-root * root / 1.0)) * smoothstep(0.05, 0.50, -vHandMark.y);
        return (0.75 * over + 0.8 * under) * smoothstep(0.3, 0.7, vHandMark.z);
      }
      ` + shader.fragmentShader.replace('#include <roughnessmap_fragment>', `float handOn = smoothstep(0.3, 0.7, vHandMark.z);
      float handCrease = handOn > 0.0 ? handFold(vPrintAt) : 0.0;
      if (handOn > 0.0) {
        float bare = capriSkin * handOn;
        float joint = clamp(floor(vHandMark.x + 0.5), 0.0, 2.0), near = (vHandMark.x - joint) * (joint > 0.5 ? 1.0 : 1.3);
        float knuckle = exp(-near * near / 0.035) * smoothstep(0.1, 0.7, vHandMark.y);
        float palm = smoothstep(0.05, 0.75, -vHandMark.y);
        vec3 skin = diffuseColor.rgb * (0.90 + 0.25 * handNoise(vPrintAt * 130.0));
        skin = mix(skin, skin * vec3(0.66, 0.60, 0.60), knuckle * 0.8);
        skin = mix(skin, vec3(0.270, 0.125, 0.072), palm * 0.8);
        skin = mix(skin, skin * vec3(1.35, 1.25, 1.22), smoothstep(2.35, 2.8, vHandMark.x) * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, skin, bare);
        diffuseColor.rgb *= 1.0 - handCrease * mix(0.30, 0.50, bare);
      }
      #include <roughnessmap_fragment>`).replace('#include <emissivemap_fragment>', `roughnessFactor = mix(roughnessFactor, 0.46 + 0.14 * handNoise(vPrintAt * 240.0), capriSkin * handOn);
      metalnessFactor = mix(metalnessFactor, 0.22, capriSkin * handOn);
      if (handOn > 0.0) {
        float rise = (-0.00045 * handCrease + 0.00012 * capriSkin * (1.0 - smoothstep(0.3, 1.0, fwidth(vPrintAt.y) * 420.0)) * handNoise(vPrintAt * 420.0)) * length(vec3(dFdx(vViewPosition))) / max(length(vec3(dFdx(vPrintAt))), 1e-7);
        vec3 wide = dFdx(-vViewPosition), high = dFdy(-vViewPosition), r1 = cross(high, normal), r2 = cross(normal, wide);
        float det = dot(wide, r1);
        if (abs(det) > 1e-12) normal = normalize(abs(det) * normal - sign(det) * (dFdx(rise) * r1 + dFdy(rise) * r2));
      }
      #include <emissivemap_fragment>`);
  };
  material.needsUpdate = true;
}
