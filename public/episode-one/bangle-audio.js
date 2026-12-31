// Thin metal bangles brushing together: a quiet, dry rustle of tiny taps. Glass is a few pure notes
// left ringing; worn metal is a crowd of uneven ones that stop at once against skin.
const TAKES = 10;

// One take is two to four touches, a few hundredths of a second apart.
export function bangleRing(rate, brightness = 1, random = Math.random) {
  const out = new Float32Array(Math.ceil(rate * .15));
  const touches = 2 + Math.floor(random() * 3);
  let from = 0;
  for (let touch = 0; touch < touches; touch++) {
    const start = Math.floor(from * rate), loud = touch ? .25 + random() * .45 : 1;
    const span = Math.min(out.length - start, Math.ceil(rate * .09));
    for (let mode = 0; mode < 16; mode++) {
      const pitch = (2100 + 5000 * ((mode + random()) / 16) ** 1.25) * brightness;
      if (pitch > rate * .45) continue;
      const step = 2 * Math.PI * pitch / rate, phase = random() * 6.28, fade = 60 + pitch * .016 + random() * 50;
      const level = loud * (.4 + .6 * random()) / (1 + (pitch / 3600) ** 2);
      for (let i = 0; i < span; i++) out[start + i] += level * Math.sin(step * i + phase) * Math.exp(-fade * i / rate);
    }
    // The scrape of one edge along another.
    let low = 0, lower = 0;
    for (let i = 0; i < span; i++) {
      const noise = random() * 2 - 1;
      low += (noise - low) * Math.min(1, 2 * Math.PI * 3400 / rate);
      lower += (low - lower) * Math.min(1, 2 * Math.PI * 1300 / rate);
      out[start + i] += loud * 1.5 * (low - lower) * Math.exp(-i / rate * 85);
    }
    from += .009 + random() * .021;
  }
  // Resting on skin takes the sparkle off the top.
  const dull = 1 - Math.exp(-2 * Math.PI * 6500 / rate);
  let peak = 0, once = 0, twice = 0;
  for (let i = 0; i < out.length; i++) {
    once += (out[i] - once) * dull;
    twice += (once - twice) * dull;
    out[i] = twice;
    out[i] *= (1 - Math.exp(-i / rate * 2200)) * Math.min(1, (out.length - 1 - i) / (rate * .03));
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
    // One sharp shake strikes many at once; a couple, a hair apart, already say so.
    if (now - latest < .07) return 0;
    let played = 0;
    for (const [ring, speed] of [...knocks].sort((a, b) => b[1] - a[1])) {
      if (played === 2) break;
      if (now - (last[ring] ?? -1) < .17) continue;
      last[ring] = latest = now;
      const buffer = rings[ring] ??= (() => {
        const samples = bangleRing(context.sampleRate, (.86 + .28 * ((ring * 7) % TAKES) / TAKES), random);
        const take = context.createBuffer(1, samples.length, context.sampleRate);
        take.getChannelData(0).set(samples);
        return take;
      })();
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = .93 + random() * .14;
      gain.gain.value = .042 * Math.min(1, speed / 2.2) ** 1.1 * (.7 + .3 * random());
      source.connect(gain).connect(output);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start(now + played * (.012 + random() * .02));
      played++;
    }
    return played;
  };
}
