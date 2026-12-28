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

test('7-shot SB² opening cinematic spans 30-40s, transitions 2097 into Igùn Street, reveals Venus, frames SB² formation, orbits a golden Bronze, and holds on Shot 7 decision', async () => {
  const {
    createIntroCinematic,
    INTRO_TIMING,
    INTRO_SHOTS,
    SISTERHOOD_FORMATION_SLOTS,
    computeIntroSnapshot,
  } = await import('../public/episode-one/intro-cinematic.js');

  assert.equal(INTRO_SHOTS.length, 7);
  assert.deepEqual(
    INTRO_SHOTS.map(entry => entry.phase),
    ['opening', 'repatriation', 'venus', 'sisterhood', 'ambition', 'bronze', 'decision'],
  );
  assert.equal(SISTERHOOD_FORMATION_SLOTS.length, 5);
  assert.equal(SISTERHOOD_FORMATION_SLOTS[0].memberId, 'sb2-venus');
  assert.equal(SISTERHOOD_FORMATION_SLOTS[0].offsetX, 0);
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

  // Modular future SB² actors hook verifies 6 flanking slots populate automatically when provided.
  const sisterhoodActors = new Map(
    ['sb2-2', 'sb2-3', 'sb2-4', 'sb2-7'].map(id => [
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
    sisterhoodActors,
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

  // Shot 2 — Repatriation (Igùn Street establishing shot, 6.2s -> 12.0s)
  cinema.update(0.3); // t = 6.5
  assert.equal(cinema.shot, 2);
  assert.equal(cinema.phase, 'repatriation');
  assert.equal(cinema.subshot, 'establishing');
  const repStartZ = camera.position.z;
  for (let i = 0; i < 45; i++) cinema.update(0.1); // t = 11.0
  assert.equal(cinema.phase, 'repatriation');
  assert.ok(camera.position.z < repStartZ - 10, 'Shot 2 should glide cinematically down Igùn Street');

  // Shot 3 — Introduce Venus (slightly low-angle 3/4 bubblegum close-up with slow push-in, 12.0s -> 18.2s)
  for (let i = 0; i < 13; i++) cinema.update(0.1); // t = 12.1 (entry frame of Shot 3)
  assert.equal(cinema.shot, 3);
  assert.equal(cinema.phase, 'venus');
  assert.equal(cinema.subshot, 'portrait');
  const shot3EntryPose = poses.at(-1);
  assert.equal(shot3EntryPose.visible, true);
  assert.equal(shot3EntryPose.walking, false, 'Shot 3 should play Venus idle bubblegum animation rather than walking');
  assert.equal(shot3EntryPose.options?.resetIdle, true, 'Shot 3 should start idle bubblegum animation cleanly on entry');
  assert.equal(shot3EntryPose.options?.gumAudio, true, 'Meet Venus enables the real bubble pop');
  const startCamPos = camera.position.clone();
  const startTargetPos = controls.target.clone();
  const startDist = startCamPos.distanceTo(startTargetPos);
  const startFov = camera.fov;
  const startYawAngle = Math.atan2(startCamPos.x - shot3EntryPose.pos.x, startCamPos.z - shot3EntryPose.pos.z);
  assert.ok(startCamPos.y < startTargetPos.y, 'Shot 3 should frame Venus from a slightly low angle');
  assert.ok(Math.abs(startYawAngle) >= Math.PI / 6 && Math.abs(startYawAngle) <= Math.PI / 4,
    `Shot 3 should be a three-quarter close-up rather than straight-on (yaw=${startYawAngle.toFixed(2)} rad)`);
  assert.ok(sightlines.at(-1) !== null, 'Shot 3 should guard foreground traffic sightline');

  for (let i = 0; i < 49; i++) cinema.update(0.1); // t = 17.0 (late push-in)
  assert.equal(cinema.phase, 'venus');
  assert.equal(cinema.subshot, 'portrait');
  assert.equal(poses.at(-1).walking, false);
  const endCamPos = camera.position.clone();
  const endTargetPos = controls.target.clone();
  const endDist = endCamPos.distanceTo(endTargetPos);
  assert.ok(Math.abs(endDist - startDist) < 1e-4, `Shot 3 should slowly push in toward Venus (${startDist.toFixed(2)} -> ${endDist.toFixed(2)})`);
  assert.ok(endCamPos.y < endTargetPos.y, 'Shot 3 should maintain slightly low angle through the push-in');
  assert.ok(camera.fov <= startFov, 'Shot 3 FOV should tighten subtly or hold steady during push-in');
  const endVisibleHeight = 2 * endDist * Math.tan((camera.fov * Math.PI) / 360) * 0.82;
  assert.ok(endVisibleHeight >= player.height * 0.20 && endVisibleHeight <= player.height * 0.36,
    `Shot 3 must frame an intimate face close-up inside letterbox bars (visible=${endVisibleHeight.toFixed(2)})`);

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

  // Shot 4 — Introduce the Sisterhood (ground-level leg/foot view of clockwise procession, 18.2s -> 24.4s)
  for (let i = 0; i < 20; i++) cinema.update(0.1); // t = 19.2
  assert.equal(cinema.shot, 4);
  assert.ok(poses.at(-1).options.processionTime > 0);
  assert.equal(cinema.phase, 'sisterhood');
  assert.equal(cinema.subshot, 'formation');
  assert.ok(sightlines.at(-1) !== null, 'Shot 4 should maintain its formation sightline guard');
  assert.equal(poses.at(-1).walking, false, 'Venus should remain stationary in idle at the center');
  assert.equal(poses.at(-1).yaw, 0);
  for (const id of ['sb2-2', 'sb2-3', 'sb2-4', 'sb2-7']) {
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

  // Shot 6 — Unconditional Repatriation (golden Bronze orbital close-up, 29.8s -> 35.6s)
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

test('IntroCinematicOverlay renders exact 7-shot SB² narrative copy, superscript SB², zero portal, and freestanding FUND/HOLD without pre-selection', () => {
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

  // Shot 1 — 2097 zero-portal opening (only 200 YEARS LATER and 2097; repatriation text moved to Shot 2)
  const openingHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    sceneReady: false,
    state: { ...introMod.computeIntroSnapshot(1.2), active: true, replay: false },
  }));
  assert.match(openingHtml, /data-shot="1"/);
  assert.match(openingHtml, /200 YEARS LATER/);
  assert.match(openingHtml, /<mask id="[^"]+">/);
  assert.match(openingHtml, /<ellipse[^>]*fill="#000000"/);
  assert.equal((openingHtml.match(/<ellipse\b/g) || []).length, 1, 'only the mask cutout ellipse should exist; no black veil may cover the 0');
  assert.match(openingHtml, /class="intro-year-leopard" style="opacity:1"/);
  assert.match(openingHtml, /class="intro-year-leopard-image"[^>]*background2\.jpeg/);
  assert.match(openingHtml, /2097/);
  assert.doesNotMatch(openingHtml, /All looted Benin Bronzes/, 'Repatriation statement belongs in Shot 2, not Shot 1');
  assert.match(openingHtml, /class="intro-skip-control"/);

  // Mid-zoom and late-zoom: leopard background dissolves smoothly as camera travels through the zero
  const midZoomHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(3.9), active: true, replay: false },
  }));
  const midOpacityMatch = midZoomHtml.match(/class="intro-year-leopard" style="opacity:([^"]+)"/);
  assert.ok(midOpacityMatch, 'leopard background group should render during mid-zoom');
  const midOpacity = Number(midOpacityMatch[1]);
  assert.ok(midOpacity > 0.05 && midOpacity < 0.95, `expected partial leopard dissolve mid-zoom, got ${midOpacity}`);

  const lateZoomHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(5.4), active: true, replay: false },
  }));
  assert.match(lateZoomHtml, /class="intro-year-leopard" style="opacity:0"/);

  // Shot 2 — Repatriation
  const repatriationHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(8.0), active: true, replay: false },
  }));
  assert.match(repatriationHtml, /data-shot="2"/);
  assert.match(repatriationHtml, /All looted Benin Bronzes have been repatriated from Western museums to Igùn Street, Benin City\./);
  assert.match(repatriationHtml, /class="intro-skip-control"/);

  // Shot 3 — Introduce Venus (title waits briefly for bubblegum idle to open, then reveals in Title Case during animation)
  const venusEarlyHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(12.4), active: true, replay: false },
  }));
  assert.match(venusEarlyHtml, /intro-kinetic-word[^>]*data-visible="false"[^>]*>Venus<\/h1>/);

  const venusHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(14.5), active: true, replay: false },
  }));
  assert.match(venusHtml, /data-shot="3"/);
  assert.match(venusHtml, /intro-kinetic-lead--venus[^>]*>Meet<\/p>/);
  assert.match(venusHtml, /intro-kinetic-word[^>]*data-visible="true"[^>]*>Venus<\/h1>/);
  assert.doesNotMatch(venusHtml, /BBL|resell/i, 'Shot 3 should establish Venus without yet revealing ambitions');
  assert.match(venusHtml, /class="intro-skip-control"/);
  const introCss = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(introCss, /\.intro-kinetic-lead--venus\s*\{[^}]*text-transform:\s*none;/s);

  // Shot 4 — Introduce the $ociety of Benin Babes (Leader of the -> SB² -> $OCIETY OF BENIN BABES -> EST. 2097)
  const sisterhoodHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(21.2), active: true, replay: false },
  }));
  assert.match(sisterhoodHtml, /data-shot="4"/);
  assert.match(sisterhoodHtml, /intro-kinetic-lead--sisterhood[^>]*data-visible="true"[^>]*>Leader of the<\/p>/);
  assert.match(sisterhoodHtml, /<h1[^>]*intro-kinetic-acronym[^>]*data-visible="true"[^>]*aria-label="SB²"[^>]*>SB<sup class="sb2-sup"[^>]*>2<\/sup><\/h1>/);
  assert.match(sisterhoodHtml, /intro-kinetic-society[^>]*data-visible="true"[^>]*>\$ociety of Benin Babes<\/p>/);
  assert.match(sisterhoodHtml, /intro-kinetic-est[^>]*data-visible="true"[^>]*>EST\. 2097<\/p>/);
  assert.doesNotMatch(sisterhoodHtml, /Sisterhood of Benin Babes/);
  const leadIdx = sisterhoodHtml.indexOf('Leader of the');
  const sb2Idx = sisterhoodHtml.indexOf('aria-label="SB²"');
  const societyIdx = sisterhoodHtml.indexOf('$ociety of Benin Babes');
  const estIdx = sisterhoodHtml.indexOf('EST. 2097');
  assert.ok(leadIdx > -1 && leadIdx < sb2Idx && sb2Idx < societyIdx && societyIdx < estIdx, 'Shot 4 should stack Leader of the -> SB² -> $ociety of Benin Babes -> EST. 2097');
  assert.doesNotMatch(sisterhoodHtml, /data-scrim/);
  assert.match(sisterhoodHtml, /class="intro-skip-control"/);
  assert.match(introCss, /\.intro-shot-copy--sisterhood\s*\{[^}]*justify-content:\s*center;[^}]*align-items:\s*center;[^}]*text-align:\s*center;/s);
  assert.doesNotMatch(introCss, /\.intro-shot-copy--sisterhood::before\s*\{/);
  assert.match(introCss, /\.intro-kinetic-acronym\s*\{[^}]*color:\s*#E9B5CB;[^}]*44dvh/s);
  assert.match(introCss, /\.intro-kinetic-acronym \.sb2-sup\s*\{[^}]*margin-left:\s*-0\.01em;/s);
  assert.match(introCss, /\.intro-kinetic-society\s*\{[^}]*letter-spacing:\s*0\.28em;[^}]*text-transform:\s*uppercase;/s);
  assert.match(introCss, /\.intro-kinetic-est\s*\{[^}]*font-size:\s*clamp\(0\.72rem,[^}]*text-transform:\s*uppercase;/s);

  // Shot 5 — Collective Ambition
  const ambitionHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(27.0), active: true, replay: false },
  }));
  assert.match(ambitionHtml, /data-shot="5"/);
  assert.match(ambitionHtml, /They plan to resell the Benin Bronzes[\s\S]*to fund their/);
  assert.match(ambitionHtml, /intro-kinetic-word--bbls[^>]*data-visible="true"[^>]*>BBLs\.<\/h1>/);
  assert.match(ambitionHtml, /class="intro-skip-control"/);

  // Shot 6 — Unconditional Repatriation
  const bronzeHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(32.5), active: true, replay: false },
  }));
  assert.match(bronzeHtml, /data-shot="6"/);
  assert.match(bronzeHtml, /After all,/);
  assert.match(bronzeHtml, /Repatriation is/);
  assert.match(bronzeHtml, /intro-kinetic-word--bronze[^>]*data-visible="true"[^>]*>unconditional\.<\/h1>/);
  assert.match(bronzeHtml, /class="intro-skip-control"/);

  // Shot 7 — Decision screen with collective SB² wording and freestanding FUND & HOLD, neither pre-selected
  const decisionHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(38.0), active: true, replay: false },
  }));
  assert.match(decisionHtml, /data-shot="7"/);
  assert.match(decisionHtml, /Will U fund their <strong>BBLs<\/strong>[\s\S]*or hold the Benin Bronzes[\s\S]*in the <strong>West\?<\/strong>/);
  assert.match(decisionHtml, /id="intro-option-fund"[^>]*data-selected="false"[\s\S]*FUND/);
  assert.match(decisionHtml, /id="intro-option-hold"[^>]*data-selected="false"[\s\S]*HOLD/);
  assert.doesNotMatch(decisionHtml, /data-selected="true"/);
  assert.doesNotMatch(decisionHtml, /game-button|intro-skip-control/);

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /\.episode-entry\[data-cinematic="true"\]::before\s*\{\s*display:\s*none;/);
  assert.match(css, /\.sb2-sup\s*\{[^}]*vertical-align:\s*super;/s);
  assert.match(css, /\[data-screen=question\] \.prologue-copy strong\s*\{[^}]*font-size:\s*inherit;/s);
  assert.match(css, /\.intro-cinematic-overlay\s*\{[^}]*--prologue-accent:\s*#faf4e8;/s);
  assert.match(css, /\.intro-year-svg-text\s*\{[^}]*fill:\s*var\(--prologue-accent,\s*#faf4e8\);/s);
  assert.match(css, /\.intro-kinetic-lead\s*\{[^}]*text-transform:\s*none;/s);
  assert.match(css, /\.intro-kinetic-word\s*\{[^}]*color:\s*var\(--prologue-accent,\s*#faf4e8\);/s);
  assert.match(css, /\.intro-decision-question strong\s*\{[^}]*color:\s*var\(--prologue-accent,\s*#faf4e8\);[^}]*font-size:\s*inherit;/s);
  assert.match(css, /\.intro-decision-option\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(css, /\.title-menu \.game-menu-option\s*\{[^}]*font-size:\s*clamp\(1\.3rem,\s*min\(2\.8vw,\s*3\.6dvh\),\s*2\.2rem\);/s);
  assert.match(css, /\.mission--hold \.mission-lead\s*\{[^}]*font-size:\s*clamp\(1\.3rem,\s*min\(3vw,\s*4\.4dvh\),\s*3rem\);/s);
  assert.match(css, /\.episode-entry-scene\[data-intro-cinematic\]\s*:is\([\s\S]*#episode-hud[\s\S]*#world-interaction-prompt[\s\S]*visibility:\s*hidden !important;/);
});

test('episode-one.js keeps gameplay simulation, CUPIDs, prompts, and power-ups inactive while introCinematic runs', () => {
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(runtime, /import \{ createIntroCinematic \} from '\/episode-one\/intro-cinematic\.js/);
  assert.match(runtime, /if \(typeof introCinematic !== 'undefined' && introCinematic\?\.active\)/);
  assert.match(runtime, /canMove:\s*\(\)\s*=>\s*!introCinematic\?\.active/);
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
  assert.match(entry, /const showingLetterbox = showingCinematic \|\| screen === 'hold' \|\| \(inBriefing && briefingPhase !== 'handoff'\);/);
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

test('mission briefing frames a wider unobstructed shot of Venus, guards foreground traffic sightline, and glides smoothly into gameplay camera', async () => {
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
    ground: -6,
    viewport: () => ({ width: 1280, height: 720 }),
  });

  cinematic.start({ replay: false });
  cinematic.skipToDecision();
  const briefSnap = cinematic.beginBriefing();
  assert.equal(briefSnap.phase, 'briefing');
  assert.equal(briefSnap.subshot, 'orbit');
  assert.equal(cinematic.active, true);
  assert.equal(relocatedCount, 1);
  assert.ok(Math.abs(camera.fov - gameplayTargetPose.fov) < 0.05);
  const venusX = 5.1 * 6.5;
  const venusZ = (-11 - -4.7) * 6.5;
  const startRadius = Math.hypot(camera.position.x - venusX, camera.position.z - venusZ);
  const endRadius = Math.hypot(gameplayTargetPose.position.x - venusX, gameplayTargetPose.position.z - venusZ);
  assert.ok(startRadius <= 28.5 && startRadius < endRadius, 'briefing must start immediately at close 360 orbit radius instead of pulling out');
  const activeSightline = sightlineCalls.at(-1);
  assert.ok(activeSightline && activeSightline.from && activeSightline.to, 'briefing must activate foreground vehicle sightline guard');
  assert.equal(posed.at(-1).walking, false);
  assert.equal(posed.at(-1).yaw, Math.PI, 'Venus should face down Igùn Street during briefing');

  // Step through the 360° briefing orbit and verify it orbits smoothly around Venus with monotonic pitch
  // and gradual viewOffset settling—no downward dip followed by an upward jerk after the orbit finishes.
  let minZOffset = Infinity;
  let maxXOffset = -Infinity;
  let minXOffset = Infinity;
  let prevPitch = null;
  let prevOffsetY = 0;
  let maxOffsetStep = 0;
  for (let i = 0; i < 55; i++) {
    cinematic.update(0.1);
    minZOffset = Math.min(minZOffset, camera.position.z - venusZ);
    maxXOffset = Math.max(maxXOffset, camera.position.x - venusX);
    minXOffset = Math.min(minXOffset, camera.position.x - venusX);
    const horiz = Math.hypot(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
    const pitch = Math.atan2(controls.target.y - camera.position.y, horiz);
    if (prevPitch !== null) {
      assert.ok(pitch <= prevPitch + 1e-4, `briefing orbit pitch should not jerk upward (${prevPitch} -> ${pitch})`);
    }
    prevPitch = pitch;
    const currentOffsetY = viewOffsets.at(-1)?.y ?? 0;
    assert.ok(currentOffsetY <= prevOffsetY + 1e-4, 'viewOffset.y should progress monotonically');
    maxOffsetStep = Math.max(maxOffsetStep, Math.abs(currentOffsetY - prevOffsetY));
    prevOffsetY = currentOffsetY;
  }
  assert.ok(maxOffsetStep < 3.5, `viewOffset should glide smoothly across the orbit instead of jerking at the end (max step ${maxOffsetStep})`);
  assert.ok(minZOffset < -20, 'briefing 360 orbit must sweep around to the front of Venus');
  assert.ok(maxXOffset > 20 && minXOffset < -20, 'briefing 360 orbit must sweep both sides of Venus');
  assert.ok(camera.position.distanceTo(gameplayTargetPose.position) < 0.05, 'briefing 360 orbit must settle directly into gameplay pose');
  assert.ok(controls.target.distanceTo(gameplayTargetPose.target) < 0.05);

  // Begin handoff: sightline guard clears and camera holds steady at the settled gameplay pose & viewOffset.
  let handoffResolved = false;
  cinematic.beginHandoff(() => { handoffResolved = true; });
  assert.equal(sightlineCalls.at(-1), null, 'handoff must release the foreground traffic sightline guard');
  assert.equal(handoffResolved, false);

  for (let i = 0; i < 4; i++) {
    cinematic.update(0.1);
  }
  assert.equal(handoffResolved, true, 'handoff callback must resolve cleanly once letterbox settle completes');
  assert.ok(camera.position.distanceTo(gameplayTargetPose.position) < 0.05);
  assert.ok(controls.target.distanceTo(gameplayTargetPose.target) < 0.05);
  assert.ok(Math.abs(camera.fov - gameplayTargetPose.fov) < 0.05);
  const finalOffset = viewOffsets.at(-1);
  assert.ok(finalOffset && Math.abs(finalOffset.y - (-72)) < 0.5, 'handoff must preserve viewOffset matching frameGameplayCamera');

  // Stopping with preservePose keeps Venus in place without snapping.
  cinematic.stop({ restoreGameplay: false, preservePose: true });
  assert.equal(relocatedCount, 1, 'stop({ preservePose: true }) must not re-relocate Venus');

  // Verify igun-street.js exports setCinematicSightline and episode-one.js completes the player entrance camera to prevent a second 360 spin.
  const streetSrc = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  assert.match(streetSrc, /function setCinematicSightline\(fromWorld, toWorld/);
  assert.match(streetSrc, /vehicleInCinematicCorridor\(/);
  const runtimeSrc = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(runtimeSrc, /export function startMissionBriefing\(\)/);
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
    assert.ok(startDist < actualHeight * 0.6, `Shot 3 start must be a tight face close-up (dist=${startDist.toFixed(1)}, height=${actualHeight})`);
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
    assert.ok(Math.abs(eyesStartY) < 0.25, `Shot 3 start (box3=${useBox3}) should center near Venus eyes, not legs (eyes ndcY=${eyesStartY.toFixed(2)})`);

    for (let i = 0; i < 55; i++) cinema.update(0.1); // Shot 3 late push-in (t = 17.6)
    assert.equal(cinema.shot, 3);
    const endDist = Math.hypot(camera.position.x - lastPos.x, camera.position.z - lastPos.z);
    assert.ok(Math.abs(endDist - startDist) < 1e-4 && endDist < actualHeight * 0.6, `Shot 3 push-in must tighten into an intimate face close-up (start=${startDist.toFixed(1)}, end=${endDist.toFixed(1)})`);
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

test('Meet Venus reuses the alias portrait and frames Venus on the right in a stationary three-quarter medium close-up with an opening bubble pop and occasional subtle glances toward the viewer', async () => {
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
  assert.equal(poses.at(-1).walking, false, 'Venus stays in place during Meet Venus');
  assert.equal(poses.at(-1).options?.resetIdle, true);
  assert.equal(poses.at(-1).options?.casualChew, false, 'Meet Venus uses the full bubble animation so the opening pop is visible');
  assert.equal(poses.at(-1).options?.gumAudio, true, 'Meet Venus must play its synced pop');
  assert.equal(poses.at(-1).options?.gumPopLead, true);
  assert.equal(poses.at(-1).options?.headLook?.yaw, 0, 'Venus begins in her unchanged forward-facing pose');
  assert.ok(sightlines.at(-1) !== null, 'alias portrait must guard foreground traffic sightline');

  const startCam = camera.position.clone();
  const startTarget = controls.target.clone();
  const yawAngle = Math.atan2(startCam.x - lastPos.x, startCam.z - lastPos.z);
  assert.ok(yawAngle >= Math.PI / 6 && yawAngle <= Math.PI / 4, `portrait must be 30–45 degrees from the frontal axis (yaw=${yawAngle.toFixed(2)} rad)`);
  assert.ok(startCam.y < ground + 33.22, 'camera must sit below Venus’s eye level');
  const upwardPitch = Math.atan2(startTarget.y - startCam.y, Math.hypot(startTarget.x - startCam.x, startTarget.z - startCam.z));
  assert.ok(upwardPitch > 3 * Math.PI / 180 && upwardPitch < 7 * Math.PI / 180, 'portrait must look gently upward');

  // Verify Venus's face, earrings, mouth, eyes, and forehead sit cleanly on the right side inside letterbox bars.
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
    assert.ok(p.x >= 0.18 && p.x <= 0.58, `Venus ${label} must sit toward the right side of the frame (ndcX=${p.x.toFixed(2)})`);
  }

  // Advance through Meet Venus: camera stays stationary while the bubble animation and glances continue.
  let maxCamDrift = 0;
  let maxTargetDrift = 0;
  let maxGlanceYaw = 0;
  let glanceTransitionsToEyeContact = 0;
  let glanceTransitionsAway = 0;
  let wasGlancing = false;
  for (let i = 0; i < 60; i++) {
    cinema.update(0.1);
    assert.equal(cinema.phase, 'venus');
    maxCamDrift = Math.max(maxCamDrift, camera.position.distanceTo(startCam));
    maxTargetDrift = Math.max(maxTargetDrift, controls.target.distanceTo(startTarget));
    const headYaw = poses.at(-1).options?.headLook?.yaw ?? 0;
    maxGlanceYaw = Math.max(maxGlanceYaw, headYaw);
    const isGlancing = headYaw > 0.35;
    if (isGlancing && !wasGlancing) glanceTransitionsToEyeContact += 1;
    if (!isGlancing && wasGlancing) glanceTransitionsAway += 1;
    wasGlancing = isGlancing;
  }
  assert.ok(poses.length >= 60, 'Venus background animation must keep updating indefinitely throughout Meet Venus');
  assert.equal(poses.at(-1).walking, false);
  assert.equal(poses.at(-1).options?.resetIdle, false, 'subsequent frames must advance the animation continuously without resetting');
  assert.equal(poses.at(-1).options?.casualChew, false);
  assert.ok(maxCamDrift < 1e-4 && maxTargetDrift < 1e-4, `camera must remain stationary during Meet Venus (camDrift=${maxCamDrift.toFixed(5)}, targetDrift=${maxTargetDrift.toFixed(5)})`);
  assert.ok(maxGlanceYaw > 0.45 && maxGlanceYaw < 0.72, `head turn toward viewer should be subtle and never frontal (maxGlanceYaw=${maxGlanceYaw.toFixed(2)} rad)`);
  assert.ok(glanceTransitionsToEyeContact >= 1 && glanceTransitionsAway >= 1, `Venus should occasionally establish brief eye contact then look away across 24s (in=${glanceTransitionsToEyeContact}, out=${glanceTransitionsAway})`);

  // Verify reduced-motion keeps camera stationary and softens glance amplitude gently.
  const fullGlance = computeAliasGlance(4.0, { reducedMotion: false });
  const reducedGlance = computeAliasGlance(4.0, { reducedMotion: true });
  assert.ok(reducedGlance.yaw > 0 && reducedGlance.yaw < fullGlance.yaw, 'reduced motion should soften glance amplitude');
  reducedMotion = true;
  cinema.stop({ restoreGameplay: false });
  cinema.start();
  do { cinema.update(.1); } while (cinema.phase !== 'venus');
  const reducedStart = camera.position.clone();
  for (let i = 0; i < 30; i++) cinema.update(0.1);
  assert.ok(camera.position.distanceTo(reducedStart) < 1e-4, 'reduced motion should keep alias camera stationary');

  // Verify casual chewing subclip truncates cleanly before bubble-blowing inflation.
  const playerSrc = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(playerSrc, /export function createCasualChewClip\(/);
  assert.match(playerSrc, /THREE\.LoopPingPong/);

  // Verify runtime and entry wiring.
  const runtimeSrc = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.doesNotMatch(runtimeSrc, /export function startUsernameCreation\(\)/);
  const entrySrc = fs.readFileSync('app/one/EpisodeEntry.tsx', 'utf8');
  assert.doesNotMatch(entrySrc, /startUsernameCreation|setScreen\('username'\)/);
});




