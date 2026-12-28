// Epic, sculpted cinematic accents routed through the existing scene effects output.
// Uses low-pass filtered brass/string swells, cast-bronze resonance, sub-drops, and
// soft filtered air transients — never raw arcade beeps or pitch-up blips.
// No timeline is queued here: the visible typography requests each cue on its reveal frame.
const CUES = Object.freeze({
  opening: {
    kind: 'braaam', peak: .115, duration: 1.45, subFrom: 73.42, subTo: 36.71,
    tones: [73.42, 110.0], filterStart: 180, filterPeak: 540, filterEnd: 120, air: .028,
  },
  repatriation: {
    kind: 'swell', peak: .075, duration: 1.35, subFrom: 73.42, subTo: 55.0,
    tones: [73.42, 110.0, 146.83], filterStart: 160, filterPeak: 460, filterEnd: 130, air: .026,
  },
  venus: {
    kind: 'bronze', peak: .085, duration: 1.25, subFrom: 82.41, subTo: 43.65,
    tones: [87.31, 130.81, 240.97], filterStart: 260, filterPeak: 780, filterEnd: 170, air: .02,
  },
  sisterhood: {
    kind: 'bronze', peak: .082, duration: 1.35, subFrom: 73.42, subTo: 55.0,
    tones: [110.0, 164.81, 303.6], filterStart: 300, filterPeak: 960, filterEnd: 210, air: .02,
  },
  ambition: {
    kind: 'braaam', peak: .105, duration: 1.4, subFrom: 98.0, subTo: 49.0,
    tones: [98.0, 146.83], filterStart: 160, filterPeak: 620, filterEnd: 135, air: .026,
  },
  bronze: {
    kind: 'bronze', peak: .092, duration: 1.5, subFrom: 73.42, subTo: 43.65,
    tones: [73.42, 110.0, 202.6], filterStart: 260, filterPeak: 880, filterEnd: 160, air: .022,
  },
  decision: {
    kind: 'swell', peak: .095, duration: 1.5, subFrom: 73.42, subTo: 36.71,
    tones: [73.42, 110.0, 164.81], filterStart: 150, filterPeak: 500, filterEnd: 115, air: .024,
  },
  mission: {
    kind: 'braaam', peak: .11, duration: 1.45, subFrom: 73.42, subTo: 36.71,
    tones: [73.42, 110.0, 146.83], filterStart: 220, filterPeak: 700, filterEnd: 160, air: .03,
  },
  funding: {
    kind: 'braaam', peak: .155, duration: 1.6, subFrom: 65.41, subTo: 32.7,
    tones: [65.41, 98.0, 130.81], filterStart: 200, filterPeak: 760, filterEnd: 120, air: .038,
  },
  beneficiaries: {
    kind: 'bronze', peak: .062, duration: .95, subFrom: 110.0, subTo: 73.42,
    tones: [146.83, 220.0, 405.25], filterStart: 320, filterPeak: 820, filterEnd: 220, air: .014,
  },
});

const noiseBuffers = new WeakMap();

