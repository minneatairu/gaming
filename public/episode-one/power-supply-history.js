// Session-only NEPA timeline. The caller supplies active gameplay delta; pauses and
// cinematics therefore never enter the elapsed or downtime totals.
export function createPowerSupplyHistory() {
  let started = false;
  let elapsed = 0;
  let powered = true;
  let outages = 0;
  let downtime = 0;
  let transitions = [];
  let sincePublish = 0;
  const listeners = new Set();

  function snapshot() {
    return {
      started, elapsed, powered, outages, downtime,
      availability: elapsed > 0 ? Math.max(0, (elapsed - downtime) / elapsed * 100) : powered ? 100 : 0,
      transitions: transitions.map(entry => ({ ...entry })),
    };
  }
  function publish() {
    if (!listeners.size) return;
    const current = snapshot();
    for (const listener of listeners) listener(current);
  }
  return {
    getSnapshot: snapshot,
    subscribe(listener) {
      listeners.add(listener);
      listener(snapshot());
      return () => listeners.delete(listener);
    },
    reset() {
      started = false;
      elapsed = 0;
      powered = true;
      outages = 0;
      downtime = 0;
      transitions = [];
      sincePublish = 0;
      publish();
    },
    start(initialPowered = true) {
      if (started) return false;
      started = true;
      powered = Boolean(initialPowered);
      outages = powered ? 0 : 1;
      transitions = [{ time: 0, powered }];
      publish();
      return true;
    },
    setPowered(nextPowered) {
      if (!started || powered === Boolean(nextPowered)) return false;
      powered = Boolean(nextPowered);
      if (!powered) outages += 1;
      transitions.push({ time: elapsed, powered });
      publish();
      return true;
    },
    advance(delta) {
      if (!started || !Number.isFinite(delta) || delta <= 0) return;
      elapsed += delta;
      if (!powered) downtime += delta;
      sincePublish += delta;
      if (sincePublish >= 0.25) {
        sincePublish = 0;
        publish();
      }
    },
  };
}
