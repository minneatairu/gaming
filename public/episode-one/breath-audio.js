// Venus's breathing. It follows how hard she has been working, and one set of lungs
// means one breath at a time: a jump or landing cuts across the running rhythm.
//
//   looped noise -> mouth and throat resonances -> breath envelope -> level -> output
//
// The noise is made once, the nodes are reused, and the loop stops once she is calm.

// Short recordings can replace or join these breaths later: list their URLs here.
// Each cue plays a different take from last time, with slight pitch changes.
export const EFFORT_CLIPS = { jump: [], flip: [], climb: [], land: [], hardLand: [], sit: [] };

const LOOP_SECONDS = 2.9;
const REST_STOP_MS = 2500;
const LOUDNESS = 1.8;
const AUDIBLE_EFFORT = 0.1; // Below this she breathes too softly to hear over the street.
// Resonances in Hz: [throat, mouth, front of mouth, air], then how strongly each one sounds.
const SHAPES = {
  in: { tones: [620, 1750, 3300, 5200], mix: [0.25, 0.8, 0.75, 0.32], glide: 1.14 },
  out: { tones: [820, 1380, 2750, 4300], mix: [1, 0.75, 0.32, 0.12], glide: 0.82 },
};
const WIDTHS = [2.2, 2.6, 2.8, 1.6];
const clamp01 = value => Math.max(0, Math.min(1, value));

export function fillBreath(data, sampleRate, random = Math.random) {
  let slow = 0, flutter = 0;
  for (let i = 0; i < data.length; i++) {
    const white = random() * 2 - 1;
    slow = slow * 0.72 + white * 0.28;
    // Air tumbling past the throat is uneven, not a steady hiss.
    if (i % 64 === 0) flutter = flutter * 0.9 + (random() * 2 - 1) * 0.1;
    data[i] = (white * 0.45 + slow * 0.9) * (1 + flutter * 1.6);
  }
  const fade = Math.min(data.length >> 2, Math.floor(sampleRate * 0.04));
  for (let i = 0; i < fade; i++) {
    const t = i / fade, tail = data.length - fade + i;
    data[tail] = data[tail] * Math.sqrt(1 - t) + data[i] * Math.sqrt(t);
  }
  data.copyWithin(0, fade);
  return data.length - fade;
}

// How hard she is working, 0 to 1. Builds over a sprint and drains more slowly.
export function nextEffort(effort, { running = false, moving = false, climbing = false, delta = 0 }) {
  const target = climbing ? 0.8 : running && moving ? 1 : moving ? 0.07 : 0;
  const seconds = target > effort ? 8 : 6.5;
  return clamp01(effort + (target - effort) * (1 - Math.exp(-delta / seconds)));
}

