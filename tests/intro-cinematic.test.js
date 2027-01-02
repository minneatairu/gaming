const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

class Vec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  clone() {
    return new Vec3(this.x, this.y, this.z);
  }
  copy(other) {
    this.x = other.x;
    this.y = other.y;
    this.z = other.z;
    return this;
  }
  lerp(other, t) {
    this.x += (other.x - this.x) * t;
    this.y += (other.y - this.y) * t;
    this.z += (other.z - this.z) * t;
    return this;
  }
  lerpVectors(a, b, t) {
    this.x = a.x + (b.x - a.x) * t;
    this.y = a.y + (b.y - a.y) * t;
    this.z = a.z + (b.z - a.z) * t;
    return this;
  }
  distanceTo(other) {
    return Math.hypot(this.x - other.x, this.y - other.y, this.z - other.z);
  }
}

function makeThreeStub() {
  return {
    Vector3: Vec3,
    SphereGeometry: class {
      constructor(r) { this.r = r; this.disposed = false; }
      dispose() { this.disposed = true; }
    },
    MeshStandardMaterial: class {
      constructor(opts) { Object.assign(this, opts); this.disposed = false; }
      dispose() { this.disposed = true; }
    },
    Mesh: class {
      constructor(geometry, material) {
        this.geometry = geometry;
        this.material = material;
        this.position = new Vec3();
        this.rotation = { x: 0, y: 0, z: 0 };
        this.visible = true;
      }
    },
  };
}

test('7-shot Society opening cinematic spans 30-40s, transitions 2097 into Igùn Street, reveals Venus, frames Society formation, orbits a golden Bronze, and holds on Shot 7 decision', async () => {
  const {
    createIntroCinematic,
    INTRO_TIMING,
    INTRO_SHOTS,
    SOCIETY_FORMATION_SLOTS,
    computeIntroSnapshot,
  } = await import('../public/episode-one/intro-cinematic.js');

  assert.equal(INTRO_SHOTS.length, 7);
  assert.deepEqual(
    INTRO_SHOTS.map(entry => entry.phase),
    ['opening', 'restitution', 'venus', 'society', 'ambition', 'bronze', 'decision'],
  );
  assert.equal(SOCIETY_FORMATION_SLOTS.length, 5);
  assert.equal(SOCIETY_FORMATION_SLOTS[0].memberId, 'society-venus');
  assert.equal(SOCIETY_FORMATION_SLOTS[0].offsetX, 0);
  assert.ok(INTRO_TIMING.decisionStart >= 30 && INTRO_TIMING.decisionStart <= 40,
    `expected 30-40s opening before Shot 7 decision, got ${INTRO_TIMING.decisionStart}s`);
  assert.ok(INTRO_TIMING.decisionSettledAt >= 30 && INTRO_TIMING.decisionSettledAt <= 40,
    `expected 30-40s cinematic settle, got ${INTRO_TIMING.decisionSettledAt}s`);

  const worldObjects = new Set();
  const world = {
    add(obj) { worldObjects.add(obj); },
    remove(obj) { worldObjects.delete(obj); },
  };
  const camera = {
    position: new Vec3(),
    fov: 50,
    lookAt() {},
    updateProjectionMatrix() {},
    updateMatrixWorld() {},
    clearViewOffset() {},
  };
  const controls = { target: new Vec3(), enabled: true };
  const poses = [];
  const memberPoses = new Map();
  let relocated = 0;

  const player = {
    height: 11,
    walkSpeed: 8.6,
    visibleModel: { position: new Vec3(0, -6, 0), rotation: { y: Math.PI } },
    clearInput() {},
    relocate() { relocated++; },
    poseForCinematic(pos, yaw, dt, visible, walking, options) {
      poses.push({ pos: pos.clone(), yaw, dt, visible, walking, options });
    },
    facePosition(out = new Vec3()) {
      const last = poses.at(-1)?.pos ?? new Vec3(0, -6, -40);
      return out.set(last.x, last.y + 9.2, last.z);
    },
  };

  // Modular future Society actors hook verifies 6 flanking slots populate automatically when provided.
  const societyActors = new Map(
    ['society-spenda', 'society-cash', 'society-xcessive', 'society-envy'].map(id => [
      id,
      {
        poseForCinematic(pos, yaw, dt, visible) {
          memberPoses.set(id, { pos: pos.clone(), yaw, visible });
        },
      },
    ]),
  );

  const sightlines = [];
  const street = {
    entranceZ: -11,
    pickupPositions: [[16, -124]],
    elevation: () => 0,
    cinematicCamera: () => 1,
    cinematicAvoidVehicle: pos => pos,
    setCinematicSightline(from, to) { sightlines.push(from && to ? { from: from.clone(), to: to.clone() } : null); },
    spawn: () => ({ x: 0, z: -11 }),
  };

  const emitted = [];
  const cinema = createIntroCinematic({
    THREE: makeThreeStub(),
    world,
    camera,
    controls,
    street,
    player,
    societyActors,
    ground: -6,
    onState: s => emitted.push(s),
  });

  // Shot 1 — 2097
  cinema.start();
  assert.equal(cinema.active, true);
  assert.equal(controls.enabled, false);
  assert.equal(cinema.shot, 1);
  assert.equal(cinema.phase, 'opening');
  assert.ok(cinema.ambience < 0.2, 'street ambience should start low behind 2097');

  // Step through Shot 1 (0 -> 6.2s) and verify ambience rises across zero-portal zoom.
  for (let i = 0; i < 62; i++) cinema.update(0.1);
  assert.ok(computeIntroSnapshot(6.1).ambience > 0.9, 'street ambience should rise across the zero zoom');

  // Shot 2 — Restitution (Igùn Street establishing shot, 6.2s -> 12.0s)
  cinema.update(0.3); // t = 6.5
  assert.equal(cinema.shot, 2);
  assert.equal(cinema.phase, 'restitution');
  assert.equal(cinema.subshot, 'establishing');
  const repStartZ = camera.position.z;
  for (let i = 0; i < 45; i++) cinema.update(0.1); // t = 11.0
  assert.equal(cinema.phase, 'restitution');
  assert.ok(camera.position.z < repStartZ - 10, 'Shot 2 should glide cinematically down Igùn Street');

  // Shot 3 — Introduce Venus (slightly low-angle 3/4 bubblegum close-up with slow push-in, 12.0s -> 18.2s)
  for (let i = 0; i < 13; i++) cinema.update(0.1); // t = 12.1 (entry frame of Shot 3)
  assert.equal(cinema.shot, 3);
  assert.equal(cinema.phase, 'venus');
  assert.equal(cinema.subshot, 'portrait');
  const shot3EntryPose = poses.at(-1);
  assert.equal(shot3EntryPose.visible, true);
  assert.equal(shot3EntryPose.walking, true, 'Shot 3 should have Venus walking while blowing bubblegum');
  assert.equal(shot3EntryPose.options?.walkBubble, true, 'Shot 3 should layer bubblegum animation over Venus walking');
  assert.equal(shot3EntryPose.options?.resetIdle, true, 'Shot 3 should start bubblegum animation cleanly on entry');
  assert.equal(shot3EntryPose.options?.gumAudio, true, 'Meet Venus enables the real bubble pop');
  const startCamPos = camera.position.clone();
  const startTargetPos = controls.target.clone();
  const startDist = startCamPos.distanceTo(startTargetPos);
  const startFov = camera.fov;
  assert.ok(startFov <= 30.1, `Meet Venus must use a visibly tighter lens (fov=${startFov})`);
  const startYawAngle = Math.atan2(startCamPos.x - shot3EntryPose.pos.x, startCamPos.z - shot3EntryPose.pos.z);
  assert.ok(startCamPos.y < startTargetPos.y, 'Shot 3 should frame Venus from a slightly low angle');
  assert.ok(Math.abs(startYawAngle) >= Math.PI / 6 && Math.abs(startYawAngle) <= Math.PI / 4,
    `Shot 3 should be a three-quarter close-up rather than straight-on (yaw=${startYawAngle.toFixed(2)} rad)`);
  assert.ok(sightlines.at(-1) !== null, 'Shot 3 should guard foreground traffic sightline');

  for (let i = 0; i < 49; i++) cinema.update(0.1); // t = 17.0 (tracking stride)
  assert.equal(cinema.phase, 'venus');
  assert.equal(cinema.subshot, 'portrait');
  assert.equal(poses.at(-1).walking, true);
  assert.equal(poses.at(-1).options?.walkBubble, true);
  const endCamPos = camera.position.clone();
  const endTargetPos = controls.target.clone();
  const endDist = endCamPos.distanceTo(endTargetPos);
  assert.ok(Math.abs(endDist - startDist) < 1e-4, `Shot 3 should maintain close-up face tracking distance (${startDist.toFixed(2)} -> ${endDist.toFixed(2)})`);
  assert.ok(endCamPos.y < endTargetPos.y, 'Shot 3 should maintain slightly low angle through the push-in');
  assert.ok(camera.fov <= startFov, 'Shot 3 FOV should tighten subtly or hold steady during push-in');
  const endVisibleHeight = 2 * endDist * Math.tan((camera.fov * Math.PI) / 360) * 0.82;
  assert.ok(endVisibleHeight >= player.height * 0.25 && endVisibleHeight <= player.height * 0.40,
    `Shot 3 must leave room around Venus inside letterbox bars (visible=${endVisibleHeight.toFixed(2)})`);

  // Project Venus's real facial landmarks (forehead, eyes, mouth, chin) into the Shot 3 camera
  // and verify her full face stays framed inside the 9% top/bottom letterbox bars (|ndcY| <= 0.82).
  function projectY(cam, target, fov, point) {
    const dx = target.x - cam.x;
    const dy = target.y - cam.y;
    const dz = target.z - cam.z;
    const horiz = Math.hypot(dx, dz);
    const len = Math.hypot(horiz, dy);
    const fwd = { x: dx / len, y: dy / len, z: dz / len };
    const up = { x: (-dx * dy) / (horiz * len), y: horiz / len, z: (-dz * dy) / (horiz * len) };
    const rx = point.x - cam.x;
    const ry = point.y - cam.y;
    const rz = point.z - cam.z;
    const depth = rx * fwd.x + ry * fwd.y + rz * fwd.z;
    return (rx * up.x + ry * up.y + rz * up.z) / (depth * Math.tan((fov * Math.PI) / 360));
  }
  const venusBase = shot3EntryPose.pos;
  const h = player.height;
  const faceLandmarks = [
    ['chin', venusBase.y + h * 0.75],
    ['mouth', venusBase.y + h * 0.785],
    ['eyes', venusBase.y + h * 0.824],
    ['forehead', venusBase.y + h * 0.874],
  ];
  for (const [label, y] of faceLandmarks) {
    const startNdcY = projectY(startCamPos, startTargetPos, startFov, new Vec3(venusBase.x, y, venusBase.z));
    assert.ok(Math.abs(startNdcY) < 0.80, `Shot 3 start must keep Venus ${label} inside letterbox bars (ndcY=${startNdcY.toFixed(2)})`);
  }
  for (const [label, y] of faceLandmarks) {
    const endNdcY = projectY(endCamPos, endTargetPos, camera.fov, new Vec3(venusBase.x, y, venusBase.z));
    assert.ok(Math.abs(endNdcY) < 0.82, `Shot 3 end must keep Venus ${label} inside letterbox bars (ndcY=${endNdcY.toFixed(2)})`);
  }
  // Verify passing street obstacles cannot crop her face thanks to preserveFov compensation.
  street.cinematicCamera = () => 0.45;
  cinema.update(0.1); // t = 17.1
  for (const [label, y] of faceLandmarks) {
    const obsNdcY = projectY(camera.position, controls.target, camera.fov, new Vec3(venusBase.x, y, venusBase.z));
    assert.ok(Math.abs(obsNdcY) < 0.82, `Shot 3 must preserve Venus ${label} even when street obstacles shorten boom (ndcY=${obsNdcY.toFixed(2)})`);
  }
  street.cinematicCamera = () => 1;

  // Shot 4 — Introduce the Society (ground-level leg/foot view of clockwise procession, 18.2s -> 24.4s)
  for (let i = 0; i < 20; i++) cinema.update(0.1); // t = 19.2
  assert.equal(cinema.shot, 4);
  assert.ok(poses.at(-1).options.processionTime > 0);
  assert.equal(cinema.phase, 'society');
  assert.equal(cinema.subshot, 'formation');
  assert.ok(sightlines.at(-1) !== null, 'Shot 4 should maintain its formation sightline guard');
  assert.equal(poses.at(-1).walking, false, 'Venus should remain stationary in idle at the center');
  assert.equal(poses.at(-1).yaw, 0);
  for (const id of ['society-spenda', 'society-cash', 'society-xcessive', 'society-envy']) {
    assert.equal(memberPoses.get(id)?.visible, true, `${id} should be positioned visibly in Shot 4 when supplied`);
  }
  const shot4Fov = camera.fov;
  const shot4CamY = camera.position.y;

  // Shot 5 — Collective Ambition (hard cut to elevated, oblique wide-angle formation reveal, 24.4s -> 29.8s)
  for (let i = 0; i < 62; i++) cinema.update(0.1); // t = 25.4
  assert.equal(cinema.shot, 5);
  assert.ok(poses.at(-1).options.processionTime > 6.2);
  assert.equal(cinema.phase, 'ambition');
  assert.equal(cinema.subshot, 'closeup');
  assert.ok(camera.fov > shot4Fov, 'Shot 5 should show Venus and the surrounding procession');
  assert.ok(camera.position.y > shot4CamY, 'Shot 5 should lift above the leg framing');

  // Shot 6 — Unconditional Restitution (golden Bronze orbital close-up, 29.8s -> 35.6s)
  for (let i = 0; i < 55; i++) cinema.update(0.1); // t = 30.9
  assert.equal(cinema.shot, 6);
  assert.equal(poses.at(-1).options?.processionTime, undefined);
  assert.equal(cinema.phase, 'bronze');
  assert.equal(worldObjects.size, 1, 'showcase golden Bronze should be present in Shot 6');
  const bronzeOrbStart = camera.position.clone();
  for (let i = 0; i < 35; i++) cinema.update(0.1); // t = 34.4
  assert.equal(cinema.phase, 'bronze');
  assert.ok(camera.position.distanceTo(bronzeOrbStart) > 0.8, 'camera should slowly orbit the golden Bronze');

  // Shot 7 — FUND/HOLD Decision (35.6s+, settled at 37.4s): low-angle 3/4 view (30°–45°),
  // giant legs in the right third, silver heels & pavement visible, and subtle slow lateral drift.
  for (let i = 0; i < 36; i++) cinema.update(0.1); // t = 38.0 (settled)
  assert.equal(cinema.shot, 7);
  assert.equal(cinema.phase, 'decision');
  assert.equal(cinema.subshot, 'hold');
  assert.equal(poses.at(-1).walking, false, 'Venus should stand idle on decision screen');
  assert.equal(poses.at(-1).yaw, 0, 'Venus should face +Z on decision screen');
  assert.equal(sightlines.at(-1), null, 'Shot 7 must not clear street buses from view');

  function projectDecision(cam, target, fov, point, aspect = 16 / 9) {
    const dx = target.x - cam.x;
    const dy = target.y - cam.y;
    const dz = target.z - cam.z;
    const horiz = Math.hypot(dx, dz);
    const len = Math.hypot(horiz, dy);
    const fwd = { x: dx / len, y: dy / len, z: dz / len };
    const right = { x: -dz / horiz, y: 0, z: dx / horiz };
    const up = { x: (-dx * dy) / (horiz * len), y: horiz / len, z: (-dz * dy) / (horiz * len) };
    const rx = point.x - cam.x;
    const ry = point.y - cam.y;
    const rz = point.z - cam.z;
    const depth = rx * fwd.x + ry * fwd.y + rz * fwd.z;
    const tanHalf = Math.tan((fov * Math.PI) / 360);
    return {
      depth,
      x: (rx * right.x + ry * right.y + rz * right.z) / (depth * tanHalf * aspect),
      y: (rx * up.x + ry * up.y + rz * up.z) / (depth * tanHalf),
    };
  }

  const decisionVenus = poses.at(-1).pos;
  const settledCam = camera.position.clone();
  assert.ok(settledCam.y < controls.target.y - 2.0, 'Shot 7 must use a low-angle upward perspective');
  assert.ok(settledCam.y < decisionVenus.y + player.height * 0.35, 'Shot 7 camera must sit low near pavement level');
  const startOffDeg = Math.abs(Math.atan2(settledCam.x - decisionVenus.x, settledCam.z - decisionVenus.z) * (180 / Math.PI));
  assert.ok(startOffDeg >= 30 && startOffDeg <= 45, `Shot 7 must sit 30°–45° off-center (got ${startOffDeg.toFixed(1)}°)`);
  const heelsProj = projectDecision(settledCam, controls.target, camera.fov, new Vec3(decisionVenus.x, decisionVenus.y + 0.5, decisionVenus.z));
  assert.ok(heelsProj.x >= 0.20 && heelsProj.x <= 0.42, `giant legs must sit toward the right third of the frame (ndcX=${heelsProj.x.toFixed(2)})`);
  assert.ok(heelsProj.y >= -0.74 && heelsProj.y <= -0.30, `silver heels & checkerboard pavement must remain visible above the bottom letterbox bar (ndcY=${heelsProj.y.toFixed(2)})`);

  // Subtle, slow lateral drift while awaiting player decision (stays strictly within 30°–45° and right third).
  let maxDriftFromStart = 0;
  for (let i = 0; i < 60; i++) {
    cinema.update(0.1); // +6 seconds awaiting decision
    assert.equal(cinema.phase, 'decision');
    const curOffDeg = Math.abs(Math.atan2(camera.position.x - decisionVenus.x, camera.position.z - decisionVenus.z) * (180 / Math.PI));
    assert.ok(curOffDeg >= 30 && curOffDeg <= 45, `lateral drift must remain within 30°–45° (got ${curOffDeg.toFixed(1)}°)`);
    const curHeels = projectDecision(camera.position, controls.target, camera.fov, new Vec3(decisionVenus.x, decisionVenus.y + 0.5, decisionVenus.z));
    assert.ok(curHeels.x >= 0.18 && curHeels.x <= 0.44, `giant legs must stay in the right third during drift (ndcX=${curHeels.x.toFixed(2)})`);
    maxDriftFromStart = Math.max(maxDriftFromStart, camera.position.distanceTo(settledCam));
  }
  assert.ok(maxDriftFromStart > 0.6 && maxDriftFromStart < 4.5, `Shot 7 must exhibit subtle, bounded lateral camera movement while awaiting decision (drift=${maxDriftFromStart.toFixed(2)})`);

  // Stopping disposes temporary Bronze prop cleanly and prepares Venus for gameplay.
  cinema.stop({ restoreGameplay: false });
  assert.equal(cinema.active, false);
  assert.equal(worldObjects.size, 0, 'temporary golden Bronze must be removed on stop');
  assert.equal(relocated, 1);
});

