// Short, non-musical accents routed through the existing scene effects output.
// No timeline is queued here: the visible typography requests each cue on its reveal frame.
const CUES = Object.freeze({
  opening: { kind: 'impact', peak: .065, duration: .4, from: 110, to: 48 },
  repatriation: { kind: 'sweep', peak: .014, duration: .34 },
  venus: { kind: 'impact', peak: .04, duration: .26, from: 150, to: 70 },
  sisterhood: { kind: 'metal', peak: .03, duration: .28 },
  ambition: { kind: 'impact', peak: .055, duration: .32, from: 125, to: 55 },
  bronze: { kind: 'metal', peak: .04, duration: .36 },
  decision: { kind: 'sweep', peak: .011, duration: .26 },
  mission: { kind: 'sweep', peak: .012, duration: .32 },
  funding: { kind: 'impact', peak: .13, duration: .58, from: 105, to: 34 },
  beneficiaries: { kind: 'metal', peak: .018, duration: .24 },
});

export function createCinematicTextAudio(getAudio) {
  const active = new Map();
  function stop(owner) {
    for (const [source, voice] of active) {
      if (owner && voice.owner !== owner) continue;
      try { source.stop(); } catch {}
      voice.cleanup();
    }
  }
  function play(cue, owner = 'intro') {
    if (!Object.hasOwn(CUES, cue)) return false;
    const preset = CUES[cue];
    const audio = getAudio();
    const { context: ctx, output, enabled, track = node => node } = audio || {};
    if (!enabled || !output || ctx?.state !== 'running') return false;
    stop(); // One restrained accent at a time; ambience uses its own existing bus.
    const now = ctx.currentTime;
    function layer(from, to, duration, peak, type = 'sine') {
      const source = track(ctx.createOscillator());
      const gain = ctx.createGain();
      source.type = type;
      source.frequency.setValueAtTime(from, now);
      source.frequency.exponentialRampToValueAtTime(to, now + duration);
      gain.gain.setValueAtTime(.00001, now);
      gain.gain.linearRampToValueAtTime(peak, now + .008);
      gain.gain.exponentialRampToValueAtTime(.00001, now + duration);
      gain.gain.setValueAtTime(0, now + duration + .005);
      source.connect(gain).connect(output);
      const cleanup = () => {
        if (!active.delete(source)) return;
        source.disconnect(); gain.disconnect();
      };
      active.set(source, { owner, cleanup });
      source.onended = cleanup;
      source.start(now);
      source.stop(now + duration + .01);
    }
    try {
      const { kind, peak, duration } = preset;
      if (kind === 'impact') {
        layer(preset.from, preset.to, duration, peak);
        // Quiet upper body makes the low impact perceptible on small speakers.
        layer(preset.from * 1.8, preset.to * 2.2, duration * .45, peak * .22, 'triangle');
      } else if (kind === 'metal') {
        // Simultaneous, inharmonic partials form a damped metal strike, not a chime melody.
        layer(670, 655, duration, peak);
        layer(1130, 1105, duration * .65, peak * .44);
        layer(155, 125, .16, peak * .2, 'triangle');
      } else {
        layer(180, 265, duration, peak);
      }
      return true;
    } catch {
      stop(owner);
      return false; // Audio support never blocks the cinematic.
    }
  }
  return { play, stop };
}
