// Procedural Web Audio synthesis for the Restitution Biolab entrance doors:
// realistic opening (latch release + hinge creak + air sweep),
// controlled closing (hydraulic closer sweep + wooden stop + brass latch click),
// and heavy door banging shut on Venus's initial entry (wood/frame slam + sub thud + glass/brass rattle).

function makeNoiseBuffer(ctx, durationSeconds) {
  const sampleCount = Math.max(1, Math.ceil(ctx.sampleRate * durationSeconds));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function scheduleLatchClick(ctx, dest, when, volume, trackNode, { bright = 1 } = {}) {
  const duration = 0.045;
  const noise = trackNode(ctx.createBufferSource());
  noise.buffer = makeNoiseBuffer(ctx, duration);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2750 * bright, when);
  filter.Q.value = 3.8;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(volume, when + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

  noise.connect(filter).connect(gain).connect(dest);
  noise.onended = () => {
    noise.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
  noise.start(when);
  noise.stop(when + duration);

  // Subtle brass bolt metallic ping.
  const ping = trackNode(ctx.createOscillator());
  const pingGain = ctx.createGain();
  ping.type = 'triangle';
  ping.frequency.setValueAtTime(1880 * bright, when);
  ping.frequency.exponentialRampToValueAtTime(1120 * bright, when + 0.032);
  pingGain.gain.setValueAtTime(0.0001, when);
  pingGain.gain.linearRampToValueAtTime(volume * 0.32, when + 0.002);
  pingGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.034);
  ping.connect(pingGain).connect(dest);
  ping.onended = () => {
    ping.disconnect();
    pingGain.disconnect();
  };
  ping.start(when);
  ping.stop(when + 0.036);
}

function playDoorOpen(ctx, dest, trackNode) {
  const start = ctx.currentTime;

  // 1. Brass handle turn & latch bolt release (two-stage click).
  scheduleLatchClick(ctx, dest, start, 0.24, trackNode, { bright: 1.08 });
  scheduleLatchClick(ctx, dest, start + 0.042, 0.16, trackNode, { bright: 0.88 });

  // 2. Heavy door air-displacement sweep as leaves swing inward.
  const sweepDur = 0.44;
  const sweepStart = start + 0.045;
  const sweepNoise = trackNode(ctx.createBufferSource());
  sweepNoise.buffer = makeNoiseBuffer(ctx, sweepDur);
  const sweepFilter = ctx.createBiquadFilter();
  sweepFilter.type = 'bandpass';
  sweepFilter.Q.value = 1.1;
  sweepFilter.frequency.setValueAtTime(220, sweepStart);
  sweepFilter.frequency.exponentialRampToValueAtTime(460, sweepStart + 0.18);
  sweepFilter.frequency.exponentialRampToValueAtTime(175, sweepStart + sweepDur);

  const sweepGain = ctx.createGain();
  sweepGain.gain.setValueAtTime(0.0001, sweepStart);
  sweepGain.gain.linearRampToValueAtTime(0.16, sweepStart + 0.11);
  sweepGain.gain.exponentialRampToValueAtTime(0.0001, sweepStart + sweepDur);

  sweepNoise.connect(sweepFilter).connect(sweepGain).connect(dest);
  sweepNoise.onended = () => {
    sweepNoise.disconnect();
    sweepFilter.disconnect();
    sweepGain.disconnect();
  };
  sweepNoise.start(sweepStart);
  sweepNoise.stop(sweepStart + sweepDur);

  // 3. Subtle realistic bronze hinge creak during the swing arc.
  const creakStart = start + 0.075;
  const creakDur = 0.34;
  const creakOsc = trackNode(ctx.createOscillator());
  const creakLfo = trackNode(ctx.createOscillator());
  const creakLfoGain = ctx.createGain();
  const creakFilter = ctx.createBiquadFilter();
  const creakGain = ctx.createGain();

  creakOsc.type = 'sawtooth';
  creakOsc.frequency.setValueAtTime(270, creakStart);
  creakOsc.frequency.linearRampToValueAtTime(365, creakStart + 0.15);
  creakOsc.frequency.exponentialRampToValueAtTime(235, creakStart + creakDur);

  creakLfo.type = 'sine';
  creakLfo.frequency.setValueAtTime(26, creakStart);
  creakLfo.frequency.linearRampToValueAtTime(17, creakStart + creakDur);
  creakLfoGain.gain.value = 24;
  creakLfo.connect(creakLfoGain).connect(creakOsc.frequency);

  creakFilter.type = 'bandpass';
  creakFilter.frequency.setValueAtTime(680, creakStart);
  creakFilter.Q.value = 6.5;

  creakGain.gain.setValueAtTime(0.0001, creakStart);
  creakGain.gain.linearRampToValueAtTime(0.065, creakStart + 0.08);
  creakGain.gain.linearRampToValueAtTime(0.04, creakStart + 0.22);
  creakGain.gain.exponentialRampToValueAtTime(0.0001, creakStart + creakDur);

  creakOsc.connect(creakFilter).connect(creakGain).connect(dest);
  creakOsc.onended = () => {
    creakOsc.disconnect();
    creakLfo.disconnect();
    creakLfoGain.disconnect();
    creakFilter.disconnect();
    creakGain.disconnect();
  };
  creakLfo.start(creakStart);
  creakOsc.start(creakStart);
  creakLfo.stop(creakStart + creakDur);
  creakOsc.stop(creakStart + creakDur);
}

function playDoorClose(ctx, dest, trackNode) {
  const start = ctx.currentTime;

  // 1. Controlled hydraulic closer sweep leading into frame contact.
  const sweepDur = 0.26;
  const sweepNoise = trackNode(ctx.createBufferSource());
  sweepNoise.buffer = makeNoiseBuffer(ctx, sweepDur);
  const sweepFilter = ctx.createBiquadFilter();
  sweepFilter.type = 'lowpass';
  sweepFilter.frequency.setValueAtTime(340, start);
  sweepFilter.frequency.exponentialRampToValueAtTime(580, start + 0.2);

  const sweepGain = ctx.createGain();
  sweepGain.gain.setValueAtTime(0.0001, start);
  sweepGain.gain.linearRampToValueAtTime(0.11, start + 0.16);
  sweepGain.gain.exponentialRampToValueAtTime(0.0001, start + sweepDur);

  sweepNoise.connect(sweepFilter).connect(sweepGain).connect(dest);
  sweepNoise.onended = () => {
    sweepNoise.disconnect();
    sweepFilter.disconnect();
    sweepGain.disconnect();
  };
  sweepNoise.start(start);
  sweepNoise.stop(start + sweepDur);

  // 2. Damped wooden stop contact thud when the double doors meet the jamb.
  const shutAt = start + 0.21;
  const thud = trackNode(ctx.createOscillator());
  const thudGain = ctx.createGain();
  thud.type = 'triangle';
  thud.frequency.setValueAtTime(118, shutAt);
  thud.frequency.exponentialRampToValueAtTime(48, shutAt + 0.12);
  thudGain.gain.setValueAtTime(0.0001, shutAt);
  thudGain.gain.linearRampToValueAtTime(0.28, shutAt + 0.006);
  thudGain.gain.exponentialRampToValueAtTime(0.0001, shutAt + 0.14);
  thud.connect(thudGain).connect(dest);
  thud.onended = () => {
    thud.disconnect();
    thudGain.disconnect();
  };
  thud.start(shutAt);
  thud.stop(shutAt + 0.15);

  // Soft wooden contact transient.
  const woodDur = 0.09;
  const woodNoise = trackNode(ctx.createBufferSource());
  woodNoise.buffer = makeNoiseBuffer(ctx, woodDur);
  const woodFilter = ctx.createBiquadFilter();
  woodFilter.type = 'bandpass';
  woodFilter.frequency.setValueAtTime(460, shutAt);
  woodFilter.Q.value = 1.6;
  const woodGain = ctx.createGain();
  woodGain.gain.setValueAtTime(0.0001, shutAt);
  woodGain.gain.linearRampToValueAtTime(0.2, shutAt + 0.005);
  woodGain.gain.exponentialRampToValueAtTime(0.0001, shutAt + woodDur);
  woodNoise.connect(woodFilter).connect(woodGain).connect(dest);
  woodNoise.onended = () => {
    woodNoise.disconnect();
    woodFilter.disconnect();
    woodGain.disconnect();
  };
  woodNoise.start(shutAt);
  woodNoise.stop(shutAt + woodDur);

  // 3. Crisp brass latch snapping home.
  scheduleLatchClick(ctx, dest, shutAt + 0.018, 0.22, trackNode, { bright: 1.0 });
}

function playDoorBang(ctx, dest, trackNode) {
  const start = ctx.currentTime;

  // 1. Sharp hardwood & frame slam impact crack.
  const crackDur = 0.075;
  const crackNoise = trackNode(ctx.createBufferSource());
  crackNoise.buffer = makeNoiseBuffer(ctx, crackDur);
  const crackFilter = ctx.createBiquadFilter();
  crackFilter.type = 'bandpass';
  crackFilter.frequency.setValueAtTime(1180, start);
  crackFilter.frequency.exponentialRampToValueAtTime(340, start + crackDur);
  crackFilter.Q.value = 0.9;
  const crackGain = ctx.createGain();
  crackGain.gain.setValueAtTime(0.0001, start);
  crackGain.gain.linearRampToValueAtTime(0.76, start + 0.003);
  crackGain.gain.exponentialRampToValueAtTime(0.0001, start + crackDur);
  crackNoise.connect(crackFilter).connect(crackGain).connect(dest);
  crackNoise.onended = () => {
    crackNoise.disconnect();
    crackFilter.disconnect();
    crackGain.disconnect();
  };
  crackNoise.start(start);
  crackNoise.stop(start + crackDur);

  // 2. Heavy structural sub-body slam boom (dual pitched oscillators).
  const boomVoices = [
    { type: 'sine', from: 138, to: 36, dur: 0.24, peak: 0.68 },
    { type: 'triangle', from: 86, to: 30, dur: 0.30, peak: 0.44 },
  ];
  for (const voice of boomVoices) {
    const osc = trackNode(ctx.createOscillator());
    const gain = ctx.createGain();
    osc.type = voice.type;
    osc.frequency.setValueAtTime(voice.from, start);
    osc.frequency.exponentialRampToValueAtTime(voice.to, start + voice.dur * 0.85);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(voice.peak, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + voice.dur);
    osc.connect(gain).connect(dest);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(start);
    osc.stop(start + voice.dur + 0.01);
  }

  // 3. Woody door-slab body resonance & porch acoustic tail.
  const tailDur = 0.38;
  const tailNoise = trackNode(ctx.createBufferSource());
  tailNoise.buffer = makeNoiseBuffer(ctx, tailDur);
  const tailFilter = ctx.createBiquadFilter();
  tailFilter.type = 'lowpass';
  tailFilter.frequency.setValueAtTime(520, start);
  tailFilter.frequency.exponentialRampToValueAtTime(160, start + tailDur);
  const tailGain = ctx.createGain();
  tailGain.gain.setValueAtTime(0.0001, start);
  tailGain.gain.linearRampToValueAtTime(0.42, start + 0.008);
  tailGain.gain.exponentialRampToValueAtTime(0.0001, start + tailDur);
  tailNoise.connect(tailFilter).connect(tailGain).connect(dest);
  tailNoise.onended = () => {
    tailNoise.disconnect();
    tailFilter.disconnect();
    tailGain.disconnect();
  };
  tailNoise.start(start);
  tailNoise.stop(start + tailDur);

  // 4. Frosted clinic glass & brass handle shudder rattle (two crisp rebound echoes).
  const rattlePulses = [
    { delay: 0.018, peak: 0.22, freq: 2450, dur: 0.085 },
    { delay: 0.068, peak: 0.14, freq: 2950, dur: 0.075 },
    { delay: 0.125, peak: 0.07, freq: 2250, dur: 0.065 },
  ];
  for (const pulse of rattlePulses) {
    const at = start + pulse.delay;
    const rNoise = trackNode(ctx.createBufferSource());
    rNoise.buffer = makeNoiseBuffer(ctx, pulse.dur);
    const rFilter = ctx.createBiquadFilter();
    rFilter.type = 'bandpass';
    rFilter.frequency.setValueAtTime(pulse.freq, at);
    rFilter.Q.value = 5.2;
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.0001, at);
    rGain.gain.linearRampToValueAtTime(pulse.peak, at + 0.004);
    rGain.gain.exponentialRampToValueAtTime(0.0001, at + pulse.dur);
    rNoise.connect(rFilter).connect(rGain).connect(dest);
    rNoise.onended = () => {
      rNoise.disconnect();
      rFilter.disconnect();
      rGain.disconnect();
    };
    rNoise.start(at);
    rNoise.stop(at + pulse.dur);
  }
}

export function playClinicDoorSound(ctx, dest, cue, trackNode = node => node) {
  if (!ctx || !dest) return false;
  if (cue === 'door-open') {
    playDoorOpen(ctx, dest, trackNode);
    return true;
  }
  if (cue === 'door-close') {
    playDoorClose(ctx, dest, trackNode);
    return true;
  }
  if (cue === 'door-bang') {
    playDoorBang(ctx, dest, trackNode);
    return true;
  }
  return false;
}
