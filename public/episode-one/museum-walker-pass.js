export const MUSEUM_WALKER_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/walker.glb';
export function chooseWalkerPassRoute(random = Math.random) {
  return { side: random() < .5 ? -1 : 1,
    startY: -.94 + (random() - .5) * .3, endY: -.94 + (random() - .5) * .3,
    startDepth: 16 + random() * 6, endDepth: 16 + random() * 6 };
}
export function walkerPassBeat(elapsed, route = { side: -1, startY: -.94, endY: -.94, startDepth: 18, endDepth: 18 }, aspect = 1, verticalFov = Math.PI / 3) {
  const t = Math.max(0, Math.min(1, elapsed / 8));
  const depth = route.startDepth + (route.endDepth - route.startDepth) * t;
  const x = route.side * (1.65 - 3.3 * t);
  const depthChange = route.endDepth - route.startDepth;
  const halfWidthFactor = Math.tan(verticalFov / 2) * aspect;
  const horizontalChange = halfWidthFactor * (-route.side * 3.3 * depth + x * depthChange);
  return { phase: t >= 1 ? 'complete' : t < .5 ? 'walk-in' : 'walk-out',
    x, y: route.startY + (route.endY - route.startY) * t, depth,
    yaw: Math.atan2(horizontalChange, -depthChange) };
}
export function walkerShuttleBeat(elapsed, route, crossings, aspect = 1, verticalFov = Math.PI / 3) {
  const done = elapsed >= crossings * 8;
  const leg = Math.min(crossings - 1, Math.floor(Math.max(0, elapsed) / 8));
  const returning = leg % 2 === 1;
  const currentRoute = returning ? { ...route, side: -route.side,
    startY: route.endY, endY: route.startY, startDepth: route.endDepth, endDepth: route.startDepth } : route;
  const beat = walkerPassBeat(done ? 8 : elapsed - leg * 8, currentRoute, aspect, verticalFov);
  return { ...beat, phase: done ? 'complete' : beat.phase };
}
export function walkerHeelBeats(previous, current) {
  if (previous == null) return [];
  return [.25, .75].filter(beat => previous <= current
    ? previous < beat && current >= beat
    : previous < beat || current >= beat);
}
export function prepareMuseumWalkerMaterial(material, tint, goldMaterial, isShoe, leopardMap) {
  const copy = (isShoe && goldMaterial ? goldMaterial : material).clone();
  if (!isShoe && leopardMap) {
    copy.color?.setHex(0xffffff);
    copy.map = leopardMap;
    copy.normalMap = copy.bumpMap = null;
    copy.metalnessMap = copy.roughnessMap = null;
    copy.metalness = 0.1;
    copy.roughness = 0.4;
  } else if (!isShoe && tint != null) {
    copy.color?.setHex(tint);
  }
  copy.depthTest = true;
  copy.depthWrite = true;
  return copy;
}
export function createMuseumWalkerPass({ THREE, loader, scene, camera, narrate, tint, goldMaterial, getLeopardMap = () => null, modelUrl = MUSEUM_WALKER_URL, playHeelSound = () => {} }) {
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  let model, root, mixer, walk, action, loading = false, requested = false, failed = false;
  let route = chooseWalkerPassRoute();
  let crossings = 2;
  let elapsed = 0, phase = 'waiting', height = 1, narrated = false, lastHeelPhase = null;
  function preload() {
    if (loading || model || failed) return;
    loading = true;
    loader.load(modelUrl, gltf => {
      loading = false;
      const walkClip = gltf.animations.find(clip => clip.name.toLowerCase() === 'walk') || gltf.animations.find(clip => /walk/i.test(clip.name));
      if (!walkClip) { failed = true; requested = false; phase = 'failed'; console.warn('Museum walker requires the walk clip.'); return; }
      model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const center = bounds.getCenter(new THREE.Vector3());
      height = Math.max(.001, bounds.max.y - bounds.min.y);
      const visual = new THREE.Group(); visual.add(model);
      visual.position.set(-center.x, -bounds.min.y, -center.z);
      root = new THREE.Group(); root.add(visual); group.add(root);
      const shoes = new Set();
      model.traverse(node => { if (/shoeone|shoetwo|^cowrie$/i.test(node.name || '')) node.traverse(child => { if (child.isMesh) shoes.add(child); }); });
      const leopardMap = getLeopardMap();
      model.traverse(node => {
        node.layers.enable(1);
        if (!node.isMesh) return;
        node.renderOrder = 900;
        const prepare = material => prepareMuseumWalkerMaterial(material, tint, goldMaterial, shoes.has(node),
          node.geometry?.getAttribute('uv') ? leopardMap : null);
        node.material = Array.isArray(node.material) ? node.material.map(prepare) : prepare(node.material);
      });
      mixer = new THREE.AnimationMixer(model);
      walk = mixer.clipAction(walkClip);
      if (requested) { requested = false; begin(); }
    }, undefined, error => {
      loading = false; failed = true; requested = false; phase = 'failed';
      console.warn('Museum walker could not load:', error);
    });
  }
  function switchAction(next) {
    if (next === action) return;
    next.reset().setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(1).play();
    if (action) action.crossFadeTo(next, .25, false);
    action = next;
  }
  function begin() {
    if (failed || requested) return;
    requested = true;
    if (!model) { phase = 'loading'; preload(); return; }
    route = chooseWalkerPassRoute();
    crossings = Math.random() < .5 ? 2 : 3;
    elapsed = 0; narrated = false; lastHeelPhase = null; phase = 'walk-in'; group.visible = true; root.rotation.y = beatAt(0).yaw;
    mixer.stopAllAction(); action = null; switchAction(walk);
    position();
  }
  function beatAt(time) { return walkerShuttleBeat(time, route, crossings, camera.aspect, THREE.MathUtils.degToRad(camera.fov)); }
  function position() {
    camera.updateMatrixWorld();
    group.position.copy(camera.getWorldPosition(new THREE.Vector3()));
    group.quaternion.copy(camera.getWorldQuaternion(new THREE.Quaternion()));
    const beat = beatAt(elapsed);
    const halfHeight = beat.depth * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const halfWidth = halfHeight * camera.aspect;
    // Slightly smaller foreground framing for the post-Idia crossing.
    root.scale.setScalar(halfHeight * (1.2 - beat.y) * 0.85 / height);
    root.position.set(beat.x * halfWidth, beat.y * halfHeight, -beat.depth);
  }
  function update(delta) {
    if (!group.visible) return;
    elapsed = Math.min(crossings * 8, elapsed + delta);
    switchAction(walk);
    const beat = beatAt(elapsed);
    root.rotation.y += Math.atan2(Math.sin(beat.yaw - root.rotation.y), Math.cos(beat.yaw - root.rotation.y)) * (1 - Math.exp(-5 * delta));
    mixer.update(delta);
    if (!narrated) { narrated = true; narrate('Outside the Museum', 'Venus returns', 12000); }
    phase = beat.phase;
    position();
    if (phase !== 'complete') {
      const duration = walk.getClip().duration;
      if (duration > 0) {
        const current = (walk.time % duration) / duration;
        for (const beat of walkerHeelBeats(lastHeelPhase, current)) {
          const location = root.getWorldPosition(new THREE.Vector3());
          playHeelSound(location.x, location.z);
        }
        lastHeelPhase = current;
      }
    }
    if (phase === 'complete') { group.visible = false; requested = false; mixer.stopAllAction(); }
  }
  function reset() { requested = false; phase = 'waiting'; group.visible = false; mixer?.stopAllAction(); action = null; lastHeelPhase = null; }
  return { preload, begin, update, reset,
    getNameAnchor(target) { return group.visible ? root.localToWorld(target.set(0, height * 0.68, 0)) : null; },
    get crossing() { return Math.min(crossings - 1, Math.floor(elapsed / 8)); },
    get active() { return ['loading', 'walk-in', 'walk-out'].includes(phase); }, get phase() { return phase; },
    get blocksReturn() { return phase === 'loading' || (group.visible && elapsed < 8); },
    get transitionPhase() { return group.visible && elapsed >= 8 ? 'complete' : phase; } };
}
