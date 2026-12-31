// Restitution FM outdoor PA horn loudspeaker positional audio engine.
//
// Feeds both façade horn loudspeakers from the EXISTING single Restitution FM
// auctioneer MediaElementAudioSourceNode (zero duplicated audio elements, zero
// extra voice recordings, zero delay/echo). Applies a subtle PA horn filter
// chain (bandpass + midrange horn projection + light driver warmth + compression)
// and positional distance/direction attenuation driven by Venus's proximity to
// Restitution FM, falling silent immediately during NEPA outages and resuming
// smoothly when power returns.

export const PA_REF_DISTANCE_METERS = 5.5;
export const PA_MAX_DISTANCE_METERS = 36;
export const PA_MAX_WET_GAIN = 0.72;
export const PA_MIN_DRY_GAIN = 0.44;
export const PA_RAMP_SECONDS = 0.06;
export const PA_BLACKOUT_RAMP_SECONDS = 0.025;

const BRIDGE_KEY = '__restitutionFmPaBridge';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Shared global bridge so the Next.js React auctioneer hook and the native ESM
 * episode-one 3D loop share one live state object with zero per-frame allocations.
 */
export function getRestitutionPaBridge() {
  const root = typeof globalThis !== 'undefined' ? globalThis : {};
  if (!root[BRIDGE_KEY]) {
    root[BRIDGE_KEY] = {
      active: false,
      blackout: false,
      scale: 6.5,
      listenerPos: { x: 0, y: 0, z: 0 },
      listenerForward: { x: 0, y: 0, z: -1 },
      speakers: [],
      listeners: new Set(),
    };
  }
  return root[BRIDGE_KEY];
}

/**
 * Computes normalized proximity [0..1], directional weights for each horn, and
 * balanced dry/wet gains that avoid excessive loudness or overlapping echoes.
 */
export function computeRestitutionPaMix(
  listenerPos,
  speakers,
  {
    blackout = false,
    active = true,
    scale = 6.5,
    refDistanceMeters = PA_REF_DISTANCE_METERS,
    maxDistanceMeters = PA_MAX_DISTANCE_METERS,
  } = {},
) {
  const speakerCount = Array.isArray(speakers) ? speakers.length : 0;
  if (!active || blackout || !listenerPos || speakerCount === 0) {
    return {
      proximity: 0,
      dryGain: blackout ? 0 : 1,
      paGain: 0,
      speakerWeights: new Array(speakerCount).fill(0),
      nearestMeters: Infinity,
    };
  }

  const worldScale = Math.max(0.01, Number(scale) || 6.5);
  const rawWeights = new Array(speakerCount);
  let nearestMeters = Infinity;
  let weightSum = 0;

  for (let i = 0; i < speakerCount; i++) {
    const sp = speakers[i];
    const dx = listenerPos.x - sp.x;
    const dy = listenerPos.y - sp.y;
    const dz = listenerPos.z - sp.z;
    const distWorld = Math.hypot(dx, dy, dz);
    const distMeters = distWorld / worldScale;
    if (distMeters < nearestMeters) nearestMeters = distMeters;

    // Smooth distance attenuation per speaker (1 at building, 0 past maxDistanceMeters).
    const distFactor = 1 - smoothstep(refDistanceMeters, maxDistanceMeters, distMeters);

    // Directional horn cone emphasis: speakers face opposite directions along Igùn Street.
    let dirFactor = 1;
    if (distWorld > 1e-4 && sp.dir) {
      const inv = 1 / distWorld;
      const dot = (dx * sp.dir.x + dy * sp.dir.y + dz * sp.dir.z) * inv;
      // On-axis inside flared horn cone -> 1.0; off-axis behind horn -> 0.28.
      dirFactor = 0.28 + 0.72 * smoothstep(-0.25, 0.75, dot);
    }

    const w = distFactor * dirFactor;
    rawWeights[i] = w;
    weightSum += w;
  }

  const proximity = 1 - smoothstep(refDistanceMeters, maxDistanceMeters, nearestMeters);
  if (proximity <= 0.0005 || weightSum <= 0.0005) {
    return {
      proximity: 0,
      dryGain: 1,
      paGain: 0,
      speakerWeights: new Array(speakerCount).fill(0),
      nearestMeters,
    };
  }

  // Normalize per-speaker weights so standing centered between both horns never
  // doubles loudness or creates phase build-up.
  const speakerWeights = new Array(speakerCount);
  for (let i = 0; i < speakerCount; i++) {
    speakerWeights[i] = rawWeights[i] / weightSum;
  }

  // Cross-blend: as Venus approaches Restitution FM, the outdoor PA horn takes
  // foreground character while the dry radio feed eases down to prevent excessive volume.
  const paGain = PA_MAX_WET_GAIN * proximity;
  const dryGain = 1 - (1 - PA_MIN_DRY_GAIN) * proximity;

  return {
    proximity,
    dryGain,
    paGain,
    speakerWeights,
    nearestMeters,
  };
}

