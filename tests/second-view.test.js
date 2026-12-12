const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const viewModule = import('data:text/javascript;base64,' + fs.readFileSync('public/episode-one/second-view.js').toString('base64'));

test('Panel II cycles through CUPIDs at a fixed angle and stops rendering on close', async () => {
  const { createSecondView } = await viewModule;
  class Vector {
    set(x, y, z) { Object.assign(this, { x, y, z }); return this; }
    lengthSq() { return this.x ** 2 + this.y ** 2 + this.z ** 2; }
    setLength(length) {
      const ratio = length / Math.sqrt(this.lengthSq());
      return this.set(this.x * ratio, this.y * ratio, this.z * ratio);
    }
    copy(other) { return this.set(other.x, other.y, other.z); }
    add(other) { return this.set(this.x + other.x, this.y + other.y, this.z + other.z); }
  }
  let toggle;
  let disposed = 0;
  const button = { addEventListener(type, handler) { toggle = handler; }, setAttribute(name, value) { this[name] = value; } };
  const makeArrow = () => ({ addEventListener(type, handler) { this.click = handler; } });
  const previous = makeArrow();
  const next = makeArrow();
  const focusStatus = { textContent: '' };
  const focusControl = {
    hidden: true, querySelectorAll: () => [previous, next], querySelector: () => focusStatus,
    contains: () => false, ownerDocument: { activeElement: null },
  };
  const panel = {
    visible: false,
    hasAttribute() { return this.visible; },
    toggleAttribute(name, visible) { this.visible = visible; },
    setAttribute(name, value) { this[name] = value; },
  };
  const canvas = {
    getContext: () => ({
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData() {},
    }),
  };
  const mainTarget = {};
  let target = mainTarget;
  const cameraPositions = [];
  const renderer = {
    shadowMap: { autoUpdate: true, needsUpdate: true },
    getRenderTarget: () => target,
    setRenderTarget(value) { target = value; },
    render(scene, camera) {
      assert.equal(this.shadowMap.autoUpdate, false);
      assert.equal(camera.layers.mask, 0b011);
      cameraPositions.push([camera.position.x, camera.position.z]);
    },
    readRenderTargetPixels(buffer, x, y, width, height) {
      assert.equal(buffer, target);
      assert.deepEqual([width, height], [120, 90]);
    },
  };
  const firstCupid = { id: 0, guardName: 'CUPID-I', distance: 20 };
  const secondCupid = { id: 1, guardName: 'CUPID-II', distance: 30 };
  const thirdCupid = { id: 2, guardName: 'CUPID-III', distance: 40 };
  let cupids = [firstCupid, secondCupid, thirdCupid];
  const mainCamera = { position: { x: 0, y: 10, z: 40 }, layers: { mask: 0b111 } };
  const secondView = createSecondView({
    THREE: {
      Vector3: Vector,
      PerspectiveCamera: class {
        position = new Vector();
        layers = { disable(layer) { this.mask &= ~(1 << layer); } };
        lookAt() {}
      },
      WebGLRenderTarget: class { texture = {}; dispose() { disposed++; } },
    },
    renderer, button, panel, canvas, focusControl,
    mainCamera, excludedLayer: 2,
    getCupids: () => cupids,
    getSubject: cupid => ({ model: { localToWorld() {} }, center: { x: 0, y: 3, z: 0 }, distance: cupid.distance }),
  });
  secondView.render(0);
  assert.equal(cameraPositions.length, 0);
  toggle();
  assert.equal(focusControl.hidden, false);
  assert.equal(focusStatus.textContent, 'CUPID-I');
  assert.equal(previous.disabled, false);
  assert.equal(next.disabled, false);
  secondView.render(0);
  secondView.render(100);
  assert.deepEqual(cameraPositions, [[16, -12]]);
  assert.equal(target, mainTarget);
  assert.equal(mainCamera.layers.mask, 0b111);
  assert.deepEqual(renderer.shadowMap, { autoUpdate: true, needsUpdate: true });
  assert.equal(panel.visible, true);
  mainCamera.position = { x: 40, y: 20, z: 0 };
  previous.click();
  assert.equal(secondView.refreshRequested, true);
  secondView.render(101, 2);
  assert.deepEqual(cameraPositions.at(-1), [32, -24]);
  assert.equal(secondView.refreshRequested, false);
  next.click();
  secondView.render(400);
  assert.deepEqual(cameraPositions.at(-1), [16, -12]);
  next.click();
  secondView.render(600);
  assert.deepEqual(cameraPositions.at(-1), [24, -18]);
  cupids = [firstCupid];
  secondView.render(800);
  assert.equal(focusStatus.textContent, 'CUPID-I');
  assert.equal(previous.disabled, true);
  assert.equal(next.disabled, true);
  assert.deepEqual(cameraPositions.at(-1), [16, -12]);
  secondView.close();
  assert.equal(disposed, 1);
  assert.equal(panel.visible, false);
  assert.equal(panel['aria-hidden'], 'true');
  assert.equal(button['aria-expanded'], 'false');
  secondView.render(1000);
  secondView.close();
  assert.equal(cameraPositions.length, 5);
  assert.equal(focusControl.hidden, true);
  assert.equal(disposed, 1);
  assert.equal(button.textContent, 'Add Panel II');
  toggle();
  secondView.render(1016);
  assert.equal(panel.visible, true);
  assert.equal(cameraPositions.length, 6);
  toggle();
  assert.equal(disposed, 2);
});

