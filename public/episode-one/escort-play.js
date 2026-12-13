// The trail target is refreshed every frame. Override it only during a visit.
export function createEscortPlay(random = Math.random) {
  let wait = 0;
  let visit = null;
  let hop = 0;
  let height = 0;

  return function update(guard, leader, idle, delta, limit) {
    const dt = Math.min(delta, 0.05);
    height = Math.max(0, height - dt * 12);
    if (!idle) {
      wait = 0;
      visit = null;
      return height;
    }
    if (!visit) {
      if (!wait) wait = 3 + random() * 6;
      wait -= dt;
      if (wait > 0) return height;
      wait = 10 + random() * 10;
      const yaw = leader.rotation.y + (random() < 0.5 ? -0.32 : 0.32);
      const x = leader.position.x + 18 * Math.sin(yaw);
      const z = leader.position.z + 18 * Math.cos(yaw);
      if (Math.max(Math.abs(x), Math.abs(z)) > limit) return height;
      visit = { x, z, remaining: 10 };
      hop = 0;
    }
    // Only time out a blocked approach. Once hopping, hold this spot until Venus moves.
    if (hop === 0) visit.remaining -= dt;
    if (visit.remaining <= 0) {
      visit = null;
      return height;
    }

    const { position, rotation } = guard.model;
    guard.targetPosition.x = visit.x;
    guard.targetPosition.z = visit.z;
    if (Math.hypot(position.x - visit.x, position.z - visit.z) > 1) return height;

    const turn = Math.atan2(leader.position.x - position.x, leader.position.z - position.z) - rotation.y;
    rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * dt));
    if (Math.abs(Math.sin(turn / 2)) > 0.15) return height;

    if (hop >= 1.8) return 0;
    hop += dt;
    const beat = Math.floor(hop / 0.6);
    if (beat >= 3) return 0;
    const t = Math.min(1, (hop % 0.6) / 0.46);
    height = 4 * t * (1 - t) * (beat === 1 ? 2.4 : 1.7);
    return height;
  };
}
