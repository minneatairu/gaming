import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMissionGuidance, resolveMissionObjective, formatObjectiveText } from '../public/episode-one/mission-guidance.js';

function createFakeDom() {
  const timers = new Map();
  let nextId = 1;
  class FakeEl {
    constructor(tag) {
      this.tagName = tag;
      this.className = '';
      this.dataset = {};
      this.attrs = new Map();
      this.children = [];
      this.hidden = true;
      this._text = '';
    }
    set textContent(v) { this._text = String(v); this.children = []; }
    get textContent() {
      if (this.children.length) {
        return this.children.map(c => (typeof c === 'string' ? c : c.textContent)).join('');
      }
      return this._text;
    }
    replaceChildren(...nodes) { this.children = nodes; this._text = ''; }
    setAttribute(k, v) { this.attrs.set(k, String(v)); }
    getAttribute(k) { return this.attrs.get(k) ?? null; }
    removeAttribute(k) { this.attrs.delete(k); }
    hasAttribute(k) { return this.attrs.has(k); }
    querySelector(sel) { return sel === '.mission-guidance-text' ? this.textEl : null; }
  }
  const doc = {
    createElement: tag => new FakeEl(tag),
    createTextNode: text => String(text),
  };
  const container = new FakeEl('div');
  const textEl = new FakeEl('p');
  textEl.className = 'mission-guidance-text';
  textEl.ownerDocument = doc;
  container.textEl = textEl;
  container.ownerDocument = doc;

  const origSetTimeout = globalThis.setTimeout;
  const origClearTimeout = globalThis.clearTimeout;
  globalThis.setTimeout = (fn, ms) => {
    const id = nextId++;
    timers.set(id, { fn, ms });
    return id;
  };
  globalThis.clearTimeout = id => timers.delete(id);

  return {
    container,
    textEl,
    flush() {
      for (const [id, item] of [...timers.entries()]) {
        timers.delete(id);
        item.fn();
      }
    },
    restore() {
      globalThis.setTimeout = origSetTimeout;
      globalThis.clearTimeout = origClearTimeout;
    },
  };
}

test('resolveMissionObjective synchronizes cleanly with active gameplay states and hides during cinematics/end states', () => {
  assert.equal(resolveMissionObjective({ active: false }), null);
  assert.equal(resolveMissionObjective({ active: true, hidden: true }), null);

  assert.equal(resolveMissionObjective({ active: true, radioPlaying: false }), null);
  const initial = resolveMissionObjective({ active: true, radioPlaying: true });
  assert.equal(initial.id, 'listen');
  assert.equal(formatObjectiveText(initial), 'Listen to Restitution FM.');
  assert.ok(initial.segments.some(s => s.highlight && s.text === 'Restitution FM'));

  const announced = resolveMissionObjective({ active: true, announcing: true, collectedCount: 0, fundPercent: 0 });
  assert.equal(announced.id, 'locate');
  assert.equal(formatObjectiveText(announced), 'Locate an eligible Bronze.');
  assert.ok(announced.segments.some(s => s.highlight && s.text === 'eligible Bronze'));

  const encircled = resolveMissionObjective({ active: true, announcing: true, encircled: true });
  assert.equal(encircled.id, 'evade');
  assert.equal(formatObjectiveText(encircled), 'Evade the CUPIDs.');

  const continuing = resolveMissionObjective({ active: true, announcing: false, collectedCount: 1, fundPercent: 35 });
  assert.equal(continuing.id, 'continue-funding');
  assert.equal(formatObjectiveText(continuing), 'Continue funding the Society’s BBLs.');
  assert.ok(continuing.segments.some(s => s.highlight && s.text === 'the Society’s BBLs'));

  const continuingSingleVenus = resolveMissionObjective({
    active: true,
    announcing: false,
    collectedCount: 1,
    fundPercent: 35,
    beneficiaryCount: 1,
    soleBeneficiaryName: 'VENUS',
  });
  assert.equal(formatObjectiveText(continuingSingleVenus), 'Continue funding Venus’s BBL.');

  const continuingSingleMember = resolveMissionObjective({
    active: true,
    announcing: false,
    collectedCount: 1,
    fundPercent: 35,
    beneficiaryCount: 1,
    soleBeneficiaryName: 'XCE$$IVE',
  });
  assert.equal(formatObjectiveText(continuingSingleMember), 'Continue funding XCE$$IVE’s BBL.');

  assert.equal(resolveMissionObjective({ active: true, radioPlaying: true, blackout: true }), null);

  const clinic = resolveMissionObjective({ active: true, clinicReady: true });
  assert.equal(clinic.id, 'clinic');
  assert.equal(formatObjectiveText(clinic), 'Enter the Restitution Biolab.');
});

