// The little petrol generators outside some of the stalls. When NEPA goes they are pulled into life
// one at a time, and each gives its own stall a weaker, slightly unsteady light until power returns.
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = (a, b, n) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };

export const MAX_GENERATORS = 6;
export const FIRST_PULL = 4.2; // After the bang, once the whole street is dark.
const PULL_SECONDS = .85, STOP_SECONDS = 1.1, POWER = .62;

export function createGenerators(places, random = Math.random) {
  const between = (a, b) => a + random() * (b - a);
  const units = places.slice(0, MAX_GENERATORS).map((place, i) => ({ ...place, seed: (i * .618 + .21) % 1, state: 'off', time: 0, engine: 0, power: 0, puff: 0, pulls: 1 }));
  const uniforms = new Float32Array(MAX_GENERATORS * 4);
  let puffs = [], calm = false;
  const smokeFrom = (unit, soot, size) => {
    const [x, y, z] = unit.exhaust;
    puffs.push({ x, y, z, vx: -unit.side * between(.05, .2), vy: between(.2, .36), vz: unit.way * between(.25, .5), age: 0, life: between(1.2, 2), size, soot, turn: random() * 6, spin: between(-.8, .8) });
  };
  function advance(unit, delta) {
    unit.time += delta;
    const t = unit.time;
    if (unit.state === 'waiting') {
      if (t >= 0) { unit.state = calm ? 'running' : 'pulling'; unit.time = 0; }
    } else if (unit.state === 'pulling') {
      // Each pull of the cord turns it over; every one but the last coughs and dies.
      const pull = Math.floor(t / PULL_SECONDS), within = t - pull * PULL_SECONDS;
      if (pull >= unit.pulls) { unit.state = 'running'; unit.time = 0; for (let i = 0; i < 3; i++) smokeFrom(unit, .75, between(.07, .11)); return; }
      unit.engine = (.3 + .08 * pull) * smooth(0, .07, within) * (1 - smooth(.22, .55, within));
      if (pull > unit.coughed) { unit.coughed = pull; smokeFrom(unit, .6, .06); }
    } else if (unit.state === 'running') {
      // It races, settles, and sags for a moment as the bulb comes on.
      const load = smooth(.8, 1, t) * (1 - smooth(1.1, 1.8, t));
      unit.engine = calm ? 1 : smooth(0, .3, t) * (1.16 - .16 * smooth(.4, 1.2, t) - .2 * load) + .025 * Math.sin(t * 7.3 + unit.seed * 9);
      const wave = calm ? 1 : 1 + .05 * Math.sin(t * 5.1 + unit.seed * 20) + .035 * Math.sin(t * 8.7 + unit.seed * 7);
      unit.power = POWER * smooth(.8, calm ? 2.4 : 1.25, t) * wave;
      if (!calm && (unit.puff += delta * 1.5) > 1) { unit.puff %= 1; smokeFrom(unit, .3, between(.035, .055)); }
    } else if (unit.state === 'stopping') {
      const left = 1 - smooth(0, STOP_SECONDS, t);
      unit.engine = left * (calm ? 1 : .75 + .25 * Math.cos(t * 17));
      unit.power = Math.min(unit.power, POWER * left);
      if (t >= STOP_SECONDS) { unit.state = 'off'; unit.engine = unit.power = 0; }
    }
  }
  const reach = (side, away) => smooth(3.6, 5.2, side) * (1 - smooth(2.4, 5, Math.abs(away)));
  return {
    units,
    get puffs() { return puffs; },
    // An outage that plays out, or `immediate` when a saved game or a restart sets it.
    outage(reduced = false, immediate = false) {
      calm = reduced;
      const order = units.map(unit => ({ unit, key: random() })).sort((a, b) => a.key - b.key);
      let when = immediate ? 0 : FIRST_PULL;
      for (const [i, { unit }] of order.entries()) {
        Object.assign(unit, { state: immediate ? 'running' : 'waiting', time: immediate ? 5 : -when, pulls: i === 0 ? 3 : 1 + Math.round(random()), coughed: -1, engine: 0, power: 0 });
        when += between(.9, 2.2);
      }
    },
    // wait(unit): how long until NEPA's light is back at that stall. The owner switches off after it.
    restore(wait = null) {
      for (const [i, unit] of units.entries()) {
        if (!wait) { Object.assign(unit, { state: 'off', engine: 0, power: 0 }); continue; }
        if (unit.state === 'running') unit.stopIn = wait(unit) + .9 + i * .35;
        else { unit.state = 'off'; unit.engine = unit.power = 0; }
      }
      if (!wait) puffs = [];
    },
    update(delta) {
      for (const unit of units) {
        if (unit.state !== 'off') advance(unit, delta);
        if (unit.stopIn > 0 && (unit.stopIn -= delta) <= 0) { unit.state = 'stopping'; unit.time = 0; }
        if (unit.state !== 'running') unit.stopIn = 0;
      }
      for (const p of puffs) {
        p.age += delta;
        const drag = Math.exp(-delta * 1.4);
        p.vx *= drag; p.vz *= drag;
        p.x += p.vx * delta; p.y += p.vy * delta; p.z += p.vz * delta;
      }
      puffs = puffs.filter(p => p.age < p.life);
    },
    get lit() { return units.some(unit => unit.power > .001); },
    // The generator light reaching a place under the canopies, matching the street's shader.
    at: (x, z) => units.reduce((most, unit) => Math.max(most, unit.power * reach(x * unit.side, z - unit.stallZ)), 0),
    shake(unit, clock) {
      if (calm || !unit.engine) return [0, 0];
      const much = .0035 + .012 * Math.max(0, 1 - Math.abs(unit.engine));
      return [Math.sin(clock * 61 + unit.seed * 9) * much, Math.abs(Math.sin(clock * 47 + unit.seed * 5)) * much];
    },
    get uniforms() {
      units.forEach((unit, i) => uniforms.set([unit.side, unit.stallZ, unit.power, 0], i * 4));
      return uniforms;
    },
  };
}

