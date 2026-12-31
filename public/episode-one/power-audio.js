// The sounds of the supply failing, all made here: a straining hum, the transformer's bang with
// its spatter of sparks, and the clunk of each stretch of street switching over.
const TAU = Math.PI * 2;
export function powerSamples(kind, rate, random = Math.random) {
  const seconds = { strain: 2.2, bang: 2.1, clunk: .26 }[kind], out = new Float32Array(Math.ceil(rate * seconds));
  let low = 0, slow = 0, spit = 0, phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, noise = random() * 2 - 1;
    low += .22 * (noise - low); slow += .02 * (noise - slow);
    if (kind === 'strain') {
      // Mains hum an octave up, sinking and growing rougher as the voltage goes.
      phase += TAU * (100 - 9 * t / seconds) / rate;
      const rough = t / seconds, hum = Math.sin(phase) + .5 * Math.sin(phase * 2) + (.2 + .5 * rough) * Math.sin(phase * 3) + .35 * rough * Math.sin(phase * 7);
      out[i] = hum * Math.min(1, t / .5) * (.35 + .65 * rough) + (noise - low) * .16 * rough * (Math.sin(phase * 2) > .75 ? 1 : 0);
    } else if (kind === 'bang') {
      if (random() < 46 * Math.exp(-t * 2.4) / rate) spit = .3 + random() * .7;
      spit *= 1 - 520 / rate;
      phase += TAU * (44 + 70 * Math.exp(-t * 18)) / rate;
      out[i] = (noise * .9 * Math.exp(-t * 60) + low * 1.9 * Math.exp(-t * 11) + Math.sin(phase) * 1.1 * Math.exp(-t * 7) + slow * 3.2 * Math.exp(-t * 3.6)
        + (noise - low) * spit * .5 * Math.min(1, t * 12)) * Math.min(1, t * 900);
    } else {
      out[i] = low * 1.6 * Math.exp(-t * 95) + Math.sin(TAU * 78 * t) * .8 * Math.exp(-t * 30) + Math.sin(TAU * 410 * t) * .25 * Math.exp(-t * 60);
    }
  }
  let peak = 0;
  for (const value of out) peak = Math.max(peak, Math.abs(value));
  for (let i = 0; i < out.length; i++) out[i] *= Math.min(1, (out.length - 1 - i) / (rate * .05)) / peak;
  return out;
}

const LEVEL = { strain: .07, bang: .62, clunk: .2 };
export function createPowerSounds(track = node => node) {
  let made, buffers;
  const bufferFor = (context, kind) => {
    if (made !== context) { made = context; buffers = {}; }
    if (buffers[kind]) return buffers[kind];
    const samples = powerSamples(kind, context.sampleRate), buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    return buffers[kind] = buffer;
  };
  return {
    play(context, output, { kind, distance = 0, pan = 0 }) {
      if (kind === 'clunk' && distance > 60) return;
      // The bang is made ready while the hum strains.
      if (kind === 'strain') bufferFor(context, 'bang');
      const source = track(context.createBufferSource()), air = context.createBiquadFilter(), gain = context.createGain(), side = context.createStereoPanner();
      source.buffer = bufferFor(context, kind);
      air.type = 'lowpass';
      air.frequency.value = 9500 / (1 + distance / 16);
      gain.gain.value = LEVEL[kind] / (1 + distance / 18);
      side.pan.value = Math.max(-.7, Math.min(.7, pan));
      source.connect(air).connect(gain).connect(side).connect(output);
      source.onended = () => [source, air, gain, side].forEach(node => node.disconnect());
      source.start();
    },
  };
}