test('createMissionGuidance persists until objective changes, cross-fades cleanly, and highlights keywords', () => {
  const dom = createFakeDom();
  try {
    const guidance = createMissionGuidance(dom.container, { reduced: () => false });

    // First reveal appears immediately without fade delay.
    guidance.update({ active: true, radioPlaying: true });
    assert.equal(dom.container.hidden, false);
    assert.equal(dom.container.dataset.objective, 'listen');
    assert.equal(dom.textEl.textContent, 'Listen to Restitution FM.');
    assert.ok(dom.textEl.children.some(c => c.className === 'mission-guidance-key' && c.textContent === 'Restitution FM'));

    // Repeating same state stays steady without triggering transition.
    guidance.update({ active: true, radioPlaying: true });
    assert.equal(dom.container.hasAttribute('data-transitioning'), false);

    // Objective change triggers brief fade transition then swaps text.
    guidance.update({ active: true, radioPlaying: true, announcing: true });
    assert.equal(dom.container.getAttribute('data-transitioning'), 'true');
    dom.flush();
    assert.equal(dom.container.hasAttribute('data-transitioning'), false);
    assert.equal(dom.container.dataset.objective, 'locate');
    assert.equal(dom.textEl.textContent, 'Locate an eligible Bronze.');

    // Hiding during cinematic/game over hides cleanly.
    guidance.update({ active: false, hidden: true });
    assert.equal(dom.container.hidden, true);
    assert.equal(dom.container.dataset.visible, 'false');
  } finally {
    dom.restore();
  }
});

test('the radio reminder disappears when playback stops and the notification layout is refreshed', () => {
  const dom = createFakeDom();
  try {
    let layoutUpdates = 0;
    const guidance = createMissionGuidance(dom.container, { onVisibilityChange: () => layoutUpdates++ });
    guidance.update({ active: true, radioPlaying: true });
    assert.equal(dom.container.hidden, false);
    guidance.update({ active: true, radioPlaying: false });
    assert.equal(dom.container.hidden, true);
    assert.equal(layoutUpdates, 2);
  } finally {
    dom.restore();
  }
});

test('mission reminders share the top-left notification feed and subtitles retain the bottom edge', () => {
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  const subCss = fs.readFileSync('app/auctioneer/catalogue.module.css', 'utf8');

  // Center-right vertical power-ups without enclosing panel or border
  assert.match(css, /#powerups-hud\s*\{[^}]*top:\s*50%;[^}]*right:[^;]+;[^}]*transform:\s*translateY\(-50%\);[^}]*flex-direction:\s*column;[^}]*border:\s*0;[^}]*background:\s*transparent;/s);
  assert.match(css, /\.powerup-input-hint\s*\{/);
  assert.match(css, /\.powerup-tooltip\s*\{[^}]*right:\s*calc\(100%\s*\+\s*12px\);/s);

  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  const notifications = fs.readFileSync('public/episode-one/notifications.js', 'utf8');
  assert.match(runtime, /createNotifications\(sceneRoot, .*guidanceElement[,)]/);
  assert.match(notifications, /feed\.append\(reminder\)/);
  assert.match(css, /\.game-notices\s*\{[^}]*left:[^;]+;[^}]*top:\s*0;/s);
  assert.doesNotMatch(css, /#mission-guidance\s*\{[^}]*(?:bottom:|position:\s*fixed)/s);
  assert.match(css, /\.mission-guidance-key\s*\{[^}]*color:\s*#fed959;/s);
  assert.match(css, /\.episode-entry-scene\[data-intro-cinematic\] #mission-guidance/);
  assert.match(css, /\.episode-one\[data-bbl-cinematic="film"\] #mission-guidance/);
  assert.match(css, /#fund-decision\[open\],\s*#auction-game-over\[open\]\)\s*#mission-guidance/);

  // Auctioneer subtitles fixed independently at bottom edge
  assert.match(subCss, /\.subtitle\s*\{[^}]*position:\s*fixed;[^}]*bottom:\s*calc\(10px/s);
});
