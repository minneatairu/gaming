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

  const initial = resolveMissionObjective({ active: true, announcing: false, collectedCount: 0, fundPercent: 0 });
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
  assert.equal(formatObjectiveText(continuing), 'Continue funding SB²’s BBLs.');
  assert.ok(continuing.segments.some(s => s.highlight && s.text === 'SB²’s BBLs'));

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
    soleBeneficiaryName: 'SB²-4',
  });
  assert.equal(formatObjectiveText(continuingSingleMember), 'Continue funding SB²-4’s BBL.');

  const blackout = resolveMissionObjective({ active: true, announcing: false, blackout: true, collectedCount: 0, fundPercent: 0 });
  assert.equal(blackout.id, 'listen');
  assert.doesNotMatch(formatObjectiveText(blackout), /NEPA/i);

  const clinic = resolveMissionObjective({ active: true, clinicReady: true });
  assert.equal(clinic.id, 'clinic');
  assert.equal(formatObjectiveText(clinic), 'Enter the Quadrupedal Clinic.');
});

test('createMissionGuidance persists until objective changes, cross-fades cleanly, and highlights keywords', () => {
  const dom = createFakeDom();
  try {
    const guidance = createMissionGuidance(dom.container, { reduced: () => false });

    // First reveal appears immediately without fade delay.
    guidance.update({ active: true, announcing: false, collectedCount: 0, fundPercent: 0 });
    assert.equal(dom.container.hidden, false);
    assert.equal(dom.container.dataset.objective, 'listen');
    assert.equal(dom.textEl.textContent, 'Listen to Restitution FM.');
    assert.ok(dom.textEl.children.some(c => c.className === 'mission-guidance-key' && c.textContent === 'Restitution FM'));

    // Repeating same state stays steady without triggering transition.
    guidance.update({ active: true, announcing: false, collectedCount: 0, fundPercent: 0 });
    assert.equal(dom.container.hasAttribute('data-transitioning'), false);

    // Objective change triggers brief fade transition then swaps text.
    guidance.update({ active: true, announcing: true, collectedCount: 0, fundPercent: 0 });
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

test('createMissionGuidance shifts smoothly above active subtitles with a 14px gap, avoids bouncing between consecutive lines, and ignores radio ON AIR status when no subtitle is visible', () => {
  const dom = createFakeDom();
  const styles = new Map();
  dom.container.style = {
    setProperty(k, v) { styles.set(k, v); },
    getPropertyValue(k) { return styles.get(k) || ''; },
  };
  const viewportH = 900;
  const restingBottom = viewportH - 28; // 872px (28px above bottom edge)
  dom.container.getBoundingClientRect = () => {
    const lift = Number.parseFloat(styles.get('--mission-guidance-lift') || '0') || 0;
    return { top: restingBottom - lift - 24, bottom: restingBottom - lift, width: 220, height: 24 };
  };

  let activeSubtitle = null;
  const fakeRoot = {
    querySelectorAll() {
      return activeSubtitle ? [activeSubtitle] : [];
    },
  };

  try {
    const guidance = createMissionGuidance(dom.container, {
      reduced: () => false,
      observeRoot: fakeRoot,
      returnDelayMs: 320,
    });

    // 1. Default resting state with no visible subtitle (even if radio is ON AIR): anchored at 0 lift (28px bottom).
    guidance.update({ active: true, announcing: false, collectedCount: 0, fundPercent: 0 });
    assert.equal(guidance.liftPx, 0);
    assert.equal(styles.get('--mission-guidance-lift'), undefined);
    assert.equal(dom.container.dataset.subtitleActive, 'false');

    // 2. Single-line auctioneer/radio subtitle appears at bottom: 10px (height 35px -> top = 855px).
    // Resting bottom is 872px; 14px above 855px is 841px -> exact lift = 31px.
    activeSubtitle = {
      hidden: false,
      textContent: 'Bronze Head of an Oba.',
      getBoundingClientRect: () => ({ top: 855, bottom: 890, width: 320, height: 35 }),
    };
    guidance.syncSubtitleOffset();
    assert.equal(guidance.liftPx, 31, 'instruction should lift cleanly to leave a 14px gap above the subtitle');
    assert.equal(styles.get('--mission-guidance-lift'), '31px');
    assert.equal(dom.container.dataset.subtitleActive, 'true');

    // 3. Consecutive dialogue line: brief unmount followed immediately by next subtitle does NOT dip back to 0.
    activeSubtitle = null;
    guidance.syncSubtitleOffset();
    assert.equal(guidance.liftPx, 31, 'instruction must hold elevation briefly between consecutive subtitle lines');

    // Next consecutive line has a 1px sub-pixel height variance -> suppressed to avoid jitter.
    activeSubtitle = {
      hidden: false,
      textContent: 'Queen Idia Pendant Mask.',
      getBoundingClientRect: () => ({ top: 854, bottom: 890, width: 340, height: 36 }),
    };
    guidance.syncSubtitleOffset();
    assert.equal(guidance.liftPx, 31, 'minor sub-pixel variance between consecutive lines should not cause movement');

    // Multi-line subtitle shifts smoothly higher to preserve the exact 14px gap.
    activeSubtitle = {
      hidden: false,
      textContent: 'Ceremonial Bronze Plaque Depicting Palace Warriors.',
      getBoundingClientRect: () => ({ top: 820, bottom: 890, width: 420, height: 70 }),
    };
    guidance.syncSubtitleOffset();
    assert.equal(guidance.liftPx, 66, 'multi-line subtitle should maintain the 14px gap (872 - (820 - 14) = 66px)');
    assert.equal(styles.get('--mission-guidance-lift'), '66px');

    // 4. Subtitle disappears and stays gone -> returns smoothly to default lower anchor after continuity delay.
    activeSubtitle = null;
    guidance.syncSubtitleOffset();
    assert.equal(guidance.liftPx, 66);
    dom.flush();
    assert.equal(guidance.liftPx, 0);
    assert.equal(styles.get('--mission-guidance-lift'), '0px');
    assert.equal(dom.container.dataset.subtitleActive, 'false');

    // 5. Hidden or empty subtitle element does not shift the instruction.
    activeSubtitle = {
      hidden: true,
      textContent: 'Hidden line',
      getBoundingClientRect: () => ({ top: 855, bottom: 890, width: 320, height: 35 }),
    };
    guidance.syncSubtitleOffset();
    assert.equal(guidance.liftPx, 0);
  } finally {
    dom.restore();
  }
});

test('HUD CSS aligns mission guidance with bottom-right toolbar icons by default with smooth transform transition and independent subtitles, and stacks power-ups on center-right', () => {
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  const subCss = fs.readFileSync('app/auctioneer/catalogue.module.css', 'utf8');

  // Center-right vertical power-ups without enclosing panel or border
  assert.match(css, /#powerups-hud\s*\{[^}]*top:\s*50%;[^}]*right:[^;]+;[^}]*transform:\s*translateY\(-50%\);[^}]*flex-direction:\s*column;[^}]*border:\s*0;[^}]*background:\s*transparent;/s);
  assert.match(css, /\.powerup-input-hint\s*\{/);
  assert.match(css, /\.powerup-tooltip\s*\{[^}]*right:\s*calc\(100%\s*\+\s*12px\);/s);

  // Mission guidance aligned with bottom-right #controls-container icons (bottom: 12px, min-height: 36px), smooth 250ms transform lift, no box/panel
  assert.match(css, /#mission-guidance\s*\{[^}]*--mission-guidance-lift:\s*0px;[^}]*position:\s*fixed;[^}]*left:\s*50%;[^}]*bottom:\s*calc\(12px[^;]+;[^}]*min-height:\s*36px;[^}]*display:\s*flex;[^}]*align-items:\s*center;[^}]*transform:\s*translate3d\(-50%,\s*calc\(var\(--mission-guidance-lift,\s*0px\)\s*\*\s*-1\),\s*0\);[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;[^}]*transition:[^;]*transform\s+250ms/s);
  assert.match(css, /\.mission-guidance-text\s*\{[^}]*color:\s*#f4e6d0;[^}]*text-shadow:/s);
  assert.match(css, /\.mission-guidance-key\s*\{[^}]*color:\s*#fed959;/s);
  assert.match(css, /\.episode-entry-scene\[data-intro-cinematic\] #mission-guidance/);
  assert.match(css, /\.episode-one\[data-bbl-cinematic="film"\] #mission-guidance/);
  assert.match(css, /#fund-decision\[open\],\s*#auction-game-over\[open\]\)\s*#mission-guidance/);

  // Auctioneer subtitles fixed independently at bottom edge
  assert.match(subCss, /\.subtitle\s*\{[^}]*position:\s*fixed;[^}]*bottom:\s*calc\(10px/s);
});
