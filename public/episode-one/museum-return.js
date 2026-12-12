export function chooseMuseumOpeningCast(guards, random = Math.random) {
  const shuffled = [...guards];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const count = Math.min(shuffled.length, random() < 0.5 ? 1 : 2);
  return { present: shuffled.slice(0, count), arriving: shuffled.slice(count) };
}

export function createMuseumReturn({ THREE, guards, camera, controls, world, onDetach, onArrive, onMuseumAppear }) {
  let entries = [], elapsed = 0, active = false, completed, museumShown = false, showMuseum = true;
  function begin(done, options = {}) {
    showMuseum = options.showMuseum !== false;
    elapsed = 0; active = true; completed = done; museumShown = false;
    const { present, arriving } = chooseMuseumOpeningCast(guards);
    const center = world.worldToLocal(controls.target.clone());
    const forward = world.worldToLocal(camera.position.clone()).sub(center); forward.y = 0; forward.normalize();
    const right = new THREE.Vector3(forward.z, 0, -forward.x);
    guards.forEach(onDetach);
    present.forEach(guard => { guard.model.visible = true; onArrive(guard); });
    entries = arriving.map((guard, index) => {
      const target = guard.model.position.clone();
      const angle = Math.random() * Math.PI * 2;
      const start = target.clone().addScaledVector(right, Math.cos(angle) * 100).addScaledVector(forward, Math.sin(angle) * 100);
      guard.model.position.copy(start);
      guard.model.rotation.y = Math.atan2(target.x - start.x, target.z - start.z);
      guard.handoffMotion = true;
      guard.model.visible = false;
      return { guard, target, delay: 1.5 + index * 1.7, speed: 7 + Math.random() * 3, started: false, arrived: false };
    });
  }
  function update(delta) {
    if (!active) return;
    elapsed += delta;
    for (const entry of entries) {
      if (entry.arrived || elapsed < entry.delay) continue;
      const { guard, target } = entry;
      if (!entry.started) {
        entry.started = true;
        guard.model.visible = true; guard.state = 'walking';
        guard.sitIdleAction?.fadeOut(0.4);
        guard.walkAction?.setEffectiveTimeScale(1).fadeIn(0.4).play();
        if (!museumShown) { museumShown = true; if (showMuseum) onMuseumAppear(); }
      }
      const direction = target.clone().sub(guard.model.position); direction.y = 0;
      const step = entry.speed * Math.min(delta, 0.1);
      if (direction.length() <= step) {
        guard.model.position.copy(target); entry.arrived = true; onArrive(guard);
      } else guard.model.position.addScaledVector(direction.normalize(), step);
      if (guard.haloGroup) {
        guard.haloGroup.visible = true; guard.haloGroup.scale.setScalar(1);
        guard.haloGroup.position.copy(guard.model.position);
        const offset = new THREE.Vector3(0, 0, guard.isMother ? 8.2 : 4.5)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), guard.model.rotation.y);
        guard.haloGroup.position.add(offset);
        guard.haloGroup.position.y += guard.isMother ? 31 : 17;
        guard.haloGroup.rotation.y += delta * 2;
      }
    }
    if (entries.every(entry => entry.arrived)) {
      if (!museumShown && showMuseum) onMuseumAppear();
      active = false; completed?.();
    }
  }
  return { begin, update, reset() { active = false; entries = []; completed = null; }, get active() { return active; } };
}
