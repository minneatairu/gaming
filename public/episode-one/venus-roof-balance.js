// Only posture choices are random. Balance responds to measured vehicle motion.
export function createRoofBalance(random = Math.random) {
  // The vehicle and she are not moved by quite the same step each frame, so from one frame to the next its speed seems to jump
  // about. It is measured over a stretch of time instead, or she would feel jolts on the smoothest road.
  const STRETCH = .16;
  let last = null, velocity = null, since = 0, acceleration = 0, turn = 0, speed = 0, hold = 0, posture = 0, time = 0;
  let forward = 0, lateral = 0, weight = 0, gaze = 0, blend = 0;
  return {
    update(delta, vehicle, active) {
      const dt = Math.max(0, Math.min(delta, .1));
      if (!active || !vehicle) { last = null; velocity = null; since = acceleration = turn = speed = 0; blend = 0; return null; }
      time += dt; hold -= dt;
      if (hold <= 0) { posture = (posture + 1 + Math.floor(random() * 3)) % 4; hold = 4 + random() * 6; }
      const smooth = 1 - Math.exp(-4 * dt);
      if (last?.vehicle !== vehicle) { last = { vehicle, x: vehicle.x, z: vehicle.z, a: vehicle.a }; velocity = null; since = acceleration = turn = speed = 0; }
      since += dt;
      if (since >= STRETCH) {
        const next = { x: (vehicle.x - last.x) / since, z: (vehicle.z - last.z) / since };
        if (velocity) acceleration = ((next.x - velocity.x) * Math.sin(vehicle.a) + (next.z - velocity.z) * Math.cos(vehicle.a)) / since;
        speed = Math.hypot(next.x, next.z);
        turn = Math.atan2(Math.sin(vehicle.a - last.a), Math.cos(vehicle.a - last.a)) / since * speed;
        velocity = next;
        last = { vehicle, x: vehicle.x, z: vehicle.z, a: vehicle.a };
        since = 0;
      }
      const clamp = value => Math.max(-.16, Math.min(.16, value));
      forward += (clamp(acceleration * .018) - forward) * smooth;
      lateral += (clamp(turn * .025) - lateral) * smooth;
      weight += ((posture === 1 ? .035 : posture === 3 ? -.025 : 0) - weight) * (1 - Math.exp(-1.4 * dt));
      gaze += ((posture === 1 ? .22 : posture === 3 ? -.28 : 0) - gaze) * (1 - Math.exp(-1.2 * dt));
      blend += (1 - blend) * (1 - Math.exp(-6 * dt));
      return { posture, forward, lateral, weight, gaze, blend, speed, breath: Math.sin(time * 1.5) * .008, alert: Math.min(1, (Math.abs(forward) + Math.abs(lateral)) * 4) };
    },
  };
}

// Rider attachment is owned by physics. This timer only decides when she settles into her crouch.
export function createRoofIdleDelay(seconds = 3) {
  let vehicle = null, remaining = 0;
  return {
    update(delta, roof, idle, moving = false) {
      if (vehicle !== roof || !roof) remaining = 0;
      vehicle = roof;
      if (!roof) return false;
      if (moving) remaining = seconds;
      else if (idle) remaining = Math.max(0, remaining - Math.max(0, delta));
      return idle && !moving && remaining === 0;
    },
  };
}
