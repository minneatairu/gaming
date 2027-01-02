import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function createPauseTestHarness() {
  const menuNavSource = fs.readFileSync('public/episode-one/menu-navigation.js', 'utf8')
    .replace(/^export\s+/gm, '');
  const source = fs.readFileSync('public/episode-one/settings.js', 'utf8')
    .replace(/^import[\s\S]*?;\n/gm, '')
    .replace('export function setupSettings', 'function setupSettings');

  let now = 1000;
  let nextRafId = 1;
  const rafs = new Map();
  const soundEvents = [];
  const gamepads = [];

  class FakeAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 0;
      this.destination = {};
    }
    resume() { return Promise.resolve(); }
    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: {
          setValueAtTime: (val) => { osc._freq = val; },
          exponentialRampToValueAtTime: (val) => { osc._endFreq = val; },
        },
        connect(node) { return node; },
        start: () => {
          soundEvents.push({ type: osc.type, freq: osc._freq, endFreq: osc._endFreq ?? null });
        },
        stop: () => {},
      };
      return osc;
    }
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect(node) { return node; },
      };
    }
  }

  function makeElement(id) {
    const attrs = new Map();
    const listeners = new Map();
    return {
      id,
      attrs,
      focused: false,
      onclick: null,
      focus() { this.focused = true; },
      click() { this.dispatch('click'); },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      removeAttribute(k) { attrs.delete(k); },
      hasAttribute(k) { return attrs.has(k); },
      addEventListener(type, fn) {
        listeners.set(type, [...(listeners.get(type) ?? []), fn]);
      },
      dispatch(type, event = {}) {
        const evt = {
          defaultPrevented: false,
          preventDefault() { this.defaultPrevented = true; },
          stopPropagation() {},
          ...event,
        };
        for (const fn of listeners.get(type) ?? []) fn(evt);
        return evt;
      },
    };
  }

  const body = makeElement('body');
  const buttons = ['resume-game', 'restart-chapter', 'return-to-title', 'pause-about'].map(makeElement);
  const byId = Object.fromEntries(buttons.map(button => ['#' + button.id, button]));
  const sections = {};
  const makeDialog = id => Object.assign(makeElement(id), {
    open: false,
    dataset: {},
    showModal() { this.open = true; },
    close() { this.open = false; },
  });
  const pause = Object.assign(makeDialog('simple-pause-menu'), {
    querySelector: selector => byId[selector] ?? null,
    querySelectorAll: () => buttons,
  });
  const menu = Object.assign(makeDialog('scene-settings'), {
    querySelector: selector => sections[selector] ??= makeElement(selector),
    querySelectorAll: () => [],
  });
  const pauseBtn = makeElement('pause-play-btn');
  const windowEvents = [];

  const pauseLog = [];
  let restarted = false;
  let returnedToTitle = false;
  let closedCount = 0;

  const rafFn = fn => {
    const id = nextRafId++;
    rafs.set(id, fn);
    return id;
  };
  const cancelRafFn = id => rafs.delete(id);

  const ctx = {
    defaults: {},
    savePreferences() {},
    volume: () => 1,
    AudioContext: FakeAudioContext,
    performance: { now: () => now },
    navigator: { getGamepads: () => gamepads },
    requestAnimationFrame: rafFn,
    cancelAnimationFrame: cancelRafFn,
    CustomEvent, Event,
    readPreferences: () => ({}),
    window: { addEventListener() {}, dispatchEvent(event) { windowEvents.push(event); } },
    document: {
      body,
      fullscreenElement: null,
      fullscreenEnabled: true,
      addEventListener() {},
      querySelector() { return { focus() {} }; },
      getElementById: id => ({ 'scene-settings': menu, 'simple-pause-menu': pause, 'pause-play-btn': pauseBtn })[id] ?? null,
    },
  };

  vm.runInNewContext(`${menuNavSource}\n${source}`, ctx);
  const api = ctx.setupSettings({ reduced: false }, () => {}, paused => pauseLog.push(paused), {
    onRestartChapter: () => { restarted = true; },
    onReturnToTitle: () => { returnedToTitle = true; },
    onPauseClosed: () => { closedCount++; },
  });

  function stepRaf(advanceMs = 16) {
    now += advanceMs;
    const pending = [...rafs.entries()];
    rafs.clear();
    for (const [, fn] of pending) fn(now);
  }

  const selected = () => buttons.filter(b => b.getAttribute('data-selected') === 'true').map(b => b.id);
  return {
    api, body, pause, menu, pauseBtn, pauseLog, soundEvents, gamepads, stepRaf, selected,
    press: key => pause.dispatch('keydown', { key }),
    click: id => byId['#' + id].dispatch('click'),
    hover: id => byId['#' + id].dispatch('pointerenter', { pointerType: 'mouse' }),
    get restarted() { return restarted; },
    get returnedToTitle() { return returnedToTitle; },
    get closedCount() { return closedCount; },
  };
}

