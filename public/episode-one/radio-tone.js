// Old-radio treatment for the Restitution FM voice.
//
//   input -> speaker filters + soft saturation -> drift -> output
//   looped hiss + crackle -> ducked by the voice -> bed ----> destination
//                         -> tuning / power-cut bursts ----> destination
//                                    (both also feed the outdoor horns)
//
// The noise is synthesized once into two short loops. Everything after that,
// including ducking, runs in native nodes, so there is no per-frame work, and the
// loops stop during power cuts, pauses and cutscenes. Between announcements a
// quieter bed keeps the station present.

export const TUNE_IN_SECONDS = 0.9;
const HISS_SECONDS = 3.7;
const CRACKLE_SECONDS = 5.3; // Unequal lengths keep the combined pattern from repeating.
const HISS_LEVEL = 0.05;
const CRACKLE_LEVEL = 0.3;
const IDLE_BED = 0.75; // Between announcements, relative to the gaps in speech.
const HORN_LEVEL = 0.65;
const DUCK_DEPTH = 0.7;
const IDLE_STOP_MS = 1500;

export function fillHiss(data, random = Math.random) {
  let slow = 0;
  for (let i = 0; i < data.length; i++) {
    const white = random() * 2 - 1;
    slow = slow * 0.96 + white * 0.04;
    data[i] = white * 0.55 + slow * 2.2;
  }
  // Blend the tail into the head so the loop has no click.
  const fade = Math.min(2048, data.length >> 2);
  for (let i = 0; i < fade; i++) {
    const t = i / fade, tail = data.length - fade + i;
    data[tail] = data[tail] * Math.sqrt(1 - t) + data[i] * Math.sqrt(t);
  }
  data.copyWithin(0, fade);
  return data.length - fade;
}

export function fillCrackle(data, sampleRate, random = Math.random) {
  const pop = (start, size, decay) => {
    const sign = random() < 0.5 ? -1 : 1;
    const length = Math.min(data.length - start, Math.ceil(decay * 6));
    for (let i = 0; i < length; i++) {
      data[start + i] += sign * size * Math.exp(-i / decay) * (i ? random() * 1.6 - 0.6 : 1);
    }
  };
  const seconds = data.length / sampleRate;
  // Irregular gaps, with some pops arriving as a tight cluster.
  for (let time = 0.05 + random() * 0.2; time < seconds - 0.1; time += -Math.log(1 - random() * 0.98) * 0.2) {
    const cluster = random() < 0.22 ? 2 + Math.floor(random() * 5) : 1;
    let offset = 0;
    for (let i = 0; i < cluster; i++) {
      const start = Math.floor((time + offset) * sampleRate);
      if (start < data.length) pop(start, 0.12 + 0.75 * random() ** 3, sampleRate * (0.0003 + random() * 0.0012));
      offset += 0.004 + random() * 0.03;
    }
  }
  for (let i = 0; i < data.length; i++) data[i] = Math.max(-1, Math.min(1, data[i]));
}

function curve(shape, samples = 1025) {
  const values = new Float32Array(samples);
  for (let i = 0; i < samples; i++) values[i] = shape(i * 2 / (samples - 1) - 1);
  return values;
}

