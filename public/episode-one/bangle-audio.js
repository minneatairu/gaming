// The jingle of thin silver bangles: each has its own note, and sounds only when it is struck.
const PARTIALS = [[1, 1, 16], [1.503, .5, 22], [2.31, .62, 27], [3.17, .3, 38], [4.42, .22, 52]];
const NOTES = [3150, 3420, 3710, 4080, 4390, 3060, 3330, 3830, 4010, 4520];

export function bangleRing(rate, note, random = Math.random) {
  const out = new Float32Array(Math.ceil(rate * .26));
  for (const [ratio, level, decay] of PARTIALS) {
    // A ring that is not quite round rings at two close pitches at once, which is what makes it shimmer.
    for (const split of [1, 1.004 + random() * .005]) {
      const step = 2 * Math.PI * note * ratio * split / rate, phase = random() * 6.28;
      if (note * ratio * split > rate * .45) continue;
      for (let i = 0; i < out.length; i++) out[i] += level * Math.sin(step * i + phase) * Math.exp(-decay * i / rate);
    }
  }
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    out[i] = (out[i] + (random() * 2 - 1) * .5 * Math.exp(-t * 900)) * (1 - Math.exp(-t * 5000)) * Math.min(1, (out.length - 1 - i) / (rate * .03));
    peak = Math.max(peak, Math.abs(out[i]));
  }
  for (let i = 0; i < out.length; i++) out[i] /= peak;
  return out;
}

export function createBangleAudio(getAudio, { random = Math.random } = {}) {
  let made, rings, last = [], latest = -1;
  // `knocks` are [ring, speed] pairs from this frame.
  return function play(knocks) {
    if (!knocks.length) return 0;
    const { context, output, enabled } = getAudio();
    if (!enabled || context?.state !== 'running' || !output) return 0;
    if (made !== context) { made = context; rings = []; last = []; latest = -1; }
    const now = context.currentTime;
    // One sharp shake strikes many at once; a few, a hair apart, already say so.
    if (now - latest < .03) return 0;
    let played = 0;
    for (const [ring, speed] of [...knocks].sort((a, b) => b[1] - a[1])) {
      if (played === 3) break;
      if (now - (last[ring] ?? -1) < .11) continue;
      last[ring] = latest = now;
      const buffer = rings[ring] ??= (() => {
        const samples = bangleRing(context.sampleRate, NOTES[ring % NOTES.length], random);
        const take = context.createBuffer(1, samples.length, context.sampleRate);
        take.getChannelData(0).set(samples);
        return take;
      })();
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = .985 + random() * .03;
      gain.gain.value = .075 * Math.min(1, speed / 2.2) ** 1.3 * (.7 + .3 * random());
      source.connect(gain).connect(output);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start(now + played * (.008 + random() * .014));
      played++;
    }
    return played;
  };
}
