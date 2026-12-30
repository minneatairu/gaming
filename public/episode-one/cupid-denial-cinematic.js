const DURATION = 5;
const MESSAGE_START = 2.5;
const RETURN_START = 4.5;
const smooth = t => t * t * (3 - 2 * t);
const clamp01 = t => Math.max(0, Math.min(1, t));

export function createCupidDenialCinematic({ THREE, scene, sceneRoot, camera, controls, audio, onReturn }) {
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
  const letterboxTop = document.createElement('div');
  const letterboxBottom = document.createElement('div');
  letterboxTop.className = 'cupid-denial-letterbox cupid-denial-letterbox-top';
  letterboxBottom.className = 'cupid-denial-letterbox cupid-denial-letterbox-bottom';
  sceneRoot.append(letterboxTop, letterboxBottom);

  // Isolate the actual held Bronze on a dark stage. World geometry, traffic,
  // Venus and CUPIDs remain in place, but cannot cross this camera's layer.
  const ambient = new THREE.AmbientLight(0xffebd2, 1.05);
  const key = new THREE.DirectionalLight(0xffd6a6, 3.0);
  const rim = new THREE.DirectionalLight(0xb8c8d3, 1.15);
  for (const light of [ambient, key, rim]) {
    light.layers.set(2);
    light.visible = false;
    scene.add(light);
  }
  const bounds = new THREE.Box3();
  const size = new THREE.Vector3();
  const orientation = new THREE.Quaternion();
  let shot = null;

  function vocalize() {
    const { context, output, enabled } = audio();
    if (!enabled || !context || context.state !== 'running') return;
    const start = context.currentTime;
    // Three clipped, formant-shaped syllables: synthetic and recognizably vocal.
    for (const [index, formants] of [[510, 1250, 2250], [380, 1080, 2400], [620, 1550, 2750]].entries()) {
      const at = start + index * .22;
      const oscillator = context.createOscillator();
      oscillator.type = 'sawtooth';
      oscillator.frequency.setValueAtTime(146 - index * 17, at);
      oscillator.frequency.exponentialRampToValueAtTime(88 - index * 9, at + .2);
      for (let band = 0; band < formants.length; band++) {
        const filter = context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(formants[band], at);
        filter.frequency.linearRampToValueAtTime(formants[band] * .78, at + .2);
        filter.Q.value = 5 + band;
        const gain = context.createGain();
        gain.gain.setValueAtTime(.0001, at);
        gain.gain.exponentialRampToValueAtTime([.045, .021, .009][band], at + .025);
        gain.gain.exponentialRampToValueAtTime(.0001, at + .2);
        oscillator.connect(filter); filter.connect(gain); gain.connect(output ?? context.destination);
      }
      oscillator.start(at);
      oscillator.stop(at + .21);
    }
  }

  function chooseCamera(sphere, center) {
    bounds.setFromObject(sphere);
    bounds.getSize(size);
    sphere.getWorldQuaternion(orientation);
    const face = new THREE.Vector3(0, 0, 1).applyQuaternion(orientation);
    face.y = 0;
    if (face.lengthSq() < .01) face.set(0, 0, 1);
    face.normalize();
    const oldDirection = camera.position.clone().sub(center);
    oldDirection.y = 0;
    if (oldDirection.dot(face) < 0) face.negate();
    const side = new THREE.Vector3(-face.z, 0, face.x);
    const fit = Math.max(size.y, size.x / Math.max(.6, camera.aspect), size.z / Math.max(.6, camera.aspect), 2);
    const distance = Math.max(6, fit * .64 / Math.tan(camera.fov * Math.PI / 360));
    const composed = center.clone().addScaledVector(face, distance).addScaledVector(side, distance * .12);
    composed.y += size.y * .12;
    return { composed, face, side, distance };
  }

  function start({ sphere, release, lot, cupidName }) {
    if (shot || !sphere?.parent) return false;
    const center = bounds.setFromObject(sphere).getCenter(new THREE.Vector3());
    const composition = chooseCamera(sphere, center);
    const layers = [];
    sphere.traverse(node => { layers.push([node, node.layers.mask]); node.layers.set(2); });
    shot = {
      sphere, release, center, ...composition, layers, elapsed: 0, voiced: false,
      oldCamera: camera.position.clone(), oldTarget: controls.target.clone(),
      oldEnabled: controls.enabled, oldLayers: camera.layers.mask,
      oldBackground: scene.background, oldFog: scene.fog,
      oldView: camera.view?.enabled ? { ...camera.view } : null,
    };
    controls.enabled = false;
    camera.clearViewOffset?.();
    camera.layers.set(2);
    scene.background = new THREE.Color(0x101113);
    scene.fog = null;
    key.position.copy(center).addScaledVector(composition.face, composition.distance * .65)
      .addScaledVector(composition.side, -composition.distance * .65).add(new THREE.Vector3(0, size.y, 0));
    rim.position.copy(center).addScaledVector(composition.face, -composition.distance * .5)
      .addScaledVector(composition.side, composition.distance * .6).add(new THREE.Vector3(0, size.y * .6, 0));
    for (const light of [ambient, key, rim]) light.visible = true;
    marker.querySelector('.cupid-denial-id').textContent = cupidName || 'CUPID';
    marker.querySelector('.cupid-denial-title').textContent = lot?.name || '';
    sceneRoot.parentElement.dataset.cupidDenial = 'true';
    marker.hidden = true;
    scan.hidden = true;
    wipe.hidden = false;
    sceneRoot.dataset.active = 'true';
    return true;
  }

  function finish() {
    if (!shot) return;
    const current = shot;
    shot = null;
    camera.position.copy(current.oldCamera);
    controls.target.copy(current.oldTarget);
    camera.lookAt(controls.target);
    camera.layers.mask = current.oldLayers;
    if (current.oldView) {
      const view = current.oldView;
      camera.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height);
    }
    controls.enabled = current.oldEnabled;
    scene.background = current.oldBackground;
    scene.fog = current.oldFog;
    for (const [node, mask] of current.layers) node.layers.mask = mask;
    for (const light of [ambient, key, rim]) light.visible = false;
    current.release?.();
    marker.hidden = true;
    scan.hidden = true;
    wipe.hidden = true;
    delete sceneRoot.dataset.active;
    delete sceneRoot.parentElement.dataset.cupidDenial;
    onReturn?.();
  }

  function update(delta) {
    if (!shot) return 0;
    const consumed = Math.min(Math.max(0, delta), DURATION - shot.elapsed);
    shot.elapsed += consumed;
    const t = shot.elapsed;
    const arrival = smooth(clamp01(t / 1));
    const departure = smooth(clamp01((t - RETURN_START) / (DURATION - RETURN_START)));
    const hold = 1 - departure;
    const orbit = Math.sin((t - 1) * .48) * .045;
    const movingCamera = shot.composed.clone()
      .addScaledVector(shot.side, orbit * shot.distance)
      .addScaledVector(shot.face, -clamp01(t / RETURN_START) * shot.distance * .025);
    camera.position.copy(shot.oldCamera).lerp(movingCamera, arrival * hold);
    controls.target.copy(shot.oldTarget).lerp(shot.center, arrival * hold);
    camera.lookAt(controls.target);
    const messageVisible = t >= MESSAGE_START && t < RETURN_START;
    marker.hidden = !messageVisible;
    scan.hidden = !messageVisible;
    if (messageVisible && !shot.voiced) { shot.voiced = true; vocalize(); }
    marker.style.opacity = String(Math.min(1, (t - MESSAGE_START) / .2, (RETURN_START - t) / .2));
    scan.style.opacity = marker.style.opacity;
    wipe.style.opacity = String(Math.max(
      0, .85 * (1 - clamp01(t / .2)),
      clamp01((t - 4.82) / .18),
    ));
    if (t >= DURATION) finish();
    return consumed;
  }

  return {
    start, update, finish,
    get active() { return Boolean(shot); },
    dispose() {
      finish();
      marker.remove(); scan.remove(); wipe.remove(); letterboxTop.remove(); letterboxBottom.remove();
      for (const light of [ambient, key, rim]) scene.remove(light);
    },
  };
}