// bulbPower: what the hanging bulbs near a place get, from NEPA or from the stall's own generator.
export const generatorUniforms = `uniform vec4 generators[${MAX_GENERATORS}];float bulbPower;
void feedBulbs(vec3 at){
 bulbPower=street;
 if(blackout>0.)for(int i=0;i<${MAX_GENERATORS};i++){
  vec4 g=generators[i];
  bulbPower=max(bulbPower,streetSet*g.z*smoothstep(3.6,5.2,at.x*g.x)*(1.-smoothstep(2.4,5.,abs(at.z-g.y))));
 }
}
`;

// One small generator, knee high, resting at the origin with its long side along x and its sockets
// facing +z. No maker's name: just the shape everyone knows.
export function buildGenerator({ face, rod, shade }, paint, out) {
  const STEEL = '#a9b0b3', DARK = '#23272a', PANEL = '#34393c', METAL = 13;
  const metalRod = (a, b, r, color, sides = 10) => {
    const from = out.length;
    rod(a, b, r, color, out, sides);
    for (let i = from; i < out.length; i += 12) out[i + 6] = METAL;
  };
  // A rounded block built from layers of [height, half length, half depth].
  const block = (layers, x, z, color, material = 0) => {
    const count = 24, ring = ([y, hx, hz]) => Array.from({ length: count }, (_, i) => {
      const t = i * Math.PI * 2 / count, c = Math.cos(t), s = Math.sin(t);
      return [x + Math.sign(c) * Math.abs(c) ** .42 * hx, y, z + Math.sign(s) * Math.abs(s) ** .42 * hz];
    });
    for (let k = 1; k < layers.length; k++) {
      const a = ring(layers[k - 1]), b = ring(layers[k]);
      for (let i = 0; i < count; i++) { const j = (i + 1) % count; face([a[i], b[i], b[j], a[j]], color, material, null, out); }
    }
    face(ring(layers.at(-1)).reverse(), color, material, null, out);
  };
  // Feet and a bent tube frame that runs up over the tank as the carrying handle.
  for (const x of [-.15, .15]) for (const z of [-.11, .11]) metalRod([x, 0, z], [x, .035, z], .02, DARK, 8);
  for (const z of [-.12, .12]) {
    metalRod([-.21, .042, z], [.21, .042, z], .011, STEEL);
    for (const s of [-1, 1]) metalRod([s * .21, .042, z], [s * .215, .36, z * .72], .011, STEEL);
  }
  for (const s of [-1, 1]) metalRod([s * .21, .042, -.12], [s * .21, .042, .12], .011, STEEL);
  const grip = [[-.215, .36], [-.18, .415], [-.1, .44], [.1, .44], [.18, .415], [.215, .36]];
  for (let i = 1; i < grip.length; i++) metalRod([...grip[i - 1], 0], [...grip[i], 0], i === 3 ? .016 : .011, i === 3 ? DARK : STEEL);
  for (const s of [-1, 1]) metalRod([s * .215, .36, -.0864], [s * .215, .36, .0864], .011, STEEL);
  // Engine casing with its cooling slots, and the smaller alternator beside it.
  block([[.05, .10, .095], [.07, .115, .105], [.20, .115, .105], [.225, .10, .09]], -.07, 0, DARK, METAL);
  block([[.06, .075, .075], [.075, .085, .085], [.19, .085, .085], [.205, .075, .075]], .11, 0, STEEL, METAL);
  for (let i = 0; i < 5; i++) metalRod([-.15 + i * .035, .085, .107], [-.15 + i * .035, .185, .107], .006, '#4b5357', 6);
  // Recoil starter on the end, with the cord's handle parked against it.
  metalRod([-.18, .135, 0], [-.207, .135, 0], .082, paint, 24);
  metalRod([-.207, .135, 0], [-.216, .135, 0], .034, STEEL, 16);
  metalRod([-.222, .20, -.03], [-.222, .20, .03], .010, '#111315', 8);
  metalRod([-.212, .19, 0], [-.222, .20, 0], .004, '#e9e4d6', 5);
  // Fuel tank: pressed steel in the owner's colour, with a seam and a cap.
  block([[.235, .15, .095], [.25, .172, .112], [.285, .178, .117], [.29, .185, .123], [.296, .185, .123], [.30, .178, .117], [.335, .168, .108], [.355, .14, .085]], 0, 0, paint);
  metalRod([.06, .35, 0], [.06, .374, 0], .032, DARK, 18);
  metalRod([.06, .374, 0], [.06, .38, 0], .024, STEEL, 18);
  // Sockets and switch.
  block([[.07, .062, .008], [.18, .062, .008]], .11, .088, PANEL);
  for (const [x, y] of [[.08, .145], [.12, .145]]) metalRod([x, y, .094], [x, y, .100], .017, '#d9d5c8', 14);
  metalRod([.10, .095, .094], [.10, .095, .101], .009, '#b3261e', 10);
  // Silencer at the back, with its short pipe pointing out past the end.
  metalRod([.02, .175, -.125], [.17, .175, -.125], .036, STEEL, 18);
  metalRod([.17, .175, -.125], [.232, .185, -.125], .012, shade(STEEL, .6), 10);
  return out;
}
