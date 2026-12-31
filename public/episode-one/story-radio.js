// The street's big moments (the NEPA crowd, the CUPIDs' ring song) heard the way
// Restitution FM is: far off, through a worn speaker, with static around them.
//
//   input -> old speaker ─┐
//         -> plain -------┴-> level -> air -> direct --------> output
//   looped hiss + crackle -> static ──┘    -> street echoes -> output
//
// Close, physical sounds (footsteps, pickups, growls) stay outside it, so the
// contrast tells the player what is near. The noise loops exist only while a
// channel is on air, and nothing here runs per frame.
import { fillCrackle, fillHiss } from './radio-tone.js?v=story-radio-v1';

const HISS_SECONDS = 2.9;
const CRACKLE_SECONDS = 4.3;
const TAIL_SECONDS = 0.9;
// Unequal gaps on alternating sides: reflections off the buildings along the street.
const ECHOES = [[0.067, -0.8, 0.5], [0.109, 0.8, 0.44], [0.191, -0.55, 0.3], [0.283, 0.6, 0.2]];

const CHANNELS = {
  // distance: 0 close, 1 at the far end of the street.
  nepa: { distance: 0.5, level: 0.54, hiss: 0.017, crackle: 0.095 },
  cupids: { distance: 0.35, level: 0.64, hiss: 0.017, crackle: 0.095 },
};

function speakerCurve() {
  const values = new Float32Array(513);
  for (let i = 0; i < values.length; i++) values[i] = Math.tanh((i / 256 - 1) * 4) / 4;
  return values;
}

export function createStoryRadio(getAudio, { random = Math.random } = {}) {
  let graph = null;

  function build(ctx, output) {
    const gain = value => { const node = ctx.createGain(); node.gain.value = value; return node; };
    const filter = (type, frequency, Q = 0.7, boost = 0) => {
      const node = ctx.createBiquadFilter();
      node.type = type; node.frequency.value = frequency; node.Q.value = Q; node.gain.value = boost;
      return node;
    };
    const chain = (...nodes) => nodes.reduce((from, to) => { from.connect(to); return to; });
    const glide = (param, value, seconds, at = ctx.currentTime) => param.setTargetAtTime(value, at, seconds);
    let buffers = null, worn = null;

    function noiseBuffers() {
      if (buffers) return buffers;
      const rate = ctx.sampleRate;
      const hiss = ctx.createBuffer(1, Math.ceil(HISS_SECONDS * rate), rate);
      const crackle = ctx.createBuffer(1, Math.ceil(CRACKLE_SECONDS * rate), rate);
      const hissEnd = fillHiss(hiss.getChannelData(0), random) / rate;
      fillCrackle(crackle.getChannelData(0), rate, random);
      return (buffers = { hiss, crackle, hissEnd });
    }

    function createChannel({ distance, level, hiss, crackle }) {
      const input = gain(1), plain = gain(worn ? 0 : 1), aged = gain(worn ? 1 : 0), loudness = gain(level);
      const speaker = ctx.createWaveShaper();
      speaker.curve = speakerCurve();
      chain(input, plain, loudness);
      chain(input, filter('highpass', 380), filter('peaking', 1400, 0.9, 5), filter('lowpass', 3000), speaker, aged, loudness);

      // Distance takes the top end and the bottom weight, and leaves more echo than source.
      const air = filter('lowpass', 5200 - 3300 * distance, 0.5);
      const thin = filter('highpass', 60 + 160 * distance, 0.5);
      chain(loudness, thin, air, gain(1 - 0.55 * distance), output);
      const street = gain(0.3 + 0.55 * distance);
      chain(air, filter('lowpass', 1700, 0.5), street);
      for (const [seconds, side, amount] of ECHOES) {
        const delay = ctx.createDelay(1);
        delay.delayTime.value = seconds;
        const pan = ctx.createStereoPanner?.();
        const tap = chain(street, delay, gain(amount));
        if (pan) { pan.pan.value = side; chain(tap, pan, output); }
        else tap.connect(output);
      }

      const noise = gain(0), hissGain = gain(hiss), crackleGain = gain(crackle);
      chain(hissGain, filter('bandpass', 1700, 0.5), noise, air);
      crackleGain.connect(noise);

      let loops = null, offAir = 0, silence = 0;
      function endLoops() {
        clearTimeout(silence);
        for (const node of loops ?? []) { try { node.stop(); } catch {} node.disconnect(); }
        loops = null;
      }
      function sign(on) {
        const now = ctx.currentTime;
        noise.gain.cancelScheduledValues(now);
        // The dial finds the signal, or loses it: a swell of static either side of the sound.
        glide(noise.gain, on ? 3 : 2.4, 0.025);
        glide(noise.gain, on ? 1 : 0, on ? 0.12 : 0.1, now + (on ? 0.28 : 0.2));
      }
      return {
        input,
        // seconds: how long the sound lasts. Infinity stays on air until stop().
        start(seconds = Infinity, boost = 1) {
          clearTimeout(offAir);
          clearTimeout(silence);
          glide(loudness.gain, level * boost, 0.005);
          if (worn) {
            if (!loops) {
              const { hiss: hissBuffer, crackle: crackleBuffer, hissEnd } = noiseBuffers();
              loops = [[hissBuffer, hissGain, hissEnd], [crackleBuffer, crackleGain, crackleBuffer.duration]].map(([buffer, target, end]) => {
                const node = ctx.createBufferSource();
                node.buffer = buffer; node.loop = true; node.loopEnd = end;
                node.connect(target);
                node.start(0, random() * end);
                return node;
              });
            }
            sign(true);
          }
          offAir = Number.isFinite(seconds) ? setTimeout(() => this.stop(), seconds * 1000) : 0;
        },
        stop() {
          clearTimeout(offAir);
          if (!loops || offAir === null) return;
          offAir = null;
          sign(false);
          silence = setTimeout(endLoops, TAIL_SECONDS * 1000);
        },
        setWorn() {
          glide(plain.gain, worn ? 0 : 1, 0.02);
          glide(aged.gain, worn ? 1 : 0, 0.02);
          if (!worn) { clearTimeout(offAir); endLoops(); }
        },
        dispose() { clearTimeout(offAir); endLoops(); input.disconnect(); },
      };
    }

    const channels = {};
    return {
      ctx, output,
      channel: name => (channels[name] ??= createChannel(CHANNELS[name])),
      setWorn(value) {
        if (value === worn) return;
        worn = value;
        for (const channel of Object.values(channels)) channel.setWorn();
      },
      dispose() { for (const channel of Object.values(channels)) channel.dispose(); },
    };
  }

  function current() {
    const { context, output, oldRadio = true } = getAudio?.() ?? {};
    if (!context || !output) return null;
    // Scene audio is cut by replacing the output, so follow it with a fresh graph.
    if (graph?.ctx !== context || graph.output !== output) {
      graph?.dispose();
      graph = build(context, output);
    }
    graph.setWorn(Boolean(oldRadio));
    return graph;
  }

  return {
    input: name => current()?.channel(name).input ?? null,
    start: (name, seconds, boost) => current()?.channel(name).start(seconds, boost),
    // Never builds a graph just to silence it.
    stop: name => graph?.channel(name).stop(),
    shutdown() { graph?.dispose(); graph = null; },
  };
}
