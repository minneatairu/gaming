// The last ten seconds: a wall clock's tick and tock. A tooth of the escape wheel lets go, strikes
// the pallet and drops onto the next, so each beat is three tiny knocks of steel ringing a wooden case.
const STEEL = [[2140, .30, 210], [3370, .34, 260], [4910, .22, 340], [7260, .12, 470]];
const CASE = [[172, .62, 34], [318, .50, 46], [547, .34, 66], [905, .24, 96]];
const KNOCKS = { tick: [[0, .34], [.0065, 1], [.0175, .42]], tock: [[0, .26], [.0085, .9], [.0225, .5]] };
const WALLS = [[.0113, .16], [.0191, -.12], [.0307, .09], [.0463, -.06]];
export const BEAT = .5;

// One beat as samples. `side` is 'tick' or 'tock'; no two beats of a real clock match, so `random` varies each.
export function clockBeat(rate, side, random = Math.random) {
  const out = new Float32Array(Math.ceil(rate * .34)), pitch = side === 'tick' ? 1 : .86;
  const ring = (at, level, modes, tune, softness) => {
    for (const [frequency, amount, decay] of modes) {
      const f = frequency * tune * (1 + (random() - .5) * .012), a = amount * level * (.88 + random() * .24);
      const first = Math.ceil(at * rate), last = Math.min(out.length, first + Math.ceil(rate * 7 / decay));
      for (let i = first; i < last; i++) {
        const t = i / rate - at;
        out[i] += a * Math.sin(2 * Math.PI * f * t) * Math.exp(-decay * t) * (1 - Math.exp(-softness * t));
      }
    }
  };
  for (const [at, level] of KNOCKS[side]) {
    ring(at, level * .5, STEEL, pitch, 9000);
    ring(at, level * .42, CASE, side === 'tick' ? 1 : .9, 1600);
    // The scrape of tooth on pallet.
    const first = Math.ceil(at * rate);
    for (let i = 0, low = 0; i < rate * .009; i++) {
      const noise = random() * 2 - 1;
      low += .45 * (noise - low);
      out[first + i] += (noise - low) * level * .34 * Math.exp(-i / rate * 620);
    }
  }
  // The nearest walls answer, a little duller each time.
  const dry = out.slice();
  for (const [delay, level] of WALLS) {
    const by = Math.round(delay * rate);
    for (let i = by, low = 0; i < out.length; i++) out[i] += (low += .3 * (dry[i - by] - low)) * level * 1.8;
  }
  let peak = 0;
  for (const value of out) peak = Math.max(peak, Math.abs(value));
  const fade = rate * .03;
  for (let i = 0; i < out.length; i++) out[i] *= Math.min(1, (out.length - 1 - i) / fade) / peak;
  return out;
}

// Quiet at ten, pressing by one.
export const clockLevel = second => .26 + .3 * Math.max(0, Math.min(1, (10 - second) / 9)) ** 1.4;

export function createClockAudio(track = node => node) {
  let beats, made;
  return {
    // Call once as each second begins: a tick now, and the tock halfway to the next.
    play(context, output, second) {
      if (made !== context) { made = context; beats = { tick: [], tock: [] }; }
      ['tick', 'tock'].forEach((side, i) => {
        // Three takes of each, made as they are first needed so no single frame pays for them all.
        const buffer = beats[side][second % 3] ??= (() => {
          const samples = clockBeat(context.sampleRate, side);
          const take = context.createBuffer(1, samples.length, context.sampleRate);
          take.getChannelData(0).set(samples);
          return take;
        })();
        const source = track(context.createBufferSource()), gain = context.createGain();
        source.buffer = buffer;
        gain.gain.value = clockLevel(second - i * BEAT) * (i ? .82 : 1);
        source.connect(gain).connect(output);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        source.start(context.currentTime + i * BEAT);
      });
    },
  };
}
