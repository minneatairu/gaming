import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  STAR_COLORS,
  starIconSvg,
  drawStarCanvas,
  resolveBronzeThumbnail,
  createStarredBronzesStore,
} from '../public/episode-one/starred-bronzes.js';
import { createInteractionPromptController } from '../public/episode-one/interaction-prompts.js';
import { buildTacticalDirectory, formatDistanceMeters } from '../public/episode-one/tactical-map.js';
import { DEFAULT_MAP_BOUNDS } from '../public/episode-one/minimap-cartography.js';
import { createNotifications } from '../public/episode-one/notifications.js';

const ROOT = process.cwd();

function makeMockTHREE() {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    project(camera) {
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

test('Starred Bronzes store records stationary coordinates, thumbnail, prevents duplicates, and clears cleanly', () => {
  const store = createStarredBronzesStore();
  let changeCount = 0;
  const unsub = store.subscribe(() => { changeCount += 1; });

  assert.equal(store.count(), 0);
  assert.deepEqual(store.list(), []);

  const firstRes = store.mark({
    id: 'lot-01',
    name: 'Queen Idia Ivory Pendant',
    x: 4.5,
    z: 32.25,
    worldX: 4.5,
    worldY: 1.2,
    worldZ: 32.25,
    thumbnail: '/bronze.png',
  });
  assert.equal(firstRes.changed, true);
  assert.equal(firstRes.action, 'marked');
  assert.equal(firstRes.entry.id, 'lot-01');
  assert.equal(firstRes.entry.name, 'Queen Idia Ivory Pendant');
  assert.equal(firstRes.entry.x, 4.5);
  assert.equal(firstRes.entry.z, 32.25);
  assert.equal(firstRes.entry.thumbnail, '/bronze.png');
  assert.equal(store.isMarked('lot-01'), true);
  assert.equal(store.count(), 1);
  assert.equal(changeCount, 1);

  // Marking the same Bronze again never creates duplicates or mutates its stationary position.
  const duplicate = store.mark({
    id: 'lot-01',
    name: 'Queen Idia Ivory Pendant',
    x: 99,
    z: 99,
  });
  assert.equal(duplicate.changed, false);
  assert.equal(duplicate.action, 'duplicate');
  assert.equal(duplicate.entry.x, 4.5);
  assert.equal(duplicate.entry.z, 32.25);
  assert.equal(store.count(), 1);
  assert.equal(changeCount, 1);

  // Multiple Bronzes can be marked at once.
  const second = store.mark({
    id: 'lot-02',
    name: 'Leopard Aquamanile',
    x: -6.2,
    z: 74.0,
    thumbnail: resolveBronzeThumbnail({ name: 'Leopard Aquamanile' }),
  });
  assert.equal(second.entry.thumbnail, '/leopard.png');
  assert.equal(resolveBronzeThumbnail({ name: 'Oba Commemorative Head' }), '/bronze.png');
  assert.equal(store.count(), 2);

  // Returned records are detached copies so callers cannot mutate stationary coordinates.
  const fetched = store.get('lot-01');
  fetched.x = -500;
  assert.equal(store.get('lot-01').x, 4.5);

  // Toggle unmarks an already-marked Bronze and marks an unmarked one.
  const unmarkResult = store.toggle({ id: 'lot-01', name: 'Queen Idia Ivory Pendant', x: 4.5, z: 32.25 });
  assert.equal(unmarkResult.action, 'unmarked');
  assert.equal(store.isMarked('lot-01'), false);
  assert.equal(store.count(), 1);

  const remarkResult = store.toggle({ id: 'lot-01', name: 'Queen Idia Ivory Pendant', x: 4.5, z: 32.25 });
  assert.equal(remarkResult.action, 'marked');
  assert.equal(store.isMarked('lot-01'), true);
  assert.equal(store.count(), 2);

  // Clear removes all starred locations (for chapter restart / new game).
  store.clear();
  assert.equal(store.count(), 0);
  assert.equal(store.isMarked('lot-01'), false);
  assert.equal(store.isMarked('lot-02'), false);

  unsub();
});

test('Star icon renders five-pointed gold star with pink outline (outlined vs filled) and canvas drawing helper works', () => {
  assert.equal(STAR_COLORS.gold, '#FFD54A');
  assert.equal(STAR_COLORS.pinkOutline, '#FF5FA2');

  const outlined = starIconSvg({ filled: false, size: 14 });
  const filled = starIconSvg({ filled: true, size: 14 });

  // Both use a 10-vertex five-pointed star polygon with pink stroke.
  assert.match(outlined, /<polygon points="([^"]+)"/);
  assert.match(outlined, /fill="none"/);
  assert.match(outlined, new RegExp(`stroke="${STAR_COLORS.pinkOutline}"`));

  assert.match(filled, new RegExp(`fill="${STAR_COLORS.gold}"`));
  assert.match(filled, new RegExp(`stroke="${STAR_COLORS.pinkOutline}"`));

  // Verify 10 coordinate pairs (5 outer tips + 5 inner valleys).
  const pointsMatch = filled.match(/points="([^"]+)"/);
  assert.ok(pointsMatch);
  const pairs = pointsMatch[1].trim().split(/\s+/);
  assert.equal(pairs.length, 10, 'five-pointed star has 10 alternating vertices');

  // Verify canvas star drawing invokes path + fill + stroke.
  const ops = [];
  const ctx = {
    save() { ops.push('save'); },
    restore() { ops.push('restore'); },
    translate() { ops.push('translate'); },
    beginPath() { ops.push('beginPath'); },
    moveTo() { ops.push('moveTo'); },
    lineTo() { ops.push('lineTo'); },
    closePath() { ops.push('closePath'); },
    fill() { ops.push('fill'); },
    stroke() { ops.push('stroke'); },
    arc() { ops.push('arc'); },
  };
  drawStarCanvas(ctx, 100, 120, 8, 3.6, { filled: true, highlight: true });
  assert.ok(ops.includes('translate'));
  assert.ok(ops.includes('fill'));
  assert.ok(ops.includes('stroke'));
  assert.equal(ops.filter(o => o === 'lineTo').length, 9);
});