export function createBreathAudio(getAudio, { clips = EFFORT_CLIPS, random = Math.random, load = globalThis.fetch?.bind(globalThis) } = {}) {
  let effort = 0, wait = 0, inhale = true, held = false, sinceCue = Infinity;
  let voice = null, stopTimer = 0;
  const takes = new Map(), lastTake = new Map();

  function build(ctx) {
    const buffer = ctx.createBuffer(1, Math.ceil(LOOP_SECONDS * ctx.sampleRate), ctx.sampleRate);
    const loopEnd = fillBreath(buffer.getChannelData(0), ctx.sampleRate, random) / ctx.sampleRate;
    const input = ctx.createGain(), envelope = ctx.createGain(), level = ctx.createGain();
    envelope.gain.value = 0;
    const bands = WIDTHS.map(width => {
      const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      filter.type = 'bandpass';
      filter.Q.value = width;
      input.connect(filter); filter.connect(gain); gain.connect(envelope);
      return { filter, gain };
    });
    envelope.connect(level);
    return { ctx, buffer, loopEnd, input, envelope, level, bands, source: null, output: null };
  }

  function ready() {
    const { context: ctx, output, enabled, level = 1 } = getAudio();
    if (!enabled || level <= 0 || ctx?.state !== 'running' || !output) return null;
    if (voice?.ctx !== ctx) voice = build(ctx);
    if (voice.output !== output) {
      voice.level.disconnect();
      voice.level.connect(output);
      voice.output = output;
    }
    voice.volume = level;
    voice.level.gain.value = level * LOUDNESS;
    return voice;
  }

  function run() {
    clearTimeout(stopTimer);
    stopTimer = setTimeout(() => {
      voice?.source?.stop();
      voice?.source?.disconnect();
      if (voice) voice.source = null;
    }, REST_STOP_MS);
    if (voice.source) return;
    const source = voice.source = voice.ctx.createBufferSource();
    source.buffer = voice.buffer;
    source.loop = true;
    source.loopEnd = voice.loopEnd;
    source.connect(voice.input);
    source.start(0, random() * voice.loopEnd);
  }

  // One breath. open is how wide her mouth is: closed and soft, or panting.
  function breathe(kind, seconds, loudness, open = 0.5, sharp = false) {
    if (!ready()) return false;
    run();
    const { ctx, envelope, bands } = voice, shape = SHAPES[kind], now = ctx.currentTime;
    const natural = 0.94 + random() * 0.12;
    bands.forEach(({ filter, gain }, i) => {
      const tone = shape.tones[i] * natural * (0.92 + open * 0.12);
      filter.frequency.cancelScheduledValues(now);
      filter.frequency.setTargetAtTime(tone, now, 0.012);
      filter.frequency.setTargetAtTime(tone * shape.glide, now + seconds * 0.25, seconds * 0.35);
      gain.gain.cancelScheduledValues(now);
      // A more open mouth brings out the throat; a closed one leaves mostly air.
      // Neighbouring bands are flipped so they add up between their peaks instead of cancelling.
      gain.gain.setTargetAtTime((i % 2 ? -1 : 1) * shape.mix[i] * (i < 2 ? 0.45 + open * 0.75 : 1), now, 0.015);
    });
    const peak = loudness * (0.85 + random() * 0.3), param = envelope.gain;
    param.cancelScheduledValues(now);
    if (kind === 'in') {
      // Air is drawn in faster and faster, then stops.
      param.setTargetAtTime(peak * 0.45, now, seconds * 0.16);
      param.setTargetAtTime(peak, now + seconds * 0.3, seconds * 0.2);
      param.setTargetAtTime(0, now + seconds * 0.86, 0.022);
    } else {
      param.setTargetAtTime(peak, now, sharp ? 0.008 : 0.03 + seconds * 0.05);
      param.setTargetAtTime(peak * 0.35, now + seconds * 0.22, seconds * 0.22);
      param.setTargetAtTime(0, now + seconds * 0.75, seconds * 0.11);
    }
    return true;
  }

  function playClip(cue) {
    const urls = clips[cue] ?? [];
    if (!urls.length || !ready()) return false;
    const { ctx, output } = voice;
    const loaded = urls.map(url => {
      if (!takes.has(url)) {
        takes.set(url, null);
        load(url).then(response => { if (!response.ok) throw new Error(response.statusText); return response.arrayBuffer(); })
          .then(bytes => ctx.decodeAudioData(bytes)).then(buffer => takes.set(url, buffer))
          .catch(error => console.warn('Could not load effort sound', url, error));
      }
      return takes.get(url);
    }).filter(Boolean);
    const fresh = loaded.filter(buffer => buffer !== lastTake.get(cue));
    const buffer = (fresh.length ? fresh : loaded)[Math.floor(random() * (fresh.length || loaded.length))];
    if (!buffer) return false;
    lastTake.set(cue, buffer);
    const now = ctx.currentTime, source = ctx.createBufferSource();
    voice.envelope.gain.cancelScheduledValues(now);
    voice.envelope.gain.setTargetAtTime(0, now, 0.02);
    source.buffer = buffer;
    source.playbackRate.value = 0.96 + random() * 0.08;
    const gain = ctx.createGain();
    gain.gain.value = voice.volume; // Recordings are already levelled, so they skip the breath boost.
    source.connect(gain);
    gain.connect(output);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start();
    return true;
  }

  // strength is 0 to 1, for example how hard she hit the ground.
  function cue(name, strength = 0.5) {
    if (sinceCue < (name === 'hardLand' ? 0.08 : 0.3)) return false;
    const tired = effort * 0.25;
    const played = playClip(name) || (
      name === 'jump' ? breathe('in', 0.17, 0.3 + tired, 0.6)
      : name === 'flip' ? breathe('out', 0.2, 0.34 + tired, 0.6, true)
      : name === 'climb' ? breathe('out', 0.34, 0.36 + tired, 0.45, true)
      : name === 'land' ? breathe('out', 0.24, 0.16 + strength * 0.3 + tired, 0.6, true)
      : name === 'hardLand' ? breathe('out', 0.46, 0.5 + strength * 0.25, 0.95, true)
      : name === 'sit' ? breathe('out', 1.05, 0.26 + tired, 0.7)
      : false);
    if (!played) return false;
    sinceCue = 0;
    // Her next breath is the opposite one, after this has run out.
    inhale = name !== 'jump';
    wait = name === 'sit' ? 1.5 : name === 'hardLand' ? 0.62 : 0.4;
    return true;
  }

  // Call once per gameplay frame, so pausing the game pauses her breathing.
  function update({ delta = 0, running = false, moving = false, airborne = false, climbing = false,
    jumped = false, flipped = false, landed = false, impact = 0, climbStep = false, sat = false }) {
    if (!(delta > 0)) return;
    sinceCue += delta;
    effort = nextEffort(effort, { running, moving, climbing, delta });
    if (jumped || flipped || climbStep) effort = clamp01(effort + (climbStep ? 0.03 : 0.05));
    // Hopping about should not sound like a loop, so light moves are sometimes silent.
    if (flipped) cue('flip');
    else if (jumped) { if (random() < 0.45 + effort * 0.4) cue('jump'); }
    else if (climbStep) { if (random() < 0.7) cue('climb'); }
    else if (landed && impact >= 9) cue('hardLand', clamp01((impact - 9) / 6));
    else if (landed && impact >= 4.5) { if (random() < 0.75) cue('land', clamp01((impact - 4.5) / 4.5)); }
    else if (sat) cue('sit');
    // She holds her breath in the air and lets it go on the way down.
    if (airborne) { held = true; return; }
    if (held) { held = false; wait = Math.max(wait, 0.12); }
    wait -= delta;
    if (wait > 0) return;
    if (effort < AUDIBLE_EFFORT) { wait = 0.3; inhale = true; return; }
    const pace = clamp01((effort - AUDIBLE_EFFORT) / (1 - AUDIBLE_EFFORT));
    const seconds = (inhale ? 1.25 - pace * 0.83 : 1.45 - pace * 0.95) * (0.93 + random() * 0.14);
    breathe(inhale ? 'in' : 'out', seconds, (inhale ? 0.05 : 0.06) + (inhale ? 0.2 : 0.27) * pace ** 1.2, 0.15 + pace * 0.75);
    // A short rest follows each breath out, and shrinks as she tires.
    wait = seconds + (inhale ? 0.05 : 0.9 * (1 - pace) ** 1.5 + 0.06);
    inhale = !inhale;
  }

  return { update, cue, get effort() { return effort; }, get running() { return Boolean(voice?.source); } };
}
