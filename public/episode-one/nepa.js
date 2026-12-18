// One cycle per street visit. Only active play advances the clock.
export function createPowerCycle(setBlackout, playCue, random = Math.random) {
  let blackout;
  let remaining = 0;
  return function advancePower(delta) {
    const initial = blackout === undefined;
    if (!initial) {
      remaining -= delta;
      if (remaining > 0) return;
    }
    blackout = initial ? random() < 0.5 : !blackout;
    const brief = !initial && !blackout && random() < 0.15;
    remaining = blackout ? 15 + random() * 30 : brief ? 2 + random() * 3 : 30 + random() * 60;
    setBlackout(blackout);
    if (!initial) playCue(blackout ? 'off' : 'on');
  };
}

export function createPowerAudio(ctx, track) {
  const clips = {};
  let active;
  for (const state of ['off', 'on']) {
    fetch('/episode-one/nepa-' + state + '.mp3')
      .then(response => {
        if (!response.ok) throw new Error(response.statusText);
        return response.arrayBuffer();
      })
      .then(bytes => ctx.decodeAudioData(bytes))
      .then(buffer => { clips[state] = buffer; })
      .catch(error => console.warn('Could not load NEPA ' + state, error));
  }
  return (state, output) => {
    active?.stop();
    if (!output || !clips[state] || ctx.state !== 'running') return;
    const source = track(ctx.createBufferSource());
    source.buffer = clips[state];
    source.connect(output);
    source.onended = () => {
      source.disconnect();
      if (active === source) active = null;
    };
    active = source;
    source.start();
  };
}