test('Contextual interaction prompt supports secondary Mark/Unmark action without triggering primary collection', () => {
  const THREE = makeMockTHREE();
  const keyEl = { textContent: '' };
  const labelEl = { textContent: '' };
  const primaryEl = {
    attrs: new Map(),
    setAttribute(k, v) { this.attrs.set(k, v); },
    getAttribute(k) { return this.attrs.get(k) ?? null; },
    blur() {},
  };
  const secondaryKeyEl = { textContent: '' };
  const secondaryIconEl = { innerHTML: '' };
  const secondaryLabelEl = { textContent: '' };
  const secondaryEl = {
    hidden: true,
    attrs: new Map(),
    classList: {
      set: new Set(),
      add(c) { this.set.add(c); },
      remove(c) { this.set.delete(c); },
      contains(c) { return this.set.has(c); },
    },
    offsetWidth: 42,
    setAttribute(k, v) { this.attrs.set(k, v); },
    getAttribute(k) { return this.attrs.get(k) ?? null; },
    removeAttribute(k) { this.attrs.delete(k); },
    blur() {},
  };
  const listeners = {};
  const attrs = new Map();
  const element = {
    hidden: true,
    style: { transform: '' },
    querySelector(sel) {
      if (sel === '[data-prompt-key]') return keyEl;
      if (sel === '[data-prompt-label]') return labelEl;
      if (sel === '[data-prompt-primary]') return primaryEl;
      if (sel === '[data-prompt-secondary]') return secondaryEl;
      if (sel === '[data-prompt-secondary-key]') return secondaryKeyEl;
      if (sel === '[data-prompt-secondary-icon]') return secondaryIconEl;
      if (sel === '[data-prompt-secondary-label]') return secondaryLabelEl;
      return null;
    },
    setAttribute(k, v) { attrs.set(k, v); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    removeAttribute(k) { attrs.delete(k); },
    addEventListener(name, fn) { listeners[name] = fn; },
    blur() {},
  };

  const controller = createInteractionPromptController({
    THREE,
    element,
    camera: { position: new THREE.Vector3(0, 5, 20) },
    viewport: () => ({ width: 1000, height: 800 }),
  });

  let primaryCalls = 0;
  let secondaryCalls = 0;
  let marked = false;

  const updatePrompt = () => controller.update({
    active: true,
    actorPos: { x: 0, y: 0, z: 6 },
    actorYaw: Math.PI,
    candidates: [{
      id: 'bronze-lot-1',
      kind: 'bronze',
      key: 'E',
      label: 'Liquidate Bronze',
      position: { x: 0, y: 5, z: 0 },
      distance: 4,
      range: 11.5,
      onTrigger: () => { primaryCalls += 1; },
      secondary: {
        key: 'F',
        label: marked ? 'Unmark Location' : 'Mark Location',
        iconHtml: starIconSvg({ filled: marked, size: 13 }),
        marked,
        onTrigger: () => {
          secondaryCalls += 1;
          marked = !marked;
        },
      },
    }],
  });

  // Unmarked state
  updatePrompt();
  assert.equal(element.hidden, false);
  assert.equal(secondaryEl.hidden, false);
  assert.equal(secondaryKeyEl.textContent, 'F');
  assert.equal(secondaryLabelEl.textContent, 'Mark Location');
  assert.match(secondaryIconEl.innerHTML, /fill="none"/);

  // Triggering secondary marks location WITHOUT calling primary liquidate handler
  assert.equal(controller.triggerSecondary(), true);
  assert.equal(secondaryCalls, 1);
  assert.equal(primaryCalls, 0);

  // Re-evaluate prompt after marking -> now shows filled star and Unmark Location
  updatePrompt();
  assert.equal(secondaryLabelEl.textContent, 'Unmark Location');
  assert.match(secondaryIconEl.innerHTML, new RegExp(`fill="${STAR_COLORS.gold}"`));
  assert.equal(secondaryEl.getAttribute('data-marked'), 'true');

  // Clicking secondary DOM target routes exclusively to secondary handler
  listeners.click({
    preventDefault() {},
    stopPropagation() {},
    target: { closest: sel => (sel === '[data-prompt-secondary]' ? secondaryEl : null) },
  });
  assert.equal(secondaryCalls, 2);
  assert.equal(primaryCalls, 0);

  // Sparkle flash sets data-sparkle attribute cleanly
  controller.flashSecondarySparkle();
  assert.equal(secondaryEl.getAttribute('data-sparkle'), 'true');
  controller.hide();
});

test('Notification manager formats Location marked — [Bronze name]. confirmation cleanly', () => {
  function makeEl(tag = 'div') {
    const el = {
      tagName: tag.toUpperCase(),
      className: '',
      dataset: {},
      style: {},
      children: [],
      hidden: false,
      textContent: '',
      parentElement: null,
      setAttribute() {},
      toggleAttribute() {},
      getBoundingClientRect() { return { left: 12, right: 260, top: 12, bottom: 48, width: 248, height: 36 }; },
      append(...nodes) {
        for (const n of nodes) {
          if (typeof n === 'string') {
            this.textContent += n;
          } else if (n && typeof n === 'object') {
            n.parentElement = this;
            this.children.push(n);
          }
        }
      },
      prepend(...nodes) {
        for (const n of nodes.reverse()) {
          if (typeof n === 'string') {
            this.textContent = n + this.textContent;
          } else if (n && typeof n === 'object') {
            n.parentElement = this;
            this.children.unshift(n);
          }
        }
      },
      remove() {
        if (!this.parentElement) return;
        const i = this.parentElement.children.indexOf(this);
        if (i >= 0) this.parentElement.children.splice(i, 1);
        this.parentElement = null;
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      classList: { add() {}, remove() {}, toggle() {} },
    };
    return el;
  }

  const root = makeEl('div');
  const origDocument = globalThis.document;
  const origGetComputedStyle = globalThis.getComputedStyle;
  const origInnerHeight = globalThis.innerHeight;
  const origRAF = globalThis.requestAnimationFrame;
  const origAddEventListener = globalThis.addEventListener;
  const origRemoveEventListener = globalThis.removeEventListener;

  globalThis.document = { createElement: tag => makeEl(tag) };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '12' });
  globalThis.innerHeight = 900;
  globalThis.requestAnimationFrame = fn => { fn(0); return 1; };
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};

  let notifications = null;
  try {
    notifications = createNotifications(root, () => true);
    const feed = root.children[0];
    assert.ok(feed);

    notifications.notify('bronzeStarMarked', 'Queen Idia Ivory Pendant');
    assert.equal(feed.children.length, 1);
    assert.equal(feed.children[0].textContent, 'Location marked — Queen Idia Ivory Pendant.');

    notifications.notify('bronzeStarUnmarked', 'Queen Idia Ivory Pendant');
    assert.equal(feed.children.length, 1);
    assert.equal(feed.children[0].textContent, 'Location unmarked — Queen Idia Ivory Pendant.');
  } finally {
    notifications?.clear();
    globalThis.document = origDocument;
    globalThis.getComputedStyle = origGetComputedStyle;
    globalThis.innerHeight = origInnerHeight;
    globalThis.requestAnimationFrame = origRAF;
    globalThis.addEventListener = origAddEventListener;
    globalThis.removeEventListener = origRemoveEventListener;
  }
});

