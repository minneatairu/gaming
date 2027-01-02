// Cached Studio Portrait Capture for the Society of the Home Leopards.
//
// Generates and caches 3:4 bust portraits directly from the live Three.js character
// instances (VENUS + the other members) without continuous portrait rendering, extra GLB
// loads, or keeping the four additional Society instances active outside Shots 4 and 5.

import {
  SOCIETY_MEMBER_IDS,
  SOCIETY_NPC_MEMBER_IDS,
} from './society-presets.js?v=society-v1';

export const SOCIETY_PORTRAIT_WIDTH = 240;
export const SOCIETY_PORTRAIT_HEIGHT = 320;
export const SOCIETY_PORTRAIT_ASPECT = SOCIETY_PORTRAIT_WIDTH / SOCIETY_PORTRAIT_HEIGHT;
export const SOCIETY_PORTRAIT_LAYER = 28;
export const SOCIETY_PORTRAIT_FOV = 30;
export const SOCIETY_PORTRAITS_EVENT = 'society-portraits-updated';

/**
 * Pure camera framing helper for 3:4 head-and-shoulders editorial portraits.
 * Frames top-of-head with subtle oval headroom, full bronze face/sunglasses,
 * shoulders, and upper leopard-print torso so each colorway reads clearly.
 */
export function computePortraitCameraFrame({
  centerX,
  centerZ,
  topY,
  height,
  facingYaw = 0,
  fov = SOCIETY_PORTRAIT_FOV,
  yawOffset = 0.14,
}) {
  const safeHeight = Math.max(1, Number.isFinite(height) ? height : 10.6);
  const halfFovRad = (fov * Math.PI) / 360;
  // Visible vertical span covers ~46% of character height (head + neck + shoulders + upper torso).
  const halfVisibleHeight = safeHeight * 0.23;
  const distance = halfVisibleHeight / Math.tan(halfFovRad);
  const targetY = topY - safeHeight * 0.19;
  const portraitYaw = facingYaw + yawOffset;

  return {
    fov,
    distance,
    portraitYaw,
    position: {
      x: centerX + Math.sin(portraitYaw) * distance,
      y: targetY + safeHeight * 0.024,
      z: centerZ + Math.cos(portraitYaw) * distance,
    },
    target: {
      x: centerX,
      y: targetY,
      z: centerZ,
    },
  };
}

/**
 * Builds a deterministic cache key for Venus's current player customization state.
 */
export function computeVenusPortraitSignature(venusStyle, variant = 'B') {
  const styleSig = typeof venusStyle?.getSignature === 'function'
    ? venusStyle.getSignature()
    : 'default';
  return `venus:${variant || 'B'}:${styleSig}`;
}

/**
 * Builds a deterministic cache key for a Society NPC member's current colorway and form.
 */
export function computeNpcPortraitSignature(memberId, colorRegistry, form = 'B') {
  const preset = colorRegistry?.get?.(memberId);
  const base = preset?.baseColor || '';
  const spot = preset?.spotColor || '';
  return `${memberId}:${form || 'B'}:${base}:${spot}`;
}

function paintStudioBackdrop(ctx, width, height) {
  ctx.clearRect(0, 0, width, height);
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.34,
    width * 0.06,
    width * 0.5,
    height * 0.48,
    height * 0.68,
  );
  grad.addColorStop(0, '#221a20');
  grad.addColorStop(0.55, '#120e12');
  grad.addColorStop(1, '#060507');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

function encodeCanvasDataUrl(canvas) {
  try {
    const webp = canvas.toDataURL('image/webp', 0.9);
    if (typeof webp === 'string' && webp.startsWith('data:image/webp')) return webp;
  } catch {
    // Fallback to PNG below.
  }
  return canvas.toDataURL('image/png');
}

function isMeshEligibleForPortrait(node) {
  if (!node?.isMesh) return false;
  // Walk ancestors to respect hidden accessories / inactive variant meshes.
  let cursor = node;
  while (cursor) {
    if (cursor.visible === false) return false;
    cursor = cursor.parent;
  }
  return true;
}

