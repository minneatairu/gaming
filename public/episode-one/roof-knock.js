const DOUBLE_TAP_MS = 450;
const CONTACTS = [.20, .39];
const END = .64;
export const ROOF_DEPARTURE_DELAY = CONTACTS[1] + .18;

export function createRoofKnock() {
  let pending = null;
  let gesture = null;
  return {
    get active() { return Boolean(gesture); },
    cancel() { pending = gesture = null; },
    press(bus, now) {
      if (gesture?.bus === bus) return;
      if (gesture) this.cancel();
      if (pending?.bus === bus && now - pending.time <= DOUBLE_TAP_MS) {
        gesture = { bus, time: 0, strike: 0 };
        pending = null;
        return true;
      } else pending = { bus, time: now };
    },
    update(bus, now, dt) {
      if ((pending && pending.bus !== bus) || (gesture && gesture.bus !== bus)) this.cancel();
      if (pending && now - pending.time > DOUBLE_TAP_MS) {
        pending = null;
        return { singleTap: true };
      }
      if (!gesture) return null;
      gesture.time += dt;
      if (gesture.strike < CONTACTS.length && gesture.time >= CONTACTS[gesture.strike]) {
        const strike = gesture.strike++;
        return { time: CONTACTS[strike], strike };
      }
      if (gesture.time >= END) { gesture = null; return null; }
      return { time: gesture.time, strike: null };
    },
  };
}

export function roofKnockLift(time) {
  const keys = [[0, .08], [.12, .28], [.20, 0], [.30, .22], [.39, 0], [.49, .13], [.64, .08]];
  for (let i = 1; i < keys.length; i++) {
    const [end, height] = keys[i];
    if (time <= end) {
      const [start, previous] = keys[i - 1];
      const t = Math.max(0, (time - start) / (end - start));
      return previous + (height - previous) * t * t * (3 - 2 * t);
    }
  }
  return .08;
}
