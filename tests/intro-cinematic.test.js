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

test('in-engine opening cinematic spans 25-35s, ramps ambience across 2097 zoom, reveals Venus from heels up, orbits a golden Bronze, and holds stationary on decision', async () => {
  const { createIntroCinematic, INTRO_TIMING, computeIntroSnapshot } = await import('../public/episode-one/intro-cinematic.js');

  assert.ok(INTRO_TIMING.decisionSettledAt >= 25 && INTRO_TIMING.decisionSettledAt <= 35,
    `expected 25-35s cinematic before decision settle, got ${INTRO_TIMING.decisionSettledAt}s`);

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
  let relocated = 0;

  const player = {
    height: 11,
    walkSpeed: 8.6,
    visibleModel: { position: new Vec3(0, -6, 0), rotation: { y: Math.PI } },
    clearInput() {},
    relocate() { relocated++; },
    poseForCinematic(pos, yaw, dt, visible, walking) {
      poses.push({ pos: pos.clone(), yaw, dt, visible, walking });
    },
    facePosition(out = new Vec3()) {
      const last = poses.at(-1)?.pos ?? new Vec3(0, -6, -40);
      return out.set(last.x, last.y + 9.2, last.z);
    },
  };

  const street = {
    entranceZ: -11,
    pickupPositions: [[16, -124]],
    elevation: () => 0,
    cinematicCamera: () => 1,
    cinematicAvoidVehicle: pos => pos,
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
    ground: -6,
    onState: s => emitted.push(s),
  });

  cinema.start();
  assert.equal(cinema.active, true);
  assert.equal(controls.enabled, false);
  assert.equal(cinema.phase, 'opening');
  const startAmbience = cinema.ambience;
  assert.ok(startAmbience < 0.2, 'street ambience should start low behind 2097');

  // Step through Act 1 (0 -> 10s) and verify statement fades before zoom completes & ambience rises.
  let preZoomStatement = 0;
  let postFadeStatement = 1;
  for (let i = 0; i < 100; i++) {
    cinema.update(0.1);
    if (Math.abs(cinema.time - 2.0) < 0.06) preZoomStatement = cinema.snapshot.statementOpacity;
    if (Math.abs(cinema.time - 5.6) < 0.06) postFadeStatement = cinema.snapshot.statementOpacity;
  }
  assert.ok(preZoomStatement > 0.9, '2097 statement should be clearly visible for reading');
  assert.ok(postFadeStatement < 0.05, '2097 statement should fade out before the zoom finishes');
  assert.ok(computeIntroSnapshot(9.9).ambience > 0.9, 'street ambience should rise across the zero zoom');

  // Act 2: Venus walking from low heels close-up upward with emphasized heel clicks.
  cinema.update(0.2); // t = 10.2 (heels shot)
  assert.equal(cinema.phase, 'venus');
  assert.equal(cinema.subshot, 'heels');
  const heelsCamY = camera.position.y;
  const heelsTargetY = controls.target.y;
  assert.ok(cinema.heelEmphasis > 1.5, 'heel clicks should be emphasized during low heels tracking shot');
  assert.equal(poses.at(-1).walking, true);

  // Advance to stride -> editorial -> face shots and confirm progressive upward reveal.
  for (let i = 0; i < 95; i++) cinema.update(0.1); // t = 19.7 (face reveal)
  assert.equal(cinema.phase, 'venus');
  assert.equal(cinema.subshot, 'face');
  assert.ok(camera.position.y > heelsCamY + 4, 'camera should rise from heels close-up to face reveal');
  assert.ok(controls.target.y > heelsTargetY + 4, 'focus target should rise across Venus body');

  // Act 3: Golden Benin Bronze close-up with controlled orbital movement.
  for (let i = 0; i < 20; i++) cinema.update(0.1); // t = 21.7
  assert.equal(cinema.phase, 'bronze');
  assert.equal(worldObjects.size, 1, 'showcase golden Bronze should be present in the scene');
  const bronzeOrbStart = camera.position.clone();
  for (let i = 0; i < 40; i++) cinema.update(0.1); // t = 25.7
  assert.equal(cinema.phase, 'bronze');
  assert.ok(camera.position.distanceTo(bronzeOrbStart) > 0.8, 'camera should slowly orbit the golden Bronze');

  // Act 4: Return to wider shot of Venus facing camera, then settle stationary indefinitely.
  for (let i = 0; i < 55; i++) cinema.update(0.1); // t = 31.2 (settled)
  assert.equal(cinema.phase, 'decision');
  assert.equal(cinema.subshot, 'hold');
  assert.equal(poses.at(-1).walking, false, 'Venus should stand facing the camera on decision screen');
  assert.equal(poses.at(-1).yaw, 0, 'Venus should face +Z toward the decision camera');
  const settledCam = camera.position.clone();
  const settledTarget = controls.target.clone();
  for (let i = 0; i < 50; i++) cinema.update(0.1); // +5 seconds hold
  assert.equal(cinema.phase, 'decision');
  assert.ok(camera.position.distanceTo(settledCam) < 0.01, 'decision camera must remain stationary indefinitely');
  assert.ok(controls.target.distanceTo(settledTarget) < 0.01);

  // Stopping disposes temporary Bronze prop cleanly and prepares Venus for gameplay.
  cinema.stop({ restoreGameplay: false });
  assert.equal(cinema.active, false);
  assert.equal(worldObjects.size, 0, 'temporary golden Bronze must be removed on stop');
  assert.equal(relocated, 1);
});

