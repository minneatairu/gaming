// How Venus's body absorbs a landing: springs set off by the real impact, so her
// depth, lean, arms and recovery follow the force, her direction and the surface.
const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));

export function createLandingResponse() {
  let hip = 0, hipSpeed = 0, omega = 12, damping = .62;
  let lean = 0, leanSpeed = 0, roll = 0, rollSpeed = 0, arms = 0, armSpeed = 0;
  let time = 0, force = 0, carryX = 0, carryZ = 0, edge = 0, edgeSide = 1;

  return {
    // impact: downward speed in street metres per second. forward/sideways: her speed
    // relative to the surface. soft: a roof that gives. edge: a foot met thin air.
    land({ impact = 0, forward = 0, sideways = 0, soft = false, edge: missed = 0, reducedMotion = false }) {
      force = clamp((impact - 2) / 8);
      const depth = Math.min(.44, .0145 * Math.max(0, impact) ** 1.5) * (soft ? 1.15 : 1) * (reducedMotion ? .6 : 1);
      // A light hop rebounds quickly; a heavy drop sinks and takes longer to rise.
      omega = (15 - 6 * force) * (soft ? .8 : 1);
      damping = soft ? .42 : .62;
      const root = Math.sqrt(1 - damping * damping);
      hip = 0;
      hipSpeed = depth * omega * Math.exp(damping / root * Math.acos(damping));
      lean = leanSpeed = roll = rollSpeed = arms = armSpeed = time = 0;
      carryX = clamp(sideways / 5, -1, 1);
      carryZ = clamp(forward / 5, -1, 1);
      edge = missed && !reducedMotion ? 1 : 0;
      edgeSide = missed < 0 ? -1 : 1;
      return .42 + .48 * force;
    },
    step(delta) {
      const steps = Math.max(1, Math.ceil(delta * 120)), dt = delta / steps;
      for (let i = 0; i < steps; i++) {
        time += dt;
        hipSpeed += (-omega * omega * hip - 2 * damping * omega * hipSpeed) * dt;
        hip += hipSpeed * dt;
        // Her torso, then her arms, follow the hips a beat later.
        const fading = Math.exp(-4.5 * time);
        const teeter = edge * Math.exp(-2.4 * time) * Math.sin(9 * time);
        leanSpeed += (150 * (hip * 1.25 + carryZ * .3 * fading - lean) - 17 * leanSpeed) * dt;
        lean += leanSpeed * dt;
        rollSpeed += (120 * (carryX * .28 * fading + teeter * .2 * edgeSide - roll) - 14 * rollSpeed) * dt;
        roll += rollSpeed * dt;
        armSpeed += (85 * (Math.min(1, hip * 2.6 + edge * fading * .8) - arms) - 10 * armSpeed) * dt;
        arms += armSpeed * dt;
      }
      return { hip, lean, roll, arms, force, time, edge };
    },
  };
}

// Where one foot can really stand: draw it in toward her body if there is nothing below,
// and bend that knee more if the surface there is higher. Everything is in her own frame.
export function placeLandingFoot({ foot, offsetX, offsetZ, floorAt, leg }) {
  for (const reach of [1, .5, 0]) {
    const x = offsetX * reach, z = offsetZ * reach;
    const y = floorAt ? floorAt(foot.x + x, foot.z + z) : 0;
    if (y > -.12 * leg || (!reach && !floorAt)) return { x, y: clamp(y, 0, .24 * leg), z, missed: reach < 1 };
  }
  return { x: 0, y: 0, z: 0, missed: true };
}