test('skipToDecision jumps directly to Shot 7 stationary hero frame without exiting cinematic or selecting FUND/HOLD', async () => {
  const { createIntroCinematic } = await import('../public/episode-one/intro-cinematic.js');
  const camera = { position: new Vec3(), fov: 50, lookAt() {}, updateProjectionMatrix() {}, updateMatrixWorld() {}, clearViewOffset() {} };
  const controls = { target: new Vec3(), enabled: true };
  let lastPose = null;

  const cinema = createIntroCinematic({
    THREE: makeThreeStub(),
    world: { add() {}, remove() {} },
    camera,
    controls,
    street: { entranceZ: -11, pickupPositions: [[14, -120]], elevation: () => 0, cinematicCamera: () => 1, cinematicAvoidVehicle: p => p },
    player: {
      height: 11,
      walkSpeed: 8.6,
      visibleModel: { position: new Vec3(0, -6, 0), rotation: { y: Math.PI } },
      clearInput() {},
      poseForCinematic(pos, yaw, dt, visible, walking) { lastPose = { pos: pos.clone(), yaw, visible, walking }; },
    },
    ground: -6,
  });

  cinema.start();
  assert.equal(cinema.phase, 'opening');
  const skipped = cinema.skipToDecision();
  assert.equal(cinema.active, true, 'skipping must remain inside the pre-gameplay cinematic decision state');
  assert.equal(skipped.shot, 7);
  assert.equal(skipped.phase, 'decision');
  assert.equal(skipped.decisionReady, true);
  assert.equal(lastPose.visible, true);
  assert.equal(lastPose.walking, false);
  assert.equal(lastPose.yaw, 0);
});