/**
 * Generates a subtle asymmetric soft-clipping curve that evokes a weathered
 * compression-driver PA horn without harsh distortion.
 */
export function createHornSaturationCurve(samples = 256, drive = 1.65) {
  const curve = new Float32Array(samples);
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    // Slight asymmetry mimics a metal reflex horn diaphragm.
    curve[i] = Math.tanh(x * drive + 0.06 * x * x) / norm;
  }
  return curve;
}

/**
 * Publishes live listener + speaker world coordinates from episode-one.js.
 * Mutates pre-allocated bridge fields in place (zero per-frame heap churn).
 */
export function publishRestitutionPaPose({
  active = true,
  // Static is heard throughout play, also while a blackout keeps the station off the air.
  staticOn = active,
  blackout = false,
  scale = 6.5,
  listenerPos = null,
  listenerForward = null,
  speakers = null,
} = {}) {
  const bridge = getRestitutionPaBridge();
  bridge.active = Boolean(active);
  bridge.staticOn = Boolean(staticOn);
  bridge.blackout = Boolean(blackout);
  bridge.scale = Number.isFinite(scale) && scale > 0 ? scale : bridge.scale;

  if (listenerPos) {
    bridge.listenerPos.x = listenerPos.x;
    bridge.listenerPos.y = listenerPos.y;
    bridge.listenerPos.z = listenerPos.z;
  }
  if (listenerForward) {
    const len = Math.hypot(listenerForward.x, listenerForward.y, listenerForward.z) || 1;
    bridge.listenerForward.x = listenerForward.x / len;
    bridge.listenerForward.y = listenerForward.y / len;
    bridge.listenerForward.z = listenerForward.z / len;
  }
  if (Array.isArray(speakers)) {
    if (bridge.speakers.length !== speakers.length) {
      bridge.speakers = speakers.map(s => ({
        id: s.id,
        x: s.x,
        y: s.y,
        z: s.z,
        dir: { x: s.dir.x, y: s.dir.y, z: s.dir.z },
      }));
    } else {
      for (let i = 0; i < speakers.length; i++) {
        const dst = bridge.speakers[i];
        const src = speakers[i];
        dst.id = src.id;
        dst.x = src.x;
        dst.y = src.y;
        dst.z = src.z;
        dst.dir.x = src.dir.x;
        dst.dir.y = src.dir.y;
        dst.dir.z = src.dir.z;
      }
    }
  }

  for (const subscriber of bridge.listeners) {
    subscriber(bridge);
  }
}

function setParamSmooth(param, value, now, timeConstant) {
  if (!param) return;
  if (typeof param.setTargetAtTime === 'function') {
    param.setTargetAtTime(value, now, timeConstant);
  } else {
    param.value = value;
  }
}

function setSpatialCoord(param, fallbackFn, x, y, z, now) {
  if (param && typeof param.setValueAtTime === 'function') {
    param.setValueAtTime(x, now);
    return true;
  }
  if (typeof fallbackFn === 'function') {
    fallbackFn(x, y, z);
  }
  return false;
}

/**
 * Builds the zero-delay Web Audio PA horn loudspeaker bus on the existing
 * auctioneer AudioContext + MediaElementAudioSourceNode + AnalyserNode.
 *
 * Signal flow:
 *   source -> analyser -> [optional radio tone] -> dryGain -> ctx.destination
 *   source + radio static -> highpass(420Hz) -> hornPeak(1850Hz) -> lowpass(4000Hz)
 *          -> waveShaper(horn warmth) -> compressor -> paMasterGain
 *          -> [speaker0Gain -> panner0, speaker1Gain -> panner1] -> ctx.destination
 *
 * @param {any} ctx
 * @param {any} source
 * @param {any} analyser
 * @param {ReturnType<typeof import('./radio-tone.js').createRadioTone>} [tone]
 */
