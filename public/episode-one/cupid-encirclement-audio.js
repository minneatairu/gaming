// Procedural Web Audio engine for CUPID "Ring Around the Rosie" encirclement.
// Synthesizes a lively looping music-box/marimba Ring Around the Rosie melody,
// excited formant-filtered Cupid giggles/cheers in stereo around Venus,
// a subtle eerie levitation shimmer, and a playful scatter squeal on escape.

const EIGHTH_STEP_SECONDS = 0.168;

// Full traditional "Ring Around the Rosie" in C Major (octave 5 music-box register).
// Each entry: [melodyHz (0 = rest), durationInEighths, bassHz (0 = none), accent]
export const RING_AROUND_THE_ROSIE_SCORE = [
  // "Ring a-round the ro-sie"
  [783.99, 2, 261.63, 1.0],  // G5 (C4 bass)
  [783.99, 1, 0, 0.85],      // G5
  [659.25, 2, 196.00, 0.95], // E5 (G3 bass)
  [880.00, 1, 0, 0.92],      // A5
  [783.99, 3, 261.63, 1.05], // G5 (C4 bass)
  [659.25, 3, 196.00, 0.90], // E5 (G3 bass)

  // "A pock-et full of po-sies"
  [783.99, 1, 0, 0.82],      // G5 pickup
  [783.99, 2, 261.63, 1.0],  // G5
  [783.99, 1, 0, 0.85],      // G5
  [659.25, 2, 196.00, 0.95], // E5
  [880.00, 1, 0, 0.92],      // A5
  [783.99, 3, 261.63, 1.05], // G5
  [659.25, 2, 196.00, 0.88], // E5

  // "Ash-es, ash-es"
  [783.99, 2, 261.63, 1.0],  // G5
  [659.25, 2, 0, 0.88],      // E5
  [783.99, 2, 196.00, 1.0],  // G5
  [659.25, 2, 0, 0.88],      // E5

  // "We all fall down!"
  [783.99, 1, 261.63, 0.95], // G5
  [783.99, 1, 0, 0.90],      // G5
  [880.00, 1, 0, 0.98],      // A5
  [783.99, 2, 196.00, 1.0],  // G5
  [659.25, 2, 0, 0.92],      // E5
  [523.25, 4, 261.63, 1.12], // C5 (C4 bass)
  [0, 2, 0, 0],              // joyful breath before looping
];

const CUPID_VOICES = [
  { pitchScale: 0.96, formantScale: 0.95, pan: -0.58 },
  { pitchScale: 1.06, formantScale: 1.02, pan: 0.54 },
  { pitchScale: 1.16, formantScale: 1.08, pan: -0.28 },
  { pitchScale: 1.24, formantScale: 1.14, pan: 0.34 },
];

