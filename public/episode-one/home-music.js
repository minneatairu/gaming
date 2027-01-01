// What they dance to at home: a tune of its own in the manner of a Lagos street dance. Log drum, claps, shakers and
// congas, a marimba that carries the tune and a whistle that answers it. It always plays where the dance has got to.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Beats before the tune comes round again. The file starts a little before it and runs on a little past it, so the join is never heard. */
export const BEATS = 32;
const FROM = 0.1, LATE = 0.12, FADE = 0.05;

/** How strongly it is heard from so many metres away. */
export const musicLevel = away => 1.15 / (1 + (away / 4.5) ** 2);
/** From afar the drums carry and the tune is only guessed at; it opens up as she comes near. In hertz. */
export const musicTone = away => 420 + 13500 * Math.exp(-((Math.max(0, away - 1) / 3.6) ** 2));

/** `tempo` is the dance's, in beats a minute. */
export function createMusic(getAudio, tempo) {
  const round = BEATS * 60 / tempo, wrap = seconds => ((seconds % round) + round) % round;
  let file = null, buffer = null, decoding = false, channel = null, playing = null;
  function load() {
    file ??= fetch('/episode-one/home-music.mp3').then(response => {
      if (!response.ok) throw new Error(`home-music.mp3: ${response.status}`);
      return response.arrayBuffer();
    }).catch(error => { console.error('The music failed to load', error); return null; });
  }
  function ready(context) {
    if (!buffer && !decoding) {
      decoding = true;
      load();
      file.then(async data => { if (data) buffer = await context.decodeAudioData(data); }).catch(error => console.error('The music failed to decode', error));
    }
    return buffer;
  }
  function silence(seconds = FADE) {
    if (!playing) return;
    const { context, source, gain } = playing, now = context.currentTime;
    gain.gain.cancelScheduledValues?.(now);
    gain.gain.setTargetAtTime(0, now, seconds / 4);
    source.onended = () => gain.disconnect();
    source.stop(now + seconds);
    playing = null;
  }
  function stop(seconds = 0.3) {
    silence(seconds);
    if (channel) { const { gain } = channel; channel = null; setTimeout(() => gain.disconnect(), seconds * 1000 + 100); }
  }
  function play(context, at) {
    silence();
    const source = context.createBufferSource(), gain = context.createGain(), now = context.currentTime;
    source.buffer = buffer;
    source.loop = true; source.loopStart = FROM; source.loopEnd = FROM + round;
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(1, now, FADE / 4);
    source.connect(gain).connect(channel.tone);
    source.start(now, FROM + at);
    playing = { context, source, gain, at, since: now, rate: 1 };
  }
  return {
    load, stop,
    get playing() { return Boolean(playing); },
    /** `beat` is where the dance has got to, `away` how many metres off it is and `side` where, from -1 on the left to 1. */
    update(beat, away, side = 0) {
      const { context, output, level, enabled } = getAudio();
      if (!enabled || !context || !output || context.state !== 'running') { stop(); return; }
      if (channel && channel.output !== output) stop();
      if (!ready(context)) return;
      const now = context.currentTime;
      if (!channel) {
        const tone = context.createBiquadFilter(), gain = context.createGain(), pan = context.createStereoPanner?.() ?? context.createGain();
        tone.type = 'lowpass'; tone.Q.value = 0.5; tone.frequency.value = musicTone(away);
        gain.gain.value = 0;
        tone.connect(gain).connect(pan).connect(output);
        channel = { tone, gain, pan, output };
      }
      // A little ahead or behind, it is led back unnoticed. Further out, as after a pause, it is set down again on the beat.
      const wanted = wrap(beat * 60 / tempo);
      const off = playing ? wrap(wanted - playing.at - (now - playing.since) * playing.rate + round / 2) - round / 2 : Infinity;
      if (Math.abs(off) > LATE) play(context, wanted);
      else {
        const rate = Math.abs(off) < 0.015 ? 1 : 1 + clamp(off * 0.15, -0.006, 0.006);
        if (rate !== playing.rate) {
          playing.at = wrap(playing.at + (now - playing.since) * playing.rate);
          playing.since = now; playing.rate = rate;
          playing.source.playbackRate.setValueAtTime(rate, now);
        }
      }
      const { gain } = channel.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(level * musicLevel(away), now, 0.15);
      gain.setTargetAtTime(0, now + 0.7, 0.15); // Should the game stop before the next update, so does it.
      channel.tone.frequency.setTargetAtTime(musicTone(away), now, 0.2);
      channel.pan.pan?.setTargetAtTime(side, now, 0.1);
    },
  };
}
