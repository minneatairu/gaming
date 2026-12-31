// Igún Street shares the game's effects output and AudioContext.
// Sources are in street metres, relative to the active camera.
const workshops = [
  { x: -7.61, z: 6, y: 0.9 },
  { x: -7.61, z: 48.49846766730771, y: 0.9 },
  { x: -7.61, z: 59.93642334588803, y: 0.9 },
  { x: -7.61, z: 85.09131896290927, y: 0.9 },
  { x: -7.61, z: 91.62956547136417, y: 0.9 },
  { x: 7.61, z: 6, y: 0.9 },
  { x: 7.61, z: 15.151998311234639, y: 0.9 },
  { x: 7.61, z: 42.882978505268696, y: 0.9 },
  { x: 7.61, z: 52.57257632394321, y: 0.9 },
  { x: 7.61, z: 76.1496363560669, y: 0.9 },
  { x: 7.61, z: 84.531268457463, y: 0.9 },
  { x: 7.61, z: 109.92929408643393, y: 0.9 },
  { x: 7.61, z: 118.3146216931287, y: 0.9 },
];
export function createStreetAudio(ctx, output) {
  const nodes = new Set();
  function track(node) {
    nodes.add(node);
    node.addEventListener('ended', () => nodes.delete(node), { once: true });
    return node;
  }
  let master,
    ambBus,
    hornBus,
    humGain,
    humPan,
    noise,
    enabled = true,
    blackout = null,
    lastTick = -1,
    listener = { x: 0, y: 2, z: 0, yaw: 0 };
  const engines = new Map(),
    oneShots = new Set(),
    indicatorTimes = new Map();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function target(param, value, tau = 0.065) {
    param.setTargetAtTime(value, ctx.currentTime, tau);
  }
  function spatial(v, range = 13) {
    const dx = v.x - listener.x,
      dz = v.z - listener.z,
      d = Math.hypot(dx, dz, listener.y - (v.y ?? 0.8));
    return {
      d,
      gain: 1 / (1 + Math.pow(d / range, 1.7)),
      pan: clamp((dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw)) / Math.max(4, d), -0.95, 0.95),
    };
  }
  function channel(dest) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    let pan = null;
    if (ctx.createStereoPanner) {
      pan = ctx.createStereoPanner();
      gain.connect(pan);
      pan.connect(dest);
    } else gain.connect(dest);
    return {
      gain,
      pan,
      dispose() {
        gain.disconnect();
        if (pan) pan.disconnect();
      },
    };
  }
  function locate(ch, v, level, range) {
    let s = spatial(v, range);
    target(ch.gain.gain, level * s.gain, 0.045);
    if (ch.pan) target(ch.pan.pan, s.pan, 0.045);
  }
  function oscillator(type, f, gain, dest) {
    let o = track(ctx.createOscillator()),
      g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.value = gain;
    o.connect(g);
    g.connect(dest);
    o.start();
    return { o, g };
  }
  master = ctx.createGain();
  master.gain.value = 0;
  ambBus = ctx.createGain();
  hornBus = ctx.createGain();
  let comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20;
  comp.ratio.value = 5;
  ambBus.connect(master);
  hornBus.connect(master);
  master.connect(comp);
  comp.connect(output);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  let a = noise.getChannelData(0),
    last = 0;
  for (let i = 0; i < a.length; i++) {
    last = 0.82 * last + 0.18 * (Math.random() * 2 - 1);
    a[i] = last * 2;
  }
  let hum = channel(ambBus);
  humGain = hum.gain;
  humPan = hum.pan;
  for (const [f, a, type] of [
    [50, 0.38, 'sine'],
    [100, 0.32, 'triangle'],
    [150, 0.12, 'sine'],
    [250, 0.045, 'triangle'],
  ])
    oscillator(type, f, a, humGain);
  // Settings change while paused. Apply them before the next audible sample.
  function setLevels(ambience, volume) {
    if (ambBus.gain.value !== Math.fround(ambience)) ambBus.gain.value = clamp(ambience, 0, 1);
    if (hornBus.gain.value !== Math.fround(volume)) hornBus.gain.value = clamp(volume, 0, 1);
  }
  target(master.gain, 0.78, 0.04);
  function startMotor(v) {
    let bus = v.type === 'bus',
      ch = channel(ambBus),
      f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = bus ? 620 : 1050;
    f.Q.value = 0.7;
    f.connect(ch.gain);
    let base = oscillator('sawtooth', bus ? 24 : 35, 0.38, f),
      sub = oscillator('triangle', bus ? 12 : 17.5, 0.45, f),
      rattle = oscillator('square', bus ? 48 : 70, bus ? 0.055 : 0.13, f);
    let n = track(ctx.createBufferSource()),
      ng = ctx.createGain();
    n.buffer = noise;
    n.loop = true;
    ng.gain.value = bus ? 0.15 : 0.24;
    n.connect(ng);
    ng.connect(f);
    n.start(0, Math.random());
    let e = { ch, f, base, sub, rattle, n, ng, prev: v.v || 0, seed: 0.92 + Math.random() * 0.16 };
    engines.set(v, e);
    return e;
  }
  function stopMotor(v, e) {
    engines.delete(v);
    let t = ctx.currentTime;
    target(e.ch.gain.gain, 0, 0.03);
    for (const n of [e.base.o, e.sub.o, e.rattle.o, e.n]) {
      try {
        n.stop(t + 0.18);
      } catch {}
    }
    e.n.onended = () => {
      e.ch.dispose();
      e.f.disconnect();
      for (const n of [e.base.g, e.sub.g, e.rattle.g, e.ng]) n.disconnect();
    };
  }
  function noiseClick(v, power = false, restoring = false) {
    if (!enabled || oneShots.size >= 24) return;
    let ch = channel(ambBus),
      t = ctx.currentTime,
      s = power ? { gain: 1, pan: 0 } : spatial(v, 11);
    ch.gain.gain.value = s.gain * (power ? 0.25 : 0.12);
    if (ch.pan) ch.pan.pan.value = s.pan;
    let env = ctx.createGain();
    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(0.8, t + 0.003);
    env.gain.exponentialRampToValueAtTime(0.001, t + (power ? 0.16 : 0.045));
    env.connect(ch.gain);
    let f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = power ? 650 : 1700;
    f.Q.value = power ? 0.6 : 1.6;
    f.connect(env);
    let n = track(ctx.createBufferSource());
    n.buffer = noise;
    n.connect(f);
    n.start(t, Math.random());
    n.stop(t + (power ? 0.19 : 0.06));
    if (power) {
      let o = track(ctx.createOscillator()),
        g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(restoring ? 42 : 135, t);
      o.frequency.exponentialRampToValueAtTime(restoring ? 95 : 32, t + 0.16);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(g);
      g.connect(ch.gain);
      o.start(t);
      o.stop(t + 0.21);
    }
    let shot = { ch, v, power };
    oneShots.add(shot);
    n.onended = () => {
      oneShots.delete(shot);
      ch.dispose();
      env.disconnect();
      f.disconnect();
    };
  }
  function powerChange(n) {
    if (blackout === null) blackout = n;
    if (n === blackout) return;
    blackout = n;
    if (n) target(humGain.gain, 0, 0.014);
    noiseClick(null, true, !n);
  }
  function horn(v, short = false) {
    if (!enabled || oneShots.size >= 24 || spatial(v).d > 90) return;
    let ch = channel(hornBus);
    locate(ch, v, 0.28, 12);
    let f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    let bus = v.type === 'bus';
    f.frequency.value = bus ? 1700 : 2700;
    f.Q.value = 0.75;
    f.connect(ch.gain);
    let shot = { ch, v, level: 0.28, range: 12 };
    oneShots.add(shot);
    let pattern = short
        ? [0.13]
        : Math.random() < 0.45
          ? [0.12, bus ? 0.3 : 0.2]
          : [bus ? 0.35 + Math.random() * 0.41 : 0.15 + Math.random() * 0.17],
      t = ctx.currentTime,
      last = null;
    for (const duration of pattern) {
      let env = ctx.createGain();
      env.connect(f);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.85, t + 0.025);
      env.gain.setValueAtTime(0.85, t + Math.max(0.03, duration - 0.035));
      env.gain.exponentialRampToValueAtTime(0.0001, t + duration + 0.055);
      for (const [ratio, amp, type] of [
        [1, 0.63, 'sawtooth'],
        [bus ? 1.26 : 1.49, 0.37, 'triangle'],
      ]) {
        let o = track(ctx.createOscillator()),
          g = ctx.createGain();
        o.type = type;
        o.frequency.value = v.pitch * ratio;
        g.gain.value = amp;
        o.connect(g);
        g.connect(env);
        o.start(t);
        o.stop(t + duration + 0.06);
        last = o;
      }
      t += duration + 0.1;
    }
    if (last)
      last.onended = () => {
        oneShots.delete(shot);
        ch.dispose();
        f.disconnect();
      };
  }
  // The tiny two-stroke generators: a rattly buzz whose pitch and loudness follow each engine, so the
  // coughs, the catch and the splutter at the end are all heard from the machine itself.
  const smallEngines = new Map();
  function generatorSound(units) {
    const heard = units.filter(unit => unit.engine > 0.01 && spatial(unit).d < 42)
      .sort((a, b) => spatial(a).d - spatial(b).d).slice(0, 2);
    for (const [unit, e] of smallEngines) {
      if (heard.includes(unit)) continue;
      smallEngines.delete(unit);
      target(e.ch.gain.gain, 0, 0.05);
      const end = ctx.currentTime + 0.3;
      for (const node of [e.buzz.o, e.body.o, e.rattle.o, e.uneven.o, e.n]) node.stop(end);
      e.n.onended = () => {
        e.ch.dispose();
        for (const node of [e.tone, e.throb, e.ng, e.buzz.g, e.body.g, e.rattle.g, e.uneven.g]) node.disconnect();
      };
    }
    for (const unit of heard) {
      let e = smallEngines.get(unit);
      if (!e) {
        const ch = channel(ambBus), tone = ctx.createBiquadFilter(), throb = ctx.createGain(), ng = ctx.createGain();
        tone.type = 'lowpass'; tone.frequency.value = 1500; tone.Q.value = 0.8;
        throb.gain.value = 0.8; ng.gain.value = 0.2;
        tone.connect(throb); throb.connect(ch.gain); ng.connect(tone);
        const n = track(ctx.createBufferSource());
        n.buffer = noise; n.loop = true; n.connect(ng); n.start();
        e = {
          ch, tone, throb, ng, n,
          buzz: oscillator('sawtooth', 58, 0.3, tone), body: oscillator('triangle', 29, 0.4, tone),
          rattle: oscillator('square', 117, 0.08, tone), uneven: oscillator('sine', 7.3 + unit.seed * 2, 0.14, throb.gain),
        };
        smallEngines.set(unit, e);
      }
      const pitch = (30 + 30 * unit.engine) * (0.94 + unit.seed * 0.12);
      target(e.buzz.o.frequency, pitch, 0.04);
      target(e.body.o.frequency, pitch / 2, 0.04);
      target(e.rattle.o.frequency, pitch * 2.02, 0.04);
      locate(e.ch, unit, 0.13 * Math.min(1, unit.engine * 1.2), 7);
    }
  }
  let nextWorkshop = 0;
  function domesticSound(sources, enabledActivity, t) {
    if (!enabledActivity) return;
    let near = sources.slice().sort((a, b) => spatial(a).d - spatial(b).d)[0];
    if (t < nextWorkshop || !near || spatial(near).d > 24 || oneShots.size >= 18) return;
    nextWorkshop = t + 5 + Math.random() * 12;
    let ch = channel(ambBus);
    locate(ch, near, 0.15, 9);
    let shot = { ch, v: near, level: 0.15, range: 9 };
    oneShots.add(shot);
    let last;
    for (let j = 0; j < 2 + Math.floor(Math.random() * 3); j++) {
      let when = t + j * 0.26,
        env = ctx.createGain();
      env.connect(ch.gain);
      env.gain.setValueAtTime(0.0001, when);
      env.gain.exponentialRampToValueAtTime(0.45, when + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
      for (let f of [710, 1137, 1840]) {
        let o = track(ctx.createOscillator()),
          g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f * (0.96 + Math.random() * 0.08);
        g.gain.value = 0.18;
        o.connect(g);
        g.connect(env);
        o.start(when);
        o.stop(when + 0.17);
        last = o;
      }
    }
    if (last)
      last.onended = () => {
        oneShots.delete(shot);
        ch.dispose();
      };
  }
  function update({ traffic, cam, nepa, street, lamps, stallLights, generators = [], clock, volume, ambience, activity }) {
    if (!enabled) return;
    listener = cam;
    setLevels(ambience, volume);
    powerChange(nepa);
    let t = ctx.currentTime;
    if (t - lastTick < 0.075) return;
    let dt = lastTick < 0 ? 0.075 : Math.max(0.075, t - lastTick);
    lastTick = t;
    domesticSound(workshops, activity, t);
    generatorSound(generators);
    let audible = traffic
        .filter((v) => !v.remove && !(v.state === 'parked' && v.lightsOff) && spatial(v).d < 62)
        .sort((a, b) => spatial(a).d - spatial(b).d)
        .slice(0, 9),
      live = new Set(audible);
    for (const [v, e] of engines) if (!live.has(v)) stopMotor(v, e);
    for (const v of audible) {
      let e = engines.get(v) || startMotor(v),
        bus = v.type === 'bus',
        rpm = clamp((v.v || 0) / Math.max(1, v.rate), 0, 1.6),
        load = clamp(((v.v || 0) - e.prev) / dt, 0, 3) / 3,
        base = (bus ? 23 + rpm * 31 : 34 + rpm * 62) * e.seed * (1 + load * 0.12);
      target(e.base.o.frequency, base, 0.12);
      target(e.sub.o.frequency, base * 0.5, 0.12);
      target(e.rattle.o.frequency, base * 2, 0.09);
      target(e.f.frequency, (bus ? 380 : 620) + rpm * (bus ? 750 : 1350) + load * 350, 0.1);
      target(e.ng.gain, (bus ? 0.12 : 0.2) + rpm * 0.08, 0.1);
      locate(e.ch, v, (bus ? 0.1 : 0.075) * (1 + rpm * 0.55 + load * 0.28), 12);
      e.prev = v.v || 0;
      let indicating = v.state === 'entering' || v.state === 'leaving' || Boolean(v.pass);
      if (indicating) {
        let next = indicatorTimes.get(v) ?? clock;
        if (clock >= next) {
          noiseClick(v);
          indicatorTimes.set(v, clock + 0.48);
        }
      } else indicatorTimes.delete(v);
    }
    for (const v of indicatorTimes.keys()) if (!live.has(v)) indicatorTimes.delete(v);
    let nearest = null,
      dist = Infinity;
    if (!nepa && street > 0)
      for (const p of [...lamps, ...stallLights]) {
        let q = { x: p[0], y: p[1], z: p[2], strain: 1 - (p.power ?? 1) },
          d = spatial(q, 9).d;
        if (d < dist) {
          dist = d;
          nearest = q;
        }
      }
    if (nearest) {
      let s = spatial(nearest, 9);
      target(humGain.gain, 0.025 * Math.min(1.5, street) * s.gain * (1 + 2.2 * nearest.strain), nearest.strain ? 0.03 : 0.1);
      if (humPan) target(humPan.pan, s.pan, 0.1);
    } else target(humGain.gain, 0, 0.025);
    for (const s of oneShots) if (s.v && s.level) locate(s.ch, s.v, s.v.remove ? 0 : s.level, s.range);
  }
  function shutdown() {
    enabled = false;
    comp.disconnect();
    for (const node of nodes) {
      node.stop();
      node.disconnect();
    }
    nodes.clear();
    engines.clear();
    oneShots.clear();
    indicatorTimes.clear();
  }
  return { update, horn, shutdown, setLevels };
}
