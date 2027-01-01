// What home sounds like underfoot, and the breath of passing through its door. All of it is
// worked out in code while she walks up to the door: nothing here is downloaded.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

// A level one-pole filter whose corner can move from sample to sample.
function pole(rate) {
  let y = 0;
  return (x, hz) => (y += (1 - Math.exp(-TAU * hz / rate)) * (x - y));
}
function level(channels, peak) {
  let most = 1e-9;
  for (const samples of channels) for (const v of samples) most = Math.max(most, Math.abs(v));
  for (const samples of channels) for (let i = 0; i < samples.length; i++) samples[i] *= peak / most;
  return channels;
}

/** A leopard's foot: a heavy pad giving under its weight, then the brush of the toes. */
export function pawStep(rate, variant = 0) {
  const samples = new Float32Array(Math.ceil(rate * 0.3)), pad = pole(rate), under = pole(rate), toe = pole(rate), toeLow = pole(rate);
  const weight = 1 + (variant % 4 - 1.5) * 0.05;
  let thump = 0, body = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate, noise = Math.random() * 2 - 1;
    thump += TAU * (72 + 40 * Math.exp(-t * 38)) * weight / rate;
    body += TAU * (165 + 70 * Math.exp(-t * 55)) * weight / rate;
    const soft = pad(noise, 620) - under(noise, 70), brush = toe(noise, 2100) - toeLow(noise, 600);
    const press = (1 - Math.exp(-t * 260)) * Math.min(1, (0.3 - t) * 40);
    samples[i] = press * (0.3 * Math.sin(thump) * Math.exp(-t * 19) + 0.42 * Math.sin(body) * Math.exp(-t * 30)
      + 2.6 * soft * Math.exp(-t * 30) + 0.34 * brush * Math.exp(-(((t - 0.055 - variant * 0.006) / 0.026) ** 2)));
  }
  return level([samples], 0.8)[0];
}

// An open, unhurried chord, low to high, and the glints above it.
const CHORD = [[73.4, 0.3], [146.8, 0.7], [220, 0.66], [293.7, 0.42], [440, 0.3], [659.3, 0.15], [740, 0.1]];
const GLINTS = [1480, 1975.5, 2637, 2960, 3520, 4435];
export const DRAW_TIME = 0.52;

/**
 * The four moments of the door, in stereo.
 * `draw`: the street is breathed in. `bloom`: home opens. `pull`: home is drawn back. `drop`: the street lands.
 */
export function crossingSound(rate, moment) {
  const seconds = { draw: 0.62, bloom: 3.4, pull: 0.62, drop: 1.5 }[moment];
  const channels = [0, 1].map(side => {
    const samples = new Float32Array(Math.ceil(rate * seconds)), high = pole(rate), low = pole(rate), still = pole(rate);
    const spread = side ? 1.0016 : 0.9984;
    const chord = CHORD.map(([hz, amount], n) => ({ step: TAU * hz * (n > 1 ? spread : 1) / rate, amount, phase: n * 1.7 + (n > 1 ? side * 0.9 : 0) }));
    const glints = GLINTS.map((hz, n) => ({ step: TAU * hz * spread / rate, from: 0.1 + n * 0.13 + side * 0.05, phase: n }));
    let deep = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate, noise = Math.random() * 2 - 1, end = Math.min(1, (seconds - t) * 12);
      let tone = 0, air = 0, glint = 0, low_ = 0;
      const notes = (env, bright) => { for (let n = 0; n < chord.length; n++) tone += Math.sin(chord[n].phase + chord[n].step * i) * chord[n].amount * env * bright ** n; };
      if (moment === 'draw') {
        const swell = (t / DRAW_TIME) ** 2.2 * (t < DRAW_TIME ? 1 : Math.exp(-(t - DRAW_TIME) * 60));
        air = (still(high(noise, 600 + 3200 * (t / DRAW_TIME) ** 2), 3600) - low(noise, 180 + 500 * t / DRAW_TIME)) * swell * 1.9;
        notes(swell * 0.2, 1);
      } else if (moment === 'bloom') {
        deep += TAU * (49 + 30 * Math.exp(-t * 7)) / rate;
        low_ = Math.sin(deep) * (1 - Math.exp(-t * 60)) * Math.exp(-t * 2.8) * 0.6;
        notes(ease(t / 0.4) * Math.exp(-t * 1.05) * 0.5, 1.04);
        air = still(high(noise, 300 + 3400 * Math.exp(-t * 2.4)) - low(noise, 160), 5000) * ease(t / 0.06) * Math.exp(-t * 2.1) * 0.75;
        for (const g of glints) if (t > g.from) glint += Math.sin(g.phase + g.step * i) * (1 - Math.exp(-(t - g.from) * 30)) * Math.exp(-(t - g.from) * 2.7) * 0.022;
      } else if (moment === 'pull') {
        const swell = (t / DRAW_TIME) ** 1.7 * (t < DRAW_TIME ? 1 : Math.exp(-(t - DRAW_TIME) * 60));
        notes(swell * 0.5, 0.9);
        air = (high(noise, 3600 - 2700 * Math.min(1, t / DRAW_TIME)) - low(noise, 200)) * swell * 0.9;
      } else {
        deep += TAU * (44 + 42 * Math.exp(-t * 16)) / rate;
        low_ = (0.7 * Math.sin(deep) + 0.3 * Math.sin(deep * 2.02) + 0.14 * Math.sin(deep * 3.1)) * (1 - Math.exp(-t * 180)) * Math.exp(-t * 6.5);
        air = (high(noise, 220 + 2600 * Math.exp(-t * 4.2)) - low(noise, 90)) * (1 - Math.exp(-t * 45)) * Math.exp(-t * 3.6) * 1.9;
      }
      samples[i] = (low_ + tone + air + glint) * end;
    }
    return samples;
  });
  return level(channels, { draw: 0.34, bloom: 0.5, pull: 0.3, drop: 0.5 }[moment]);
}

