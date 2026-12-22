// Short noise-driven mouth Foley; no pitched oscillator or bass impact.
export function createGumAudio(getAudio) {
  const active = new Set();
  function stop() {
    for (const source of active) { try { source.stop(); } catch {} }
    active.clear();
  }
  function play(kind) {
    if (!kind) return stop();
    const { context: ctx, output, enabled } = getAudio();
    if (!enabled || ctx?.state !== 'running' || !output) return;
    const pop = kind === 'pop';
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