test('Panel III is available only while Panel II is open and closes with it on scene changes', () => {
  const source = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = source.indexOf('        const thirdViewControl =');
  const end = source.indexOf('        function animate()', start);
  const views = {};
  const thirdControl = { hidden: true, contains: () => false };
  let changeScene;
  const context = {
    document: { getElementById: () => thirdControl },
    window: { addEventListener(name, callback) { assert.equal(name, 'venus-scene-change'); changeScene = callback; } },
    createCameraFeedScheduler() {},
    createEpisodeCameraPanel(position, name, { viewSide, canOpen = () => true, onOpenChange }) {
      const view = {
        name, viewSide, active: false,
        open() {
          if (!canOpen()) return;
          view.active = true;
          onOpenChange?.(true);
        },
        close() {
          if (!view.active) return;
          view.active = false;
          onOpenChange?.(false);
        },
      };
      views[position] = view;
      return view;
    },
  };
  vm.runInNewContext(source.slice(start, end), context);

  views.third.open();
  assert.equal(views.third.active, false);
  assert.equal(thirdControl.hidden, true);
  views.second.open();
  assert.equal(thirdControl.hidden, false);
  views.third.open();
  assert.equal(views.third.active, true);
  assert.equal(views.third.name, 'Panel III');
  assert.equal(views.third.viewSide, -1);
  views.third.close();
  assert.equal(views.second.active, true);
  views.third.open();
  changeScene();
  assert.equal(views.second.active, false);
  assert.equal(views.third.active, false);
  assert.equal(thirdControl.hidden, true);
});

test('panel feeds stagger rendering, prioritize chevrons, and slow down with the main scene', async () => {
  const { createCameraFeedScheduler } = await viewModule;
  const frames = [];
  const makeView = name => ({
    active: true,
    refreshRequested: true,
    lastFrameAt: -Infinity,
    render(now, fps) {
      this.fps = fps;
      if (!this.active || (!this.refreshRequested && now - this.lastFrameAt < 1000 / fps)) return false;
      this.refreshRequested = false;
      this.lastFrameAt = now;
      frames.push([now, name]);
      return true;
    },
  });
  const second = makeView('II');
  const third = makeView('III');
  const update = createCameraFeedScheduler(second, third);
  let now = 0;
  function advance(frameSeconds, count) {
    for (let index = 0; index < count; index++) {
      now += frameSeconds * 1000;
      const before = frames.length;
      update(now, frameSeconds);
      assert.ok(frames.length - before <= 1);
    }
  }

  advance(1 / 60, 2);
  assert.deepEqual(frames.map(([, view]) => view), ['II', 'III']);
  second.lastFrameAt = -Infinity;
  third.refreshRequested = true;
  advance(1 / 60, 1);
  assert.equal(frames.at(-1)[1], 'III');

  advance(1 / 40, 45);
  assert.deepEqual([second.fps, third.fps], [6, 3]);
  third.active = false;
  advance(1 / 40, 2);
  assert.equal(second.fps, 3);
  third.active = true;
  advance(1 / 28, 45);
  assert.deepEqual([second.fps, third.fps], [3, 2]);
  advance(1 / 60, 360);
  assert.deepEqual([second.fps, third.fps], [6, 6]);
});
