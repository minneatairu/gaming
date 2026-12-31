// Measure contacts from the rig, rather than assuming that every clip starts on
// a planted foot. Cache per action: all members retain their own animation phase.
export function createWalkFootsteps(THREE, model, mixer, onStrike) {
  const contacts = new WeakMap();
  function measure(action) {
    const duration = action.getClip().duration;
    const feet = [];
    model.traverse(node => {
      const name = (node.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (node.isBone && /^(?:mixamorig\d*|def|bip01)?(?:leftfoot|rightfoot|foot[lr]|[lr]foot)$/.test(name)) feet.push(node);
    });
    if (!feet.length) return {
      forward: [{ phase: 0, foot: null }, { phase: duration / 2, foot: null }],
      reverse: [{ phase: 0, foot: null }, { phase: duration / 2, foot: null }],
    };
    const count = 96;
    const heights = feet.map(() => []);
    const position = new THREE.Vector3();
    const savedTime = action.time;
    try {
      for (let i = 0; i < count; i++) {
        action.time = duration * i / count;
        mixer.update(0);
        feet.forEach((foot, j) => heights[j].push(foot.getWorldPosition(position).y));
      }
    } finally {
      action.time = savedTime;
      mixer.update(0);
    }
    function landingPhases(direction) {
      const phases = [];
      for (const [footIndex, values] of heights.entries()) {
        const min = Math.min(...values), max = Math.max(...values);
        if (!(max - min > 1e-5)) continue;
        // A foot lands when it descends into its planted band. Hysteresis keeps
        // tiny ankle motion during stance from becoming extra heel strikes.
        const low = min + (max - min) * 0.12;
        const high = min + (max - min) * 0.4;
        let armed = false;
        for (let i = 0; i < count * 2; i++) {
          const index = ((i * direction) % count + count) % count;
          const height = values[index];
          if (height >= high) armed = true;
          if (armed && height <= low) {
            if (i >= count) phases.push({ phase: index * duration / count, foot: feet[footIndex] });
            armed = false;
          }
        }
      }
      return phases.sort((a, b) => a.phase - b.phase);
    }
    return { forward: landingPhases(1), reverse: landingPhases(-1) };
  }
  return function update(action, previousTime, delta, enabled = true) {
    if (!enabled || !action || !(delta > 0)) return;
    const duration = action.getClip().duration;
    if (!(duration > 0)) return;
    let phases = contacts.get(action);
    if (!phases) contacts.set(action, phases = measure(action));
    const advance = delta * (mixer.timeScale ?? 1) * (action.getEffectiveTimeScale?.() ?? action.timeScale ?? 1);
    if (!Number.isFinite(advance) || advance === 0) return;
    // Never replay a backlog of clicks after a stalled frame or a seek.
    if (Math.abs(advance) >= duration) return;
    const end = previousTime + advance;
    for (const { phase, foot } of (advance > 0 ? phases.forward : phases.reverse)) {
      const startCycle = (previousTime - phase) / duration;
      const endCycle = (end - phase) / duration;
      const crossed = advance > 0
        ? Math.floor(endCycle + 1e-8) > Math.floor(startCycle + 1e-8)
        : Math.ceil(endCycle - 1e-8) < Math.ceil(startCycle - 1e-8);
      if (crossed) onStrike?.(foot);
    }
  };
}