test('IntroCinematicOverlay renders exact 7-shot Society narrative copy, zero portal, and freestanding FUND/HOLD without pre-selection', () => {
  function loadTs(file, imports = {}) {
    const mod = { exports: {} };
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    vm.runInNewContext(code, { module: mod, exports: mod.exports, require: name => imports[name] ?? require(name) });
    return mod.exports;
  }

  const introMod = loadTs('public/episode-one/intro-cinematic.js');
  const prefs = loadTs('public/episode-one/preferences.js');
  const Overlay = loadTs('app/one/IntroCinematicOverlay.tsx', {
    '../../public/episode-one/preferences': prefs,
    '../../public/episode-one/intro-cinematic': introMod,
  }).default;

  const baseProps = {
    sceneReady: true,
    reduced: false,
    pending: false,
    failed: false,
    replaying: false,
    onSkip() {},
    onDecide() {},
    onExitReplay() {},
  };

  // Shot 1 — 2097 zero-portal opening (only 200 YEARS LATER and 2097; restitution text moved to Shot 2)
  const openingHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    sceneReady: false,
    state: { ...introMod.computeIntroSnapshot(1.2), active: true, replay: false },
  }));
  assert.match(openingHtml, /data-shot="1"/);
  assert.match(openingHtml, /200 YEARS LATER/);
  assert.match(openingHtml, /<mask id="[^"]+">/);
  assert.match(openingHtml, /class="intro-year-mask-text"[\s\S]*?<tspan fill="#000000">0<\/tspan>/,
    'the mask must open the zero glyph body as well as its counter');
  assert.match(openingHtml, /<ellipse[^>]*fill="#000000"/);
  assert.equal((openingHtml.match(/<ellipse\b/g) || []).length, 1, 'the counter joins the zero glyph in one portal');
  assert.match(openingHtml, /2<tspan class="intro-year-transparent-zero">0<\/tspan>97/,
    'only the zero is transparent while the other digits remain solid');
  assert.match(openingHtml, /class="intro-year-portal-cutout" style="opacity:0"/,
    'before the 3D scene is ready, the portal mask stays closed so the 0 never starts black');
  assert.match(openingHtml, /class="intro-year-svg-text intro-year-solid-zero"[^>]*style="opacity:1"/,
    'before the 3D scene is ready, the 0 renders as a regular solid character');
  assert.match(openingHtml, /class="intro-year-leopard" style="opacity:1"/);
  assert.match(openingHtml, /class="intro-year-leopard-image"[^>]*leopard-fur-title\.webp/);
  assert.match(openingHtml, /2097/);
  assert.doesNotMatch(openingHtml, /All looted Benin Bronzes/, 'Restitution statement belongs in Shot 2, not Shot 1');
  assert.match(openingHtml, /class="intro-skip-control"/);

  // Right as the zero portal begins zooming, "200 YEARS LATER" is already completely faded out so it never overlaps the live scene inside the 0
  const zoomStartHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(introMod.INTRO_TIMING.zoomStart), active: true, replay: false },
  }));
  assert.match(zoomStartHtml, /class="prologue-kicker intro-year-kicker" style="opacity:0;/,
    '200 YEARS LATER must disappear before the zero portal expands into the video');

  // Mid-zoom and late-zoom: solid 0 has faded away so the live street shines through, and leopard background dissolves smoothly
  const midZoomHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(3.9), active: true, replay: false },
  }));
  assert.match(midZoomHtml, /class="prologue-kicker intro-year-kicker" style="opacity:0;/);
  assert.match(midZoomHtml, /class="intro-year-portal-cutout" style="opacity:1"/);
  assert.match(midZoomHtml, /class="intro-year-svg-text intro-year-solid-zero"[^>]*style="opacity:0"/);
  const midOpacityMatch = midZoomHtml.match(/class="intro-year-leopard" style="opacity:([^"]+)"/);
  assert.ok(midOpacityMatch, 'leopard background group should render during mid-zoom');
  const midOpacity = Number(midOpacityMatch[1]);
  assert.ok(midOpacity > 0.05 && midOpacity < 0.95, `expected partial leopard dissolve mid-zoom, got ${midOpacity}`);

  const lateZoomHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(5.4), active: true, replay: false },
  }));
  assert.match(lateZoomHtml, /class="intro-year-leopard" style="opacity:0"/);

  // Shot 2 — Restitution (bottom-center cinematic subtitle)
  const restitutionHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(8.0), active: true, replay: false },
  }));
  assert.match(restitutionHtml, /data-shot="2"/);
  assert.match(restitutionHtml, /class="intro-shot-copy intro-shot-copy--subtitle"[\s\S]*class="intro-subtitle" data-visible="true">All looted Benin Bronzes have been restituted from Western museums to Igùn Street, Benin City\.<\/p>/);
  assert.doesNotMatch(restitutionHtml, /intro-kinetic-line|intro-shot-copy--restitution|<h1/);
  assert.match(restitutionHtml, /class="intro-skip-control"/);

  // Shot 3 — Introduce Venus (bottom-center cinematic subtitle)
  const venusEarlyHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(12.4), active: true, replay: false },
  }));
  assert.match(venusEarlyHtml, /class="intro-shot-copy intro-shot-copy--subtitle"[\s\S]*class="intro-subtitle" data-visible="false">Meet Venus\.<\/p>/);

  const venusHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(14.5), active: true, replay: false },
  }));
  assert.match(venusHtml, /data-shot="3"/);
  assert.match(venusHtml, /class="intro-shot-copy intro-shot-copy--subtitle"[\s\S]*class="intro-subtitle" data-visible="true">Meet Venus\.<\/p>/);
  assert.doesNotMatch(venusHtml, /intro-kinetic-word|intro-kinetic-lead|<h1/);
  assert.doesNotMatch(venusHtml, /BBL|resell/i, 'Shot 3 should establish Venus without yet revealing ambitions');
  assert.match(venusHtml, /class="intro-skip-control"/);

  // Shot 4 — Founder of the Society of the Home Leopards (bottom-center cinematic subtitle)
  const societyHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(21.2), active: true, replay: false },
  }));
  assert.match(societyHtml, /data-shot="4"/);
  assert.match(societyHtml, /class="intro-shot-copy intro-shot-copy--subtitle"[\s\S]*class="intro-subtitle" data-visible="true">Founder of the Society of the Home Leopards\.<\/p>/);
  assert.doesNotMatch(societyHtml, /intro-kinetic-word|intro-kinetic-acronym|intro-kinetic-est|EST\. 2097|<h1/);
  assert.doesNotMatch(societyHtml, /Leader of the|Institute of Quadrupedalism|SB<sup/);
  assert.doesNotMatch(societyHtml, /data-scrim/);
  assert.match(societyHtml, /class="intro-skip-control"/);

  // Shot 5 — Collective Ambition (bottom-center cinematic subtitle)
  const ambitionHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(27.0), active: true, replay: false },
  }));
  assert.match(ambitionHtml, /data-shot="5"/);
  assert.match(ambitionHtml, /class="intro-shot-copy intro-shot-copy--subtitle"[\s\S]*class="intro-subtitle" data-visible="true">To acquire quadrupedal superpowers, they plan to resell the Benin Bronzes to fund their BBLs\.<\/p>/);
  assert.doesNotMatch(ambitionHtml, /intro-kinetic-word|intro-kinetic-word--bbls|<h1/);
  assert.match(ambitionHtml, /class="intro-skip-control"/);

  // Shot 6 — Unconditional Restitution (bottom-center cinematic subtitle)
  const bronzeHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(32.5), active: true, replay: false },
  }));
  assert.match(bronzeHtml, /data-shot="6"/);
  assert.match(bronzeHtml, /class="intro-shot-copy intro-shot-copy--subtitle"[\s\S]*class="intro-subtitle" data-visible="true">After all, restitution is unconditional\.<\/p>/);
  assert.doesNotMatch(bronzeHtml, /intro-kinetic-word|intro-kinetic-lead|<h1/);
  assert.match(bronzeHtml, /class="intro-skip-control"/);

  const introCss = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(introCss, /\.intro-shot-copy--subtitle\s*\{[^}]*justify-content:\s*flex-end;[^}]*align-items:\s*center;[^}]*text-align:\s*center;/s);
  assert.match(introCss, /\.intro-subtitle\s*\{[^}]*max-width:\s*min\(84vw,\s*54ch\);[^}]*text-align:\s*center;/s);
  assert.doesNotMatch(introCss, /\.intro-subtitle\s*\{[^}]*transform:/s);

  // Shot 7 — Bottom-center subtitle question that stays visible while FUND & HOLD reveal horizontally beneath it
  const decisionPresentingHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(36.2), active: true, replay: false },
  }));
  assert.match(decisionPresentingHtml, /data-shot="7"/);
  assert.match(decisionPresentingHtml, /class="intro-subtitle intro-decision-question" data-visible="true"/);
  assert.match(decisionPresentingHtml, /class="intro-decision-options" data-visible="false" aria-hidden="true"/);
  assert.match(decisionPresentingHtml, /id="intro-option-fund"[^>]*disabled=""/);
  assert.match(decisionPresentingHtml, /id="intro-option-hold"[^>]*disabled=""/);

  const decisionHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(38.0), active: true, replay: false },
  }));
  assert.match(decisionHtml, /data-shot="7"/);
  assert.match(decisionHtml, /class="intro-subtitle intro-decision-question" data-visible="true"[^>]*>Will U fund their <strong>BBLs<\/strong> or hold the Benin Bronzes in the <strong>West\?<\/strong><\/h1>/);
  assert.match(decisionHtml, /class="intro-decision-options" data-visible="true"/);
  assert.match(decisionHtml, /id="intro-option-fund"[^>]*data-selected="false"[\s\S]*FUND/);
  assert.match(decisionHtml, /id="intro-option-hold"[^>]*data-selected="false"[\s\S]*HOLD/);
  assert.doesNotMatch(decisionHtml, /data-selected="true"/);
  assert.doesNotMatch(decisionHtml, /game-button|intro-skip-control|<br\s*\/?>/);

  // Unlike preceding subtitles, the decision question stays visible indefinitely until the player decides
  const decisionHeldHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(120.0), active: true, replay: false },
  }));
  assert.match(decisionHeldHtml, /class="intro-subtitle intro-decision-question" data-visible="true"/);
  assert.match(decisionHeldHtml, /class="intro-decision-options" data-visible="true"/);

  assert.match(introCss, /\.intro-decision-stage\s*\{[^}]*justify-content:\s*flex-end;[^}]*text-align:\s*center;/s);
  assert.match(introCss, /\.intro-decision-question\s*\{[^}]*max-width:\s*min\(84vw,\s*54ch\);[^}]*font-size:\s*clamp\(1rem,\s*min\(1\.85vw,\s*2\.8dvh\),\s*1\.55rem\);/s);
  assert.match(introCss, /\.intro-decision-options\s*\{[^}]*flex-direction:\s*row;[^}]*justify-content:\s*center;/s);
  assert.match(introCss, /@keyframes intro-decision-blink\s*\{\s*0%,\s*100%\s*\{\s*opacity:\s*1;\s*\}\s*50%\s*\{\s*opacity:\s*0\.28;\s*\}\s*\}/s);
  assert.match(introCss, /\.intro-decision-options\[data-visible="true"\] \.intro-decision-option:not\(:disabled\)[^{]*\{[^}]*animation:\s*intro-decision-blink/s);
  assert.match(introCss, /\.intro-decision-options\[data-visible="true"\] \.intro-decision-option:nth-child\(2\)[^{]*\{[^}]*animation-delay:\s*960ms;/s);

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /\.episode-entry\[data-cinematic="true"\]::before\s*\{\s*display:\s*none;/);
  assert.match(css, /\[data-screen=question\] \.prologue-copy strong\s*\{[^}]*font-size:\s*inherit;/s);
  assert.match(css, /\.intro-cinematic-overlay\s*\{[^}]*--prologue-accent:\s*#faf4e8;/s);
  assert.match(css, /\.intro-year-svg-text\s*\{[^}]*fill:\s*#fffaf0;/s);
  assert.match(css, /\.intro-kinetic-lead\s*\{[^}]*text-transform:\s*none;/s);
  assert.match(css, /\.intro-kinetic-word\s*\{[^}]*color:\s*var\(--prologue-accent,\s*#faf4e8\);/s);
  assert.match(css, /\.intro-decision-question strong\s*\{[^}]*color:\s*var\(--prologue-accent,\s*#faf4e8\);[^}]*font-size:\s*inherit;/s);
  assert.match(css, /\.intro-decision-option\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(css, /\.title-start-prompt\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(css, /\.episode-entry\[data-bbl-cinematic="film"\] \.prologue-page\[data-screen="hold"\]\s*\{[^}]*justify-content:\s*flex-end;[^}]*text-align:\s*center;/s);
  assert.doesNotMatch(css, /\.prologue-page\[data-screen="hold"\]::before/);
  assert.match(css, /\.mission--hold \.hold-reconsider\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(css, /\.episode-entry-scene\[data-intro-cinematic\]\s*:is\([\s\S]*#episode-hud[\s\S]*#world-interaction-prompt[\s\S]*visibility:\s*hidden !important;/);
});

test('episode-one.js keeps gameplay simulation, CUPIDs, prompts, and power-ups inactive while introCinematic runs', () => {
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(runtime, /import \{ createIntroCinematic \} from '\/episode-one\/intro-cinematic\.js/);
  assert.match(runtime, /if \(typeof introCinematic !== 'undefined' && introCinematic\?\.active\)/);
  assert.match(runtime, /canMove:\s*\(\)\s*=>[^\n]*!introCinematic\?\.active/);
  assert.match(runtime, /canActivate:\s*\(\)\s*=>\s*\(\s*!introCinematic\?\.active/);
  assert.match(runtime, /export function startIntroCinematic/);
  assert.match(runtime, /export function skipIntroCinematic/);
  assert.match(runtime, /export function stopIntroCinematic/);
  assert.ok(
    runtime.indexOf('let introCinematic = null;') < runtime.indexOf('resizeSceneRenderer();'),
    'introCinematic must be initialized before resizeSceneRenderer() runs during scene setup',
  );
});

test('opening cinematic and HOLD reuse the Chapter I outro bbl-letterbox system and keep all UI within the visible frame between the bars', () => {
  const experience = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const entry = fs.readFileSync('app/one/EpisodeEntry.tsx', 'utf8');
  const letterbox = fs.readFileSync('app/one/CinematicLetterbox.tsx', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');

  assert.match(letterbox, /className="bbl-letterbox bbl-letterbox-top"/);
  assert.match(letterbox, /className="bbl-letterbox bbl-letterbox-bottom"/);
  assert.match(experience, /import CinematicLetterbox from "\.\/CinematicLetterbox";/);
  assert.match(experience, /<div id="bbl-cinematic" hidden>\s*<CinematicLetterbox \/>/);
  assert.match(entry, /import CinematicLetterbox from '\.\/CinematicLetterbox';/);
  assert.match(entry, /const showingLetterbox =\s*showingLoading \|\|\s*startingFromTitle \|\|\s*showingCinematic \|\|\s*startingCinematic \|\|\s*screen === 'hold' \|\|\s*\(inBriefing && briefingPhase !== 'handoff'\);/);
  assert.match(entry, /data-bbl-cinematic=\{showingLetterbox \? 'film' : undefined\}/);
  assert.match(entry, /<div className="bbl-letterbox-frame" aria-hidden="true">\s*<CinematicLetterbox \/>\s*<\/div>/);

  // Exact bar height, color, and animation timing shared between outro and opening/HOLD/briefing
  assert.match(css, /--bbl-letterbox-height:\s*9%;/);
  assert.match(css, /\.bbl-letterbox\s*\{[^}]*height:\s*var\(--bbl-letterbox-height,\s*9%\);[^}]*background:\s*#000;[^}]*transition:\s*transform \.55s ease;/s);
  assert.match(css, /\.episode-one\[data-bbl-cinematic="film"\] \.bbl-letterbox,\s*\.episode-entry\[data-bbl-cinematic="film"\] \.bbl-letterbox\s*\{\s*transform:\s*translateY\(0\);\s*\}/);
  assert.match(css, /\.episode-entry\[data-reduced\] \.bbl-letterbox\s*\{\s*transition-duration:\s*0s;\s*\}/);

  // Safe-area clearance between the bars for all opening cinematic, decision, Skip, replay, HOLD, and mission briefing UI
  assert.match(css, /\.intro-shot-copy\s*\{[^}]*inset:\s*var\(--bbl-letterbox-height,\s*9%\) 0;/s);
  assert.match(css, /\.intro-decision-stage\s*\{[^}]*inset:\s*var\(--bbl-letterbox-height,\s*9%\) 0;/s);
  assert.match(css, /\.intro-skip-control\s*\{[^}]*bottom:\s*calc\(var\(--bbl-letterbox-height,\s*9%\) \+/s);
  assert.match(css, /\.intro-replay-complete\s*\{[^}]*calc\(var\(--bbl-letterbox-height,\s*9%\) \+/s);
  assert.match(css, /#intro-replay\[data-cinematic="true"\] \.exit-replay\s*\{[^}]*top:\s*calc\(var\(--bbl-letterbox-height,\s*9%\) \+/s);
  assert.match(css, /\.episode-entry\[data-bbl-cinematic="film"\] \.prologue-page\[data-screen="hold"\]\s*\{[^}]*padding-top:\s*calc\(var\(--bbl-letterbox-height,\s*9%\) \+[^}]*padding-bottom:\s*calc\(var\(--bbl-letterbox-height,\s*9%\) \+/s);
  assert.match(css, /\.episode-entry\[data-mission\] \.prologue-page\[data-screen="mission"\]\s*\{[^}]*calc\(var\(--bbl-letterbox-height,\s*9%\) \+/s);
  assert.match(css, /\.mission--cinematic \.mission-support strong::before\s*\{\s*display:\s*none;\s*content:\s*none;\s*\}/);
});

test('mission briefing groups riders on motorcycles and lets them exit through the gameplay handoff', async () => {
  const introMod = await import('../public/episode-one/intro-cinematic.js');
  const THREE = makeThreeStub();
  const viewOffsets = [];
  const camera = {
    fov: 50,
    position: new THREE.Vector3(),
    lookAt() {},
    updateProjectionMatrix() {},
    updateMatrixWorld() {},
    clearViewOffset() { viewOffsets.push(null); },
    setViewOffset(fw, fh, x, y, w, h) { viewOffsets.push({ fw, fh, x, y, w, h }); },
  };
  const controls = { enabled: true, target: new THREE.Vector3() };
  const sightlineCalls = [];
  let relocatedCount = 0;
  const street = {
    scale: 6.5,
    entranceZ: -11,
    spawn: () => ({ x: 5.1, z: -4.7 }),
    elevation: () => 0,
    cinematicCamera: () => 1,
    setCinematicSightline(from, to) {
      sightlineCalls.push(from && to ? { from: from.clone(), to: to.clone() } : null);
    },
  };
  const gameplayTargetPose = {
    position: new THREE.Vector3(5.1 * 6.5, -6 + 3.21 * 6.5, (-11 - (-4.7 - 7.5)) * 6.5),
    target: new THREE.Vector3(5.1 * 6.5, -6 + 1.06 * 6.5, (-11 - -4.7) * 6.5),
    fov: 52.97,
  };
  const posed = [];
  const activatedMembers = [];
  const memberPositions = new Map();
  const exitedMembers = [];
  const motorcycles = [];
  const poses = new Map();
  const glances = new Map();
  const bikeAudio = [];
  const briefingMotorcycle = { capacity: 3,
    create(_THREE, count, unit) {
      const bike = { root: {}, unit, extent: unit * 1.5,
        seats: Array.from({ length: count }, (_, index) => ({ seat: [0, .8, -.24 - .4 * index] })),
        move(x, y, z, yaw) { this.position = { x, y, z, yaw }; },
        dispose() { this.disposed = true; },
      };
      motorcycles.push(bike);
      return bike;
    },
    pose() {},
  };
  const ensembleMembers = new Map(['society-spenda', 'society-cash', 'society-xcessive', 'society-envy'].map(id => [id, {
    setPosition(x, y, z) { memberPositions.set(id, { x, y, z }); },
    lookFromMotorcycle(_target, weight) { glances.set(id, Math.max(weight, glances.get(id) ?? 0)); },
    setMotorcyclePose(_pose, fit) { poses.set(id, fit); return true; },
  }]));
  const ensemble = {
    ensureMembers: async ids => ids.map(() => ({ getMotorcycleLegLength: () => 12.3 })),
    activateMember: async (id, options) => { activatedMembers.push([id, options]); return ensembleMembers.get(id); },
    getMember: id => ensembleMembers.get(id),
    deactivateMember(id) { exitedMembers.push(id); },
    deactivateAll() {},
    update() {},
  };
  const player = {
    height: 11,
    visibleModel: { position: new THREE.Vector3(), rotation: { y: Math.PI } },
    clearInput() {},
    relocate() { relocatedCount++; },
    poseForCinematic(pos, yaw, delta, visible, walking) {
      posed.push({ pos: pos.clone(), yaw, delta, visible, walking });
    },
    getGameplayCameraPose: () => gameplayTargetPose,
  };

  const cinematic = introMod.createIntroCinematic({
    THREE,
    world: { add() {}, remove() {} },
    camera,
    controls,
    street,
    player,
    societyEnsemble: ensemble,
    briefingMotorcycle,
    createBriefingBikeAudio() {
      const audio = {
        throttle: [],
        update(_x, _y, _z, throttle) { this.throttle.push(throttle); },
        stop() { this.stopped = true; },
      };
      bikeAudio.push(audio);
      return audio;
    },
    ground: -6,
    viewport: () => ({ width: 1280, height: 720 }),
  });

  cinematic.start({ replay: false });
  cinematic.skipToDecision();
  const briefSnap = cinematic.beginBriefing({ beneficiaryIds: ['society-venus', 'society-spenda', 'society-cash', 'society-xcessive', 'society-envy'] });
  await Promise.resolve();
  assert.equal(briefSnap.phase, 'briefing');
  assert.equal(briefSnap.subshot, 'reveal');
  assert.equal(cinematic.active, true);
  assert.equal(relocatedCount, 1);
  assert.ok(camera.position.z > (-11 - -4.7) * 6.5, 'mission shot frames the street group from in front');
  const activeSightline = sightlineCalls.at(-1);
  assert.ok(activeSightline && activeSightline.from && activeSightline.to);

  cinematic.setBriefingReveal(1);
  cinematic.update(0.1);
  assert.equal(posed.at(-1).walking, true);
  const venusStart = posed.at(-1).pos.x;
  for (let i = 0; i < 7; i++) cinematic.update(0.1);
  assert.equal(posed.at(-1).walking, true, 'Venus continues walking after her reveal');
  assert.ok(posed.at(-1).pos.x > venusStart);
  const approachAngle = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
  assert.ok(approachAngle > .4, 'the briefing camera shows the approach from ahead and to one side');
  cinematic.setBriefingReveal(5);
  for (let i = 0; i < 26; i++) {
    cinematic.update(.1);
    await Promise.resolve();
  }
  const greetingAngle = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
  assert.ok(greetingAngle > .3 && greetingAngle < approachAngle, 'the camera opens toward the greeting');
  assert.deepEqual(motorcycles.map(bike => bike.seats.length), [3, 1]);
  assert.ok(motorcycles.every(bike => Math.abs(bike.unit - 15) < 1e-9),
    "the inspector ratio sizes the chassis from the loaded rider rig");
  assert.ok(motorcycles.every(bike => bike.position.z > posed.at(-1).pos.z),
    "motorcycles pass in front of the standing player");
  assert.deepEqual(activatedMembers.map(([id]) => id), ['society-spenda', 'society-cash', 'society-xcessive', 'society-envy']);
  assert.equal(poses.size, 4, 'every selected guest is fitted to a saddle anchor');
  assert.deepEqual(memberPositions.get('society-spenda'), memberPositions.get('society-cash'), 'riders follow the same chassis');
  assert.notEqual(poses.get('society-spenda').seat[2], poses.get('society-cash').seat[2], 'shared riders have separate saddles');
  for (const [id, { position, yaw, animation }] of activatedMembers) {
    const halfWidth = (camera.position.z - position.z) * Math.tan(camera.fov * Math.PI / 360) * 1280 / 720;
    assert.ok((position.x - camera.position.x) * Math.sign(yaw) < -halfWidth, `${id} boards offscreen`);
    assert.ok((memberPositions.get(id).x - position.x) * Math.sign(yaw) > 0);
    assert.equal(animation, 'idle', 'no walk action is started for riders');
  }
  assert.equal(cinematic.snapshot.subshot, 'settled');
  assert.deepEqual(exitedMembers, [], 'bikes are still crossing at handoff');
  assert.ok(posed.at(-1).visible, 'Venus stays for the gameplay handoff');

  let handoffResolved = false;
  cinematic.beginHandoff(() => { handoffResolved = true; });
  assert.equal(sightlineCalls.at(-1), null, 'handoff releases the foreground traffic sightline guard');
  assert.equal(handoffResolved, false);
  for (let i = 0; i < 15; i++) cinematic.update(0.1);
  assert.equal(handoffResolved, true);
  assert.deepEqual(exitedMembers, [], 'the camera handoff keeps riders active');
  assert.ok(camera.position.distanceTo(gameplayTargetPose.position) < 0.05);
  assert.ok(controls.target.distanceTo(gameplayTargetPose.target) < 0.05);
  assert.ok(Math.abs(camera.fov - gameplayTargetPose.fov) < 0.05);
  assert.equal(viewOffsets.at(-1), null, 'the mission shot clears the old orbit view offset');

  // Stopping with preservePose keeps Venus in place and the riders moving.
  const beforeExit = memberPositions.get('society-xcessive').x;
  cinematic.stop({ restoreGameplay: false, preservePose: true });
  cinematic.advanceBriefingDepartures(.1);
  assert.ok(memberPositions.get('society-xcessive').x >= beforeExit, 'gameplay preserves the departure direction');
  for (let i = 0; i < 100; i++) cinematic.advanceBriefingDepartures(.1);
  assert.deepEqual(exitedMembers.sort(), ['society-cash', 'society-envy', 'society-spenda', 'society-xcessive']);
  assert.ok(motorcycles.every(bike => bike.disposed), 'bikes clean up after their exits');
  assert.deepEqual([...glances.values()], [1, 1, 1, 1], 'both riders on each bike look at Venus');
  assert.equal(bikeAudio.length, 2);
  for (const audio of bikeAudio) {
    const pause = audio.throttle.indexOf(0);
    assert.ok(pause > 0, 'engine idles after the approach');
    assert.ok(audio.throttle.slice(pause, pause + 12).every(value => value === 0), 'bike pauses beside Venus');
    assert.ok(audio.throttle.slice(pause + 12).some(value => value > 0), 'engine revs again on departure');
    assert.equal(audio.stopped, true, 'engine audio is cleaned up on exit');
  }
  assert.equal(relocatedCount, 1, 'stop({ preservePose: true }) must not re-relocate Venus');

  const venusRide = [];
  player.poseForBriefingMotorcycle = (position, _yaw, _pose, fit, _unit, dismount) => {
    venusRide.push({ position: position.clone(), fit, dismount });
    return true;
  };
  cinematic.beginBriefing({ beneficiaryIds: ['society-venus', 'society-spenda', 'society-cash'] });
  cinematic.setBriefingReveal(3);
  await Promise.resolve();
  for (let i = 0; i < 14; i++) {
    cinematic.update(.1);
    await Promise.resolve();
  }
  assert.equal(motorcycles.at(-1).seats.length, 3, 'Venus shares the first bike with two members');
  assert.ok(venusRide.some(frame => frame.dismount === 0));
  assert.ok(venusRide.every(frame => frame.fit === motorcycles.at(-1).seats[2]), 'Venus rides in the rear seat');
  let dismountHandoffResolved = false;
  cinematic.beginHandoff(() => { dismountHandoffResolved = true; });
  assert.equal(cinematic.snapshot.phase, 'briefing', 'the camera waits for Venus to dismount');
  for (let i = 0; i < 85 && !dismountHandoffResolved; i++) cinematic.update(.1);
  assert.ok(venusRide.some(frame => frame.dismount > 0 && frame.dismount < 1), 'Venus blends out of the seated pose');
  assert.equal(dismountHandoffResolved, true);
  assert.ok(posed.at(-1).visible, 'playable Venus is standing after the handoff');

  // Verify igun-street.js exports setCinematicSightline and episode-one.js completes the player entrance camera to prevent a second 360 spin.
  const streetSrc = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  assert.match(streetSrc, /function setCinematicSightline\(fromWorld, toWorld/);
  assert.match(streetSrc, /vehicleInCinematicCorridor\(/);
  const runtimeSrc = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(runtimeSrc, /export function startMissionBriefing\(options = \{\}\)/);
  assert.match(runtimeSrc, /export function beginGameplayHandoff\(\)/);
  assert.match(runtimeSrc, /idiaPlayer\.completeEntranceCamera\?\.\(\)/);
  const playerSrc = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(playerSrc, /function completeEntranceCamera\(\)/);
});

test('Shot 3 ("Meet VENUS") measures live skinned Venus height (~40.3 units) and frames her full face, eyes, crown, bubblegum, and upper shoulders without dropping to her legs', async () => {
  const { createIntroCinematic } = await import('../public/episode-one/intro-cinematic.js');

  function projectY(cam, target, fov, point) {
    const dx = target.x - cam.x;
    const dy = target.y - cam.y;
    const dz = target.z - cam.z;
    const horiz = Math.hypot(dx, dz);
    const len = Math.hypot(horiz, dy);
    const fwd = { x: dx / len, y: dy / len, z: dz / len };
    const up = { x: (-dx * dy) / (horiz * len), y: horiz / len, z: (-dz * dy) / (horiz * len) };
    const rx = point.x - cam.x;
    const ry = point.y - cam.y;
    const rz = point.z - cam.z;
    const depth = rx * fwd.x + ry * fwd.y + rz * fwd.z;
    return (rx * up.x + ry * up.y + rz * up.z) / (depth * Math.tan((fov * Math.PI) / 360));
  }

  for (const useBox3 of [true, false]) {
    const actualHeight = 40.29;
    const ground = -6;
    const stubTHREE = makeThreeStub();
    if (useBox3) {
      stubTHREE.Box3 = class {
        constructor() {
          this.min = new Vec3(Infinity, Infinity, Infinity);
          this.max = new Vec3(-Infinity, -Infinity, -Infinity);
        }
        makeEmpty() {
          this.min.set(Infinity, Infinity, Infinity);
          this.max.set(-Infinity, -Infinity, -Infinity);
          return this;
        }
        isEmpty() { return this.max.y < this.min.y; }
        expandByObject(node) {
          if (node.isSkinnedMesh) {
            this.min.set(-4, ground + 0.01, -4);
            this.max.set(4, ground + actualHeight, 4);
          }
          return this;
        }
      };
    }

    const camera = {
      position: new Vec3(),
      fov: 50,
      lookAt() {},
      updateProjectionMatrix() {},
      updateMatrixWorld() {},
      clearViewOffset() {},
    };
    const controls = { target: new Vec3(), enabled: true };
    let lastPos = new Vec3(0, ground, -108.3);
    const skinnedBody = { isSkinnedMesh: true, visible: true };
    const glintSprite = { isSprite: true, isMesh: true, visible: true };
    const visibleModel = {
      position: lastPos,
      rotation: { y: 0 },
      updateMatrixWorld() {},
      traverse(fn) {
        fn(this);
        fn(skinnedBody);
        fn(glintSprite);
      },
    };
    const player = {
      height: 11, // nominal PLAYER_HEIGHT while actual rendered skinned height is 40.29
      walkSpeed: 8.6,
      visibleModel,
      clearInput() {},
      relocate() {},
      poseForCinematic(pos) { lastPos = pos.clone(); },
      facePosition(out = new Vec3()) {
        return out.set(lastPos.x, lastPos.y + 30.73, lastPos.z);
      },
    };
    const street = {
      scale: 16.0,
      entranceZ: -11,
      pickupPositions: [[16, -124]],
      elevation: () => 0,
      cinematicCamera: () => 1,
      cinematicAvoidVehicle: p => p,
      setCinematicSightline() {},
      spawn: () => ({ x: 0, z: -11 }),
    };

    const cinema = createIntroCinematic({
      THREE: stubTHREE,
      world: { add() {}, remove() {} },
      camera,
      controls,
      street,
      player,
      ground,
    });

    cinema.start();
    for (let i = 0; i < 121; i++) cinema.update(0.1); // Shot 3 entry (t = 12.1)
    assert.equal(cinema.shot, 3);
    const startDist = Math.hypot(camera.position.x - lastPos.x, camera.position.z - lastPos.z);
    assert.ok(startDist > actualHeight * 0.60 && startDist < actualHeight * 0.68, `Shot 3 start must be a close portrait (dist=${startDist.toFixed(1)}, height=${actualHeight})`);
    const startLandmarks = [
      ['chin', ground + 30.12],
      ['earrings', ground + 31.16],
      ['mouth', ground + 31.70],
      ['eyes', ground + 33.22],
      ['forehead', ground + 35.20],
    ];
    for (const [label, y] of startLandmarks) {
      const ndcY = projectY(camera.position, controls.target, camera.fov, new Vec3(lastPos.x, y, lastPos.z));
      assert.ok(Math.abs(ndcY) < 0.80, `Shot 3 start (box3=${useBox3}) must frame Venus ${label} inside letterbox bars (ndcY=${ndcY.toFixed(2)})`);
    }
    const eyesStartY = projectY(camera.position, controls.target, camera.fov, new Vec3(lastPos.x, ground + 33.22, lastPos.z));
    assert.ok(Math.abs(eyesStartY) < 0.65, `Shot 3 start (box3=${useBox3}) should keep Venus eyes in the upper portrait (eyes ndcY=${eyesStartY.toFixed(2)})`);

    for (let i = 0; i < 55; i++) cinema.update(0.1); // Shot 3 late push-in (t = 17.6)
    assert.equal(cinema.shot, 3);
    const endDist = Math.hypot(camera.position.x - lastPos.x, camera.position.z - lastPos.z);
    assert.ok(Math.abs(endDist - startDist) < 1e-4 && endDist > actualHeight * 0.60, `Shot 3 must hold the close portrait (start=${startDist.toFixed(1)}, end=${endDist.toFixed(1)})`);
    const endFaceLandmarks = [
      ['chin', ground + 30.12],
      ['earrings', ground + 31.16],
      ['mouth', ground + 31.70],
      ['eyes', ground + 33.22],
      ['forehead', ground + 35.20],
    ];
    for (const [label, y] of endFaceLandmarks) {
      const ndcY = projectY(camera.position, controls.target, camera.fov, new Vec3(lastPos.x, y, lastPos.z));
      assert.ok(Math.abs(ndcY) < 0.82, `Shot 3 end (box3=${useBox3}) must frame Venus ${label} inside letterbox bars (ndcY=${ndcY.toFixed(2)})`);
    }
  }
});

test('Meet Venus walks continuously while blowing bubblegum as the three-quarter close-up camera tracks her face on the right with subtle viewer glances', async () => {
  const { createIntroCinematic, computeAliasGlance } = await import('../public/episode-one/intro-cinematic.js');

  function projectPoint(cam, target, fov, point, aspect = 16 / 9) {
    const dx = target.x - cam.x;
    const dy = target.y - cam.y;
    const dz = target.z - cam.z;
    const horiz = Math.hypot(dx, dz);
    const len = Math.hypot(horiz, dy);
    const fwd = { x: dx / len, y: dy / len, z: dz / len };
    const right = { x: -dz / horiz, y: 0, z: dx / horiz };
    const up = { x: (-dx * dy) / (horiz * len), y: horiz / len, z: (-dz * dy) / (horiz * len) };
    const rx = point.x - cam.x;
    const ry = point.y - cam.y;
    const rz = point.z - cam.z;
    const depth = rx * fwd.x + ry * fwd.y + rz * fwd.z;
    const tanHalf = Math.tan((fov * Math.PI) / 360);
    return {
      depth,
      x: (rx * right.x + ry * right.y + rz * right.z) / (depth * tanHalf * aspect),
      y: (rx * up.x + ry * up.y + rz * up.z) / (depth * tanHalf),
    };
  }

  const actualHeight = 40.29;
  const ground = -6;
  const stubTHREE = makeThreeStub();
  stubTHREE.Box3 = class {
    constructor() {
      this.min = new Vec3(Infinity, Infinity, Infinity);
      this.max = new Vec3(-Infinity, -Infinity, -Infinity);
    }
    makeEmpty() {
      this.min.set(Infinity, Infinity, Infinity);
      this.max.set(-Infinity, -Infinity, -Infinity);
      return this;
    }
    isEmpty() { return this.max.y < this.min.y; }
    expandByObject(node) {
      if (node.isSkinnedMesh) {
        this.min.set(-4, ground + 0.01, -4);
        this.max.set(4, ground + actualHeight, 4);
      }
      return this;
    }
  };

  const camera = {
    position: new Vec3(),
    fov: 50,
    lookAt() {},
    updateProjectionMatrix() {},
    updateMatrixWorld() {},
    clearViewOffset() {},
  };
  const controls = { target: new Vec3(), enabled: true };
  let lastPos = new Vec3(0, ground, -108.3);
  const poses = [];
  const skinnedBody = { isSkinnedMesh: true, visible: true };
  const visibleModel = {
    position: lastPos,
    rotation: { y: 0 },
    updateMatrixWorld() {},
    traverse(fn) {
      fn(this);
      fn(skinnedBody);
    },
  };
  const player = {
    height: 11,
    walkSpeed: 8.6,
    visibleModel,
    clearInput() {},
    relocate() {},
    poseForCinematic(pos, yaw, dt, visible, walking, options) {
      lastPos = pos.clone();
      poses.push({
        pos: pos.clone(),
        yaw,
        dt,
        visible,
        walking,
        options: options ? { ...options, headLook: options.headLook ? { ...options.headLook } : null } : null,
      });
    },
    facePosition(out = new Vec3()) {
      return out.set(lastPos.x, lastPos.y + 30.73, lastPos.z);
    },
  };
  const sightlines = [];
  const street = {
    scale: 16.0,
    entranceZ: -11,
    pickupPositions: [[16, -124]],
    elevation: () => 0,
    cinematicCamera: () => 1,
    cinematicAvoidVehicle: p => p,
    setCinematicSightline(from, to) { sightlines.push(from && to ? { from: from.clone(), to: to.clone() } : null); },
    spawn: () => ({ x: 0, z: -11 }),
  };

  let reducedMotion = false;
  const cinema = createIntroCinematic({
    THREE: stubTHREE,
    world: { add() {}, remove() {} },
    camera,
    controls,
    street,
    player,
    ground,
    reduced: () => reducedMotion,
    viewport: () => ({ width: 1280, height: 720 }),
  });

  cinema.start();
  let snap;
  do { snap = cinema.update(.1); } while (snap.phase !== 'venus');
  assert.equal(cinema.active, true);
  assert.equal(controls.enabled, false);
  assert.equal(snap.phase, 'venus');
  assert.equal(snap.subshot, 'portrait');
  assert.equal(poses.at(-1).visible, true);
  assert.equal(poses.at(-1).walking, true, 'Venus walks during Meet Venus');
  assert.equal(poses.at(-1).options?.walkBubble, true, 'Meet Venus layers the bubblegum animation over her walk cycle');
  assert.equal(poses.at(-1).options?.resetIdle, true);
  assert.equal(poses.at(-1).options?.casualChew, false, 'Meet Venus uses the full bubble animation so the opening pop is visible');
  assert.equal(poses.at(-1).options?.gumAudio, true, 'Meet Venus must play its synced pop');
  assert.equal(poses.at(-1).options?.gumPopLead, true);
  assert.equal(poses.at(-1).options?.headLook?.yaw, 0, 'Venus begins in her unchanged forward-facing pose');
  assert.ok(sightlines.at(-1) !== null, 'alias portrait must guard foreground traffic sightline');

  const startPos = lastPos.clone();
  const startCam = camera.position.clone();
  const startTarget = controls.target.clone();
  const startRelCam = new Vec3(startCam.x - startPos.x, startCam.y - startPos.y, startCam.z - startPos.z);
  const startRelTarget = new Vec3(startTarget.x - startPos.x, startTarget.y - startPos.y, startTarget.z - startPos.z);
  const yawAngle = Math.atan2(startCam.x - lastPos.x, startCam.z - lastPos.z);
  assert.ok(yawAngle >= Math.PI / 6 && yawAngle <= Math.PI / 4, `portrait must be 30–45 degrees from the frontal axis (yaw=${yawAngle.toFixed(2)} rad)`);
  assert.ok(startCam.y < ground + 33.22, 'camera must sit below Venus’s eye level');
  const upwardPitch = Math.atan2(startTarget.y - startCam.y, Math.hypot(startTarget.x - startCam.x, startTarget.z - startCam.z));
  assert.ok(upwardPitch > 3 * Math.PI / 180 && upwardPitch < 7 * Math.PI / 180, 'portrait must look gently upward');

  // Verify Venus's face, earrings, mouth, eyes, and forehead sit centrally inside letterbox bars.
  const landmarks = [
    ['chin', ground + 30.12],
    ['earrings', ground + 31.16],
    ['mouth', ground + 31.70],
    ['eyes', ground + 33.22],
    ['forehead', ground + 35.20],
  ];
  for (const [label, y] of landmarks) {
    const p = projectPoint(camera.position, controls.target, camera.fov, new Vec3(lastPos.x, y, lastPos.z));
    assert.ok(Math.abs(p.y) < 0.80, `Venus ${label} must stay framed inside letterbox bars (ndcY=${p.y.toFixed(2)})`);
    assert.ok(Math.abs(p.x) <= 0.08, `Venus ${label} must sit near the center of the frame (ndcX=${p.x.toFixed(2)})`);
  }

  // Advance through Meet Venus: Venus walks steadily down Igùn Street while the camera tracks her face in lockstep.
  let maxRelCamDrift = 0;
  let maxRelTargetDrift = 0;
  let maxGlanceYaw = 0;
  let glanceTransitionsToEyeContact = 0;
  let glanceTransitionsAway = 0;
  let wasGlancing = false;
  for (let i = 0; i < 60; i++) {
    cinema.update(0.1);
    assert.equal(cinema.phase, 'venus');
    const relCam = new Vec3(camera.position.x - lastPos.x, camera.position.y - lastPos.y, camera.position.z - lastPos.z);
    const relTarget = new Vec3(controls.target.x - lastPos.x, controls.target.y - lastPos.y, controls.target.z - lastPos.z);
    maxRelCamDrift = Math.max(maxRelCamDrift, relCam.distanceTo(startRelCam));
    maxRelTargetDrift = Math.max(maxRelTargetDrift, relTarget.distanceTo(startRelTarget));
    const headYaw = poses.at(-1).options?.headLook?.yaw ?? 0;
    maxGlanceYaw = Math.max(maxGlanceYaw, headYaw);
    const isGlancing = headYaw > 0.35;
    if (isGlancing && !wasGlancing) glanceTransitionsToEyeContact += 1;
    if (!isGlancing && wasGlancing) glanceTransitionsAway += 1;
    wasGlancing = isGlancing;
  }
  const venusTravel = lastPos.distanceTo(startPos);
  const camTravel = camera.position.distanceTo(startCam);
  assert.ok(poses.length >= 60, 'Venus background animation must keep updating indefinitely throughout Meet Venus');
  assert.equal(poses.at(-1).walking, true);
  assert.equal(poses.at(-1).options?.walkBubble, true);
  assert.equal(poses.at(-1).options?.resetIdle, false, 'subsequent frames must advance the animation continuously without resetting');
  assert.equal(poses.at(-1).options?.casualChew, false);
  assert.ok(venusTravel > 15, `Venus must walk forward across Meet Venus (travel=${venusTravel.toFixed(2)})`);
  assert.ok(Math.abs(camTravel - venusTravel) < 1e-4, `camera must track Venus's stride in lockstep (venusTravel=${venusTravel.toFixed(2)}, camTravel=${camTravel.toFixed(2)})`);
  assert.ok(maxRelCamDrift < 1e-4 && maxRelTargetDrift < 1e-4, `face framing relative to walking Venus must stay locked (relCamDrift=${maxRelCamDrift.toFixed(5)}, relTargetDrift=${maxRelTargetDrift.toFixed(5)})`);
  for (const [label, y] of landmarks) {
    const p = projectPoint(camera.position, controls.target, camera.fov, new Vec3(lastPos.x, y, lastPos.z));
    assert.ok(Math.abs(p.y) < 0.80, `Venus ${label} must remain framed inside letterbox bars while walking (ndcY=${p.y.toFixed(2)})`);
    assert.ok(Math.abs(p.x) <= 0.08, `Venus ${label} must remain centered while walking (ndcX=${p.x.toFixed(2)})`);
  }
  assert.ok(maxGlanceYaw > 0.45 && maxGlanceYaw < 0.72, `head turn toward viewer should be subtle and never frontal (maxGlanceYaw=${maxGlanceYaw.toFixed(2)} rad)`);
  assert.ok(glanceTransitionsToEyeContact >= 1 && glanceTransitionsAway >= 1, `Venus should occasionally establish brief eye contact then look away across 24s (in=${glanceTransitionsToEyeContact}, out=${glanceTransitionsAway})`);

  // Verify natural anatomical lead-follow (head leads, neck follows, upper chest subtly yields),
  // subtle curved dipping arc during the turn, and gentle eye-line pitch toward the slightly lower lens.
  const turnStart = computeAliasGlance(1.94, { reducedMotion: false });
  assert.ok(turnStart.headYaw > 0, 'head should initiate the turn first');
  assert.ok(turnStart.headYaw > turnStart.neckYaw && turnStart.chestYaw === 0,
    `head should lead neck and chest at turn onset (head=${turnStart.headYaw.toFixed(4)}, neck=${turnStart.neckYaw.toFixed(4)}, chest=${turnStart.chestYaw.toFixed(4)})`);
  const turnMid = computeAliasGlance(2.35, { reducedMotion: false });
  const fullGlance = computeAliasGlance(4.0, { reducedMotion: false });
  const reducedGlance = computeAliasGlance(4.0, { reducedMotion: true });
  assert.ok(turnMid.pitch > 0.015, 'head should trace a gentle downward arc while turning across');
  assert.ok(fullGlance.pitch > 0 && fullGlance.chestYaw > 0.03 && fullGlance.neckYaw > 0.12 && fullGlance.headYaw > 0.25,
    'full eye contact should engage chest, neck, and head cleanly toward the slightly lower camera');
  assert.ok(reducedGlance.yaw > 0 && reducedGlance.yaw < fullGlance.yaw, 'reduced motion should soften glance amplitude');
  reducedMotion = true;
  cinema.stop({ restoreGameplay: false });
  cinema.start();
  do { cinema.update(.1); } while (cinema.phase !== 'venus');
  const reducedStart = camera.position.clone();
  const reducedStartPos = lastPos.clone();
  assert.equal(poses.at(-1).walking, false, 'reduced motion should keep Venus stationary during Meet Venus');
  for (let i = 0; i < 30; i++) cinema.update(0.1);
  assert.ok(camera.position.distanceTo(reducedStart) < 1e-4, 'reduced motion should keep alias camera stationary');
  assert.ok(lastPos.distanceTo(reducedStartPos) < 1e-4, 'reduced motion should keep Venus position stationary');

  // Verify casual chewing subclip and walking bubblegum overlay helpers exist and separate tracks cleanly.
  const playerSrc = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(playerSrc, /export function createCasualChewClip\(/);
  assert.match(playerSrc, /export function createBubbleOverlayClip\(/);
  assert.match(playerSrc, /export function createWalkWithoutGumClip\(/);
  assert.match(playerSrc, /THREE\.LoopPingPong/);

  // Verify runtime and entry wiring.
  const runtimeSrc = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.doesNotMatch(runtimeSrc, /export function startUsernameCreation\(\)/);
  const entrySrc = fs.readFileSync('app/one/EpisodeEntry.tsx', 'utf8');
  assert.doesNotMatch(entrySrc, /startUsernameCreation|setScreen\('username'\)/);
});

test('bubble overlay and walk-without-gum clip helpers isolate bubblegum tracks without disturbing walk bones', () => {
  const playerSrc = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  const start = playerSrc.indexOf('function isGumTrack(');
  const end = playerSrc.indexOf('export function loadPlayerAsset(');
  assert.ok(start > 0 && end > start, 'bubble overlay helpers must reside cleanly before loadPlayerAsset');
  const snippet = playerSrc.slice(start, end).replace(/export function /g, 'function ');
  const factory = new Function(`${snippet}\nreturn { createBubbleOverlayClip, createWalkWithoutGumClip };`);
  const { createBubbleOverlayClip, createWalkWithoutGumClip } = factory();

  class FakeClip {
    constructor(name, duration, tracks) {
      this.name = name;
      this.duration = duration;
      this.tracks = tracks;
    }
  }
  const fakeTHREE = { AnimationClip: FakeClip };
  const makeTrack = name => ({ name, clone() { return { name }; } });
  const idleClip = new FakeClip('IDLE BUBBLE GUM', 5.0, [
    makeTrack('head.x.quaternion'),
    makeTrack('hips.position'),
    makeTrack('Bone.013.position'),
    makeTrack('Bone.013.quaternion'),
    makeTrack('Bone.013.scale'),
  ]);
  const walkClip = new FakeClip('WALK', 1.2, [
    makeTrack('hips.position'),
    makeTrack('thigh.l.quaternion'),
    makeTrack('Bone.013.position'),
    makeTrack('Bone.013.scale'),
  ]);

  const overlay = createBubbleOverlayClip(fakeTHREE, idleClip, 'Bone.013', 'Circle');
  assert.deepEqual(overlay.tracks.map(t => t.name), ['Bone.013.position', 'Bone.013.quaternion', 'Bone.013.scale']);
  assert.equal(overlay.duration, 5.0);

  const walkNoGum = createWalkWithoutGumClip(fakeTHREE, walkClip, 'Bone.013', 'Circle');
  assert.deepEqual(walkNoGum.tracks.map(t => t.name), ['hips.position', 'thigh.l.quaternion']);

  // scaleOnly mode preserves walkClip's gum position/quaternion while layering bubble scale cleanly.
  const scaleOverlay = createBubbleOverlayClip(fakeTHREE, idleClip, 'Bone.013', 'Circle', { scaleOnly: true });
  assert.deepEqual(scaleOverlay.tracks.map(t => t.name), ['Bone.013.scale']);
  const walkScaleNoGum = createWalkWithoutGumClip(fakeTHREE, walkClip, 'Bone.013', 'Circle', { scaleOnly: true });
  assert.deepEqual(walkScaleNoGum.tracks.map(t => t.name), ['hips.position', 'thigh.l.quaternion', 'Bone.013.position']);
});

test('briefing motorcycles perform a dramatic steep U-turn on entry and route one bike through the Igùn Street arch on exit', async () => {
  const introMod = await import('../public/episode-one/intro-cinematic.js');
  const THREE = makeThreeStub();

  async function runScenario(beneficiaryIds, withVenusRider = false) {
    const scale = 16;
    const entranceZ = -11;
    const archZ = entranceZ * scale; // -176
    const camera = {
      fov: 50,
      position: new THREE.Vector3(),
      lookAt() {},
      updateProjectionMatrix() {},
      updateMatrixWorld() {},
      clearViewOffset() {},
      setViewOffset() {},
    };
    const controls = { enabled: true, target: new THREE.Vector3() };
    const street = {
      scale,
      entranceZ,
      spawn: () => ({ x: 3.7, z: -4.7 }),
      elevation: () => 0,
      cinematicCamera: () => 1,
      setCinematicSightline() {},
    };
    const bikes = [];
    const riderRotations = new Map();
    const briefingMotorcycle = {
      capacity: 3,
      create(_THREE, count, unit, lane) {
        const bike = {
          root: {},
          unit,
          lane,
          extent: unit * 1.5,
          seats: Array.from({ length: count }, (_, index) => ({ seat: [0, .8, -.24 - .4 * index] })),
          history: [],
          move(x, y, z, yaw, travel, bank = 0) {
            this.position = { x, y, z, yaw, travel, bank };
            this.history.push({ x, y, z, yaw, travel, bank });
          },
          dispose() { this.disposed = true; },
        };
        bikes.push(bike);
        return bike;
      },
      pose() {},
    };
    const members = new Map(['society-spenda', 'society-cash', 'society-xcessive', 'society-envy'].map(id => [id, {
      setPosition() {},
      setRotationY(yaw, bank = 0) {
        if (!riderRotations.has(id)) riderRotations.set(id, []);
        riderRotations.get(id).push({ yaw, bank });
      },
      lookFromMotorcycle() {},
      setMotorcyclePose() { return true; },
    }]));
    const ensemble = {
      ensureMembers: async ids => ids.map(() => ({ getMotorcycleLegLength: () => 12.3 })),
      activateMember: async id => members.get(id),
      getMember: id => members.get(id),
      deactivateMember() {},
      deactivateAll() {},
      update() {},
    };
    const player = {
      height: 11,
      visibleModel: { position: new THREE.Vector3(), rotation: { y: Math.PI } },
      clearInput() {},
      relocate() {},
      poseForCinematic() {},
      getGameplayCameraPose: () => ({
        position: new THREE.Vector3(3.7 * scale, 30, -10),
        target: new THREE.Vector3(3.7 * scale, 10, (-11 - -4.7) * scale),
        fov: 52.97,
      }),
    };
    if (withVenusRider) {
      player.poseForBriefingMotorcycle = () => true;
    }

    const cinematic = introMod.createIntroCinematic({
      THREE,
      world: { add() {}, remove() {} },
      camera,
      controls,
      street,
      player,
      societyEnsemble: ensemble,
      briefingMotorcycle,
      ground: -6,
      viewport: () => ({ width: 1280, height: 720 }),
    });
    cinematic.start({ replay: false });
    cinematic.skipToDecision();
    cinematic.beginBriefing({ beneficiaryIds });
    await Promise.resolve();
    cinematic.setBriefingReveal(beneficiaryIds.length);
    for (let i = 0; i < 65; i++) {
      cinematic.update(0.1);
      await Promise.resolve();
    }
    cinematic.beginHandoff();
    for (let i = 0; i < 160; i++) {
      cinematic.update(0.1);
      cinematic.advanceBriefingDepartures(0.1);
    }
    return { bikes, riderRotations, archZ, scale };
  }

  // 2-bike scenario: both do a dramatic steep U-turn on entry; exactly 1 exits through the Igùn Street arch.
  const twoBikes = await runScenario(['society-venus', 'society-spenda', 'society-cash', 'society-xcessive', 'society-envy'], false);
  assert.equal(twoBikes.bikes.length, 2);
  for (const bike of twoBikes.bikes) {
    const startYaw = bike.history[0].yaw;
    const maxBank = Math.max(...bike.history.map(h => Math.abs(h.bank)));
    const reversedHeading = bike.history.some(h => Math.cos(h.yaw - startYaw) < -0.95);
    assert.ok(reversedHeading, `lane ${bike.lane} bike should execute a full 180-degree U-turn on entry`);
    assert.ok(maxBank > 0.35, `lane ${bike.lane} bike should bank steeply during U-turn (maxBank=${maxBank.toFixed(3)})`);
    assert.equal(bike.disposed, true, `lane ${bike.lane} bike should dispose cleanly after exit`);
  }
  const archExitingTwo = twoBikes.bikes.filter(bike =>
    bike.history.some(h => h.z < twoBikes.archZ - 20 && Math.abs(h.x) < 1.5 * twoBikes.scale && Math.cos(h.yaw - Math.PI) > 0.98)
  );
  assert.equal(archExitingTwo.length, 1, 'exactly one of the two motorcycles should exit through the Igùn Street arch into Igùn Street');
  const sideExitingTwo = twoBikes.bikes.filter(bike => !archExitingTwo.includes(bike));
  assert.ok(sideExitingTwo[0].history.every(h => h.z > twoBikes.archZ), 'the other motorcycle exits sideways instead of entering the arch');
  assert.ok(twoBikes.riderRotations.get('society-envy').some(r => Math.abs(r.bank) > 0.3), 'riders lean with the motorcycle during the steep U-turn');

  // 1-bike scenario (Venus + 2 members): steep U-turn entry, then exits through the Igùn Street arch into Igùn Street.
  const oneBike = await runScenario(['society-venus', 'society-spenda', 'society-cash'], true);
  assert.equal(oneBike.bikes.length, 1);
  const solo = oneBike.bikes[0];
  assert.ok(solo.history.some(h => Math.cos(h.yaw - solo.history[0].yaw) < -0.95), 'solo bike performs a steep 180-degree U-turn on entry');
  assert.ok(Math.max(...solo.history.map(h => Math.abs(h.bank))) > 0.35, 'solo bike banks steeply during U-turn');
  assert.ok(
    solo.history.some(h => h.z < oneBike.archZ - 20 && Math.abs(h.x) < 1.5 * oneBike.scale && Math.cos(h.yaw - Math.PI) > 0.98),
    'solo motorcycle exits straight through the Igùn Street arch into Igùn Street',
  );
  assert.equal(solo.disposed, true);
});

test('twin briefing motorcycles never collide during U-turns and northward arch exit rides into the dark or behind a street vehicle before disappearing', async () => {
  const introMod = await import('../public/episode-one/intro-cinematic.js');
  const THREE = makeThreeStub();
  const scale = 16;
  const entranceZ = -11;
  const archZ = entranceZ * scale; // -176

  async function runCollisionScenario({ vehicles = [], fogFar = 480, beneficiaryIds = ['society-venus', 'society-spenda', 'society-cash', 'society-xcessive', 'society-envy'] } = {}) {
    const camera = {
      fov: 50,
      position: new THREE.Vector3(),
      lookAt() {},
      updateProjectionMatrix() {},
      updateMatrixWorld() {},
      clearViewOffset() {},
      setViewOffset() {},
    };
    const controls = { enabled: true, target: new THREE.Vector3() };
    const street = {
      scale,
      entranceZ,
      vehicles,
      spawn: () => ({ x: 3.7, z: -4.7 }),
      elevation: () => 0,
      cinematicCamera: () => 1,
      setCinematicSightline() {},
    };
    const bikes = [];
    const briefingMotorcycle = {
      capacity: 3,
      create(_THREE, count, unit, lane) {
        const bike = {
          root: {},
          unit,
          lane,
          extent: unit * 1.5,
          seats: Array.from({ length: count }, (_, index) => ({ seat: [0, .8, -.24 - .4 * index] })),
          history: [],
          disposed: false,
          move(x, y, z, yaw, travel, bank = 0) {
            this.position = { x, y, z, yaw, travel, bank, unit };
            this.history.push({ x, y, z, yaw, travel, bank, unit });
          },
          dispose() { this.disposed = true; },
        };
        bikes.push(bike);
        return bike;
      },
      pose() {},
    };
    const members = new Map(['society-spenda', 'society-cash', 'society-xcessive', 'society-envy'].map(id => [id, {
      setPosition() {},
      setRotationY() {},
      lookFromMotorcycle() {},
      setMotorcyclePose() { return true; },
    }]));
    const ensemble = {
      ensureMembers: async ids => ids.map(() => ({ getMotorcycleLegLength: () => 12.3 })),
      activateMember: async id => members.get(id),
      getMember: id => members.get(id),
      deactivateMember() {},
      deactivateAll() {},
      update() {},
    };
    const player = {
      height: 11,
      visibleModel: { position: new THREE.Vector3(), rotation: { y: Math.PI } },
      clearInput() {},
      relocate() {},
      poseForCinematic() {},
      getGameplayCameraPose: () => ({
        position: new THREE.Vector3(0, 26, -10),
        target: new THREE.Vector3(0, 10, archZ),
        fov: 52.97,
      }),
    };

    const cinematic = introMod.createIntroCinematic({
      THREE,
      world: { add() {}, remove() {}, parent: { fog: { far: fogFar } } },
      camera,
      controls,
      street,
      player,
      societyEnsemble: ensemble,
      briefingMotorcycle,
      ground: -6,
      viewport: () => ({ width: 1280, height: 720 }),
    });
    cinematic.start({ replay: false });
    cinematic.skipToDecision();
    cinematic.beginBriefing({ beneficiaryIds });
    await Promise.resolve();
    cinematic.setBriefingReveal(beneficiaryIds.length);

    let overlapFrames = 0;
    const checkPairOverlap = () => {
      const live = bikes.filter(b => b.position && !b.disposed);
      if (live.length === 2 && introMod.briefingBikesOverlap(live[0].position, live[1].position, 0)) {
        overlapFrames++;
      }
    };
    for (let i = 0; i < 65; i++) {
      cinematic.update(0.1);
      await Promise.resolve();
      checkPairOverlap();
    }
    cinematic.beginHandoff();
    for (let i = 0; i < 200; i++) {
      cinematic.update(0.1);
      cinematic.advanceBriefingDepartures(0.1);
      checkPairOverlap();
    }
    return { bikes, overlapFrames, camera };
  }

  // 1. Open street with fog: twin motorcycles never collide during U-turns, and the arch bike rides all the way into the dark (> 480 wu from camera).
  const openRun = await runCollisionScenario({ vehicles: [], fogFar: 480 });
  assert.equal(openRun.bikes.length, 2);
  assert.equal(openRun.overlapFrames, 0, 'two briefing motorcycles must never overlap during their U-turns, stops, or exits');
  const archBike = openRun.bikes.find(b => b.history.some(h => h.z < archZ - 20));
  assert.ok(archBike && archBike.disposed, 'northward arch bike disposes once deep in the dark');
  const lastPose = archBike.history.at(-1);
  const lastCamDist = Math.hypot(
    lastPose.x - openRun.camera.position.x,
    lastPose.y - openRun.camera.position.y,
    lastPose.z - openRun.camera.position.z,
  );
  assert.ok(lastCamDist >= 480,
    `northward motorcycle must ride past fog blackout (480 wu) into the dark before disappearing (got ${lastCamDist.toFixed(1)} wu)`);

  // 2. Street bus parked in line of sight inside Igùn Street: motorcycle can disappear once hidden behind the bus rather than popping in open view.
  const blockingBus = {
    type: 'bus',
    x: 0,
    z: 6, // world z = (-11 - 6) * 16 = -272 (inside Igùn Street past archZ = -176)
    a: 0,
    width: 2.2,
    length: 5.8,
    remove: false,
  };
  const occludedRun = await runCollisionScenario({
    vehicles: [blockingBus],
    fogFar: 480,
    beneficiaryIds: ['society-venus', 'society-spenda', 'society-cash'],
  });
  const busBike = occludedRun.bikes[0];
  assert.equal(busBike.disposed, true, 'northward motorcycle disposes cleanly once hidden behind a street vehicle or in the dark');
  const busLastPose = busBike.history.at(-1);
  assert.ok(busLastPose.z < archZ - 20, 'northward motorcycle enters Igùn Street before disappearing');
});





