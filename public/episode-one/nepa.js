// One cycle per street visit. Only active play advances the clock.
// setBlackout's second argument is true when the change happens in play and should be seen to happen.
// warn comes a little before an outage, while the supply still holds.
export const WARNING_SECONDS = 2;
export function createPowerCycle(setBlackout, playCue, random = Math.random, warn = () => {}) {
  let warned = false;
  let blackout;
  let remaining = 0;
  let controlled = null;
  function advancePower(delta) {
    if (controlled) {
      controlled.remaining -= Math.max(0, delta || 0);
      if (controlled.remaining <= 1e-8) {
        const restored = controlled.restored;
        controlled = null;
        blackout = false;
        remaining = 45 + random() * 60;
        setBlackout(false, true);
        playCue('on');
        restored();
      }
      return;
    }
    const initial = blackout === undefined;
    if (!initial) {
      remaining -= delta;
      if (!blackout && !warned && remaining > 0 && remaining <= WARNING_SECONDS) { warned = true; warn(); }
      if (remaining > 0) return;
    }
    // The opening and funded handoff always have power; outages begin during active play.
    blackout = initial ? false : !blackout;
    const brief = !initial && !blackout && random() < 0.15;
    remaining = blackout ? 15 + random() * 30 : brief ? 2 + random() * 3 : 45 + random() * 60;
    warned = false;
    setBlackout(blackout, !initial);
    if (!initial) playCue(blackout ? 'off' : 'on');
  }
  advancePower.capture = () => ({ blackout, remaining });
  advancePower.restore = state => {
    controlled = null; warned = false;
    blackout = Boolean(state.blackout); remaining = state.remaining;
    setBlackout(blackout);
  };
  advancePower.controlledOutage = (seconds = 5, restored = () => {}) => {
    if (controlled) return false;
    controlled = { remaining: Math.max(0, seconds), restored };
    blackout = true;
    warned = false;
    setBlackout(true, true);
    playCue('off');
    return true;
  };
  advancePower.cancelControlledOutage = () => {
    controlled = null;
    blackout = false; remaining = 45 + random() * 60;
    setBlackout(false);
  };
  return advancePower;
}

export function createPowerAudio(ctx, track, onPlayback = () => {}) {
  const clips = {};
  let active, waiting = 0;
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
  // lead leaves room for the radio to tune in before the crowd is heard.
  // wait holds the whole thing back, so neighbours react to the bang or the light instead of talking over it.
  const play = (state, output, lead = 0, wait = 0) => {
    play.stop();
    if (wait > 0) { waiting = setTimeout(() => play(state, output, lead), wait * 1000); return; }
    if (!output || !clips[state] || ctx.state !== 'running') return;
    const source = track(ctx.createBufferSource());
    source.buffer = clips[state];
    const analyser = ctx.createAnalyser?.();
    if (analyser) { analyser.fftSize = 256; source.connect(analyser); analyser.connect(output); }
    else source.connect(output);
    source.onended = () => {
      source.disconnect();
      analyser?.disconnect();
      if (active === source) { active = null; onPlayback({ state, playing: false, analyser: null }); }
    };
    active = source;
    source.start(lead ? ctx.currentTime + lead : 0);
    onPlayback({ state, playing: true, analyser, duration: source.buffer.duration + lead });
  };
  play.stop = () => {
    clearTimeout(waiting);
    if (!active) return;
    try { active.stop(); active.disconnect(); } catch {}
    active = null;
    onPlayback({ playing: false, analyser: null });
  };
  return play;
}