test('Expanded tactical map directory lists player-starred Bronzes with distance and thumbnail, apart from unmarked ones', () => {
  const sampleGeometry = {
    bounds: DEFAULT_MAP_BOUNDS,
    arch: { inner: 5.5, outer: 7.4, depth: 0.72, humpWidth: 5.2, humpHalf: 0.85 },
    clinic: { x: 10.6, z: 48, w: 6.2, d: 11, side: 1 },
    stalls: [],
  };
  const snapshot = {
    venus: { x: 0, z: 20, heading: 0 },
    cupids: [],
    vehicles: [],
    bronzes: [{ id: 'unmarked-1', name: 'Secret Bronze', x: 5, z: 50 }],
    starredBronzes: [
      {
        id: 'lot-03',
        name: 'Leopard Aquamanile',
        x: 0,
        z: 50,
        thumbnail: '/leopard.png',
      },
    ],
  };

  const dir = buildTacticalDirectory(sampleGeometry, snapshot, null);
  assert.deepEqual(dir.bronzes.map(b => [b.kind, b.bronzeId, b.name]), [['bronze', 'unmarked-1', 'Secret Bronze']]);
  assert.equal(dir.starredBronzes.length, 1);
  assert.equal(dir.starredBronzes[0].kind, 'starred');
  assert.equal(dir.starredBronzes[0].bronzeId, 'lot-03');
  assert.equal(dir.starredBronzes[0].name, 'Leopard Aquamanile');
  assert.equal(dir.starredBronzes[0].thumbnail, '/leopard.png');
  assert.equal(dir.starredBronzes[0].distance, 30);
  assert.equal(formatDistanceMeters(dir.starredBronzes[0].distance), '30 m');
});

