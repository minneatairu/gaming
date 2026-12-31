// Venus in the vehicle side mirrors. Only the mirror she is nearest to shows her, and only
// while it can be seen, so the rest of the street pays nothing. A small portrait is drawn into
// a corner of the canvas before the street paints over it, then handed to the street as an
// image. Using the canvas means her materials need no second set of shaders.
const WIDTH = 288, HEIGHT = 416, FOV = 24;

export function createVanityMirror({ THREE, renderer, scene, street, hidden = [] }) {
  const gl = renderer.getContext();
  const camera = new THREE.PerspectiveCamera(FOV, WIDTH / HEIGHT, 1, 100);
  const viewport = new THREE.Vector4(), clearColor = new THREE.Color();
  const face = new THREE.Vector3(), toward = new THREE.Vector3(), right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let texture = null, current = null, strength = 0, disposed = false;

  function ensureTexture() {
    if (texture) return;
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WIDTH, HEIGHT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    renderer.resetState();
  }

  // Frames her face and shoulders from the mirror's side, a little wider when she is further off.
  function frame(mirror, player) {
    const height = player.height;
    player.facePosition(face);
    toward.set(mirror.x - face.x, 0, mirror.z - face.z);
    const reach = toward.length() || 1;
    toward.divideScalar(reach);
    right.crossVectors(up, toward);
    // The real glass is far above her; a gentler angle keeps the portrait flattering.
    toward.y = Math.min(0.28, Math.max(-0.1, (mirror.y - face.y) / reach * 0.35));
    toward.normalize();
    const tall = height * (0.44 + 0.34 * mirror.far);
    const distance = tall / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camera.aspect = mirror.aspect;
    // She slides through the glass as she walks past it.
    const sideways = (face.x - mirror.x) * right.x + (face.z - mirror.z) * right.z;
    const across = mirror.nx * right.x + mirror.nz * right.z;
    const facing = Math.max(0.3, mirror.front);
    const offset = Math.max(-1.3, Math.min(1.3, (sideways / reach - across) / facing * 0.45)) * tall / 2 * mirror.aspect;
    face.addScaledVector(right, -offset);
    face.y -= height * 0.075;
    camera.position.copy(face).addScaledVector(toward, distance);
    camera.near = Math.max(0.5, distance - height * 0.8);
    camera.far = distance + height * 2.2;
    camera.lookAt(face);
    camera.updateProjectionMatrix();
    // Across the glass and across the portrait can run opposite ways.
    return Math.sign(right.x * mirror.ax + right.z * mirror.az) || 1;
  }

  function capture() {
    const ratio = renderer.getPixelRatio();
    const autoClear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate, background = scene.background;
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(clearColor);
    renderer.getViewport(viewport);
    const shown = hidden.filter(object => object?.visible);
    try {
      for (const object of shown) object.visible = false;
      scene.background = null;
      renderer.autoClear = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setViewport(0, 0, WIDTH / ratio, HEIGHT / ratio);
      renderer.setScissor(0, 0, WIDTH / ratio, HEIGHT / ratio);
      renderer.setScissorTest(true);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, WIDTH, HEIGHT);
    } finally {
      renderer.setScissorTest(false);
      renderer.resetState();
      for (const object of shown) object.visible = true;
      scene.background = background;
      renderer.autoClear = autoClear;
      renderer.shadowMap.autoUpdate = shadows;
      renderer.setClearColor(clearColor, alpha);
      renderer.setViewport(viewport);
    }
  }

  return {
    // The mirror she can see herself in, for her to look at.
    get current() { return strength > 0.05 ? current : null; },
    get strength() { return strength; },
    update({ player, viewer, delta = 0, enabled = true }) {
      const model = player?.visibleModel;
      const fits = gl.drawingBufferWidth >= WIDTH && gl.drawingBufferHeight >= HEIGHT;
      const found = !disposed && enabled && fits && model?.visible !== false && model
        ? street.sideMirrorNear(model.position, viewer.position, current) : null;
      // Let one reflection fade before another mirror takes over.
      const same = found && current && found.vehicle === current.vehicle && found.side === current.side;
      if (found && (same || strength < 0.02)) current = found;
      const target = found && (same || current === found) ? found.clarity : 0;
      strength += (target - strength) * (1 - Math.exp(-Math.max(0, delta) * 9));
      if (!current || strength < 0.02 || !model) {
        if (!found) current = null;
        if (!target) strength = 0;
        street.setMirrorImage(null);
        return;
      }
      if (!same && current !== found) current = street.sideMirrorAt(current) ?? current;
      ensureTexture();
      const flip = frame(current, player);
      capture();
      street.setMirrorImage({ vehicle: current.vehicle, side: current.side, texture, strength, flip });
    },
    dispose() {
      disposed = true;
      street.setMirrorImage(null);
      if (texture) gl.deleteTexture(texture);
      texture = null;
    },
  };
}