export function createSocietyPortraitCache({
  THREE,
  scene,
  renderer,
  idiaPlayer,
  ensemble,
  venusStyle = null,
  colorRegistry = null,
  renderMainFrame = null,
  onUpdate = null,
  width = SOCIETY_PORTRAIT_WIDTH,
  height = SOCIETY_PORTRAIT_HEIGHT,
  createCanvas = null,
}) {
  const cache = new Map(); // memberId -> { signature, dataUrl }
  const listeners = new Set();
  const aspect = width / height;
  const portraitCamera = new THREE.PerspectiveCamera(SOCIETY_PORTRAIT_FOV, aspect, 0.1, 200);
  portraitCamera.layers.set(SOCIETY_PORTRAIT_LAYER);

  // Dedicated studio lights active exclusively on SOCIETY_PORTRAIT_LAYER during snapshot capture.
  const lightRig = new THREE.Group();
  lightRig.name = 'society-portrait-studio-lights';
  const hemiLight = new THREE.HemisphereLight(0xfff5ec, 0x261724, 1.35);
  const keyLight = new THREE.DirectionalLight(0xfff6e8, 2.25);
  const rimLight = new THREE.DirectionalLight(0xf2bed6, 1.35);
  const fillLight = new THREE.DirectionalLight(0xdce8ff, 0.72);
  hemiLight.layers.set(SOCIETY_PORTRAIT_LAYER);
  keyLight.layers.set(SOCIETY_PORTRAIT_LAYER);
  rimLight.layers.set(SOCIETY_PORTRAIT_LAYER);
  fillLight.layers.set(SOCIETY_PORTRAIT_LAYER);
  lightRig.add(hemiLight, keyLight, keyLight.target, rimLight, rimLight.target, fillLight, fillLight.target);

  const prevViewport = new THREE.Vector4();
  const prevScissor = new THREE.Vector4();
  const prevClearColor = new THREE.Color();
  const boundsBox = new THREE.Box3();
  const boundsSize = new THREE.Vector3();
  const boundsCenter = new THREE.Vector3();
  const headProbe = new THREE.Vector3();
  const worldPosProbe = new THREE.Vector3();

  let scratchCanvas = null;
  let scratchCtx = null;
  let captureQueue = Promise.resolve();
  let renderCount = 0;
  let disposed = false;

  function ensureCanvas() {
    if (scratchCanvas && scratchCtx) return { canvas: scratchCanvas, ctx: scratchCtx };
    if (typeof createCanvas === 'function') {
      scratchCanvas = createCanvas(width, height);
    } else if (typeof document !== 'undefined') {
      scratchCanvas = document.createElement('canvas');
      scratchCanvas.width = width;
      scratchCanvas.height = height;
    }
    scratchCtx = scratchCanvas?.getContext?.('2d') || null;
    return { canvas: scratchCanvas, ctx: scratchCtx };
  }

  function getSnapshot() {
    const map = {};
    for (const [id, entry] of cache) {
      if (entry?.dataUrl) map[id] = entry.dataUrl;
    }
    return map;
  }

  function emitUpdate() {
    const snapshot = getSnapshot();
    onUpdate?.(snapshot);
    for (const listener of listeners) {
      try {
        listener(snapshot);
      } catch {
        // Ignore subscriber failures.
      }
    }
    if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent(SOCIETY_PORTRAITS_EVENT, { detail: snapshot }));
    }
  }

  function getMemberSignature(memberId) {
    if (memberId === 'society-venus') {
      return computeVenusPortraitSignature(venusStyle, idiaPlayer?.variant || 'B');
    }
    return computeNpcPortraitSignature(memberId, colorRegistry, 'B');
  }

  function isCachedAndFresh(memberId) {
    const entry = cache.get(memberId);
    if (!entry?.dataUrl) return false;
    return entry.signature === getMemberSignature(memberId);
  }

  function positionStudioLights(frame) {
    const tx = frame.target.x;
    const ty = frame.target.y;
    const tz = frame.target.z;
    const d = frame.distance;
    const yaw = frame.portraitYaw;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    keyLight.position.set(
      tx + fwdX * d * 1.15 - rightX * d * 0.72,
      ty + d * 0.85,
      tz + fwdZ * d * 1.15 - rightZ * d * 0.72,
    );
    keyLight.target.position.set(tx, ty, tz);
    keyLight.target.updateMatrixWorld();

    fillLight.position.set(
      tx + fwdX * d * 1.05 + rightX * d * 0.9,
      ty - d * 0.15,
      tz + fwdZ * d * 1.05 + rightZ * d * 0.9,
    );
    fillLight.target.position.set(tx, ty, tz);
    fillLight.target.updateMatrixWorld();

    rimLight.position.set(
      tx - fwdX * d * 0.95 + rightX * d * 0.85,
      ty + d * 0.9,
      tz - fwdZ * d * 0.95 + rightZ * d * 0.85,
    );
    rimLight.target.position.set(tx, ty + d * 0.12, tz);
    rimLight.target.updateMatrixWorld();
  }

  function captureObjectPortrait(rootObj, visualObj, { facingYaw = 0, fallbackHeight = 10.6, headWorldPos = null } = {}) {
    if (!rootObj || !visualObj || !renderer || !scene) return null;
    const { canvas, ctx } = ensureCanvas();
    if (!canvas || !ctx) return null;

    const surface = renderer.domElement;
    if (!surface || !surface.width || !surface.height) return null;

    rootObj.updateMatrixWorld(true);
    visualObj.updateWorldMatrix(true, true);
    boundsBox.setFromObject(visualObj);

    let centerX;
    let centerZ;
    let topY;
    let subjectHeight;

    if (!boundsBox.isEmpty()) {
      boundsBox.getCenter(boundsCenter);
      boundsBox.getSize(boundsSize);
      centerX = boundsCenter.x;
      centerZ = boundsCenter.z;
      topY = boundsBox.max.y;
      subjectHeight = Math.max(boundsSize.y, fallbackHeight * 0.82);
    } else if (headWorldPos) {
      centerX = headWorldPos.x;
      centerZ = headWorldPos.z;
      topY = headWorldPos.y + fallbackHeight * 0.08;
      subjectHeight = fallbackHeight;
    } else {
      rootObj.getWorldPosition(worldPosProbe);
      centerX = worldPosProbe.x;
      centerZ = worldPosProbe.z;
      topY = worldPosProbe.y + fallbackHeight;
      subjectHeight = fallbackHeight;
    }

    const frame = computePortraitCameraFrame({
      centerX,
      centerZ,
      topY,
      height: subjectHeight,
      facingYaw,
    });

    portraitCamera.fov = frame.fov;
    portraitCamera.aspect = aspect;
    portraitCamera.position.set(frame.position.x, frame.position.y, frame.position.z);
    portraitCamera.lookAt(frame.target.x, frame.target.y, frame.target.z);
    portraitCamera.updateProjectionMatrix();
    portraitCamera.updateMatrixWorld(true);

    positionStudioLights(frame);

    const drawHeight = Math.max(1, Math.floor(Math.min(height, surface.height, surface.width / aspect)));
    const drawWidth = Math.max(1, Math.round(drawHeight * aspect));
    const ratio = typeof renderer.getPixelRatio === 'function' ? renderer.getPixelRatio() : 1;

    const meshNodes = [];
    visualObj.traverse(node => {
      if (isMeshEligibleForPortrait(node)) meshNodes.push(node);
    });
    if (!meshNodes.length) return null;

    renderer.getViewport(prevViewport);
    renderer.getScissor(prevScissor);
    const prevScissorTest = typeof renderer.getScissorTest === 'function' ? renderer.getScissorTest() : false;
    renderer.getClearColor(prevClearColor);
    const prevClearAlpha = typeof renderer.getClearAlpha === 'function' ? renderer.getClearAlpha() : 1;
    const prevBackground = scene.background;
    const prevFog = scene.fog;
    const prevShadowEnabled = renderer.shadowMap ? renderer.shadowMap.enabled : false;
    const prevAutoClear = renderer.autoClear;

    try {
      for (const mesh of meshNodes) mesh.layers.enable(SOCIETY_PORTRAIT_LAYER);
      scene.add(lightRig);
      scene.background = null;
      scene.fog = null;
      if (renderer.shadowMap) renderer.shadowMap.enabled = false;
      renderer.autoClear = true;
      renderer.setClearColor(0x000000, 0);
      renderer.setScissorTest(true);
      renderer.setViewport(0, 0, drawWidth / ratio, drawHeight / ratio);
      renderer.setScissor(0, 0, drawWidth / ratio, drawHeight / ratio);
      renderer.clear(true, true, true);
      renderer.render(scene, portraitCamera);

      paintStudioBackdrop(ctx, width, height);
      ctx.drawImage(
        surface,
        0,
        surface.height - drawHeight,
        drawWidth,
        drawHeight,
        0,
        0,
        width,
        height,
      );
      renderCount += 1;
      return encodeCanvasDataUrl(canvas);
    } finally {
      for (const mesh of meshNodes) mesh.layers.disable(SOCIETY_PORTRAIT_LAYER);
      scene.remove(lightRig);
      scene.background = prevBackground;
      scene.fog = prevFog;
      if (renderer.shadowMap) renderer.shadowMap.enabled = prevShadowEnabled;
      renderer.autoClear = prevAutoClear;
      renderer.setClearColor(prevClearColor, prevClearAlpha);
      renderer.setViewport(prevViewport);
      renderer.setScissor(prevScissor);
      renderer.setScissorTest(prevScissorTest);
    }
  }

  async function captureVenusPortrait() {
    const root = idiaPlayer?.visibleModel;
    if (!root) return null;
    const prevVisible = root.visible;
    const motionGroup = root.children?.[0] || root;
    const prevMotionVisible = motionGroup.visible;
    const innerVisual = motionGroup !== root && motionGroup.children?.[0] ? motionGroup.children[0] : motionGroup;
    const prevInnerVisible = innerVisual.visible;
    try {
      root.visible = true;
      motionGroup.visible = true;
      innerVisual.visible = true;
      const head = typeof idiaPlayer.facePosition === 'function'
        ? idiaPlayer.facePosition(headProbe)
        : null;
      const dataUrl = captureObjectPortrait(root, innerVisual, {
        facingYaw: root.rotation?.y ?? 0,
        fallbackHeight: idiaPlayer.height ?? 10.6,
        headWorldPos: head,
      });
      if (dataUrl) {
        cache.set('society-venus', {
          signature: getMemberSignature('society-venus'),
          dataUrl,
        });
      }
      return dataUrl;
    } finally {
      innerVisual.visible = prevInnerVisible;
      motionGroup.visible = prevMotionVisible;
      root.visible = prevVisible;
    }
  }

  async function captureNpcPortrait(memberId) {
    if (!ensemble) return null;
    const member = ensemble.getMember?.(memberId);
    if (!member) return null;
    const wasActive = member.active;
    const prevX = member.root.position.x;
    const prevY = member.root.position.y;
    const prevZ = member.root.position.z;
    const prevYaw = member.root.rotation.y;

    try {
      const prepared = await member.ensureForm('B');
      if (!prepared?.visual) return null;

      if (!wasActive) {
        member.setPosition(0, -6, -44);
        member.setRotationY(0);
        member.setActive(true);
        member.setAnimation('idle', { phaseOffset: 0.2 });
        member.update(0);
      }

      const head = typeof member.getHeadWorldPosition === 'function'
        ? member.getHeadWorldPosition(headProbe)
        : null;
      const dataUrl = captureObjectPortrait(member.root, prepared.visual, {
        facingYaw: member.root.rotation?.y ?? 0,
        fallbackHeight: member.height ?? 10.6,
        headWorldPos: head,
      });
      if (dataUrl) {
        cache.set(memberId, {
          signature: getMemberSignature(memberId),
          dataUrl,
        });
      }
      return dataUrl;
    } finally {
      if (!wasActive) {
        member.setActive(false);
        member.setPosition(prevX, prevY, prevZ);
        member.setRotationY(prevYaw);
      }
    }
  }

  function ensurePortraits(memberIds = SOCIETY_MEMBER_IDS, { force = false } = {}) {
    if (disposed) return Promise.resolve(getSnapshot());
    const requested = [...new Set(memberIds)].filter(id => SOCIETY_MEMBER_IDS.includes(id));
    const needed = force
      ? requested
      : requested.filter(id => !isCachedAndFresh(id));
    if (!needed.length) return Promise.resolve(getSnapshot());

    captureQueue = captureQueue.then(async () => {
      if (disposed) return getSnapshot();
      const stillNeeded = force
        ? requested
        : requested.filter(id => !isCachedAndFresh(id));
      if (!stillNeeded.length) return getSnapshot();

      const npcNeeded = stillNeeded.filter(id => SOCIETY_NPC_MEMBER_IDS.includes(id));
      if (npcNeeded.length && ensemble?.ensureMembers) {
        await ensemble.ensureMembers(npcNeeded, 'B');
      }

      let updatedAny = false;
      for (const id of stillNeeded) {
        if (disposed) break;
        const result = id === 'society-venus'
          ? await captureVenusPortrait()
          : await captureNpcPortrait(id);
        if (result) updatedAny = true;
      }

      // Restore the live scene canvas immediately after any offscreen portrait passes.
      if (updatedAny) {
        renderMainFrame?.();
        emitUpdate();
      }
      return getSnapshot();
    }).catch(error => {
      console.warn('Could not capture Society character portraits:', error);
      return getSnapshot();
    });

    return captureQueue;
  }

  function invalidate(memberId = null) {
    if (memberId) {
      cache.delete(memberId);
    } else {
      cache.clear();
    }
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  // Invalidate and lazily refresh Venus's portrait whenever player customization changes.
  const unsubscribeVenusStyle = venusStyle?.subscribe?.(() => {
    cache.delete('society-venus');
    if (idiaPlayer?.visibleModel) {
      void ensurePortraits(['society-venus'], { force: true });
    }
  });

  // Invalidate affected NPC portraits if dev color presets are edited.
  const unsubscribeColors = colorRegistry?.subscribe?.(event => {
    if (event?.action === 'reset-all') {
      for (const id of SOCIETY_NPC_MEMBER_IDS) cache.delete(id);
      return;
    }
    if (event?.memberId) {
      cache.delete(event.memberId);
    }
  });

  function dispose() {
    disposed = true;
    unsubscribeVenusStyle?.();
    unsubscribeColors?.();
    listeners.clear();
    cache.clear();
  }

  return {
    ensurePortraits,
    ensureAll: options => ensurePortraits(SOCIETY_MEMBER_IDS, options),
    invalidate,
    getPortrait: memberId => cache.get(memberId)?.dataUrl ?? null,
    getSnapshot,
    isCachedAndFresh,
    subscribe,
    dispose,
    get cachedCount() { return cache.size; },
    get renderCount() { return renderCount; },
  };
}