export function createCupidEncirclementAudio(getAudio, { random = Math.random, onAir = () => {} } = {}) {
  const activeNodes = new Set();
  const noiseBuffers = new WeakMap();

  let busGain = null;
  let busCtx = null;
  let busOutput = null;

  let shimmerOscA = null;
  let shimmerOscB = null;
  let shimmerLfo = null;
  let shimmerLfoGain = null;
  let shimmerGain = null;

  let running = false;
  let scoreIndex = 0;
  let noteCountdown = 0;
  let cheerCountdown = 0;
  let voiceCursor = 0;
  let loopCount = 0;
  let soloBarkCountdown = 0;

  function getNoiseBuffer(ctx) {
    let buffer = noiseBuffers.get(ctx);
    if (!buffer) {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
      buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noiseBuffers.set(ctx, buffer);
    }
    return buffer;
  }

  function trackNode(node, cleanup) {
    activeNodes.add(node);
    const finish = () => {
      activeNodes.delete(node);
      try { node.disconnect(); } catch {}
      cleanup?.();
    };
    if ('onended' in node) node.onended = finish;
    return node;
  }

  function ensureBus(ctx, output) {
    if (busGain && busCtx === ctx && busOutput === output) return busGain;
    teardownBus();
    busCtx = ctx;
    busOutput = output;
    busGain = ctx.createGain();
    const now = ctx.currentTime;
    busGain.gain.setValueAtTime(0.0001, now);
    busGain.connect(output);
    return busGain;
  }

  function createPanner(ctx, pan, destination) {
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime);
      panner.connect(destination);
      return panner;
    }
    return destination;
  }

  function startShimmer(ctx, bus) {
    if (shimmerGain) return;
    const now = ctx.currentTime;
    shimmerGain = ctx.createGain();
    shimmerGain.gain.setValueAtTime(0.0001, now);
    shimmerGain.gain.exponentialRampToValueAtTime(0.022, now + 0.45);
    shimmerGain.connect(bus);

    // Subtle detuned crystalline fifth/major-seventh shimmer for Venus's levitation aura
    shimmerOscA = ctx.createOscillator();
    shimmerOscA.type = 'sine';
    shimmerOscA.frequency.setValueAtTime(523.25, now); // C5

    shimmerOscB = ctx.createOscillator();
    shimmerOscB.type = 'sine';
    shimmerOscB.frequency.setValueAtTime(786.5, now); // slightly shimmering G5

    shimmerLfo = ctx.createOscillator();
    shimmerLfo.type = 'sine';
    shimmerLfo.frequency.setValueAtTime(1.85, now);

    shimmerLfoGain = ctx.createGain();
    shimmerLfoGain.gain.setValueAtTime(0.007, now);
    shimmerLfo.connect(shimmerLfoGain).connect(shimmerGain.gain);

    shimmerOscA.connect(shimmerGain);
    shimmerOscB.connect(shimmerGain);
    shimmerOscA.start(now);
    shimmerOscB.start(now);
    shimmerLfo.start(now);
  }

  function stopShimmer(immediate = false) {
    if (!shimmerGain) return;
    const ctx = busCtx;
    const oscA = shimmerOscA;
    const oscB = shimmerOscB;
    const lfo = shimmerLfo;
    const lfoGain = shimmerLfoGain;
    const gain = shimmerGain;
    shimmerOscA = shimmerOscB = shimmerLfo = shimmerLfoGain = shimmerGain = null;

    if (ctx && !immediate) {
      const now = ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value || 0.01), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        oscA?.stop(now + 0.18);
        oscB?.stop(now + 0.18);
        lfo?.stop(now + 0.18);
        if (oscA) {
          oscA.onended = () => {
            try { oscA.disconnect(); oscB?.disconnect(); lfo?.disconnect(); lfoGain?.disconnect(); gain.disconnect(); } catch {}
          };
        }
        return;
      } catch {}
    }
    for (const node of [oscA, oscB, lfo]) {
      try { node?.stop(); } catch {}
      try { node?.disconnect(); } catch {}
    }
    try { lfoGain?.disconnect(); gain.disconnect(); } catch {}
  }

  function teardownBus() {
    stopShimmer(true);
    for (const node of activeNodes) {
      try { node.stop(); } catch {}
      try { node.disconnect(); } catch {}
    }
    activeNodes.clear();
    if (busGain) {
      try { busGain.disconnect(); } catch {}
    }
    busGain = null;
    busCtx = null;
    busOutput = null;
  }

  // Synthesize a single bouncy music-box / toy-marimba note for Ring Around the Rosie
  function playMelodyNote(ctx, bus, freq, durationSec, bassHz, accent) {
    const now = ctx.currentTime;
    const noteEnd = now + Math.max(0.14, durationSec * 1.15);

    if (freq > 0) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(4200, now);
      filter.connect(bus);

      // Warm toy-marimba fundamental
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(freq, now);
      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.072 * accent, now + 0.012);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, noteEnd);
      body.connect(bodyGain).connect(filter);
      trackNode(body, () => { try { bodyGain.disconnect(); filter.disconnect(); } catch {} });
      body.start(now);
      body.stop(noteEnd + 0.02);

      // Crystalline music-box bell overtone (2x harmonic, bright quick decay)
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq * 2, now);
      bellGain.gain.setValueAtTime(0.0001, now);
      bellGain.gain.exponentialRampToValueAtTime(0.024 * accent, now + 0.006);
      bellGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.16, durationSec * 0.72));
      bell.connect(bellGain).connect(bus);
      trackNode(bell, () => { try { bellGain.disconnect(); } catch {} });
      bell.start(now);
      bell.stop(now + Math.min(0.18, durationSec * 0.8));
    }

    // Gentle bouncing bass pluck on downbeats
    if (bassHz > 0) {
      const bass = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(bassHz, now);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.exponentialRampToValueAtTime(0.045, now + 0.016);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.26, durationSec * 0.95));
      bass.connect(bassGain).connect(bus);
      trackNode(bass, () => { try { bassGain.disconnect(); } catch {} });
      bass.start(now);
      bass.stop(now + 0.28);
    }
  }

  // Synthesize a single formant-filtered excited Cupid vocal syllable ("hee!", "whee!", "yip!")
  function playCupidSyllable(ctx, dest, {
    start,
    duration,
    f0Start,
    f0Peak,
    f0End,
    formant1Start,
    formant1End,
    formant2Start,
    formant2End,
    volume = 0.068,
    breath = 0.012,
    vibratoRate = 7.8,
  }) {
    const end = start + duration;
    const peakTime = start + duration * 0.34;

    // Harmonic glottal source (sawtooth + triangle warmth)
    const glottis = ctx.createOscillator();
    glottis.type = 'sawtooth';
    glottis.frequency.setValueAtTime(f0Start, start);
    glottis.frequency.exponentialRampToValueAtTime(f0Peak, peakTime);
    glottis.frequency.exponentialRampToValueAtTime(f0End, end);

    const warmth = ctx.createOscillator();
    warmth.type = 'triangle';
    warmth.frequency.setValueAtTime(f0Start, start);
    warmth.frequency.exponentialRampToValueAtTime(f0Peak, peakTime);
    warmth.frequency.exponentialRampToValueAtTime(f0End, end);

    // Subtle vocal vibrato
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.type = 'sine';
    vib.frequency.setValueAtTime(vibratoRate, start);
    vibGain.gain.setValueAtTime(f0Start * 0.022, start);
    vib.connect(vibGain);
    vibGain.connect(glottis.frequency);
    vibGain.connect(warmth.frequency);

    // Two parallel high cherub/childlike vocal formants (F1 & F2)
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.setValueAtTime(5.2, start);
    f1.frequency.setValueAtTime(formant1Start, start);
    f1.frequency.exponentialRampToValueAtTime(formant1End, end);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.setValueAtTime(7.0, start);
    f2.frequency.setValueAtTime(formant2Start, start);
    f2.frequency.exponentialRampToValueAtTime(formant2End, end);

    const f1Gain = ctx.createGain();
    f1Gain.gain.setValueAtTime(0.68, start);
    const f2Gain = ctx.createGain();
    f2Gain.gain.setValueAtTime(0.46, start);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(volume, start + Math.min(0.018, duration * 0.25));
    env.gain.exponentialRampToValueAtTime(volume * 0.65, start + duration * 0.68);
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    glottis.connect(f1);
    glottis.connect(f2);
    warmth.connect(f1);
    f1.connect(f1Gain).connect(env);
    f2.connect(f2Gain).connect(env);
    env.connect(dest);

    const cleanup = () => {
      try {
        warmth.disconnect();
        vib.disconnect();
        vibGain.disconnect();
        f1.disconnect();
        f2.disconnect();
        f1Gain.disconnect();
        f2Gain.disconnect();
        env.disconnect();
      } catch {}
    };
    trackNode(glottis, cleanup);
    trackNode(warmth);
    trackNode(vib);

    glottis.start(start);
    warmth.start(start);
    vib.start(start);
    glottis.stop(end + 0.015);
    warmth.stop(end + 0.015);
    vib.stop(end + 0.015);

    // Soft breathy laugh puff for natural playful character
    if (breath > 0) {
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(3400, start);
      hp.Q.setValueAtTime(1.8, start);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, start);
      nGain.gain.linearRampToValueAtTime(breath, start + 0.012);
      nGain.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(0.075, duration * 0.75));
      noise.connect(hp).connect(nGain).connect(dest);
      trackNode(noise, () => { try { hp.disconnect(); nGain.disconnect(); } catch {} });
      noise.start(start, random() * 0.25);
      noise.stop(start + Math.min(0.09, duration * 0.85));
    }
  }

  // Play an excited Cupid vocalization gesture: rapid bubbly giggle, upward cheer, or playful sing-song
  function playCupidExcitement(ctx, bus, kind, delay = 0, voiceIndex = null) {
    const vIdx = voiceIndex !== null
      ? ((voiceIndex % CUPID_VOICES.length) + CUPID_VOICES.length) % CUPID_VOICES.length
      : (voiceCursor++ % CUPID_VOICES.length);
    const voice = CUPID_VOICES[vIdx];
    const jitter = 0.96 + random() * 0.08;
    const p = voice.pitchScale * jitter;
    const f = voice.formantScale;
    const panOut = createPanner(ctx, voice.pan + (random() - 0.5) * 0.16, bus);
    const t0 = ctx.currentTime + delay;

    if (kind === 'giggle') {
      // Rapid bubbly 4-syllable "he-he-he-hee!" giggle burst
      const hops = 3 + Math.floor(random() * 2);
      for (let i = 0; i < hops; i++) {
        const stepStart = t0 + i * 0.092;
        const lift = 1 + i * 0.065;
        playCupidSyllable(ctx, panOut, {
          start: stepStart,
          duration: i === hops - 1 ? 0.12 : 0.072,
          f0Start: 520 * p * lift,
          f0Peak: 660 * p * lift,
          f0End: 575 * p * lift,
          formant1Start: 820 * f,
          formant1End: 980 * f,
          formant2Start: 2550 * f,
          formant2End: 3050 * f,
          volume: 0.064,
          breath: 0.014,
        });
      }
    } else if (kind === 'cheer') {
      // Bright upward "whee-hee!" celebratory squeal
      playCupidSyllable(ctx, panOut, {
        start: t0,
        duration: 0.19,
        f0Start: 480 * p,
        f0Peak: 820 * p,
        f0End: 740 * p,
        formant1Start: 640 * f,
        formant1End: 1020 * f,
        formant2Start: 1650 * f,
        formant2End: 2950 * f,
        volume: 0.072,
        breath: 0.013,
      });
      playCupidSyllable(ctx, panOut, {
        start: t0 + 0.17,
        duration: 0.11,
        f0Start: 690 * p,
        f0Peak: 880 * p,
        f0End: 790 * p,
        formant1Start: 860 * f,
        formant1End: 1040 * f,
        formant2Start: 2450 * f,
        formant2End: 3100 * f,
        volume: 0.056,
        breath: 0.011,
      });
    } else if (kind === 'scatter') {
      // Startled playful "whoa-oh!" downward tumble when Venus jumps over them
      playCupidSyllable(ctx, panOut, {
        start: t0,
        duration: 0.21,
        f0Start: 780 * p,
        f0Peak: 840 * p,
        f0End: 410 * p,
        formant1Start: 960 * f,
        formant1End: 600 * f,
        formant2Start: 2700 * f,
        formant2End: 1450 * f,
        volume: 0.07,
        breath: 0.014,
      });
    } else if (kind === 'sad') {
      // Defeated drooping "awww... ooooh..." Cupid vocal sigh when Venus fully funds her BBL
      playCupidSyllable(ctx, panOut, {
        start: t0,
        duration: 0.46,
        f0Start: 560 * p,
        f0Peak: 580 * p,
        f0End: 300 * p,
        formant1Start: 700 * f,
        formant1End: 430 * f,
        formant2Start: 1480 * f,
        formant2End: 880 * f,
        volume: 0.095,
        breath: 0.018,
        vibratoRate: 4.8,
      });
      playCupidSyllable(ctx, panOut, {
        start: t0 + 0.42,
        duration: 0.36,
        f0Start: 350 * p,
        f0Peak: 335 * p,
        f0End: 235 * p,
        formant1Start: 540 * f,
        formant1End: 390 * f,
        formant2Start: 1220 * f,
        formant2End: 820 * f,
        volume: 0.072,
        breath: 0.014,
        vibratoRate: 4.4,
      });
    } else if (kind === 'plead') {
      // Earnest, slightly wistful cherub chatter — articulated 2-3 syllable phrases as if trying to speak to Venus
      const phrases = [
        // "hey, wait—uh?" (bright urgent pickup, earnest mid vowel, gentle questioning lift)
        [
          { at: 0.00, dur: 0.085, f0: [510, 625, 575], f1: [720, 880], f2: [1950, 2450], vol: 0.072, breath: 0.016 },
          { at: 0.105, dur: 0.115, f0: [570, 665, 595], f1: [660, 780], f2: [1650, 2150], vol: 0.076, breath: 0.014 },
          { at: 0.245, dur: 0.145, f0: [540, 585, 615], f1: [620, 720], f2: [1480, 1860], vol: 0.068, breath: 0.012 },
        ],
        // "ve-nu-uh!" (three distinct spoken vowel transitions trying to call her name)
        [
          { at: 0.00, dur: 0.08, f0: [550, 650, 595], f1: [640, 820], f2: [2100, 2550], vol: 0.074, breath: 0.017 },
          { at: 0.095, dur: 0.09, f0: [585, 640, 545], f1: [520, 640], f2: [1280, 1560], vol: 0.070, breath: 0.013 },
          { at: 0.205, dur: 0.15, f0: [525, 610, 560], f1: [740, 640], f2: [1580, 1360], vol: 0.066, breath: 0.012 },
        ],
        // "eh-oo-ee?" (curious, slightly pleading two-to-three beat inflection)
        [
          { at: 0.00, dur: 0.095, f0: [490, 575, 535], f1: [700, 580], f2: [1820, 1420], vol: 0.070, breath: 0.015 },
          { at: 0.12, dur: 0.14, f0: [545, 670, 635], f1: [560, 840], f2: [1380, 2380], vol: 0.076, breath: 0.015 },
        ],
        // "wa-da-ey!" (quick expressive appeal, gentle taper)
        [
          { at: 0.00, dur: 0.075, f0: [530, 615, 560], f1: [760, 660], f2: [1460, 1780], vol: 0.070, breath: 0.016 },
          { at: 0.09, dur: 0.085, f0: [590, 685, 635], f1: [820, 720], f2: [1920, 2240], vol: 0.074, breath: 0.014 },
          { at: 0.195, dur: 0.135, f0: [615, 650, 565], f1: [680, 590], f2: [2080, 1720], vol: 0.064, breath: 0.011 },
        ],
      ];
      const phrase = phrases[vIdx % phrases.length];
      for (const syl of phrase) {
        playCupidSyllable(ctx, panOut, {
          start: t0 + syl.at,
          duration: syl.dur,
          f0Start: syl.f0[0] * p,
          f0Peak: syl.f0[1] * p,
          f0End: syl.f0[2] * p,
          formant1Start: syl.f1[0] * f,
          formant1End: syl.f1[1] * f,
          formant2Start: syl.f2[0] * f,
          formant2End: syl.f2[1] * f,
          volume: syl.vol,
          breath: syl.breath,
          vibratoRate: 6.2,
        });
      }
    } else {
      // Bouncy two-syllable sing-song "la-la!" / "oo-ee!" chant synced with skipping
      playCupidSyllable(ctx, panOut, {
        start: t0,
        duration: 0.10,
        f0Start: 540 * p,
        f0Peak: 640 * p,
        f0End: 590 * p,
        formant1Start: 760 * f,
        formant1End: 880 * f,
        formant2Start: 1850 * f,
        formant2End: 2350 * f,
        volume: 0.058,
        breath: 0.010,
      });
      playCupidSyllable(ctx, panOut, {
        start: t0 + 0.11,
        duration: 0.14,
        f0Start: 660 * p,
        f0Peak: 785 * p,
        f0End: 710 * p,
        formant1Start: 840 * f,
        formant1End: 1000 * f,
        formant2Start: 2400 * f,
        formant2End: 2950 * f,
        volume: 0.066,
        breath: 0.012,
      });
    }
  }

  function startSession(ctx, output, guardCount = 3) {
    const bus = ensureBus(ctx, output);
    const now = ctx.currentTime;
    try {
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value || 0.0001), now);
      bus.gain.exponentialRampToValueAtTime(1.0, now + 0.16);
    } catch {}
    startShimmer(ctx, bus);

    onAir(Infinity);
    running = true;
    scoreIndex = 0;
    noteCountdown = 0;
    loopCount = 0;
    cheerCountdown = 0.85 + random() * 0.45;

    // Immediate celebratory chorus burst from 2-3 Cupids as they lock the ring around Venus!
    const chorusCount = Math.min(3, Math.max(2, guardCount));
    playCupidExcitement(ctx, bus, 'cheer', 0.02, 0);
    playCupidExcitement(ctx, bus, 'giggle', 0.16, 1);
    if (chorusCount >= 3) {
      playCupidExcitement(ctx, bus, 'singsong', 0.34, 2);
    }
  }

  function stop(immediate = false) {
    if (running) onAir(0);
    running = false;
    scoreIndex = 0;
    noteCountdown = 0;
    cheerCountdown = 0;
    if (!busGain) return;
    stopShimmer(immediate);
    if (immediate || !busCtx) {
      teardownBus();
      return;
    }
    const now = busCtx.currentTime;
    try {
      busGain.gain.cancelScheduledValues(now);
      busGain.gain.setValueAtTime(Math.max(0.0001, busGain.gain.value || 0.01), now);
      busGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    } catch {}
  }

  // Gentle descending chromatic music-box droop ("wah-wah-wah-waaah") backing the Cupids' sad sighs
  function playSadMusicBoxSigh(ctx, output) {
    const now = ctx.currentTime;
    const steps = [
      { offset: 0.0, freq: 622.25, endFreq: 612.0, duration: 0.28, bass: 261.63, volume: 0.068 }, // Eb5
      { offset: 0.27, freq: 587.33, endFreq: 578.0, duration: 0.28, bass: 0, volume: 0.064 },     // D5
      { offset: 0.54, freq: 554.37, endFreq: 545.0, duration: 0.30, bass: 220.0, volume: 0.062 }, // Db5
      { offset: 0.84, freq: 523.25, endFreq: 486.0, duration: 0.68, bass: 196.0, volume: 0.074 }, // C5 drooping down
    ];
    for (const step of steps) {
      const start = now + step.offset;
      const end = start + step.duration;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, start);
      filter.connect(output);

      const tone = ctx.createOscillator();
      const toneGain = ctx.createGain();
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(step.freq, start);
      tone.frequency.exponentialRampToValueAtTime(step.endFreq, end);
      toneGain.gain.setValueAtTime(0.0001, start);
      toneGain.gain.linearRampToValueAtTime(step.volume, start + 0.02);
      toneGain.gain.exponentialRampToValueAtTime(0.0001, end);
      tone.connect(toneGain).connect(filter);
      trackNode(tone, () => { try { toneGain.disconnect(); filter.disconnect(); } catch {} });
      tone.start(start);
      tone.stop(end + 0.02);

      if (step.bass > 0) {
        const bass = ctx.createOscillator();
        const bassGain = ctx.createGain();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(step.bass, start);
        bassGain.gain.setValueAtTime(0.0001, start);
        bassGain.gain.linearRampToValueAtTime(0.036, start + 0.02);
        bassGain.gain.exponentialRampToValueAtTime(0.0001, end);
        bass.connect(bassGain).connect(output);
        trackNode(bass, () => { try { bassGain.disconnect(); } catch {} });
        bass.start(start);
        bass.stop(end + 0.02);
      }
    }
  }

  function playScatter(guardCount = 3) {
    stop(false);
    const { context: ctx, output, enabled } = getAudio?.() ?? {};
    if (!enabled || ctx?.state !== 'running' || !output) return;
    // Route brief startled giggles directly to output so they aren't clipped by the faded loop bus
    onAir(0.4);
    const count = Math.min(2, Math.max(1, guardCount));
    for (let i = 0; i < count; i++) {
      playCupidExcitement(ctx, output, 'scatter', i * 0.09, i);
    }
  }

  function playSad(guardCount = 3) {
    stop(false);
    const { context: ctx, output, enabled } = getAudio?.() ?? {};
    if (!enabled || ctx?.state !== 'running' || !output) return;
    // Route defeated Cupid sighs + descending minor music-box droop directly to output
    onAir(1.6);
    playSadMusicBoxSigh(ctx, output);
    const count = Math.min(3, Math.max(1, guardCount));
    for (let i = 0; i < count; i++) {
      playCupidExcitement(ctx, output, 'sad', i * 0.22, i);
    }
  }

  function playSadHop(hopIndex = 0) {
    const { context: ctx, output: radio, direct: output = radio, enabled } = getAudio?.() ?? {};
    if (!enabled || ctx?.state !== 'running' || !output) return;
    const idx = Math.max(0, Math.floor(hopIndex));
    // Earnest, slightly wistful spoken-style cherub appeal as the CUPID bounces trying to talk to Venus
    playCupidExcitement(ctx, output, 'plead', 0, idx % 4);
    const now = ctx.currentTime;
    const basePitch = Math.min(680, 490 + (idx % 4) * 28);
    const liftPitch = basePitch * 1.12;
    const settlePitch = basePitch * 1.04;
    const dur = 0.24;
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(basePitch, now);
    tone.frequency.exponentialRampToValueAtTime(liftPitch, now + 0.11);
    tone.frequency.exponentialRampToValueAtTime(settlePitch, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    tone.connect(gain).connect(output);
    trackNode(tone, () => { try { gain.disconnect(); } catch {} });
    tone.start(now);
    tone.stop(now + dur + 0.02);
  }

  function update({ active = false, dt = 0, guardCount = 3, reducedMotion = false } = {}) {
    const { context: ctx, output, enabled } = getAudio?.() ?? {};
    const canPlay = Boolean(active && enabled && ctx?.state === 'running' && output);

    if (!canPlay) {
      if (running) stop(false);
      return;
    }

    if (!running || busCtx !== ctx || busOutput !== output) {
      startSession(ctx, output, guardCount);
    }

    const step = Math.min(Math.max(dt || 0, 0), 0.1);
    if (step <= 0) return;

    // Advance Ring Around the Rosie melody clock
    noteCountdown -= step;
    while (noteCountdown <= 0) {
      const [freq, eighths, bassHz, accent] = RING_AROUND_THE_ROSIE_SCORE[scoreIndex];
      const tempoScale = reducedMotion ? 1.12 : 1.0;
      const durationSec = eighths * EIGHTH_STEP_SECONDS * tempoScale;
      const shimmerAccent = loopCount > 0 && scoreIndex === RING_AROUND_THE_ROSIE_SCORE.length - 2 ? accent * 1.08 : accent;
      playMelodyNote(ctx, busGain, freq, durationSec, bassHz, shimmerAccent);

      scoreIndex++;
      if (scoreIndex >= RING_AROUND_THE_ROSIE_SCORE.length) {
        scoreIndex = 0;
        loopCount++;
      }
      noteCountdown += durationSec;
    }

    // Schedule lively, excited Cupid vocalizations layered over the dance
    cheerCountdown -= step;
    if (cheerCountdown <= 0) {
      const roll = random();
      const kind = roll < 0.44 ? 'giggle' : roll < 0.74 ? 'cheer' : 'singsong';
      playCupidExcitement(ctx, busGain, kind, 0);
      // Occasionally have a second Cupid eagerly echo right after!
      if (!reducedMotion && guardCount >= 3 && random() < 0.36) {
        playCupidExcitement(ctx, busGain, kind === 'giggle' ? 'cheer' : 'giggle', 0.24 + random() * 0.12);
      }
      cheerCountdown = (reducedMotion ? 1.55 : 0.85) + random() * 0.65;
    }
  }

  // Short, rough formant bursts for a solitary CUPID confronting Venus. They
  // use the same master output as the ring and never start a looping source.
  function updateSolo({ active = false, dt = 0 } = {}) {
    const { context: ctx, output: radio, direct: output = radio, enabled } = getAudio?.() ?? {};
    if (!active || !enabled || ctx?.state !== 'running' || !output) {
      soloBarkCountdown = 0;
      return;
    }
    soloBarkCountdown -= Math.min(Math.max(dt, 0), 0.1);
    if (soloBarkCountdown > 0) return;
    const now = ctx.currentTime;
    const length = 0.19;
    const growl = ctx.createOscillator();
    const rasp = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    growl.type = 'sawtooth';
    rasp.type = 'triangle';
    growl.frequency.setValueAtTime(185, now);
    growl.frequency.exponentialRampToValueAtTime(92, now + length);
    rasp.frequency.setValueAtTime(310, now);
    rasp.frequency.exponentialRampToValueAtTime(145, now + length);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(360, now + length);
    filter.Q.value = 1.4;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    growl.connect(filter);
    rasp.connect(filter);
    filter.connect(gain).connect(output);
    trackNode(growl, () => { try { filter.disconnect(); gain.disconnect(); } catch {} });
    trackNode(rasp);
    growl.start(now);
    rasp.start(now);
    growl.stop(now + length + 0.01);
    rasp.stop(now + length + 0.01);
    soloBarkCountdown = 0.38 + random() * 0.25;
  }

  return {
    update,
    updateSolo,
    stop,
    playScatter,
    playSad,
    playSadHop,
    get isPlaying() { return running; },
  };
}
