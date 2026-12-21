// A frame-driven sequence keeps scripted time separate from the mission clock.
export function createCinematic(shots) {
  let index = -1;
  let elapsed = 0;
  function enter(next) {
    index = next;
    elapsed = 0;
    shots[index]?.enter?.();
  }
  return {
    start: () => enter(0),
    seek: enter,
    update(delta) {
      const shot = shots[index];
      if (!shot) return;
      elapsed = Math.min(elapsed + delta, shot.duration);
      shot.frame?.(shot.duration ? elapsed / shot.duration : 1, elapsed, delta);
      if (elapsed === shot.duration && shot.next?.() !== false) enter(index + 1);
    },
  };
}

export const bblShots = Object.freeze({
  achievement: 1.8, float: 5.2, entry: 1.8, lapse: 4.5,
  title: 1.35, silence: 0.4, reveal: 2.2, orbit: 2.6,
  lift: 1.7, bob: 0.26, lapseSpeed: 7, cameraResponse: 6,
  orbitAngle: 0.95, orbitRadius: 20, tickStart: 0.44, tickEnd: 0.065,
  ambienceFloor: 0.09, returnDuration: 0.6,
});