test('skipToDecision jumps directly to stationary Venus facing camera without exiting cinematic or starting gameplay', async () => {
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
  assert.equal(skipped.phase, 'decision');
  assert.equal(skipped.decisionReady, true);
  assert.equal(lastPose.visible, true);
  assert.equal(lastPose.walking, false);
  assert.equal(lastPose.yaw, 0);
});

test('IntroCinematicOverlay preserves exact narrative wording, masks the 2097 zero, and renders freestanding FUND/HOLD without pre-selecting either option', () => {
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

  // Act 1: 2097 zero-portal opening (starts directly with live scene, no black veil over the 0)
  const openingHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    sceneReady: false,
    state: { ...introMod.computeIntroSnapshot(1.5), active: true, replay: false },
  }));
  assert.match(openingHtml, /200 YEARS LATER/);
  assert.match(openingHtml, /<mask id="[^"]+">/);
  assert.match(openingHtml, /<ellipse[^>]*fill="#000000"/);
  assert.equal((openingHtml.match(/<ellipse\b/g) || []).length, 1, 'only the mask cutout ellipse should exist; no black veil may cover the 0');
  assert.match(openingHtml, /class="intro-year-leopard" style="opacity:1"/);
  assert.match(openingHtml, /class="intro-year-leopard-image"[^>]*background2\.jpeg/);
  assert.match(openingHtml, /2097/);
  assert.match(openingHtml, /All looted Benin Bronzes have been[\s\S]*repatriated from Western Museums to[\s\S]*Igùn Street, Benin City\./);
  assert.match(openingHtml, /class="intro-skip-control"/);

  // Mid-zoom and late-zoom: leopard background dissolves smoothly as camera travels through the zero
  const midZoomHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(7.2), active: true, replay: false },
  }));
  const midOpacityMatch = midZoomHtml.match(/class="intro-year-leopard" style="opacity:([^"]+)"/);
  assert.ok(midOpacityMatch, 'leopard background group should render during mid-zoom');
  const midOpacity = Number(midOpacityMatch[1]);
  assert.ok(midOpacity > 0.05 && midOpacity < 0.95, `expected partial leopard dissolve mid-zoom, got ${midOpacity}`);

  const lateZoomHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(8.5), active: true, replay: false },
  }));
  assert.match(lateZoomHtml, /class="intro-year-leopard" style="opacity:0"/);

  // Act 2: Venus "But" + "Venus wants to resell them for a BBL."
  const venusHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(15.5), active: true, replay: false },
  }));
  assert.match(venusHtml, /But<span[^>]*>t<\/span>/);
  assert.match(venusHtml, /Venus wants to resell them for a BBL\./);
  assert.match(venusHtml, /class="intro-skip-control"/);

  // Act 3: Bronze "After all," + "Repatriation is unconditional."
  const bronzeHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(23.5), active: true, replay: false },
  }));
  assert.match(bronzeHtml, /After all,/);
  assert.match(bronzeHtml, /Repatriation is unconditional\./);
  assert.match(bronzeHtml, /class="intro-skip-control"/);

  // Act 4: Decision screen with freestanding FUND & HOLD, neither pre-selected
  const decisionHtml = renderToStaticMarkup(React.createElement(Overlay, {
    ...baseProps,
    state: { ...introMod.computeIntroSnapshot(31.0), active: true, replay: false },
  }));
  assert.match(decisionHtml, /Will U fund her <strong>BBL<\/strong> or hold the Benin Bronzes in the <strong>West<\/strong>\?/);
  assert.match(decisionHtml, /id="intro-option-fund"[^>]*data-selected="false"[\s\S]*FUND/);
  assert.match(decisionHtml, /id="intro-option-hold"[^>]*data-selected="false"[\s\S]*HOLD/);
  assert.doesNotMatch(decisionHtml, /data-selected="true"/);
  assert.doesNotMatch(decisionHtml, /game-button|intro-skip-control/);

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /\.episode-entry\[data-cinematic="true"\]::before\s*\{\s*display:\s*none;/);
  assert.match(css, /\.intro-but-wink\[data-visible="true"\]\s*\{[^}]*animation:\s*intro-but-blink/s);
  assert.match(css, /@keyframes intro-but-blink\s*\{/);
  assert.match(css, /\[data-screen=question\] \.prologue-copy strong\s*\{[^}]*font-size:\s*inherit;/s);
  assert.match(css, /\.intro-cinematic-overlay\s*\{[^}]*--prologue-accent:\s*#B5D8F0;/s);
  assert.match(css, /\.intro-year-svg-text\s*\{[^}]*fill:\s*var\(--prologue-accent,\s*#B5D8F0\);/s);
  assert.match(css, /\.intro-kinetic-word\s*\{[^}]*color:\s*var\(--prologue-accent,\s*#B5D8F0\);/s);
  assert.match(css, /\.intro-decision-question strong\s*\{[^}]*color:\s*var\(--prologue-accent,\s*#B5D8F0\);[^}]*font-size:\s*inherit;/s);
  assert.match(css, /\.intro-decision-option\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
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
  assert.match(entry, /const showingLetterbox = showingCinematic \|\| screen === 'hold';/);
  assert.match(entry, /data-bbl-cinematic=\{showingLetterbox \? 'film' : undefined\}/);
  assert.match(entry, /<div className="bbl-letterbox-frame" aria-hidden="true">\s*<CinematicLetterbox \/>\s*<\/div>/);

  // Exact bar height, color, and animation timing shared between outro and opening/HOLD
  assert.match(css, /--bbl-letterbox-height:\s*9%;/);
  assert.match(css, /\.bbl-letterbox\s*\{[^}]*height:\s*var\(--bbl-letterbox-height,\s*9%\);[^}]*background:\s*#000;[^}]*transition:\s*transform \.55s ease;/s);
  assert.match(css, /\.episode-one\[data-bbl-cinematic="film"\] \.bbl-letterbox,\s*\.episode-entry\[data-bbl-cinematic="film"\] \.bbl-letterbox\s*\{\s*transform:\s*translateY\(0\);\s*\}/);
  assert.match(css, /\.episode-entry\[data-reduced\] \.bbl-letterbox\s*\{\s*transition-duration:\s*0s;\s*\}/);

  // Safe-area clearance between the bars for all opening cinematic, decision, Skip, replay, and HOLD UI
  assert.match(css, /\.intro-shot-copy\s*\{[^}]*inset:\s*var\(--bbl-letterbox-height,\s*9%\) 0;/s);
  assert.match(css, /\.intro-decision-stage\s*\{[^}]*inset:\s*var\(--bbl-letterbox-height,\s*9%\) 0;/s);
  assert.match(css, /\.intro-skip-control\s*\{[^}]*bottom:\s*calc\(var\(--bbl-letterbox-height,\s*9%\) \+/s);
  assert.match(css, /\.intro-replay-complete\s*\{[^}]*calc\(var\(--bbl-letterbox-height,\s*9%\) \+/s);
  assert.match(css, /#intro-replay\[data-cinematic="true"\] \.exit-replay\s*\{[^}]*top:\s*calc\(var\(--bbl-letterbox-height,\s*9%\) \+/s);
  assert.match(css, /\.episode-entry\[data-bbl-cinematic="film"\] \.prologue-page\[data-screen="hold"\]\s*\{[^}]*padding-top:\s*calc\(var\(--bbl-letterbox-height,\s*9%\) \+[^}]*padding-bottom:\s*calc\(var\(--bbl-letterbox-height,\s*9%\) \+/s);
});

