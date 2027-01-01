// Sprung bodywork and exhaust for the buses and kekes. The bodies tilt over their wheels:
// noses dip under braking, tails squat under power, and corners push them outward.
// Everything is read from how far a vehicle really moved, so any driving logic works.
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const TUNING = {
  bus: { frequency: 1.35, damping: .36, dive: .0066, lean: .0085, maxDive: .026, maxLean: .026, shake: .0032, rate: 7.3 },
  keke: { frequency: 1.9, damping: .32, dive: .0085, lean: .0105, maxDive: .032, maxLean: .032, shake: .0042, rate: 9.1 },
};
const STILL = Object.freeze({ lift: 0, pitch: 0, roll: 0, speed: 0, power: 0 });

export function createVehicleMotion() {
  const bodies = new WeakMap();
  const running = v => !v.lightsOff && !v.scenery && !v.extractionBike;

  function spring(body, key, target, { frequency, damping }, limit, dt) {
    const omega = frequency * 2 * Math.PI, speed = `${key}Speed`;
    body[speed] += ((target - body[key]) * omega * omega - body[speed] * 2 * damping * omega) * dt;
    body[key] = clamp(body[key] + body[speed] * dt, -limit, limit);
  }
  function update(vehicles, dt, reduced = false) {
    if (!(dt > 0)) return;
    for (const v of vehicles) {
      if (v.extractionBike) continue;
      const tuning = TUNING[v.type] ?? TUNING.bus;
      let body = bodies.get(v);
      const vx = body ? (v.x - body.x) / dt : 0, vz = body ? (v.z - body.z) / dt : 0;
      // A new or repositioned vehicle settles instead of reacting to the jump.
      if (!body || reduced || Math.hypot(vx, vz) > 25) {
        body = { ...STILL, x: v.x, z: v.z, vx: 0, vz: 0, along: 0, across: 0, pitchSpeed: 0, rollSpeed: 0,
          clock: (v.index ?? 0) * 1.7, puff: 0 };
        bodies.set(v, body);
        continue;
      }
      const c = Math.cos(v.a), s = Math.sin(v.a);
      const ax = (vx - body.vx) / dt, az = (vz - body.vz) / dt;
      // Local axes: the nose points down -z and the driver's side is +x.
      const along = clamp(-(ax * s + az * c), -9, 9), across = clamp(ax * c - az * s, -9, 9);
      const ease = 1 - Math.exp(-dt * 9);
      body.along += (along - body.along) * ease;
      body.across += (across - body.across) * ease;
      Object.assign(body, { x: v.x, z: v.z, vx, vz, speed: Math.hypot(vx, vz) });
      const steps = Math.ceil(dt / .012);
      for (let i = 0; i < steps; i++) {
        spring(body, 'pitch', clamp(-body.along * tuning.dive, -tuning.maxDive * .7, tuning.maxDive), tuning, tuning.maxDive * 1.35, dt / steps);
        spring(body, 'roll', clamp(body.across * tuning.lean, -tuning.maxLean, tuning.maxLean), tuning, tuning.maxLean * 1.35, dt / steps);
      }
      body.power = clamp(body.along / 1.5, 0, 1);
      body.clock += dt;
      // An old engine shakes most at a standstill and smooths out once it is pulling.
      const shake = running(v) ? tuning.shake * (1 - .75 * clamp(body.speed / 2.5, 0, 1)) : 0;
      const beat = body.clock * tuning.rate * 2 * Math.PI;
      body.shake = Math.sin(beat) * shake * (.75 + .25 * Math.sin(body.clock * 2.3));
      body.lift = body.shake;
      body.rock = Math.sin(beat * .5 + 1) * shake * .55;
    }
  }
  const of = v => bodies.get(v) ?? STILL;
  // The height of a body point above its resting place, with u and w in street units.
  function lift(v, u = 0, w = 0) {
    const body = of(v);
    return body.lift + body.pitch * w + (body.roll + (body.rock ?? 0)) * u;
  }
  function sway(v) {
    const body = of(v);
    return [body.lift, body.pitch, body.roll + (body.rock ?? 0)];
  }

  const puffs = [];
  const MAX_PUFFS = 48;
  const breaths = new WeakMap();
  // A motorcycle's thin wisp, from its pipe at [x, y, z] and blown along `back`.
  function wisp(bike, dt, [x, y, z], back) {
    const due = (breaths.get(bike) ?? 0) + dt * 3;
    breaths.set(bike, due % 1);
    if (due < 1 || puffs.length >= MAX_PUFFS) return;
    puffs.push({
      x, y, z, age: 0, life: .8 + Math.random() * .5,
      vx: back[0] * .5 + (Math.random() - .5) * .12, vy: .12 + Math.random() * .1, vz: back[1] * .5 + (Math.random() - .5) * .12,
      turn: Math.random() * 6.3, spin: (Math.random() - .5) * 1.6, size: .045, soot: .1,
    });
  }
  // `pipe(v)` gives the tailpipe's street position; only vehicles worth drawing should be passed.
  function smoke(vehicles, dt, pipe) {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.age >= p.life) { puffs[i] = puffs[puffs.length - 1]; puffs.pop(); continue; }
      const drag = Math.exp(-dt * 1.8);
      p.vx *= drag; p.vz *= drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
    if (!(dt > 0)) return puffs;
    for (const v of vehicles) {
      const body = bodies.get(v);
      if (!body || !running(v)) continue;
      body.puff += dt * (v.type === 'bus' ? 3.2 + body.power * 7 : 2.6 + body.power * 5);
      if (body.puff < 1) continue;
      body.puff %= 1;
      if (puffs.length >= MAX_PUFFS) continue;
      const [x, y, z] = pipe(v), s = Math.sin(v.a), c = Math.cos(v.a), kick = .55 + body.power * .5;
      puffs.push({
        x, y, z, age: 0, life: 1.1 + Math.random() * .7,
        vx: s * kick + body.vx * .35 + (Math.random() - .5) * .16,
        vy: .16 + Math.random() * .14,
        vz: c * kick + body.vz * .35 + (Math.random() - .5) * .16,
        turn: Math.random() * 6.3, spin: (Math.random() - .5) * 1.6,
        size: v.type === 'bus' ? .1 : .075,
        soot: (v.type === 'bus' ? .35 : .15) + body.power * .5,
      });
    }
    return puffs;
  }
  return { update, lift, sway, smoke, wisp, of };
}
