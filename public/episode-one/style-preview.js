// Draw the existing rig through an independent camera only when the preview
// changes. The regular game pass immediately redraws the shared canvas.
export function createStylePreview(THREE, scene, renderer) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let portraitButton;
  let sessionPanel;
  let hintPending = false, hintStartedAt = null, pointerId;
  const hint = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  hint.setAttribute('data-orbit-hint', '');
  hint.setAttribute('viewBox', '0 0 120 44');
  hint.setAttribute('aria-hidden', 'true');
  hint.innerHTML = '<path d="M16 15C29 35 91 35 104 15M16 15l1 11m-1-11 11 2M104 15l-1 11m1-11-11 2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
  function dismissHint() {
    hintPending = false;
    hintStartedAt = null;
    hint.removeAttribute('data-active');
  }
  const context = canvas.getContext('2d');
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
  const layer = 29;
  camera.layers.set(layer);
  const viewport = new THREE.Vector4();
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  let model, dragging, angle = 0, visible = false, dirty = false;
  function invalidate() { dirty = true; }
  function endDrag() {
    dragging = undefined;
    canvas.removeAttribute('data-dragging');
    if (pointerId !== undefined && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    pointerId = undefined;
  }
  canvas.onpointerdown = event => {
    if (event.button !== 0 || !visible || !model) return;
    dismissHint();
    dragging = event.clientX;
    pointerId = event.pointerId;
    canvas.setAttribute('data-dragging', '');
    canvas.setPointerCapture(pointerId);
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = endDrag;
  canvas.onpointermove = event => {
    if (dragging === undefined || event.pointerId !== pointerId) return;
    angle -= (event.clientX - dragging) * 2 * Math.PI / Math.max(1, canvas.clientWidth);
    dragging = event.clientX;
    invalidate();
  };
  function rotate(event) {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    dismissHint();
    event.preventDefault();
    event.stopPropagation();
    canvas.toggleAttribute('data-preview', true);
    angle += event.key === 'ArrowLeft' ? .25 : -.25;
    invalidate();
  }
  const resize = new ResizeObserver(invalidate);
  function frame() {
    if (!visible || !model || !canvas.clientWidth || !canvas.clientHeight) return;
    const now = performance.now();
    if (hintPending) {
      hintPending = false;
      hintStartedAt = now;
      hint.setAttribute('data-active', '');
    }
    if (hintStartedAt !== null) {
      const elapsed = (now - hintStartedAt) / 1000;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
      const swing = Math.PI / 6;
      angle = reduced ? 0 : elapsed < .75 ? swing * ease(elapsed / .75)
        : elapsed < 1.75 ? swing * (1 - 2 * ease(elapsed - .75))
        : -swing * (1 - ease((elapsed - 1.75) / 1));
      if (elapsed >= 3) { angle = 0; dismissHint(); }
      invalidate();
    }
    if (!dirty) return;
    dirty = false;
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const surface = renderer.domElement;
    const height = Math.floor(Math.min(720, surface.height, surface.width / aspect));
    if (!height) return;
    canvas.width = Math.round(height * aspect);
    canvas.height = height;
    const radius = Math.max(size.y * .54, Math.hypot(size.x, size.z) * .56 / aspect);
    camera.top = radius;
    camera.bottom = -radius;
    camera.right = radius * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    const yaw = model.parent.rotation.y + angle;
    camera.position.set(50 * Math.sin(yaw), 3, 50 * Math.cos(yaw)).add(center);
    camera.lookAt(center);
    const ratio = renderer.getPixelRatio();
    renderer.getViewport(viewport);
    const shadows = renderer.shadowMap.enabled;
    const nodes = [];
    model.traverse(node => { if (node.isMesh) nodes.push(node); });
    scene.children.forEach(node => { if (node.isLight && node.layers.isEnabled(0)) nodes.push(node); });
    try {
      nodes.forEach(node => node.layers.enable(layer));
      renderer.shadowMap.enabled = false;
      renderer.setViewport(0, 0, canvas.width / ratio, height / ratio);
      renderer.render(scene, camera);
      context.drawImage(surface, 0, surface.height - height, canvas.width, height, 0, 0, canvas.width, height);
    } finally {
      nodes.forEach(node => node.layers.disable(layer));
      renderer.shadowMap.enabled = shadows;
      renderer.setViewport(viewport);
    }
  }
  function fit() {
    if (!model || !visible) return;
    model.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3().setFromObject(model, true);
    bounds.getCenter(center);
    bounds.getSize(size);
    invalidate();
  }
  return {
    frame, invalidate,
    showLook() {
      canvas.toggleAttribute('data-preview', Boolean(model));
    },
    setModel(next, variant) {
      portraitButton?.removeEventListener('keydown', rotate);
      portraitButton?.removeAttribute('aria-description');
      endDrag();
      canvas.remove();
      hint.remove();
      const portrait = document.querySelector('#venus-character [data-portrait="' + variant + '"]');
      model = portrait ? next : null;
      canvas.toggleAttribute('data-preview', Boolean(model));
      if (!portrait) return;
      portrait.append(canvas, hint);
      portraitButton = portrait.closest('button');
      portraitButton.setAttribute('aria-description', 'Drag or use left and right arrows to rotate.');
      portraitButton.addEventListener('keydown', rotate);
      fit();
    },
    show(open) {
      if (visible === open) return;
      visible = open;
      if (open) {
        angle = 0;
        hintPending = true;
        sessionPanel = document.getElementById('players-dialog');
        sessionPanel?.addEventListener('pointerdown', dismissHint, true);
        sessionPanel?.addEventListener('keydown', dismissHint, true);
        resize.observe(canvas);
        fit();
      } else {
        dismissHint();
        endDrag();
        sessionPanel?.removeEventListener('pointerdown', dismissHint, true);
        sessionPanel?.removeEventListener('keydown', dismissHint, true);
        sessionPanel = null;
        resize.disconnect();
      }
    },
  };
}
