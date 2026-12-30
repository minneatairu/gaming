const DURATION = 4.2;
const ARRIVE_END = 0.9;
const RETURN_START = 3.3;
const clamp01 = t => Math.max(0, Math.min(1, t));
const smoother = t => t * t * t * (t * (t * 6 - 15) + 10);

export function createCupidDenialCinematic({ THREE, scene, sceneRoot, camera, controls, cameraClearance = null, onReturn }) {
  // Subtle short-range highlight so fine bronze relief remains crisp in macro close-up
  // even during NEPA blackouts, without altering the surrounding live street lighting.
  const closeHighlight = THREE.PointLight ? new THREE.PointLight(0xffddb0, 0, 14, 2) : null;
  if (closeHighlight) {
    closeHighlight.visible = false;
    scene.add(closeHighlight);
  }

  const bounds = new THREE.Box3();
  const size = new THREE.Vector3();
  const targetPos = new THREE.Vector3();
  const orbitCam = new THREE.Vector3();
  const dirVec = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  let shot = null;

  function chooseCamera(sphere, center) {
    bounds.setFromObject(sphere);
    bounds.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 1.5);
    const radius = maxDim * 0.5;
    const aspect = Math.max(0.75, camera.aspect || 1);
    const halfFovRad = ((camera.fov || 50) * Math.PI) / 360;
    const framedSpan = Math.max(size.y, size.x / aspect, size.z / aspect, 1.6);
    // Super close-up framing that fills the screen with the object while clearing camera.near.
    const distance = Math.max(radius * 1.95, (framedSpan * 0.44) / Math.tan(halfFovRad));

    // Approach from the live gameplay camera's side so the glide-in is direct and unobstructed.
    const baseDir = camera.position.clone().sub(center);
    baseDir.y = 0;
    if (baseDir.lengthSq() < 1e-4) baseDir.set(0, 0, 1);
    baseDir.normalize();

    const baseAngle = Math.atan2(baseDir.x, baseDir.z);
    const elevation = size.y * 0.14;
    return { baseAngle, distance, elevation, radius };
  }

  function applyViewBlend(oldView, blend) {
    if (!oldView || typeof camera.setViewOffset !== 'function') return;
    const keep = 1 - blend;
    camera.setViewOffset(
      oldView.fullWidth,
      oldView.fullHeight,
      oldView.offsetX * keep,
      oldView.offsetY * keep,
      oldView.width,
      oldView.height,
    );
  }

  function start({ sphere, release }) {
    if (shot || !sphere?.parent) return false;
    const center = bounds.setFromObject(sphere).getCenter(new THREE.Vector3());
    const composition = chooseCamera(sphere, center);
    shot = {
      sphere,
      release,
      center,
      ...composition,
      startYaw: sphere.rotation?.y ?? 0,
      elapsed: 0,
      oldCamera: camera.position.clone(),
      oldTarget: controls.target.clone(),
      oldEnabled: controls.enabled,
      oldView: camera.view?.enabled ? { ...camera.view } : null,
    };
    controls.enabled = false;
    if (closeHighlight) {
      closeHighlight.visible = true;
      closeHighlight.intensity = 0;
    }
    if (sceneRoot?.parentElement) sceneRoot.parentElement.dataset.cupidDenial = 'true';
    if (sceneRoot) sceneRoot.dataset.active = 'true';
    return true;
  }

  function finish() {
    if (!shot) return;
    const current = shot;
    shot = null;
    if (current.sphere?.rotation) current.sphere.rotation.y = current.startYaw;
    camera.position.copy(current.oldCamera);
    controls.target.copy(current.oldTarget);
    camera.lookAt(controls.target);
    if (current.oldView && typeof camera.setViewOffset === 'function') {
      const view = current.oldView;
      camera.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height);
    }
    controls.enabled = current.oldEnabled;
    if (closeHighlight) {
      closeHighlight.intensity = 0;
      closeHighlight.visible = false;
    }
    current.release?.();
    if (sceneRoot) delete sceneRoot.dataset.active;
    if (sceneRoot?.parentElement) delete sceneRoot.parentElement.dataset.cupidDenial;
    onReturn?.();
  }

  function update(delta) {
    if (!shot) return 0;
    const consumed = Math.min(Math.max(0, delta), DURATION - shot.elapsed);
    shot.elapsed += consumed;
    const t = shot.elapsed;

    const arrive = smoother(clamp01(t / ARRIVE_END));
    const leave = smoother(clamp01((t - RETURN_START) / (DURATION - RETURN_START)));
    const focusBlend = arrive * (1 - leave);

    // Smoothly rotate the object a full 360° in place while gliding around it in a gentle arc.
    const spinProgress = smoother(clamp01(t / (DURATION - 0.15)));
    if (shot.sphere?.rotation) {
      shot.sphere.rotation.y = shot.startYaw + spinProgress * Math.PI * 2;
    }

    const arcAngle = shot.baseAngle + (spinProgress - 0.5) * 0.52;
    const zoomFactor = 1 - 0.08 * Math.sin(clamp01(t / DURATION) * Math.PI);
    const desiredDist = shot.distance * zoomFactor;
    dirVec.set(Math.sin(arcAngle), 0, Math.cos(arcAngle));
    orbitCam.copy(shot.center)
      .addScaledVector(dirVec, desiredDist);
    orbitCam.y += shot.elevation;

    if (typeof cameraClearance === 'function') {
      const clearance = cameraClearance(shot.center, orbitCam);
      if (typeof clearance === 'number' && clearance < 1) {
        const safeT = Math.max(0.55, clearance * 0.94);
        orbitCam.lerpVectors(shot.center, orbitCam, safeT);
      }
    }

    camera.position.copy(shot.oldCamera).lerp(orbitCam, focusBlend);
    targetPos.copy(shot.oldTarget).lerp(shot.center, focusBlend);
    controls.target.copy(targetPos);
    applyViewBlend(shot.oldView, focusBlend);
    camera.lookAt(controls.target);

    if (closeHighlight) {
      sideVec.set(-dirVec.z, 0, dirVec.x);
      closeHighlight.position.copy(shot.center)
        .addScaledVector(dirVec, shot.radius * 2.1)
        .addScaledVector(sideVec, shot.radius * 0.9);
      closeHighlight.position.y += shot.radius * 1.4;
      closeHighlight.intensity = 1.15 * focusBlend;
    }

    if (t >= DURATION) finish();
    return consumed;
  }

  return {
    start,
    update,
    finish,
    get active() { return Boolean(shot); },
    dispose() {
      finish();
      if (closeHighlight) scene.remove(closeHighlight);
    },
  };
}
