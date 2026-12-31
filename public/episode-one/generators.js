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

// The model is "Old Fuel Generator (Generator Dilemma)" by Rigdhi, https://sketchfab.com/Rigdhi, under
// CC BY-NC 4.0 (non-commercial use only). Changed: simplified, made smaller, maker's names painted over and
// its texture maps folded into one, with the shine kept in the alpha channel. Also credited in About.
// It stands at the origin, half a metre long along x, with its control panel facing +z.
export function unpackGenerator(buffer) {
  const view = new DataView(buffer), points = view.getUint32(0, true), corners = view.getUint32(4, true);
  const out = new Float32Array(corners * 12), short = at => view.getInt16(at, true) / 32767;
  for (let i = 0; i < corners; i++) {
    const at = 8 + view.getUint16(8 + points * 14 + i * 2, true) * 14;
    // Position, colour (unused), texture place, which way the surface faces.
    out.set([short(at), short(at + 2), short(at + 4), 1, 1, 1, 0, view.getUint16(at + 6, true) / 16383.75, view.getUint16(at + 8, true) / 16383.75,
      view.getInt8(at + 10) / 127, view.getInt8(at + 11) / 127, view.getInt8(at + 12) / 127], i * 12);
  }
  return out;
}
export async function loadGenerator() {
  const get = async name => {
    const response = await fetch('/episode-one/' + name);
    if (!response.ok) throw new Error(response.statusText);
    return response;
  };
  const [shape, skin] = await Promise.all([
    get('generator.bin').then(response => response.arrayBuffer()).then(unpackGenerator),
    get('generator.webp').then(response => response.blob()).then(blob => createImageBitmap(blob, { premultiplyAlpha: 'none' })),
  ]);
  return { shape, skin };
}
