// Lays a print over Venus's whole body with no seams. Her skin is unwrapped in hundreds of pieces and
// the print starts afresh on each, so it is not used. Instead the print is projected through her from the
// front, the side and above, in the pose she was modelled in, so it stays put on her skin as she moves.
export const PRINT_SAMPLED = '// The print is sampled by now.';
const REPEAT = 1.77; // How often the print repeats in one of the model's own units.

export function seamlessPrint(material, repeat = REPEAT) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-seamless-print' + (repeat === REPEAT ? '' : repeat);
  material.onBeforeCompile = function (shader, renderer) {
    compile?.call(this, shader, renderer);
    shader.vertexShader = 'varying vec3 vPrintAt;\nvarying vec3 vPrintFacing;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vPrintAt = position;
      vPrintFacing = normal;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
      varying vec3 vPrintAt;
      varying vec3 vPrintFacing;
      // How dark the fur is next to the print's own average, so that every colour counts alike.
      const vec3 printLight = vec3(0.299, 0.587, 0.114);
      float printMean;
      float printDark(vec3 fur) { return 1.0 - min(dot(fur, printLight) / (2.0 * printMean), 1.0); }
      // Hands over from one part of the print to another toward an edge, along the outlines of the spots.
      vec3 printOver(vec3 fur, vec3 other, float near) {
        float turn = (near - 0.86) * 9.0 + (printDark(other) - printDark(fur)) * 0.5;
        return mix(fur, other, max(smoothstep(-0.06, 0.06, turn) * step(0.7, near), smoothstep(0.93, 0.96, near)));
      }
      // The pictures do not quite meet themselves edge to edge. Near an edge, a part from nearer the
      // middle takes over: one halfway up the sides, where the other would be at an edge itself.
      vec3 printFrom(vec2 at) {
        vec2 edge = abs(fract(at) - 0.5) * 2.0;
        vec3 fur = printOver(texture2D(map, at).rgb, texture2D(map, at + vec2(0.5, 0.25)).rgb,
          edge.x - 0.4 * smoothstep(0.2, 0.4, edge.y));
        return printOver(fur, texture2D(map, at + 0.5).rgb, max(edge.y, edge.x * smoothstep(0.1, 0.25, edge.y)));
      }
      // Where two directions meet, the darker one wins, so the change follows the outlines of the spots
      // and none of them is cut.
      vec3 printAround() {
        printMean = dot(texture2D(map, vec2(0.5), 16.0).rgb, printLight); // Its smallest mipmap.
        vec3 at = vPrintAt * ${repeat.toFixed(2)}, share = abs(normalize(vPrintFacing));
        vec3 front = printFrom(at.xy), side = printFrom(at.zy + vec2(0.31, 0.17)), above = printFrom(at.xz + vec2(0.13, 0.57));
        share.y *= 0.9;
        vec3 pull = share + 0.16 * vec3(printDark(side), printDark(above), printDark(front));
        pull = max(pull - (max(pull.x, max(pull.y, pull.z)) - 0.07), 0.0);
        return (side * pull.x + above * pull.y + front * pull.z) / (pull.x + pull.y + pull.z);
      }`).replace('#include <map_fragment>', `diffuseColor.rgb *= printAround();
      ${PRINT_SAMPLED}`);
  };
  material.needsUpdate = true;
  return material;
}
