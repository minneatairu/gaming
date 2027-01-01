// What daily work has done to an okada: red mud thrown up by the wheels, road dust where it settles,
// clouded and pitted chrome, a heat-stained pipe and leather polished pale by riders. It is laid on in
// the shader from where each part sits, out of one small texture shared by every bike, so a used bike
// has as many pieces as a new one. What hands and knees keep clean stays bright.
export const WEAR_SIZE = 256;

const TAU = Math.PI * 2;
function randomFrom(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/** The shared texture as RGBA bytes, which repeats without a seam: red is broad patches, green fine grit and blue scratches. */
export function paintWear(size = WEAR_SIZE) {
  const random = randomFrom(41), data = new Uint8Array(size * size * 4), scratch = new Float32Array(size * size);
  const lattice = Array.from({ length: 128 * 128 }, random);
  const noise = (x, y, cells) => {
    const u = x * cells, v = y * cells, i = Math.floor(u), j = Math.floor(v), s = (u - i) ** 2 * (3 - 2 * (u - i)), t = (v - j) ** 2 * (3 - 2 * (v - j));
    const at = (a, b) => lattice[((b % cells) * 128 + (a % cells) + cells * 37) % lattice.length];
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
  };
  for (let n = 0; n < 150; n++) {
    let x = random() * size, y = random() * size, turn = (random() - .5) * 1.3 + (random() < .2 ? 1.4 : 0);
    const length = 8 + random() ** 2 * size * .4, depth = .3 + random() * .7, bend = (random() - .5) * .012;
    for (let k = 0; k < length; k++, x += Math.cos(turn), y += Math.sin(turn), turn += bend) {
      const at = ((Math.floor(y) % size + size) % size) * size + (Math.floor(x) % size + size) % size;
      scratch[at] = Math.max(scratch[at], depth * Math.sin(Math.PI * k / length));
    }
  }
  const fit = v => Math.round(255 * Math.min(1, Math.max(0, v)));
  for (let j = 0, at = 0; j < size; j++) for (let i = 0; i < size; i++, at++) {
    const x = i / size, y = j / size;
    const broad = noise(x, y, 4) * .5 + noise(x, y, 8) * .27 + noise(x, y, 16) * .15 + noise(x, y, 32) * .08;
    const grit = noise(x, y, 32) * .35 + noise(x, y, 64) * .4 + noise(x, y, 128) * .25;
    data.set([fit((broad - .5) * 1.7 + .5), fit((grit - .5) * 1.6 + .5), fit(scratch[at]), 255], at * 4);
  }
  return data;
}

const COMMON = /* glsl */`
varying vec3 vWearAt, vWearFacing;
uniform sampler2D wearMap;
uniform vec3 wearPlace;
vec3 wearAcross(vec3 p) {
  vec3 w = pow(abs(normalize(vWearFacing)), vec3(5.)); w /= w.x + w.y + w.z;
  return texture2D(wearMap, p.zy).rgb * w.x + texture2D(wearMap, p.zx).rgb * w.y + texture2D(wearMap, p.xy).rgb * w.z;
}
const vec3 MUD = vec3(.118, .050, .026), DUST = vec3(.19, .135, .095), OIL = vec3(.012, .009, .007);
`;
// Shared by every part: where the wheels throw mud, and where dust comes to rest.
const SETTLE = /* glsl */`
  vec3 at = vWearAt, facing = normalize(vWearFacing);
  vec3 broad = wearAcross(at * 1.9 + wearPlace), fine = wearAcross(at * 5.7 + wearPlace.zxy), grit = wearAcross(at * 13. + wearPlace.yzx);
  float side = abs(at.x), low = 1. - smoothstep(.22, .72, at.y);
  vec2 toFront = at.zy - vec2(.72, .315), toRear = at.zy - vec2(-.72, .315);
  // The front wheel throws back at the engine, and the rear one up under the tail.
  float thrown = max((1. - smoothstep(.32, .78, length(toFront))) * smoothstep(.25, -.35, toFront.x), (1. - smoothstep(.32, .60, length(toRear))) * smoothstep(.45, -.30, toRear.x));
  float cared = smoothstep(.84, .95, at.y); // Wiped and handled every day.
  // A thin dried film, thicker underneath where nothing wipes it, with a few flecks flung past its edge.
  float under = smoothstep(.55, -.45, facing.y);
  float laid = thrown * .56 + low * .10 + under * .10 - cared * .6;
  float mud = smoothstep(.52, .92, broad.r * .34 + fine.r * .22 + grit.g * .12 + laid) * .9;
  mud = max(mud, smoothstep(.80, .86, grit.g + laid * .22) * .7 * step(.12, laid));
  float dust = (.10 + .42 * smoothstep(.2, .9, facing.y) + .22 * low) * smoothstep(.25, .85, broad.r * .7 + fine.r * .3) * (1. - cared * .75);
`;
const KINDS = {
  paint: SETTLE + /* glsl */`
  // Chips along the lips of the mudguards, where stones strike.
  float lip = at.y > .5 || at.z > .3 ? smoothstep(.046, .070, side - (at.z < 0. ? .012 : 0.)) * step(at.y, .71) : 0.;
  float chip = smoothstep(.84, .87, grit.g + lip * .17 - cared * .1);
  float knees = smoothstep(.095, .14, side) * smoothstep(.79, .84, at.y) * (1. - smoothstep(.94, .97, at.y)) * smoothstep(.34, .18, at.z);
  float fineLines = fine.b * (.30 + .7 * knees);
  float haze = smoothstep(.40, .85, broad.r * .7 + fine.r * .3) * (.30 + .3 * low) + knees * .22;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.82, 1.5, 1.2) + vec3(.012, .007, .005), haze);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .13, .11), fineLines * .38);
  roughnessFactor = mix(roughnessFactor, .55, clamp(haze + fineLines * .5, 0., 1.));
  metalnessFactor *= 1. - haze * .5;
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.05, .022, .014), vec3(.26, .25, .24), step(.55, broad.g)), chip);
  roughnessFactor = mix(roughnessFactor, .7, chip);
  float coat = clamp(dust * .75, 0., 1.);
  diffuseColor.rgb = mix(diffuseColor.rgb, DUST, coat);
  roughnessFactor = mix(roughnessFactor, .88, coat); metalnessFactor *= 1. - coat;
  diffuseColor.rgb = mix(diffuseColor.rgb, MUD * (.7 + .6 * fine.r), mud);
  roughnessFactor = mix(roughnessFactor, .95, mud); metalnessFactor *= 1. - mud;`,
  chrome: SETTLE + /* glsl */`
  float cloud = smoothstep(.34, .78, broad.r * .75 + fine.r * .25) * (1. - cared * .65);
  float pit = smoothstep(.80, .90, grit.g + broad.r * .10 + low * .03 - cared * .2) * .7;
  roughnessFactor += cloud * .26 + fine.b * .14;
  diffuseColor.rgb *= mix(vec3(1.), vec3(.60, .575, .54), cloud);
  // The pipe is stained by its own heat, straw to violet to blue, from the engine outward.
  float pipe = step(vColor.b, .7); // The mould marks it out by colour, which is taken off again here.
  diffuseColor.rgb /= vColor;
  float heat = length(at - vec3(-.03, .635, .215)) + (broad.r - .5) * .05;
  vec3 stain = mix(vec3(.50, .47, .60), vec3(.28, .38, .78), smoothstep(.02, .11, heat));
  stain = mix(stain, vec3(.55, .25, .58), smoothstep(.11, .20, heat));
  stain = mix(stain, vec3(.86, .52, .20), smoothstep(.20, .30, heat));
  stain = mix(stain, vec3(1.), smoothstep(.32, .50, heat));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * stain, pipe);
  float soot = smoothstep(-.80, -.94, at.z + (fine.r - .5) * .07) * pipe;
  // Old oil between the fins, out of reach of any cloth.
  float fins = step(.48, at.y) * step(at.y, .665) * step(side, .1) * step(-.03, at.z) * step(at.z, .25);
  float reached = smoothstep(.55, .95, abs(facing.y)); // The flats of the fins, and not their edges.
  float oil = fins * max(reached * .9, smoothstep(.35, .7, broad.r) * .55);
  vec3 over = mix(vec3(.11, .045, .022), OIL, max(soot, oil));
  float cover = clamp(max(max(pit * .85, soot * .92), oil), 0., 1.);
  diffuseColor.rgb = mix(diffuseColor.rgb, over, cover);
  roughnessFactor = mix(roughnessFactor, .8, cover); metalnessFactor *= 1. - cover;
  float coat = clamp(dust * .55, 0., 1.) * (1. - pipe * .5);
  diffuseColor.rgb = mix(diffuseColor.rgb, DUST, coat);
  roughnessFactor = mix(roughnessFactor, .85, coat); metalnessFactor *= 1. - coat;
  mud *= (1. - soot) * (1. - pipe * (1. - smoothstep(.15, .45, heat))); // It bakes and falls off the hottest part.
  diffuseColor.rgb = mix(diffuseColor.rgb, MUD * (.7 + .6 * fine.r), mud);
  roughnessFactor = mix(roughnessFactor, .95, mud); metalnessFactor *= 1. - mud;`,
  dark: SETTLE + /* glsl */`
  float leather = step(vColor.g * 2.5, vColor.r);
  float seats = max(max(1. - smoothstep(.06, .17, abs(at.z + .24)), 1. - smoothstep(.05, .15, abs(at.z + .60))), 1. - smoothstep(.05, .15, abs(at.z + .95)));
  float sat = seats * smoothstep(.25, .9, facing.y) * smoothstep(.15, .6, broad.r + .15);
  float crease = max(fine.b, wearAcross(at.zyx * vec3(4.1, 4.1, 2.) + wearPlace).b * .8);
  float rim = smoothstep(.088, .122, side) * smoothstep(-.2, .6, facing.y);
  float worn = clamp(sat * .75 + rim * smoothstep(.4, .65, broad.r) * .6, 0., 1.) * leather;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105, .036, .024), worn);
  diffuseColor.rgb *= 1. - crease * .75 * leather;
  roughnessFactor = mix(roughnessFactor, mix(.62, .34, sat), leather); // Sat-on leather takes a shine.
  // Grime in the cases, and dust on everything level.
  float grime = (1. - leather) * smoothstep(.4, .7, broad.r) * (1. - cared);
  diffuseColor.rgb = mix(diffuseColor.rgb, OIL * 1.6, grime * .6);
  roughnessFactor = mix(roughnessFactor, .8, grime * .7);
  float coat = clamp(dust * mix(.62, .22, leather), 0., 1.);
  diffuseColor.rgb = mix(diffuseColor.rgb, DUST, coat);
  roughnessFactor = mix(roughnessFactor, .9, coat); metalnessFactor *= 1. - coat;
  mud *= 1. - leather;
  diffuseColor.rgb = mix(diffuseColor.rgb, MUD * (.7 + .6 * fine.r), mud);
  roughnessFactor = mix(roughnessFactor, .95, mud); metalnessFactor *= 1. - mud;`,
  // Wheels turn, so what is on them goes round with them.
  tyre: /* glsl */`
  vec3 at = vWearAt, broad = wearAcross(at * 2.3 + wearPlace), fine = wearAcross(at * 9. + wearPlace.zxy);
  float reach = length(at.yz);
  float caked = smoothstep(.42, .66, broad.r * .6 + fine.g * .4 + smoothstep(.27, .30, reach) * .10);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .55 + DUST * .30, .55);
  diffuseColor.rgb = mix(diffuseColor.rgb, MUD * (.55 + .6 * fine.r), caked * .8);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .024, .02), smoothstep(.3135, .3150, reach) * .6); // The road keeps the crown bare.
  roughnessFactor = .94;`,
  spokes: /* glsl */`
  vec3 at = vWearAt, broad = wearAcross(at * 2.3 + wearPlace), fine = wearAcross(at * 13. + wearPlace.zxy);
  float cloud = smoothstep(.34, .74, broad.r), pit = smoothstep(.80, .90, fine.g + cloud * .08);
  float caked = smoothstep(.56, .92, broad.r * .62 + fine.g * .25 + (1. - smoothstep(.04, .10, length(at.yz))) * .14) * .85;
  roughnessFactor += cloud * .26;
  diffuseColor.rgb *= mix(vec3(.9), vec3(.58, .55, .51), cloud);
  float cover = clamp(max(pit * .7, caked), 0., 1.);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.11, .045, .022), MUD, caked), cover);
  roughnessFactor = mix(roughnessFactor, .92, cover); metalnessFactor *= 1. - cover;`,
};

let map = null;
/** Painted once, and best asked for while the game loads. */
export function wearTexture(THREE) {
  if (map) return map;
  map = new THREE.DataTexture(paintWear(), WEAR_SIZE, WEAR_SIZE, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

/** Ages `material` as one `kind` of part. `seed` moves the dirt about, so no two bikes match. */
export function ageMaterial(THREE, material, kind, seed = 0) {
  const turn = seed * TAU * .381966;
  const place = { value: new THREE.Vector3(.5 + Math.cos(turn) * .5, seed * .2739 % 1, .5 + Math.sin(turn) * .5) };
  material.onBeforeCompile = shader => {
    shader.uniforms.wearMap = { value: wearTexture(THREE) };
    shader.uniforms.wearPlace = place;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWearAt, vWearFacing;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWearAt = position; vWearFacing = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n{${KINDS[kind]}\n}`);
  };
  // Every bike runs the same program for this kind, and only moves the dirt.
  material.customProgramCacheKey = () => `okada-wear-${kind}`;
  return material;
}
