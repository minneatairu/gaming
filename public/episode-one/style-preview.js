// Draw the existing rig through an independent camera only when the preview
// changes. The regular game pass immediately redraws the shared canvas.
export function createStylePreview(THREE, scene, renderer) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let portraitButton;
  const context = canvas.getContext('2d');
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
  const layer = 29;
  camera.layers.set(layer);
  const viewport = new THREE.Vector4();
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  let model, dragging, angle = 0, visible = false, dirty = false;
  function invalidate() { dirty = true; }
  canvas.onpointerdown = event => {
    dragging = event.clientX;
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onlostpointercapture = () => { dragging = undefined; };
  canvas.onpointermove = event => {
    if (dragging === undefined) return;
    canvas.toggleAttribute('data-preview', true);
    angle -= (event.clientX - dragging) * 2 * Math.PI / canvas.clientWidth;
    dragging = event.clientX;
    invalidate();
  };
  function rotate(event) {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    canvas.toggleAttribute('data-preview', true);
    angle += event.key === 'ArrowLeft' ? .25 : -.25;
    invalidate();
  }
  const resize = new ResizeObserver(invalidate);
  function frame() {
    if (!visible || !model || !dirty || !canvas.clientWidth || !canvas.clientHeight) return;
    dirty = false;
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const surface = renderer.domElement;
    const height = Math.floor(Math.min(720, surface.height, surface.width / aspect));
    if (!height) return;
    canvas.width = Math.round(height * aspect);
    canvas.height = height;
    const radius = Math.max(size.y * .56, Math.hypot(size.x, size.z) * .58 / aspect);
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
    angle = 0;
    invalidate();
  }
  return {
    frame, invalidate,
    showLook(customized) {
      canvas.toggleAttribute('data-preview', Boolean(model));
      if (!customized) angle = 0;
    },
    setModel(next, variant) {
      portraitButton?.removeEventListener('keydown', rotate);
      portraitButton?.removeAttribute('aria-description');
      canvas.remove();
      const portrait = document.querySelector('#venus-character [data-portrait="' + variant + '"]');
      model = portrait ? next : null;
      canvas.toggleAttribute('data-preview', Boolean(model));
      if (!portrait) return;
      portrait.append(canvas);
      portraitButton = portrait.closest('button');
      portraitButton.setAttribute('aria-description', 'Drag or use left and right arrows to rotate.');
      portraitButton.addEventListener('keydown', rotate);
      fit();
    },
    show(open) {
      visible = open;
      if (open) { resize.observe(canvas); fit(); }
      else resize.disconnect();
    },
  };
}