test('pause menu lists its actions in order and hides the gameplay HUD while open', () => {
  const markup = fs.readFileSync('components/venus-scene/GameSettings.tsx', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  const pauseBlock = markup.slice(markup.indexOf('<dialog id="simple-pause-menu"'), markup.indexOf('</dialog>'));
  assert.deepEqual([...pauseBlock.matchAll(/<GameMenuOption id="([^"]+)"/g)].map(m => m[1]),
    ['resume-game', 'restart-chapter', 'return-to-title', 'pause-about']);

  const hudHideRule = css.match(/body\[data-pause-menu="open"\]\s*:is\(([\s\S]*?)\)\s*\{[^}]*visibility:\s*hidden\s*!important;/);
  assert.ok(hudHideRule, 'expected body[data-pause-menu="open"] HUD hide rule');
  for (const selector of ['#episode-hud', '#episode-stats', '#episode-timecode', '#powerups-hud', '#mission-guidance',
    '.venus-fund', '.auction-item', '[data-auction-caption]', '#restitution-radio-hud', '#controls-container']) {
    assert.ok(hudHideRule[1].includes(selector), `expected ${selector} hidden while paused`);
  }
});

test('pause menu selects Resume by default and supports keyboard, mouse and sound cues', () => {
  const h = createPauseTestHarness();
  h.pauseBtn.dispatch('click');
  assert.equal(h.pause.open, true);
  assert.equal(h.body.getAttribute('data-pause-menu'), 'open');
  assert.deepEqual(h.selected(), ['resume-game']);
  assert.deepEqual(h.pauseLog, [true]);

  h.press('ArrowDown');
  assert.deepEqual(h.selected(), ['restart-chapter']);
  assert.equal(h.soundEvents.at(-1).type, 'triangle');
  h.hover('pause-about');
  assert.deepEqual(h.selected(), ['pause-about']);
  h.press('ArrowDown');
  assert.deepEqual(h.selected(), ['resume-game'], 'the list wraps');

  h.press('Escape');
  assert.equal(h.soundEvents.at(-1).type, 'sine');
  assert.equal(h.pause.open, false);
  assert.equal(h.body.getAttribute('data-pause-menu'), null, 'HUD must restore when resuming');
  assert.deepEqual(h.pauseLog, [true, false]);
  assert.equal(h.closedCount, 1);

  h.api.openPause();
  h.click('restart-chapter');
  assert.equal(h.restarted, true);
  h.api.openPause();
  h.click('return-to-title');
  assert.equal(h.returnedToTitle, true);
});

test('pause menu supports a controller, and About returns to it without resuming', () => {
  const h = createPauseTestHarness();
  const pad = {
    connected: true,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
  };
  h.gamepads[0] = pad;

  // Start is still held from opening the menu -> must not immediately close it.
  pad.buttons[9].pressed = true;
  h.api.openPause();
  h.stepRaf(300);
  assert.equal(h.pause.open, true);

  pad.buttons[9].pressed = false;
  pad.buttons[12].pressed = true;
  h.stepRaf(20);
  assert.deepEqual(h.selected(), ['pause-about'], 'D-pad up wraps to the last action');
  pad.buttons[12].pressed = false;
  h.stepRaf(200);
  pad.buttons[0].pressed = true;
  h.stepRaf(16);
  assert.equal(h.pause.open, false);
  assert.equal(h.menu.open, true);
  assert.equal(h.menu.dataset.section, 'ABOUT');

  pad.buttons[0].pressed = false;
  h.stepRaf(300);
  pad.buttons[1].pressed = true;
  h.stepRaf(16);
  assert.equal(h.menu.open, false);
  assert.equal(h.pause.open, true);
  assert.equal(h.pauseLog.includes(false), false, 'the game stays paused throughout');

  pad.buttons[1].pressed = false;
  h.stepRaf(300);
  pad.buttons[1].pressed = true;
  h.stepRaf(16);
  assert.equal(h.pause.open, false);
  assert.equal(h.pauseLog.at(-1), false);
});

test('pause menu reuses shared GameMenu styling while the title screen uses the minimal pulsing start prompt', () => {
  const entrySource = fs.readFileSync('app/one/EpisodeEntry.tsx', 'utf8');
  const settingsMarkup = fs.readFileSync('components/venus-scene/GameSettings.tsx', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');

  assert.match(settingsMarkup, /import \{ GameMenuOption \} from '@\/components\/GameMenu';/);
  assert.match(entrySource, /className="title-start-prompt"/);
  assert.match(entrySource, /className="title-footer-links"/);
  assert.doesNotMatch(entrySource, /title-menu-primary|title-menu-secondary/);

  // Shared CSS rules unify .game-menu-option with pause menu styles
  assert.match(css, /\.game-menu-option,\s*#scene-settings\[data-mode="pause"\] \.pause-menu-option\s*\{/);
  assert.match(css, /\.game-menu-option\[data-selected="true"\],\s*#scene-settings\[data-mode="pause"\] \.pause-menu-option\[data-selected="true"\]\s*\{/);
  assert.match(css, /\.game-menu-chevron,\s*#scene-settings\[data-mode="pause"\] \.pause-option-chevron\s*\{/);
  assert.match(css, /\.title-start-prompt\s*\{[^}]*border:\s*0;[^}]*background:\s*transparent;/s);
});

