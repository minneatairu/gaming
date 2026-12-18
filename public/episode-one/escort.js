// Follow the trail with a damped velocity, keeping motion tangent to nearby bodies.
export function moveEscort(guard, leader, guards, delta) {
  const dt = Math.min(delta, 0.05);
  if (!(dt > 0)) return 0;
  const p = guard.model.position;
  const dx = guard.targetPosition.x - p.x;
  const dz = guard.targetPosition.z - p.z;
  const distance = Math.hypot(dx, dz);
  // Catch up after a sprint without accelerating short approaches.
  const maxSpeed = Math.max(10, Math.min(40, distance * 2));
  const gain = distance < 0.025 ? 0 : Math.min(4, maxSpeed / distance);
  const ease = 1 - Math.exp(-16 * dt);
  const velocity = guard.escortVelocity ??= { x: 0, z: 0 };
  let vx = velocity.x + (dx * gain - velocity.x) * ease;
  let vz = velocity.z + (dz * gain - velocity.z) * ease;

  function avoid(other, radius) {
    const x = p.x - other.x;
    const z = p.z - other.z;
    const gap = Math.hypot(x, z);
    if (gap > radius + 3) return;
    const nx = gap ? x / gap : 1;
    const nz = gap ? z / gap : 0;
    const inward = -(vx * nx + vz * nz);
    const allowed = Math.max(-8, (gap - radius) * 4);
    if (inward <= allowed) return;
    // Preserve sideways travel. Bias a head-on approach toward a clear side.
    const tangent = vz * nx - vx * nz;
    const side = Math.abs(tangent) < 0.01 ? 1 : Math.sign(tangent);
    const beyond = dx * nx + dz * nz < -gap;
    const slide = !beyond ? 0 : Math.max(0, Math.min(4, inward - allowed, distance) - Math.abs(tangent));
    vx += nx * (inward - allowed) - nz * slide * side;
    vz += nz * (inward - allowed) + nx * slide * side;
  }

  for (const other of guards) {
    if (other !== guard && other.model?.visible) avoid(other.model.position, guard.radius + other.radius + 3);
  }
  avoid(leader.position, 12 + guard.radius);
  const scale = dt * Math.min(1, maxSpeed / Math.max(1, Math.hypot(vx, vz)));
  const x = p.x + vx * scale;
  const z = p.z + vz * scale;
  velocity.x = (x - p.x) / dt;
  velocity.z = (z - p.z) / dt;
  const speed = Math.hypot(velocity.x, velocity.z);
  if (speed > 0.01) {
    p.x = x;
    p.z = z;
  }
  if (speed > 0.35) {
    const turn = Math.atan2(velocity.x, velocity.z) - guard.model.rotation.y;
    guard.model.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-8 * dt));
  }
  return speed;
}
