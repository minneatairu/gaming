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
      const duration = typeof shot.duration === "function" ? shot.duration() : shot.duration;
      elapsed = Math.min(elapsed + delta, duration);
      shot.frame?.(duration ? elapsed / duration : 1, elapsed, delta);
      if (elapsed === duration && shot.next?.() !== false) enter(index + 1);
    },
  };
}

export const bblShots = Object.freeze({
  achievement: 2.4, lapse: 4.5,
  title: 1.35, silence: 0.4, reveal: 2.2, orbit: 2.6,
  lapseSpeed: 7, cameraResponse: 6,
  orbitAngle: 0.95, orbitRadius: 20, tickStart: 0.44, tickEnd: 0.065,
  ambienceFloor: 0.09, heldReach: 3, heldPull: 3,
});
