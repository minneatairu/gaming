const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeTHREE() {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    project(camera) {
      // Simple pinhole projection looking down -Z from camera.position for unit testing.
      const dx = this.x - camera.position.x;
      const dy = this.y - camera.position.y;
      const dz = camera.position.z - this.z;
      if (dz <= 0.1) {
        this.x = 0; this.y = 0; this.z = 2;
        return this;
      }
      this.x = dx / dz;
      this.y = dy / dz;
      this.z = 0.5;
      return this;
    }
  }
  return { Vector3 };
}

function makeFixture({ isViewClear = null, now = () => 0 } = {}) {
  const THREE = makeTHREE();
  const nameEl = { textContent: '', hidden: true };
  const keyEl = { textContent: '' };
  const labelEl = { textContent: '' };
  const attrs = new Map();
  const element = {
    hidden: true,
    style: { transform: '' },
    querySelector: sel => sel === '[data-prompt-name]' ? nameEl : sel === '[data-prompt-key]' ? keyEl : sel === '[data-prompt-label]' ? labelEl : null,
    setAttribute(k, v) { attrs.set(k, v); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    removeAttribute(k) { attrs.delete(k); },
    addEventListener(name, fn) { this[name] = fn; },
    blur() { this.blurred = true; },
  };
  const camera = { position: new THREE.Vector3(0, 5, 20) };
  const source = fs.readFileSync('public/episode-one/interaction-prompts.js', 'utf8').replace('export ', '');
  const create = vm.runInNewContext(source + '\ncreateInteractionPromptController', {});
  const controller = create({
    THREE,
    element,
    camera,
    isViewClear,
    now,
    viewport: () => ({ width: 1000, height: 800 }),
  });
  return { controller, element, nameEl, keyEl, labelEl, attrs, camera };
}

test('anchors prompt to 3D object, tracks moving vehicles, and hides when out of range or obstructed', () => {
  let occluded = false;
  const { controller, element, keyEl, labelEl } = makeFixture({
    isViewClear: () => !occluded,
  });

  const bus = { x: 0, y: 5, z: 0 };
  const run = (distance = 6) => controller.update({
    active: true,
    actorPos: { x: 0, y: 0, z: 6 },
    actorYaw: Math.PI,
    candidates: [{
      id: 'vehicle-bus-1',
      kind: 'vehicle',
      key: 'Space',
      label: 'Board Bus',
      position: bus,
      distance,
      range: 13,
    }],
  });

  // In range & visible -> anchored to bus.
  run(6);
  assert.equal(element.hidden, false);
  assert.equal(keyEl.textContent, 'Space');
  assert.equal(labelEl.textContent, 'Board Bus');
  const firstTransform = element.style.transform;
  assert.match(firstTransform, /translate3d\(500\.0px, 400\.0px, 0\)/);

  // Moving vehicle updates screen-space anchor smoothly.
  bus.x = 4;
  run(6);
  assert.notEqual(element.style.transform, firstTransform);

  // Obstructed object automatically hides prompt.
  occluded = true;
  run(6);
  assert.equal(element.hidden, true);

  // Unobstructed again, then out of range -> hides prompt.
  occluded = false;
  run(15);
  assert.equal(element.hidden, true);
});

test('prioritizes object Venus is facing/targeting and never overlaps multiple prompts', () => {
  const { controller, keyEl, labelEl } = makeFixture();
  let triggered = '';

  const candidates = [
    {
      id: 'poster-salon',
      kind: 'poster',
      key: 'R',
      label: 'Read Poster',
      position: { x: -8, y: 5, z: 0 },
      distance: 6,
      range: 16,
      priority: 0.3,
      onTrigger: () => { triggered = 'poster'; },
    },
    {
      id: 'bronze-1',
      kind: 'bronze',
      key: 'E',
      label: 'Liquidate',
      position: { x: 0, y: 5, z: 0 },
      distance: 6,
      range: 9,
      priority: 0.5,
      onTrigger: () => { triggered = 'bronze'; },
    },
    {
      id: 'powerup-1',
      kind: 'powerup',
      key: 'E',
      label: 'Collect Power-up',
      position: { x: 8, y: 5, z: 0 },
      distance: 6,
      range: 9,
      priority: 0.2,
      onTrigger: () => { triggered = 'powerup'; },
    },
  ];

  // Facing directly toward the centered Bronze at (0, 5, 0) from (0, 0, 6) -> yaw = PI (-Z).
  const active = controller.update({
    active: true,
    actorPos: { x: 0, y: 0, z: 6 },
    actorYaw: Math.PI,
    candidates,
  });
  assert.equal(active.id, 'bronze-1');
  assert.equal(keyEl.textContent, 'E');
  assert.equal(labelEl.textContent, 'Liquidate');
  assert.equal(controller.triggerActive(), true);
  assert.equal(triggered, 'bronze');
});

test('vehicle inscription requires ~750ms intentional camera focus, ignores passing vehicles, prioritizes centermost, suppresses for higher-priority actions, and dismisses immediately', () => {
  let clock = 1000;
  let visible = true;
  const { controller, element, keyEl, labelEl } = makeFixture({
    isViewClear: () => visible,
    now: () => clock,
  });

  const makeVehicleInscription = (id, x, distance = 8) => ({
    id,
    kind: 'inscription',
    key: 'R',
    label: 'Read Inscription',
    position: { x, y: 6, z: 0 },
    focusPosition: { x, y: 5, z: 0 },
    distance,
    range: 10,
    priority: 0.05,
    focusDwellMs: 750,
    focusRadius: 0.36,
  });

  // 1. A vehicle passing near Venus off-center (x = 12 => ndcX = 0.6 > 0.36) never triggers even after 2 seconds.
  const passingBus = makeVehicleInscription('sign-vehicle-bus-1', 12, 5);
  controller.update({ active: true, candidates: [passingBus] });
  clock += 2000;
  assert.equal(controller.update({ active: true, candidates: [passingBus] }), null);
  assert.equal(element.hidden, true);

  // 2. Directing the camera toward the inscription starts the 750ms dwell timer (stays hidden before 750ms).
  const centeredBus = makeVehicleInscription('sign-vehicle-bus-1', 0.5, 6);
  assert.equal(controller.update({ active: true, candidates: [centeredBus] }), null);
  assert.equal(element.hidden, true);

  clock += 700;
  assert.equal(controller.update({ active: true, candidates: [centeredBus] }), null);
  assert.equal(element.hidden, true);

  // Reaching 750ms continuous focus displays [R] Read Inscription.
  clock += 50;
  const active = controller.update({ active: true, candidates: [centeredBus] });
  assert.equal(active?.id, 'sign-vehicle-bus-1');
  assert.equal(element.hidden, false);
  assert.equal(keyEl.textContent, 'R');
  assert.equal(labelEl.textContent, 'Read Inscription');

  // 3. Looking away immediately dismisses the prompt and resets dwell.
  const lookedAwayBus = makeVehicleInscription('sign-vehicle-bus-1', 10, 6);
  clock += 16;
  assert.equal(controller.update({ active: true, candidates: [lookedAwayBus] }), null);
  assert.equal(element.hidden, true);

  // Re-centering requires a fresh 750ms dwell (does not pop back instantaneously).
  clock += 16;
  assert.equal(controller.update({ active: true, candidates: [centeredBus] }), null);
  assert.equal(element.hidden, true);
  clock += 750;
  assert.equal(controller.update({ active: true, candidates: [centeredBus] })?.id, 'sign-vehicle-bus-1');

  // 4. Losing visibility (occluded) immediately dismisses the prompt.
  visible = false;
  clock += 16;
  assert.equal(controller.update({ active: true, candidates: [centeredBus] }), null);
  assert.equal(element.hidden, true);

  // Restore visibility and dwell again, then move out of range -> immediately dismissed.
  visible = true;
  clock += 16;
  controller.update({ active: true, candidates: [centeredBus] });
  clock += 750;
  assert.equal(controller.update({ active: true, candidates: [centeredBus] })?.id, 'sign-vehicle-bus-1');
  clock += 16;
  assert.equal(controller.update({ active: true, candidates: [makeVehicleInscription('sign-vehicle-bus-1', 0.5, 12)] }), null);
  assert.equal(element.hidden, true);

  // 5. With multiple inscriptions in focus, prioritize the single one closest to view center.
  const offCenterKeke = makeVehicleInscription('sign-vehicle-keke-2', 4, 4); // closer physically, ndcX = 0.2
  const deadCenterBus = makeVehicleInscription('sign-vehicle-bus-3', 0, 8);  // dead center, ndcX = 0.0
  clock += 16;
  controller.update({ active: true, candidates: [offCenterKeke, deadCenterBus] });
  clock += 750;
  const chosen = controller.update({ active: true, candidates: [offCenterKeke, deadCenterBus] });
  assert.equal(chosen?.id, 'sign-vehicle-bus-3');

  // 6. Any higher-priority gameplay interaction (e.g., Board Bus or Liquidate) immediately suppresses the inscription prompt.
  const bronze = {
    id: 'bronze-1',
    kind: 'bronze',
    key: 'E',
    label: 'Liquidate',
    position: { x: 6, y: 5, z: 0 },
    distance: 6,
    range: 9,
    priority: 0.34,
  };
  clock += 16;
  const suppressed = controller.update({ active: true, candidates: [deadCenterBus, bronze] });
  assert.equal(suppressed?.id, 'bronze-1');
  assert.equal(keyEl.textContent, 'E');
  assert.equal(labelEl.textContent, 'Liquidate');
});

test('episode-one wires contextual 3D prompts and removes duplicate interaction text from bottom-left notices', () => {
  const scene = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(scene, /createInteractionPromptController/);
  assert.match(scene, /readableSignCandidates/);
  assert.match(scene, /focusDwellMs:\s*isVehicleInscription\s*\?\s*750\s*:\s*0/);
  assert.match(scene, /label: isPoster \? 'Read Poster' : 'Read Inscription'/);
  assert.match(scene, /label: 'Liquidate'/);
  assert.match(scene, /label: isBus \? 'Board Bus' : 'Board Keke'/);
  assert.match(scene, /label: 'Read Stats'/);
  assert.doesNotMatch(scene, /Press R to read\./);
  assert.doesNotMatch(scene, /Click cupid to read stats/);

  const hudMarkup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  assert.match(hudMarkup, /<InteractionPrompt \/>/);
  const promptMarkup = fs.readFileSync('app/one/InteractionPrompt.tsx', 'utf8');
  assert.match(promptMarkup, /id="world-interaction-prompt"/);
  assert.match(promptMarkup, /data-prompt-key.*data-prompt-label/s);

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /\.world-prompt\s*\{[^}]*gap:\s*8px;[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(css, /\.world-prompt-key\s*\{[^}]*border:\s*1\.25px solid rgb\(246 239 228 \/ 88%\);[^}]*border-radius:\s*4px;[^}]*background:\s*transparent;/s);
  assert.match(css, /\.world-prompt-label\s*\{[^}]*text-shadow:\s*0 1px 3px rgb\(0 0 0 \/ 90%\)/s);
});