function getWarmNoiseBuffer(ctx) {
  if (typeof ctx?.createBuffer !== 'function') return null;
  let cached = noiseBuffers.get(ctx);
  if (cached) return cached;
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(1, Math.floor(sampleRate * 1.6));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer?.getChannelData?.(0);
  if (data) {
    // Deterministic smoothed pink/brown noise for silky cinematic air without harsh digital hiss.
    let seed = 0x5f3759df;
    let smooth = 0;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      smooth = smooth * 0.86 + white * 0.14;
      data[i] = smooth * 2.2;
    }
  }
  noiseBuffers.set(ctx, buffer);
  return buffer;
}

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
    stop(); // One sculpted cinematic cue at a time; ambience uses its own existing bus.
    const now = ctx.currentTime;
    const { kind, peak, duration } = preset;

    // Shared filter + master envelope bus for the cue so all layers breathe together cinematically.
    const cueBus = ctx.createGain();
    cueBus.gain.setValueAtTime(.00001, now);
    const attack = kind === 'swell' ? .14 : kind === 'bronze' ? .035 : .045;
    cueBus.gain.linearRampToValueAtTime(1, now + attack);
    cueBus.gain.exponentialRampToValueAtTime(.00001, now + duration);
    cueBus.gain.setValueAtTime(0, now + duration + .02);

    const hasFilter = typeof ctx.createBiquadFilter === 'function';
    const toneFilter = hasFilter ? ctx.createBiquadFilter() : null;
    if (toneFilter) {
      toneFilter.type = 'lowpass';
      if (toneFilter.Q) toneFilter.Q.setValueAtTime(kind === 'braaam' ? 2.4 : kind === 'bronze' ? 1.8 : 1.1, now);
      toneFilter.frequency.setValueAtTime(preset.filterStart, now);
      toneFilter.frequency.exponentialRampToValueAtTime(preset.filterPeak, now + attack + .06);
      toneFilter.frequency.exponentialRampToValueAtTime(preset.filterEnd, now + duration);
      toneFilter.connect(cueBus);
    }
    cueBus.connect(output);

    const sharedNodes = toneFilter ? [toneFilter, cueBus] : [cueBus];
    let remainingVoices = 0;
    let sharedCleaned = false;
    const releaseShared = () => {
      if (sharedCleaned || remainingVoices > 0) return;
      sharedCleaned = true;
      for (const node of sharedNodes) {
        try { node.disconnect(); } catch {}
      }
    };

    function registerSource(source, nodes, stopAt) {
      remainingVoices += 1;
      const cleanup = () => {
        if (!active.delete(source)) return;
        for (const node of nodes) {
          try { node.disconnect(); } catch {}
        }
        remainingVoices -= 1;
        releaseShared();
      };
      active.set(source, { owner, cleanup });
      source.onended = cleanup;
      source.start(now);
      source.stop(stopAt);
    }

    function addOsc({ from, to = from, dur = duration, gainPeak, type = 'sine', attackSec = attack, dest = toneFilter || cueBus }) {
      const source = track(ctx.createOscillator());
      const gain = ctx.createGain();
      source.type = type;
      source.frequency.setValueAtTime(from, now);
      if (to !== from) source.frequency.exponentialRampToValueAtTime(to, now + dur);
      gain.gain.setValueAtTime(.00001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(attackSec, dur * .45));
      gain.gain.exponentialRampToValueAtTime(.00001, now + dur);
      gain.gain.setValueAtTime(0, now + dur + .01);
      source.connect(gain).connect(dest);
      registerSource(source, [source, gain], now + dur + .02);
    }

    function addAirWhoosh(airPeak, dur) {
      if (!airPeak || typeof ctx.createBufferSource !== 'function') return;
      const buffer = getWarmNoiseBuffer(ctx);
      if (!buffer) return;
      const source = track(ctx.createBufferSource());
      source.buffer = buffer;
      const gain = ctx.createGain();
      const airAttack = kind === 'swell' ? .18 : .03;
      gain.gain.setValueAtTime(.00001, now);
      gain.gain.linearRampToValueAtTime(airPeak, now + airAttack);
      gain.gain.exponentialRampToValueAtTime(.00001, now + dur);
      gain.gain.setValueAtTime(0, now + dur + .01);

      if (hasFilter) {
        const airFilter = ctx.createBiquadFilter();
        airFilter.type = 'bandpass';
        if (airFilter.Q) airFilter.Q.setValueAtTime(.85, now);
        airFilter.frequency.setValueAtTime(kind === 'swell' ? 540 : 420, now);
        airFilter.frequency.exponentialRampToValueAtTime(125, now + dur);
        source.connect(airFilter).connect(gain).connect(output);
        registerSource(source, [source, airFilter, gain], now + dur + .02);
      } else {
        source.connect(gain).connect(output);
        registerSource(source, [source, gain], now + dur + .02);
      }
    }

    try {
      // 1. Deep cinema sub anchor (bypasses tone filter so low-end weight stays pure and warm).
      addOsc({
        from: preset.subFrom,
        to: preset.subTo,
        dur: duration * .92,
        gainPeak: peak * (kind === 'braaam' ? .82 : kind === 'swell' ? .62 : .55),
        type: 'sine',
        attackSec: kind === 'swell' ? .12 : .018,
        dest: cueBus,
      });

      // 2. Sculpted harmonic body routed through the sweeping low-pass filter.
      if (kind === 'braaam') {
        // Detuned low brass / dark synth horns for unmistakable epic trailer weight.
        const root = preset.tones[0];
        const fifth = preset.tones[1];
        addOsc({ from: root * .995, to: root * .992, dur: duration, gainPeak: peak * .44, type: 'sawtooth', attackSec: .05 });
        addOsc({ from: root * 1.005, to: root * 1.002, dur: duration, gainPeak: peak * .44, type: 'sawtooth', attackSec: .05 });
        if (fifth) {
          addOsc({ from: fifth, to: fifth * .996, dur: duration * .88, gainPeak: peak * .28, type: 'triangle', attackSec: .07 });
        }
        if (preset.tones[2]) {
          addOsc({ from: preset.tones[2], to: preset.tones[2] * .995, dur: duration * .72, gainPeak: peak * .16, type: 'sawtooth', attackSec: .08 });
        }
      } else if (kind === 'bronze') {
        // Cast Benin Bronze temple-gong resonance: deep fundamental + fifth + soft inharmonic shimmer.
        const [fund, fifth, shimmer] = preset.tones;
        addOsc({ from: fund, to: fund * .996, dur: duration, gainPeak: peak * .52, type: 'triangle', attackSec: .025 });
        addOsc({ from: fifth * .997, to: fifth * .994, dur: duration * .9, gainPeak: peak * .34, type: 'sawtooth', attackSec: .04 });
        if (shimmer) {
          addOsc({ from: shimmer, to: shimmer * .992, dur: duration * .78, gainPeak: peak * .22, type: 'sine', attackSec: .02 });
        }
      } else {
        // Velvet cinema string/brass swell (replaces upward arcade sine sweep).
        const [root, fifth, octave] = preset.tones;
        addOsc({ from: root * .996, to: root * .994, dur: duration, gainPeak: peak * .44, type: 'sawtooth', attackSec: .15 });
        addOsc({ from: fifth * 1.004, to: fifth * 1.001, dur: duration * .94, gainPeak: peak * .36, type: 'sawtooth', attackSec: .18 });
        if (octave) {
          addOsc({ from: octave, to: octave * .997, dur: duration * .85, gainPeak: peak * .2, type: 'triangle', attackSec: .2 });
        }
      }

      // 3. Soft low-passed cinema air transient for room scale and atmospheric sheen.
      addAirWhoosh(preset.air, duration * .78);
      return true;
    } catch {
      stop(owner);
      releaseShared();
      return false; // Audio support never blocks the cinematic.
    }
  }
  return { play, stop };
}
