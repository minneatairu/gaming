// The weight in her ordinary movement. Her body lags a moment behind her feet, so she
// leans into a start, back from a stop and toward the inside of a turn.
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

export function createStrideWeight() {
  let slowX = 0, slowZ = 0, lean = 0, leanSpeed = 0, roll = 0, rollSpeed = 0;
  return {
    reset() { slowX = slowZ = lean = leanSpeed = roll = rollSpeed = 0; },
    // x and z: her velocity in street metres per second, in world axes. yaw: her heading.
    step(delta, { x = 0, z = 0, yaw = 0, reducedMotion = false }) {
      const steps = Math.max(1, Math.ceil(delta * 120)), dt = delta / steps;
      const sin = Math.sin(yaw), cos = Math.cos(yaw), amount = reducedMotion ? .4 : 1;
      for (let i = 0; i < steps; i++) {
        const follow = 1 - Math.exp(-dt / .2);
        slowX += (x - slowX) * follow;
        slowZ += (z - slowZ) * follow;
        const lagX = x - slowX, lagZ = z - slowZ;
        const forward = clamp((lagX * sin + lagZ * cos) * .085, -.26, .26) * amount;
        const side = clamp((lagX * cos - lagZ * sin) * .075, -.22, .22) * amount;
        leanSpeed += (260 * (forward - lean) - 27 * leanSpeed) * dt;
        lean += leanSpeed * dt;
        rollSpeed += (200 * (side - roll) - 24 * rollSpeed) * dt;
        roll += rollSpeed * dt;
      }
      return { lean, roll };
    },
  };
}