test('active Bronze name shares the prompt stack and standalone labels return on switch and dismissal', () => {
  const { controller, element, nameEl } = makeFixture();
  element.getBoundingClientRect = () => ({ width: 360, height: 210 });
  const attrs = new Map();
  const nameLabel = { setAttribute: (k, v) => attrs.set(k, v), removeAttribute: k => attrs.delete(k) };
  const candidate = { id: 'bronze', kind: 'bronze', name: 'A long wrapped Bronze object name', nameLabel,
    label: 'Liquidate', key: 'E', position: { x: 0, y: 5, z: 0 }, distance: 1, range: 12 };
  controller.update({ active: true, candidates: [candidate] });
  assert.equal(nameEl.textContent, candidate.name);
  assert.equal(nameEl.hidden, false);
  assert.equal(attrs.get('data-interaction-active'), 'true');
  controller.update({ active: true, candidates: [{ ...candidate, id: 'poster', name: undefined, nameLabel: undefined, label: 'Read' }] });
  assert.equal(attrs.has('data-interaction-active'), false);
  assert.equal(nameEl.hidden, true);
  controller.update({ active: true, candidates: [candidate] });
  controller.hide();
  assert.equal(attrs.has('data-interaction-active'), false);
  assert.equal(element.hidden, true);
});