export function createRestitutionPaGraph(ctx, source, analyser, tone = null) {
  const dryGain = ctx.createGain();
  dryGain.gain.value = 1;
  if (tone) {
    analyser.connect(tone.input);
    tone.output.connect(dryGain);
  } else analyser.connect(dryGain);
  dryGain.connect(ctx.destination);

  // Subtle PA horn tonal shaping (no delay/reverb to avoid overlapping echoes).
  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 420;
  highpass.Q.value = 0.85;

  const hornPeak = ctx.createBiquadFilter();
  hornPeak.type = 'peaking';
  hornPeak.frequency.value = 1850;
  hornPeak.Q.value = 1.4;
  hornPeak.gain.value = 4.6;

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 4000;
  lowpass.Q.value = 0.75;

  const shaper = ctx.createWaveShaper();
  shaper.curve = createHornSaturationCurve();
  shaper.oversample = 'none';

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -20;
  compressor.knee.value = 16;
  compressor.ratio.value = 4.5;
  compressor.attack.value = 0.006;
  compressor.release.value = 0.14;

  const paMasterGain = ctx.createGain();
  paMasterGain.gain.value = 0;

  source.connect(highpass);
  // The same static comes out of the horns, so it stays on the building as Venus moves.
  tone?.hornFeed.connect(highpass);
  highpass.connect(hornPeak);
  hornPeak.connect(lowpass);
  lowpass.connect(shaper);
  shaper.connect(compressor);
  compressor.connect(paMasterGain);

  // Two positional speaker channels corresponding to the two façade horns.
  const speakerChannels = [0, 1].map(() => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const panner = typeof ctx.createPanner === 'function' ? ctx.createPanner() : null;
    if (panner) {
      panner.panningModel = 'equalpower';
      // Distance attenuation is explicitly normalized via computeRestitutionPaMix so
      // both horns blend smoothly without volume spikes; keep PannerNode for clean
      // stereo azimuth & directional cone coloration.
      panner.distanceModel = 'linear';
      panner.refDistance = 1;
      panner.maxDistance = 10000;
      panner.rolloffFactor = 0;
      panner.coneInnerAngle = 80;
      panner.coneOuterAngle = 175;
      panner.coneOuterGain = 0.55;
      paMasterGain.connect(gain);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      paMasterGain.connect(gain);
      gain.connect(ctx.destination);
    }
    return { gain, panner };
  });

  function applyState(state) {
    const now = ctx.currentTime || 0;
    const mix = computeRestitutionPaMix(state.listenerPos, state.speakers, {
      blackout: state.blackout,
      active: state.active,
      scale: state.scale,
    });
    const ramp = state.blackout ? PA_BLACKOUT_RAMP_SECONDS : PA_RAMP_SECONDS;

    tone?.follow(mix.dryGain, state.blackout, state.staticOn ?? state.active);
    setParamSmooth(dryGain.gain, mix.dryGain, now, ramp);
    setParamSmooth(paMasterGain.gain, mix.paGain, now, ramp);

    // Update AudioListener from Venus's world position and camera heading.
    const listener = ctx.listener;
    if (listener && state.listenerPos) {
      if (listener.positionX && typeof listener.positionX.setValueAtTime === 'function') {
        listener.positionX.setValueAtTime(state.listenerPos.x, now);
        listener.positionY.setValueAtTime(state.listenerPos.y, now);
        listener.positionZ.setValueAtTime(state.listenerPos.z, now);
      } else if (typeof listener.setPosition === 'function') {
        listener.setPosition(state.listenerPos.x, state.listenerPos.y, state.listenerPos.z);
      }
      if (state.listenerForward) {
        if (listener.forwardX && typeof listener.forwardX.setValueAtTime === 'function') {
          listener.forwardX.setValueAtTime(state.listenerForward.x, now);
          listener.forwardY.setValueAtTime(state.listenerForward.y, now);
          listener.forwardZ.setValueAtTime(state.listenerForward.z, now);
          listener.upX.setValueAtTime(0, now);
          listener.upY.setValueAtTime(1, now);
          listener.upZ.setValueAtTime(0, now);
        } else if (typeof listener.setOrientation === 'function') {
          listener.setOrientation(
            state.listenerForward.x,
            state.listenerForward.y,
            state.listenerForward.z,
            0,
            1,
            0,
          );
        }
      }
    }

    for (let i = 0; i < speakerChannels.length; i++) {
      const channel = speakerChannels[i];
      const sp = state.speakers?.[i];
      const weight = mix.speakerWeights[i] ?? 0;
      setParamSmooth(channel.gain.gain, weight, now, ramp);

      if (channel.panner && sp) {
        if (channel.panner.positionX && typeof channel.panner.positionX.setValueAtTime === 'function') {
          channel.panner.positionX.setValueAtTime(sp.x, now);
          channel.panner.positionY.setValueAtTime(sp.y, now);
          channel.panner.positionZ.setValueAtTime(sp.z, now);
        } else {
          setSpatialCoord(null, channel.panner.setPosition?.bind(channel.panner), sp.x, sp.y, sp.z, now);
        }
        if (sp.dir) {
          if (channel.panner.orientationX && typeof channel.panner.orientationX.setValueAtTime === 'function') {
            channel.panner.orientationX.setValueAtTime(sp.dir.x, now);
            channel.panner.orientationY.setValueAtTime(sp.dir.y, now);
            channel.panner.orientationZ.setValueAtTime(sp.dir.z, now);
          } else if (typeof channel.panner.setOrientation === 'function') {
            channel.panner.setOrientation(sp.dir.x, sp.dir.y, sp.dir.z);
          }
        }
      }
    }

    return mix;
  }

  const bridge = getRestitutionPaBridge();
  bridge.listeners.add(applyState);
  applyState(bridge);

  return {
    dryGain,
    paMasterGain,
    highpass,
    hornPeak,
    lowpass,
    shaper,
    compressor,
    speakerChannels,
    applyState,
    dispose() {
      bridge.listeners.delete(applyState);
    },
  };
}