export function createRadioTone(ctx, { random = Math.random } = {}) {
  // Without full Web Audio support the caller keeps its plain connection.
  if (!ctx.createBuffer || !ctx.createBufferSource || !ctx.createOscillator || !ctx.createWaveShaper) return null;
  const gain = value => { const node = ctx.createGain(); node.gain.value = value; return node; };
  const filter = (type, frequency, Q = 0.7, boost = 0) => {
    const node = ctx.createBiquadFilter();
    node.type = type; node.frequency.value = frequency; node.Q.value = Q; node.gain.value = boost;
    return node;
  };
  const shaper = shape => { const node = ctx.createWaveShaper(); node.curve = curve(shape); return node; };
  const chain = (...nodes) => nodes.reduce((from, to) => { from.connect(to); return to; });
  const glide = (param, value, seconds = 0.02) => {
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(value, ctx.currentTime, seconds);
  };

  const input = gain(1), output = gain(1);
  const clean = gain(0), aged = gain(1);
  // The element's volume is applied before this graph. Undo it around the saturation
  // and ducking, so the radio character is the same at every volume.
  const lift = gain(1), restore = gain(1);
  chain(input, clean, output);
  const speaker = chain(input, lift, filter('highpass', 320), filter('peaking', 1500, 0.9, 5),
    filter('lowpass', 3300), filter('lowpass', 3600), shaper(x => Math.tanh(x * 2.2 + 0.08 * x * x) / 2.4));
  const drift = gain(1);
  chain(speaker, drift, restore, aged, output);

  const presence = gain(1), noiseLevel = gain(1), hornFeed = gain(HORN_LEVEL);
  noiseLevel.connect(hornFeed);
  chain(noiseLevel, presence, ctx.destination);
  const noise = gain(1), duck = gain(1), bed = gain(0), burst = gain(0);
  chain(noise, duck, bed, noiseLevel);
  const sweep = filter('bandpass', 1700, 0.6); // The dial position while tuning.
  chain(noise, sweep, burst, noiseLevel);
  // Voice envelope -> negative gain offset: static sinks under speech, rises in the gaps.
  chain(speaker, shaper(Math.abs), filter('lowpass', 5),
    shaper(x => -DUCK_DEPTH * Math.min(1, Math.max(0, x) * 10))).connect(duck.gain);

  const hissTone = filter('bandpass', 1900, 0.45), hissGain = gain(HISS_LEVEL);
  const crackleTone = filter('lowpass', 5200), crackleGain = gain(CRACKLE_LEVEL);
  chain(hissTone, hissGain, noise);
  chain(crackleTone, crackleGain, noise);

  let loops = null, sources = null, idleTimer = 0;
  let enabled = true, level = 1, onAir = false, ambient = false, offAirAt = -Infinity, dark = false, near = 1;

  function buildLoops() {
    const rate = ctx.sampleRate;
    const hiss = ctx.createBuffer(1, Math.ceil(HISS_SECONDS * rate), rate);
    const crackle = ctx.createBuffer(1, Math.ceil(CRACKLE_SECONDS * rate), rate);
    const hissEnd = fillHiss(hiss.getChannelData(0), random) / rate;
    fillCrackle(crackle.getChannelData(0), rate, random);
    return { hiss, crackle, hissEnd };
  }
  const audible = () => enabled && level > 0 && (onAir || ambient);
  function settle(seconds = 0.05) {
    if (audible()) run(); else idle();
    glide(bed.gain, !enabled ? 0 : onAir ? 1 : ambient ? IDLE_BED : 0, seconds);
  }
  function run() {
    clearTimeout(idleTimer);
    if (sources) return;
    loops ??= buildLoops();
    const loop = (buffer, target, end) => {
      const node = ctx.createBufferSource();
      node.buffer = buffer; node.loop = true; node.loopEnd = end;
      node.connect(target);
      node.start(0, random() * end);
      return node;
    };
    // A slow wobble makes the signal feel received rather than played back.
    const wobble = ctx.createOscillator(), depth = gain(0.05);
    wobble.frequency.value = 0.37;
    chain(wobble, depth).connect(drift.gain);
    wobble.start();
    sources = [loop(loops.hiss, hissTone, loops.hissEnd), loop(loops.crackle, crackleTone, loops.crackle.duration), wobble];
  }
  function idle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!sources || audible()) return;
      for (const node of sources) { node.stop(); node.disconnect(); }
      sources = null;
    }, IDLE_STOP_MS);
  }
  function playBurst(peak, attack, hold, release) {
    if (!enabled || level <= 0) return;
    run();
    const now = ctx.currentTime, param = burst.gain;
    glide(sweep.frequency, 1700, 0.005);
    param.cancelScheduledValues(now);
    param.setTargetAtTime(peak, now, attack);
    param.setTargetAtTime(0, now + hold, release);
    if (!audible()) idle();
  }
  // Someone turning the dial: a switch click, static that cuts in and out as the
  // filter slides, and a faint whistle that drifts as the signal is found or lost.
  function tune(seconds, dial, whistle, peak) {
    if (!enabled || level <= 0) return;
    run();
    const now = ctx.currentTime, end = now + seconds, param = burst.gain;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(peak * 1.7, now, 0.002);
    param.setTargetAtTime(peak * 0.15, now + 0.025, 0.008);
    for (let time = now + 0.07; time < end - 0.1; time += 0.035 + random() * 0.09) {
      param.setTargetAtTime(peak * (random() < 0.2 ? 0.2 : 0.6 + random() * 0.5), time, 0.012);
    }
    param.setTargetAtTime(0, end - 0.08, 0.05);
    sweep.frequency.cancelScheduledValues(now);
    dial.forEach((frequency, i) => {
      sweep.frequency.setTargetAtTime(frequency, now + seconds * i / dial.length, i ? seconds * 0.12 : 0.004);
    });
    const tone = ctx.createOscillator(), quiet = gain(0.008);
    tone.frequency.value = whistle[0];
    tone.frequency.setTargetAtTime(whistle[1], now + 0.05, seconds * 0.3);
    chain(tone, quiet).connect(burst);
    tone.onended = () => { tone.disconnect(); quiet.disconnect(); };
    tone.start(now);
    tone.stop(end + 0.3);
    if (!audible()) idle();
  }

  return {
    input,
    output,
    hornFeed,
    get enabled() { return enabled; },
    get running() { return Boolean(sources); },
    setEnabled(value) {
      if (enabled === Boolean(value)) return;
      enabled = Boolean(value);
      glide(clean.gain, enabled ? 0 : 1);
      glide(aged.gain, enabled ? 1 : 0);
      settle();
      if (!enabled) glide(burst.gain, 0);
    },
    // applied is what the media element really uses; iOS ignores volume and stays at 1.
    setLevel(value, applied = value) {
      level = value;
      settle();
      glide(noiseLevel.gain, value);
      const safe = Math.max(0.05, applied);
      glide(lift.gain, 1 / safe);
      glide(restore.gain, safe);
    },
    // Connecting: heard just before the first word. Fades by itself if the voice never starts.
    tuneIn() { if (!dark) tune(TUNE_IN_SECONDS, [700, 2900, 1100, 1900], [2600, 480], 6); },
    start() {
      if (onAir) return;
      onAir = true;
      settle(0.08);
    },
    stop({ signOff = false } = {}) {
      if (!onAir) return;
      onAir = false;
      offAirAt = ctx.currentTime;
      settle(signOff || ambient ? 0.12 : 0.03);
      // Disconnecting: the station drops away. Cut short if the voice was interrupted.
      if (!dark && (signOff || ambient)) tune(signOff ? 0.7 : 0.4, [2100, 1200, 500], [620, 2300], 5);
      else if (!dark) glide(burst.gain, 0, 0.03); // A power cut keeps its crackle.
    },
    // dryGain falls as the outdoor horns take over, so the static falls with it.
    // active is ordinary gameplay with the power on; only then is there a bed between broadcasts.
    follow(dryGain, blackout, active = false) {
      if (blackout !== dark) {
        dark = blackout;
        const interrupted = onAir || ambient || ctx.currentTime - offAirAt < 0.3;
        if (blackout && interrupted) {
          near = 1; // The horns are dead, so the last crackle is heard close up.
          glide(presence.gain, 1, 0.002);
          playBurst(4, 0.004, 0.09, 0.025);
        }
        else if (!blackout && (active || onAir)) playBurst(2.6, 0.15, 0.45, 0.12);
      }
      if (ambient !== (active && !blackout)) {
        ambient = active && !blackout;
        settle(ambient ? 0.35 : 0.03);
        if (!ambient && !dark && !onAir) glide(burst.gain, 0, 0.03);
      }
      if (blackout || Math.abs(dryGain - near) < 0.01) return;
      near = dryGain;
      glide(presence.gain, dryGain * dryGain, 0.06);
    },
  };
}
