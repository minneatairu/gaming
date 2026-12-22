// Browser audio for Biped Venus's bubblegum animation.
export function createGumAudio(getAudio) {
  const active = new Set();
  const noiseBuffers = new WeakMap();
  function stop() {
    for (const source of active) { try { source.stop(); } catch {} }
    active.clear();
  }
  function playReferencePop(ctx, output) {
    const now = ctx.currentTime;
    const size = 0.6, wetness = 0.65, sizeScale = 1.22 - size * 0.42;
    let noise = noiseBuffers.get(ctx);
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noiseBuffers.set(ctx, noise);
    }
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, now);
    compressor.knee.setValueAtTime(12, now);
    compressor.ratio.setValueAtTime(4, now);
    compressor.attack.setValueAtTime(0.012, now);
    compressor.release.setValueAtTime(0.12, now);
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.8, now);
    compressor.connect(master).connect(output);
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.76, now);
    bus.connect(compressor);
    function layer(source, gain, start, end, filter, destination = bus, offset) {
      if (filter) source.connect(filter).connect(gain).connect(destination);
      else source.connect(gain).connect(destination);
      active.add(source);
      source.onended = () => {
        active.delete(source);
        source.disconnect(); filter?.disconnect(); gain.disconnect();
        if (![...active].some(node => node.popCompressor === compressor)) {
          bus.disconnect(); compressor.disconnect(); master.disconnect();
        }
      };
      source.popCompressor = compressor;
      if (offset === undefined) source.start(start);
      else source.start(start, offset);
      source.stop(end);
    }
    // Exact realistic preset from the supplied HTML, routed into the game's master output.
    const plop = ctx.createOscillator(), plopGain = ctx.createGain();
    plop.type = 'sine';
    plop.frequency.setValueAtTime(260 * sizeScale, now);
    plop.frequency.exponentialRampToValueAtTime(820 * sizeScale, now + 0.006);
    plop.frequency.exponentialRampToValueAtTime(190 * sizeScale, now + 0.048);
    plopGain.gain.setValueAtTime(0.0001, now);
    plopGain.gain.linearRampToValueAtTime(0.58, now + 0.003);
    plopGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.056);
    layer(plop, plopGain, now, now + 0.065);

    const snap = ctx.createBufferSource(), snapFilter = ctx.createBiquadFilter(), snapGain = ctx.createGain();
    snap.buffer = noise;
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(2850 * sizeScale, now);
    snapFilter.frequency.exponentialRampToValueAtTime(1700 * sizeScale, now + 0.018);
    snapFilter.Q.setValueAtTime(1.85, now);
    snapGain.gain.setValueAtTime(0.0001, now);
    snapGain.gain.linearRampToValueAtTime(0.62, now + 0.0015);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
    layer(snap, snapGain, now, now + 0.028, snapFilter, bus, Math.random());

    const ripTime = now + 0.004;
    const rip = ctx.createBufferSource(), ripFilter = ctx.createBiquadFilter(), ripGain = ctx.createGain();
    rip.buffer = noise;
    ripFilter.type = 'bandpass';
    ripFilter.frequency.setValueAtTime(4200, ripTime);
    ripFilter.Q.setValueAtTime(2.2, ripTime);
    ripGain.gain.setValueAtTime(0.0001, ripTime);
    ripGain.gain.linearRampToValueAtTime(0.28, ripTime + 0.001);
    ripGain.gain.exponentialRampToValueAtTime(0.0001, ripTime + 0.012);
    layer(rip, ripGain, ripTime, ripTime + 0.018, ripFilter, bus, Math.random());

    const air = ctx.createOscillator(), airFilter = ctx.createBiquadFilter(), airGain = ctx.createGain();
    air.type = 'triangle';
    air.frequency.setValueAtTime(560 * sizeScale, now + 0.002);
    air.frequency.exponentialRampToValueAtTime(980 * sizeScale, now + 0.009);
    air.frequency.exponentialRampToValueAtTime(310 * sizeScale, now + 0.042);
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(1050 * sizeScale, now + 0.002);
    airFilter.Q.setValueAtTime(2.6, now + 0.002);
    airGain.gain.setValueAtTime(0.0001, now + 0.002);
    airGain.gain.linearRampToValueAtTime(0.25 * (0.6 + size * 0.5), now + 0.006);
    airGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    layer(air, airGain, now + 0.002, now + 0.055, airFilter);

    const slapTime = now + 0.026;
    const slap = ctx.createBufferSource(), slapFilter = ctx.createBiquadFilter(), slapGain = ctx.createGain();
    slap.buffer = noise;
    slapFilter.type = 'bandpass';
    slapFilter.frequency.setValueAtTime(1650, slapTime);
    slapFilter.frequency.exponentialRampToValueAtTime(820, slapTime + 0.038);
    slapFilter.Q.setValueAtTime(4, slapTime);
    slapGain.gain.setValueAtTime(0.0001, slapTime);
    slapGain.gain.linearRampToValueAtTime(0.24 * wetness, slapTime + 0.005);
    slapGain.gain.exponentialRampToValueAtTime(0.0001, slapTime + 0.045);
    layer(slap, slapGain, slapTime, slapTime + 0.052, slapFilter, compressor, Math.random());
  }
  function play(kind) {
    if (!kind) return stop();
    if (kind !== 'pop') return;
    const { context: ctx, output, enabled } = getAudio();
    if (!enabled || ctx?.state !== 'running' || !output) return;
    playReferencePop(ctx, output);
  }
  return play;
}
