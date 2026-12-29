const DURATION = 1.8;
const smooth = t => t * t * (3 - 2 * t);

export function createCupidDenialCinematic({ THREE, sceneRoot, camera, controls, street, guards, audio, onReturn }) {
  const marker = document.createElement('div');
  marker.className = 'cupid-denial-marker';
  marker.hidden = true;
  marker.innerHTML = '<span class="cupid-denial-id"></span><strong>RB2 TRANSFER DENIED.</strong><small class="cupid-denial-title"></small>';
  sceneRoot.append(marker);
  const scan = document.createElement('div');
  scan.className = 'cupid-denial-scan';
  scan.hidden = true;
  sceneRoot.append(scan);
  const wipe = document.createElement('div');
  wipe.className = 'cupid-denial-wipe';
  wipe.hidden = true;
  sceneRoot.append(wipe);
  const probe = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const bounds = new THREE.Box3();
  const size = new THREE.Vector3();
  const localSize = new THREE.Vector3();
  const orientation = new THREE.Quaternion();
  let shot = null;

  function sound() {
    const { context, output, enabled } = audio();
    if (!enabled || !context || context.state !== 'running') return;
    const start = context.currentTime;
    for (const [index, frequency] of [420, 840, 630].entries()) {
      const at = start + index * .095;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(frequency, at);
      osc.frequency.exponentialRampToValueAtTime(frequency * 1.32, at + .065);
      gain.gain.setValueAtTime(.0001, at);
      gain.gain.exponentialRampToValueAtTime(.018, at + .009);
      gain.gain.exponentialRampToValueAtTime(.0001, at + .08);
      osc.connect(gain); gain.connect(output ?? context.destination);
      osc.start(at); osc.stop(at + .085);
    }
  }

  function chooseCamera(mesh, center) {
    bounds.setFromObject(mesh);
    bounds.getSize(size);
    mesh.geometry?.computeBoundingBox?.();
    mesh.geometry?.boundingBox?.getSize(localSize);
    mesh.getWorldQuaternion(orientation);
    const faceAxis = localSize.z < localSize.x * .65 ? new THREE.Vector3(0, 0, 1)
      : localSize.x < localSize.z * .65 ? new THREE.Vector3(1, 0, 0) : null;
    faceAxis?.applyQuaternion(orientation);
    const dominant = Math.max(size.x, size.y, size.z, 1);
    const distance = Math.max(4.8, Math.min(17, dominant * .82 / Math.tan(camera.fov * Math.PI / 360)));
    const base = Math.atan2(camera.position.z - center.z, camera.position.x - center.x);
    const angles = [0, .55, -.55, 1.15, -1.15, Math.PI];
    let best = null;
    for (const lift of [Math.max(1.4, size.y * .35), Math.max(7, size.y * 1.2), Math.max(12, size.y * 2)]) {
      for (const distanceScale of [1, 1.4, .8]) {
        for (const angle of angles) {
          const theta = base + angle + mesh.rotation.y;
          const candidate = new THREE.Vector3(
            center.x + Math.cos(theta) * distance * distanceScale,
            center.y + lift,
            center.z + Math.sin(theta) * distance * distanceScale,
          );
          if (!street.inspectionViewClear(candidate, center, null)) continue;
          ray.set(candidate, probe.copy(center).sub(candidate).normalize());
          ray.far = Math.max(.1, candidate.distanceTo(center) - dominant * .35);
          if (guards.some(guard => guard.model?.visible && ray.intersectObject(guard.model, true).length)) continue;
          ray.set(camera.position, probe.copy(candidate).sub(camera.position).normalize());
          ray.far = camera.position.distanceTo(candidate);
          const travelClear = street.inspectionViewClear(camera.position, candidate, null) &&
            !guards.some(guard => guard.model?.visible && ray.intersectObject(guard.model, true).length);
          const facing = faceAxis ? Math.abs(faceAxis.dot(probe.copy(candidate).sub(center).normalize())) : 1;
          const score = angle * angle + lift * .025 + (1 - facing) * 3 + (travelClear ? 0 : 2) + candidate.distanceToSquared(camera.position) * .0005;
          if (!best || score < best.score) best = { candidate, score, cut: !travelClear };
        }
      }
    }
    // The existing gameplay camera is the safe fallback if every close angle is obstructed.
    return best ?? { candidate: camera.position.clone(), cut: false };
  }

  function start({ sphere, release, lot, cupidName }) {
    if (shot || !sphere?.parent) return false;
    const center = sphere.getWorldPosition(new THREE.Vector3());
    const chosen = chooseCamera(sphere, center);
    shot = {
      sphere, release, center, closeCamera: chosen.candidate, cut: chosen.cut, elapsed: 0,
      oldCamera: camera.position.clone(), oldTarget: controls.target.clone(),
      oldEnabled: controls.enabled,
      oldView: camera.view?.enabled ? { ...camera.view } : null,
    };
    controls.enabled = false;
    camera.clearViewOffset?.();
    marker.querySelector('.cupid-denial-id').textContent = cupidName || 'CUPID';
    marker.querySelector('.cupid-denial-title').textContent = lot?.name || '';
    marker.hidden = false;
    scan.hidden = false;
    wipe.hidden = false;
    sound();
    return true;
  }

  function finish() {
    if (!shot) return;
    camera.position.copy(shot.oldCamera);
    controls.target.copy(shot.oldTarget);
    camera.lookAt(controls.target);
    if (shot.oldView) {
      const view = shot.oldView;
      camera.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height);
    }
    controls.enabled = shot.oldEnabled;
    shot.release?.();
    shot = null;
    marker.hidden = true;
    scan.hidden = true;
    wipe.hidden = true;
    onReturn?.();
  }

  function update(delta) {
    if (!shot) return;
    shot.elapsed = Math.min(DURATION, shot.elapsed + delta);
    const t = shot.elapsed;
    const blend = shot.cut ? (t < .16 || t >= 1.56 ? 0 : 1)
      : t < .32 ? smooth(t / .32) : t > 1.35 ? smooth((DURATION - t) / .45) : 1;
    wipe.style.opacity = shot.cut ? String(Math.max(0, 1 - Math.abs(t - .16) / .08, 1 - Math.abs(t - 1.56) / .08)) : '0';
    camera.position.copy(shot.oldCamera).lerp(shot.closeCamera, blend);
    controls.target.copy(shot.oldTarget).lerp(shot.center, blend);
    camera.lookAt(controls.target);
    const projected = shot.center.clone().project(camera);
    const inView = projected.z > -1 && projected.z < 1 && Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1;
    marker.style.left = `${(projected.x + 1) * 50}%`;
    marker.style.top = `${(1 - projected.y) * 50}%`;
    marker.style.opacity = inView ? String(Math.min(1, blend * 2)) : '0';
    scan.style.left = marker.style.left;
    scan.style.top = marker.style.top;
    scan.style.opacity = inView ? String(blend) : '0';
    if (t >= DURATION) finish();
  }

  return { start, update, finish, get active() { return Boolean(shot); }, dispose() { finish(); marker.remove(); scan.remove(); wipe.remove(); } };
}
