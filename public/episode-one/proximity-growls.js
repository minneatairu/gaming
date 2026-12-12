// Check encounters after movement, regardless of which navigation system moved them.
export function createProximityGrowls({ allowed, react }) {
  let cooldown = 0;
  const encountered = new Set();
  function reset() { cooldown = 0; encountered.clear(); }
  function update(delta, guards) {
    cooldown = Math.max(0, cooldown - delta);
    if (!allowed()) { encountered.clear(); return; }
    const visible = guards.filter(guard => guard?.hasLanded && guard.model?.visible &&
      !guard.handoffMotion && ['walking', 'resting'].includes(guard.state));
    const nearby = new Set();
    for (let i = 0; i < visible.length; i++) for (let j = i + 1; j < visible.length; j++) {
      const a = visible[i], b = visible[j];
      if (a.isMother && b.isMother || a.groupPatternTarget && b.groupPatternTarget) continue;
      const key = [a.id, b.id].sort().join(':');
      const distance = Math.hypot(a.model.position.x - b.model.position.x, a.model.position.z - b.model.position.z);
      const threshold = (a.radius || 3.5) + (b.radius || 3.5) + 8;
      if (distance > threshold + (encountered.has(key) ? 4 : 0)) continue;
      nearby.add(key);
      if (!encountered.has(key) && cooldown === 0 && react() !== false) {
        encountered.add(key);
        cooldown = 8;
      }
    }
    for (const key of encountered) if (!nearby.has(key)) encountered.delete(key);
  }
  return { update, reset };
}