test('Episode integration wires F / Controller X binding, minimap layering, cleanup on liquidation & CUPID capture, round persistence, and restart reset', () => {
  const episodeScript = fs.readFileSync(path.join(ROOT, 'public/episode-one.js'), 'utf8');
  const tacticalMapScript = fs.readFileSync(path.join(ROOT, 'public/episode-one/tactical-map.js'), 'utf8');
  const experience = fs.readFileSync(path.join(ROOT, 'app/one/EpisodeExperience.tsx'), 'utf8');
  const promptTsx = fs.readFileSync(path.join(ROOT, 'app/one/InteractionPrompt.tsx'), 'utf8');
  const pickupsScript = fs.readFileSync(path.join(ROOT, 'public/episode-one/fund-pickups.js'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'app/one/episode-one.css'), 'utf8');
  const controlsModal = fs.readFileSync(path.join(ROOT, 'components/venus-scene/HowToPlayModal.tsx'), 'utf8');

  // 1. Contextual interaction prompt markup & controls
  assert.match(promptTsx, /data-prompt-secondary/);
  assert.match(promptTsx, /data-prompt-secondary-key/);
  assert.match(promptTsx, /data-prompt-secondary-icon/);
  assert.match(promptTsx, /data-prompt-secondary-label/);
  assert.match(episodeScript, /event\.code === 'KeyF'/);
  assert.match(episodeScript, /pad\.buttons\?\.\[2\]\?\.pressed/);
  assert.match(episodeScript, /label:\s*isStarred\s*\?\s*'Unmark Location'\s*:\s*'Mark Location'/);
  assert.match(controlsModal, /Mark \/ Unmark Bronze/);

  // 2. Sparkle burst, chime, and notification
  assert.match(pickupsScript, /function sparkleById\(/);
  assert.match(episodeScript, /function playStarMarkChime\(/);
  assert.match(episodeScript, /notify\('bronzeStarMarked',\s*result\.entry\.name\)/);
  assert.match(episodeScript, /flashSecondarySparkle\?\.\(\)/);

  // 3. Minimap & expanded map DOM + z-index hierarchy (starred below CUPIDs & Venus)
  assert.match(experience, /id="map-starred-tracker"/);
  assert.match(fs.readFileSync(path.join(ROOT, 'app/one/TacticalMapPanel.tsx'), 'utf8'), /id="tactical-starred-detail"/);
  assert.match(css, /\.episode-map-tracker--starred\s*\{[^}]*z-index:\s*2;/s);
  assert.match(css, /\.episode-map-tracker--hq\s*\{[^}]*z-index:\s*3;/s);
  assert.match(css, /\.episode-map-tracker--walking\s*\{[^}]*z-index:\s*4;/s);

  // 4. Expanded map sidebar category, visibility toggle, detail actions (Set Waypoint & Unmark Location)
  assert.match(tacticalMapScript, /label:\s*'Starred Bronzes'/);
  assert.match(tacticalMapScript, /data-starred-action|dataset\.starredAction = 'waypoint'/);
  assert.match(tacticalMapScript, /dataset\.starredAction = 'unmark'/);
  assert.match(tacticalMapScript, /'Set Waypoint'/);
  assert.match(tacticalMapScript, /'Unmark Location'/);
  assert.match(tacticalMapScript, /visibility\.starred/);
  assert.match(tacticalMapScript, /onLayerVisibilityChange\?\.\(\{\s*\.\.\.visibility\s*\}\)/);

  // 5. Gameplay rules: auto-remove star & waypoint on liquidation and CUPID capture, clear on restart, keep across rounds
  assert.match(episodeScript, /removeStarredBronzeById\(lot\.id\)/);
  assert.match(episodeScript, /removeStarredBronzeById\(ballId,\s*removed\?\.position\s*\?\?\s*null\)/);
  assert.match(episodeScript, /function beginEpisode\([\s\S]*?starredBronzes\.clear\(\)/);

  // Ensure round advancement handler does NOT clear starredBronzes
  const roundHandlerMatch = episodeScript.match(/window\.addEventListener\('venus-auction-round-advanced',[\s\S]*?\}\);/);
  assert.ok(roundHandlerMatch, 'round advance listener exists');
  assert.doesNotMatch(roundHandlerMatch[0], /starredBronzes\.clear/);
});
