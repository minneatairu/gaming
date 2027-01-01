// "Go Venus!" The crowd at home calls it from back in the mist while she dances: a few of them first, then everyone.
// The recording keeps its own pace, which is not the dance's. Both layers are of one length and start together.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Seconds from one round of six calls to the next. The files run on a little past it, so that the join is never heard. */
export const ROUND = 8.616;
const FROM = 0.25, LOUD = 0.38;

/** How much of each layer is heard, by how much of the crowd has come. */
export function chantMix(share, calling = true) {
  if (!calling) return { few: 0, all: 0 };
  const all = clamp((share - 0.15) / 0.85, 0, 1);
  return { few: clamp(share * 5, 0, 1) * (1 - all) * 0.45, all };
}

export function createChant(getAudio) {
  let files = null, buffers = null, playing = null;
  function load() {
    files ??= Promise.all(['/episode-one/home-chant-few.mp3', '/episode-one/home-chant.mp3'].map(async url => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return response.arrayBuffer();
    })).catch(error => { console.error('The chant failed to load', error); return null; });
  }
  function decode(context) {
    if (!buffers) {
      buffers = {};
      files.then(async data => {
        if (!data) return;
        buffers.layers = await Promise.all(data.map(file => context.decodeAudioData(file)));
      }).catch(error => console.error('The chant failed to decode', error));
    }
    return buffers.layers;
  }
  function stop(seconds = 0.3) {
    if (!playing) return;
    const { context, layers } = playing, now = context.currentTime;
    for (const { source, gain } of layers) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, seconds / 4);
      source.onended = () => gain.disconnect();
      source.stop(now + seconds);
    }
    playing = null;
  }
  return {
    load, stop,
    get playing() { return Boolean(playing); },
    /** `share` is how much of the crowd has come, and `calling` whether they still have someone to call to. */
    update(share, calling) {
      if (!share && !playing) return;
      const { context, output, level, enabled } = getAudio();
      if (!enabled || !context || !output || context.state !== 'running') { stop(); return; }
      if (playing && playing.output !== output) stop();
      const now = context.currentTime, mix = chantMix(share, calling);
      if (!playing) {
        if (!calling) return;
        load();
        const ready = decode(context);
        if (!ready) return;
        playing = { context, output, quiet: null, layers: ready.map(buffer => {
          const source = context.createBufferSource(), gain = context.createGain();
          source.buffer = buffer;
          source.loop = true; source.loopStart = FROM; source.loopEnd = FROM + ROUND;
          gain.gain.value = 0;
          source.connect(gain).connect(output);
          source.start(now + 0.05, FROM);
          return { source, gain };
        }) };
      }
      [mix.few, mix.all].forEach((heard, n) => {
        const { gain } = playing.layers[n].gain;
        gain.cancelScheduledValues(now);
        gain.setTargetAtTime(heard * LOUD * level, now, calling ? 0.5 : 0.9);
        gain.setTargetAtTime(0, now + 0.7, 0.15); // Should the game stop before the next update, so do they.
      });
      if (calling) playing.quiet = null;
      else if (now - (playing.quiet ??= now) > 5) stop();
    },
  };
}