/** The reply of an endless white room: late, soft and dark. */
export function roomReply(rate) {
  const wait = 0.035, seconds = 2.1;
  return [0, 1].map(() => {
    const samples = new Float32Array(Math.ceil(rate * seconds)), soft = pole(rate), rumble = pole(rate);
    for (let i = Math.floor(rate * wait); i < samples.length; i++) {
      const t = i / rate - wait, noise = Math.random() * 2 - 1;
      samples[i] = (soft(noise, 900 + 4200 * Math.exp(-t * 3)) - rumble(noise, 140)) * Math.exp(-t * 3.1) * ease(t / 0.03) * Math.min(1, (seconds - wait - t) * 8);
    }
    return samples;
  });
}

/** How loud a step is `distance` metres away: full beside her, gone in the fog. */
export const stepLevel = distance => clamp(1 - distance / 17, 0, 1) ** 1.3 / (1 + (distance / 4.5) ** 2);
/** The few nearest of many, so seven leopards never become a drum roll. */
export const nearestFew = (distances, count = 3) => new Set(distances.map((d, i) => [d, i]).sort((a, b) => a[0] - b[0]).slice(0, count).map(([, i]) => i));

const CUE_RATE = 32000; // Nothing in the cues is higher than this can hold.
const MOMENTS = ['draw', 'bloom', 'pull', 'drop'];

export function createHomeSounds(getAudio) {
  const made = {};
  let making = false, room = null, steps = 0;
  const live = () => {
    const audio = getAudio();
    return audio.enabled && audio.context?.state === 'running' && audio.output ? audio : null;
  };
  const buffer = (context, rate, channels) => {
    const result = context.createBuffer(channels.length, channels[0].length, rate);
    channels.forEach((samples, n) => result.getChannelData(n).set(samples));
    return result;
  };
  // One sound at a time with a pause between, so making them is never felt.
  function prepare() {
    const audio = live();
    if (making || !audio) return;
    making = true;
    const { context } = audio, rate = context.sampleRate;
    const jobs = [
      ...MOMENTS.map(moment => () => { made[moment] = buffer(context, CUE_RATE, crossingSound(CUE_RATE, moment)); }),
      () => { made.paws = Array.from({ length: 4 }, (_, n) => buffer(context, rate, [pawStep(rate, n)])); },
      // An echo has to be at the context's own rate.
      () => { made.reply = buffer(context, rate, roomReply(rate)); },
    ];
    const next = () => { jobs.shift()?.(); if (jobs.length) setTimeout(next, 40); };
    setTimeout(next, 0);
  }
  /** Where sounds made at home go to be answered by the room; the plain output until it is ready. */
  function input() {
    const audio = live();
    if (!audio) return getAudio().output;
    if (room && room.output !== audio.output) leave();
    if (!room && made.reply) {
      const { context, output } = audio;
      const node = context.createGain(), reply = context.createConvolver(), wet = context.createGain();
      reply.buffer = made.reply;
      wet.gain.value = 0.55;
      node.connect(output);
      node.connect(reply).connect(wet).connect(output);
      room = { node, reply, wet, output };
    }
    return room?.node ?? audio.output;
  }
  function leave() {
    if (!room) return;
    room.node.disconnect(); room.reply.disconnect(); room.wet.disconnect();
    room = null;
  }
  function play(source, volume, side, output) {
    const { context } = getAudio(), gain = context.createGain(), pan = side === null ? null : context.createStereoPanner?.();
    gain.gain.value = volume;
    source.connect(gain);
    if (pan) { pan.pan.value = clamp(side, -0.85, 0.85); gain.connect(pan).connect(output); } else gain.connect(output);
    source.onended = () => { source.disconnect(); gain.disconnect(); pan?.disconnect(); };
    source.start();
  }
  return {
    prepare, input, leave,
    cross(moment) {
      const audio = live();
      if (!audio || !made[moment]) return;
      const source = audio.context.createBufferSource();
      source.buffer = made[moment];
      play(source, 1, null, audio.output);
    },
    paw(distance, side) {
      const audio = live(), volume = 0.5 * stepLevel(distance);
      if (!audio || !made.paws || volume < 0.008) return;
      const source = audio.context.createBufferSource();
      source.buffer = made.paws[steps++ % 4];
      source.playbackRate.value = 0.93 + Math.random() * 0.14;
      play(source, volume * (0.88 + Math.random() * 0.24), side, input());
    },
  };
}
