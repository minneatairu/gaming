const WIDTH = 120;
const HEIGHT = 90;
const NORMAL_FPS = 6;
const FEED_RATES = [[NORMAL_FPS, NORMAL_FPS], [NORMAL_FPS, 3], [3, 2]];

export function createCameraFeedScheduler(secondView, thirdView) {
  const views = [secondView, thirdView];
  let nextView = 0;
  let sampleSeconds = 0;
  let sampleFrames = 0;
  let healthySamples = 0;
  let slowdown = 0;

  return (now, delta) => {
    if (!secondView.active && !thirdView.active) {
      sampleSeconds = sampleFrames = healthySamples = slowdown = 0;
      return;
    }

    // Sample the main animation cadence, including time spent on the panel feeds.
    sampleSeconds += Math.min(delta, 0.1);
    sampleFrames++;
    if (sampleSeconds >= 1) {
      const frameSeconds = sampleSeconds / sampleFrames;
      sampleSeconds = sampleFrames = 0;
      if (frameSeconds > 1 / 45) {
        slowdown = Math.max(slowdown, frameSeconds > 1 / 35 ? 2 : 1);
        healthySamples = 0;
      } else if (frameSeconds < 1 / 50) {
        if (++healthySamples >= 2) {
          slowdown = Math.max(0, slowdown - 1);
          healthySamples = 0;
        }
      } else {
        healthySamples = 0;
      }
    }

    const fps = FEED_RATES[slowdown === 1 && !thirdView.active ? 2 : slowdown];
    const otherView = 1 - nextView;
    const first = views[otherView].refreshRequested && !views[nextView].refreshRequested ? otherView : nextView;

    // Draw at most one feed per frame, giving new selections first access.
    if (views[first].render(now, fps[first])) nextView = 1 - first;
    else if (views[1 - first].render(now, fps[1 - first])) nextView = first;
  };
}

export function createSecondView({ THREE, renderer, scene, mainCamera, excludedLayer, button, panel, canvas, focusControl, getCupids, getSubject, name = 'Panel II', viewSide = 1, canOpen = () => true, onOpenChange }) {
  const context = canvas.getContext('2d');
  if (!context) {
    button.disabled = true;
    return { close() {}, render() {} };
  }

  const camera = new THREE.PerspectiveCamera(45, WIDTH / HEIGHT, 0.1, 150);
  const center = new THREE.Vector3();
  // Keep the feed on a fixed angle as its subject moves through the scene.
  const viewingDirection = new THREE.Vector3().set(4 * viewSide, 0, -3 * viewSide);
  const [previousButton, nextButton] = focusControl.querySelectorAll('button');
  const focusStatus = focusControl.querySelector('[role="status"]');
  let selectedCupidId = null;
  let target = null;
  let pixels;
  let frame;
  let lastFrameAt = -Infinity;
  let refreshRequested = false;

  function updateFocus(cupids) {
    const cupid = cupids.find(cupid => cupid.id === selectedCupidId) ?? cupids[0];
    selectedCupidId = cupid?.id ?? null;
    previousButton.disabled = nextButton.disabled = cupids.length < 2;
    const name = cupid?.guardName ?? '';
    if (focusStatus.textContent !== name) focusStatus.textContent = name;
    return cupid;
  }

  for (const [arrow, step] of [[previousButton, -1], [nextButton, 1]]) {
    arrow.addEventListener('click', () => {
      const cupids = getCupids();
      if (!target || cupids.length < 2) return;
      const index = Math.max(0, cupids.findIndex(cupid => cupid.id === selectedCupidId));
      selectedCupidId = cupids[(index + step + cupids.length) % cupids.length].id;
      updateFocus(cupids);
      refreshRequested = true;
    });
  }

  function setPanelVisible(visible) {
    if (panel.hasAttribute('data-visible') === visible) return;
    panel.toggleAttribute('data-visible', visible);
    panel.setAttribute('aria-hidden', String(!visible));
  }

  function close() {
    if (!target) return;
    target.dispose();
    target = null;
    pixels = frame = null;
    refreshRequested = false;
    setPanelVisible(false);
    if (focusControl.contains(focusControl.ownerDocument.activeElement)) button.focus({ preventScroll: true });
    focusControl.hidden = true;
    button.textContent = `Add ${name}`;
    button.setAttribute('aria-expanded', 'false');
    onOpenChange?.(false);
  }

  button.addEventListener('click', () => {
    if (target) return close();
    if (!canOpen()) return;
    target = new THREE.WebGLRenderTarget(WIDTH, HEIGHT);
    target.texture.colorSpace = THREE.SRGBColorSpace;
    pixels = new Uint8Array(WIDTH * HEIGHT * 4);
    frame = context.createImageData(WIDTH, HEIGHT);
    refreshRequested = true;
    updateFocus(getCupids());
    focusControl.hidden = false;
    button.textContent = `Close ${name}`;
    button.setAttribute('aria-expanded', 'true');
    onOpenChange?.(true);
  });

  return {
    close,
    get active() { return target !== null; },
    get refreshRequested() { return refreshRequested; },
    render(now, fps = NORMAL_FPS) {
      if (!target || (!refreshRequested && now - lastFrameAt < 1000 / fps)) return false;
      refreshRequested = false;
      lastFrameAt = now;
      const subject = getSubject(updateFocus(getCupids()));
      if (!subject) {
        setPanelVisible(false);
        return false;
      }

      subject.model.localToWorld(center.copy(subject.center));
      camera.position.copy(viewingDirection).setLength(subject.distance).add(center);
      camera.position.y += subject.distance * 0.2;
      camera.lookAt(center);
      camera.layers.mask = mainCamera.layers.mask;
      if (excludedLayer != null) camera.layers.disable(excludedLayer);

      const previousTarget = renderer.getRenderTarget();
      const updateShadows = renderer.shadowMap.autoUpdate;
      const shadowsNeedUpdate = renderer.shadowMap.needsUpdate;
      try {
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = false;
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(target, 0, 0, WIDTH, HEIGHT, pixels);
      } finally {
        renderer.setRenderTarget(previousTarget);
        renderer.shadowMap.autoUpdate = updateShadows;
        renderer.shadowMap.needsUpdate = shadowsNeedUpdate;
      }

      const stride = WIDTH * 4;
      for (let row = 0; row < HEIGHT; row++) {
        const start = (HEIGHT - 1 - row) * stride;
        frame.data.set(pixels.subarray(start, start + stride), row * stride);
      }
      context.putImageData(frame, 0, 0);
      setPanelVisible(true);
      return true;
    },
  };
}
