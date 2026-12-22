// Short noise-driven mouth Foley; no pitched oscillator or bass impact.
export function createGumAudio(getAudio) {
  const active = new Set();
  function stop() {
    for (const source of active) { try { source.stop(); } catch {} }
    active.clear();
  }
  function playReferencePop(ctx, output) {
    const now = ctx.currentTime;
    const bus = ctx.createGain();
    bus.gain.value = 0.68;
    bus.connect(output);
    const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.09), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    function layer(source, filter, gain, start, end) {
      source.connect(filter).connect(gain).connect(bus);
      active.add(source);
      source.onended = () => {
        active.delete(source);
        source.disconnect(); filter.disconnect(); gain.disconnect();
        if (!active.size) bus.disconnect();
      };
      source.start(start);
      source.stop(end);
    }
    // The reference uses a short hollow plop under a thin-film snap.
    const plop = ctx.createOscillator(), plopFilter = ctx.createBiquadFilter(), plopGain = ctx.createGain();
    plop.type = 'sine';
    plop.frequency.setValueAtTime(300, now);
    plop.frequency.exponentialRampToValueAtTime(880, now + 0.006);
    plop.frequency.exponentialRampToValueAtTime(220, now + 0.048);
    plopFilter.type = 'highpass'; plopFilter.frequency.value = 180;
    plopGain.gain.setValueAtTime(0.0001, now);
    plopGain.gain.linearRampToValueAtTime(0.33, now + 0.003);
    plopGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.056);
    layer(plop, plopFilter, plopGain, now, now + 0.065);
    function snap(start, end, frequency, peak, q) {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = noise;
      filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = q;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.0015);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      layer(source, filter, gain, start, end + 0.002);
    }
    snap(now, now + 0.022, 2850, 0.52, 1.85);
    snap(now + 0.004, now + 0.016, 4200, 0.26, 2.2);
    snap(now + 0.026, now + 0.071, 1250, 0.16, 4);
  }
  function play(kind) {
    if (!kind) return stop();
    const { context: ctx, output, enabled } = getAudio();
    if (!enabled || ctx?.state !== 'running' || !output) return;
    if (kind === 'pop') return playReferencePop(ctx, output);
    const pop = false;
    const duration = pop ? 0.13 : 0.24 + Math.random() * 0.08;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let smooth = 0, previous = 0;
    const grains = Array.from({ length: pop ? 3 : 7 }, (_, i) => ({
      at: pop ? i * 0.009 : 0.025 + Math.random() * (duration - 0.05),
      width: pop ? 0.002 + Math.random() * 0.003 : 0.004 + Math.random() * 0.014,
    }));
    for (let i = 0; i < samples.length; i++) {
      const t = i / ctx.sampleRate, noise = Math.random() * 2 - 1;
      smooth += (noise - smooth) * 0.24;
      const wet = smooth - previous; previous = smooth;
      let envelope = 0;
      for (const grain of grains) {
        const u = (t - grain.at) / grain.width;
        if (u >= 0) envelope += Math.exp(-u * 2) * Math.min(1, u * 5);
      }
      const air = pop ? Math.exp(-t * 55) * 0.10 : Math.sin(Math.PI * t / duration) ** 2 * 0.025;
      samples[i] = Math.tanh(wet * envelope * (pop ? 6 : 3) + noise * air) * (pop ? 0.75 : 0.46);
    }
    const source = ctx.createBufferSource(), high = ctx.createBiquadFilter(), low = ctx.createBiquadFilter();
    high.type = 'highpass'; high.frequency.value = pop ? 700 : 450;
    low.type = 'lowpass'; low.frequency.value = pop ? 8500 : 3200 + Math.random() * 900;
    source.buffer = buffer;
    source.connect(high).connect(low).connect(output);
    active.add(source);
    source.onended = () => { active.delete(source); source.disconnect(); high.disconnect(); low.disconnect(); };
    source.start();
  }
  return play;
}
