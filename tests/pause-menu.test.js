import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function createPauseTestHarness({ withAnimation = true } = {}) {
  const menuNavSource = fs.readFileSync('public/episode-one/menu-navigation.js', 'utf8')
    .replace(/^export\s+/gm, '');
  const source = fs.readFileSync('public/episode-one/settings.js', 'utf8')
    .replace(/^import[\s\S]*?;\n/gm, '')
    .replace('export function setupSettings', 'function setupSettings');

  let now = 1000;
  let nextTimerId = 1;
  let nextRafId = 1;
  const timers = new Map();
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
  const infoModal = {
    open: false,
    _listeners: [],
    showModal() { this.open = true; },
    close() { this.open = false; this._listeners.forEach(fn => fn()); },
    addEventListener(type, fn) { if (type === 'close') this._listeners.push(fn); },
  };
  const introReplay = { open: false, addEventListener() {} };
  const pauseBtn = { onclick: null };
  const settingsBtn = { onclick: null };
  const actions = { hidden: false };
  const options = { hidden: true };
  const title = { textContent: 'PAUSED' };
  const buttons = {
    '#resume-game': makeElement('resume-game'),
    '#restart-chapter': makeElement('restart-chapter'),
    '#pause-about': makeElement('pause-about'),
    '#return-to-title': makeElement('return-to-title'),
    '#settings-back': makeElement('settings-back'),
    '#settings-reset': makeElement('settings-reset'),
    '[aria-selected=true]': makeElement('tab-Audio'),
  };
  const fullscreen = { name: 'fullscreen', type: 'checkbox', checked: false, disabled: false, onchange: null };
  const dialogEl = makeElement('scene-settings');
  const dialog = Object.assign(dialogEl, {
    open: false,
    oncancel: null,
    showModal() { this.open = true; },
    close() { this.open = false; },
    querySelector(sel) {
      if (sel === '#pause-actions') return actions;
      if (sel === '#settings-options') return options;
      if (sel === '[role=status]') return { textContent: '' };
      if (sel === '[name=fullscreen]') return fullscreen;
      if (sel === 'h2') return title;
      return buttons[sel] ?? null;
    },
    querySelectorAll() { return []; },
  });

  const pauseLog = [];
  let restarted = false;
  let returnedToTitle = false;
  let closedCount = 0;

  const setTimeoutFn = (fn, ms) => {
    const id = nextTimerId++;
    timers.set(id, { fn, at: now + ms });
    return id;
  };
  const clearTimeoutFn = id => timers.delete(id);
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
    setTimeout: setTimeoutFn,
    clearTimeout: clearTimeoutFn,
    requestAnimationFrame: withAnimation ? rafFn : undefined,
    cancelAnimationFrame: withAnimation ? cancelRafFn : undefined,
    window: withAnimation ? {
      requestAnimationFrame: rafFn,
      cancelAnimationFrame: cancelRafFn,
      matchMedia: () => ({ matches: false }),
    } : undefined,
    document: {
      body,
      fullscreenElement: null,
      fullscreenEnabled: true,
      addEventListener() {},
      querySelector() { return { focus() {} }; },
      getElementById(id) {
        if (id === 'scene-settings') return dialog;
        if (id === 'info-modal') return infoModal;
        if (id === 'intro-replay') return introReplay;
        if (id === 'pause-play-btn') return pauseBtn;
        if (id === 'settings-btn') return settingsBtn;
        return null;
      },
    },
  };

  vm.runInNewContext(`${menuNavSource}\n${source}`, ctx);
  const api = ctx.setupSettings({ reduced: false }, () => {}, paused => pauseLog.push(paused), {
    onOpenAbout: () => infoModal.showModal(),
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

  function advanceTime(ms) {
    now += ms;
    for (const [id, entry] of [...timers.entries()]) {
      if (entry.at <= now) {
        timers.delete(id);
        entry.fn();
      }
    }
  }

  return {
    api,
    body,
    dialog,
    title,
    actions,
    options,
    buttons,
    pauseBtn,
    settingsBtn,
    infoModal,
    pauseLog,
    soundEvents,
    gamepads,
    stepRaf,
    advanceTime,
    get restarted() { return restarted; },
    get returnedToTitle() { return returnedToTitle; },
    get closedCount() { return closedCount; },
  };
}

test('native pause menu markup and CSS remove glass/pill chrome, apply warm ivory & emerald chevron, and hide all gameplay HUD', () => {
  const markup = fs.readFileSync('components/venus-scene/GameSettings.tsx', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  const buttonSounds = fs.readFileSync('components/ButtonSounds.tsx', 'utf8');

  const pauseBlock = markup.split('<div id="pause-actions">')[1].split('</div>')[0];
  assert.doesNotMatch(pauseBlock, /<GameButton/);
  assert.doesNotMatch(pauseBlock, /pause-menu-secondary/);
  assert.match(markup, /<h2 id="settings-title">PAUSED<\/h2>/);
  assert.match(pauseBlock, /className="pause-menu-option"/);
  assert.match(pauseBlock, /data-custom-sound="true"/);
  assert.match(buttonSounds, /\[data-custom-sound="true"\]/);

  // Freestanding full-screen subtle dark overlay without glass container or border
  assert.match(css, /#scene-settings\[data-mode="pause"\]\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*box-shadow:\s*none;[^}]*backdrop-filter:\s*none;[^}]*color:\s*#f5eddf;[^}]*transition:\s*opacity/s);
  assert.match(css, /#scene-settings\[data-mode="pause"\]\[data-open-state="open"\]\s*\{[^}]*opacity:\s*1;/s);
  assert.match(css, /#scene-settings\[data-mode="pause"\]\[data-open-state="closing"\]\s*\{[^}]*opacity:\s*0;/s);

  // Left-aligned vertical options within centered shell, warm ivory unselected, emerald selected + chevron
  assert.match(css, /#scene-settings\[data-mode="pause"\] \.pause-menu-shell\s*\{[^}]*align-items:\s*flex-start;/s);
  assert.match(css, /#scene-settings\[data-mode="pause"\] \.pause-menu-option\s*\{[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;[^}]*color:\s*#f5eddf;[^}]*-webkit-text-stroke:\s*0;/s);
  assert.match(css, /#scene-settings\[data-mode="pause"\] \.pause-menu-option\[data-selected="true"\]\s*\{[^}]*color:\s*#10b981;/s);
  assert.match(css, /#scene-settings\[data-mode="pause"\] \.pause-option-chevron\s*\{[^}]*color:\s*#10b981;[^}]*opacity:\s*0;/s);
  assert.match(css, /#scene-settings\[data-mode="pause"\] \.pause-menu-option\[data-selected="true"\] \.pause-option-chevron\s*\{[^}]*opacity:\s*1;/s);

  // Temporarily hides all gameplay HUD elements while paused
  const hudHideRule = css.match(/body\[data-pause-menu="open"\]\s*:is\(([\s\S]*?)\)\s*\{[^}]*visibility:\s*hidden\s*!important;/);
  assert.ok(hudHideRule, 'expected body[data-pause-menu="open"] HUD hide rule');
  for (const selector of [
    '#episode-hud',
    '#episode-stats',
    '#episode-timecode',
    '#powerups-hud',
    '#mission-guidance',
    '.venus-fund',
    '.auction-item',
    '[data-auction-caption]',
    '#restitution-radio-hud',
    '#controls-container',
  ]) {
    assert.ok(hudHideRule[1].includes(selector), `expected ${selector} hidden while paused`);
  }
});

test('pause menu selects Resume by default, fades open/closed, hides and restores HUD, and supports keyboard, mouse, and audio cues', () => {
  const h = createPauseTestHarness({ withAnimation: true });

  // Open pause menu
  h.pauseBtn.onclick();
  assert.equal(h.dialog.open, true);
  assert.equal(h.dialog.getAttribute('data-mode'), 'pause');
  assert.equal(h.dialog.getAttribute('data-open-state'), 'opening');
  assert.equal(h.title.textContent, 'PAUSED');
  assert.equal(h.body.getAttribute('data-pause-menu'), 'open');
  assert.equal(h.buttons['#resume-game'].getAttribute('data-selected'), 'true');
  assert.equal(h.buttons['#restart-chapter'].getAttribute('data-selected'), null);
  assert.equal(h.pauseLog.at(-1), true);

  // Brief fade-in settles on next animation frame
  h.stepRaf(16);
  assert.equal(h.dialog.getAttribute('data-open-state'), 'open');

  // ArrowDown moves to Restart Chapter with selection sound
  const soundsBeforeNav = h.soundEvents.length;
  h.dialog.dispatch('keydown', { key: 'ArrowDown' });
  assert.equal(h.buttons['#restart-chapter'].getAttribute('data-selected'), 'true');
  assert.equal(h.buttons['#resume-game'].getAttribute('data-selected'), null);
  assert.ok(h.soundEvents.length > soundsBeforeNav, 'expected selection sound on keyboard navigation');
  assert.equal(h.soundEvents.at(-1).type, 'triangle');

  // Mouse hover over Return to Title selects it and plays selection sound
  const soundsBeforeHover = h.soundEvents.length;
  h.buttons['#return-to-title'].dispatch('pointerenter', { pointerType: 'mouse' });
  assert.equal(h.buttons['#return-to-title'].getAttribute('data-selected'), 'true');
  assert.ok(h.soundEvents.length > soundsBeforeHover, 'expected selection sound on mouse hover');

  // ArrowDown wraps back to Resume
  h.dialog.dispatch('keydown', { key: 'ArrowDown' });
  assert.equal(h.buttons['#resume-game'].getAttribute('data-selected'), 'true');

  // Escape starts brief fade-out, restores HUD, plays confirmation sound, and unpauses after fade
  const soundsBeforeEscape = h.soundEvents.length;
  h.dialog.dispatch('keydown', { key: 'Escape', repeat: false });
  assert.ok(h.soundEvents.length > soundsBeforeEscape, 'expected confirmation sound on Escape resume');
  assert.equal(h.soundEvents.at(-1).type, 'sine');
  assert.equal(h.body.getAttribute('data-pause-menu'), null, 'HUD must restore when resuming');
  assert.equal(h.dialog.getAttribute('data-open-state'), 'closing');
  assert.equal(h.dialog.open, true, 'dialog stays visible briefly during fade-out');

  h.advanceTime(170);
  assert.equal(h.dialog.open, false);
  assert.equal(h.pauseLog.at(-1), false);
  assert.equal(h.closedCount, 1);
});

test('pause menu supports controller D-pad/stick navigation, A confirmation, and B/Start resume', () => {
  const h = createPauseTestHarness({ withAnimation: true });
  const pad = {
    connected: true,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
  };
  h.gamepads[0] = pad;

  // Open pause menu while Start (9) is held -> must not immediately close
  pad.buttons[9].pressed = true;
  h.api.openPause();
  h.stepRaf(16);
  assert.equal(h.dialog.open, true);
  assert.equal(h.buttons['#resume-game'].getAttribute('data-selected'), 'true');

  // Release Start and press D-Pad Down -> moves to Restart Chapter
  pad.buttons[9].pressed = false;
  pad.buttons[13].pressed = true;
  h.stepRaf(20);
  assert.equal(h.buttons['#restart-chapter'].getAttribute('data-selected'), 'true');

  // Release D-Pad Down, push left stick down -> moves to About
  pad.buttons[13].pressed = false;
  h.stepRaf(20);
  pad.axes[1] = 0.85;
  h.stepRaf(20);
  assert.equal(h.buttons['#pause-about'].getAttribute('data-selected'), 'true');

  // Release stick, wait past confirm guard, press A (0) -> opens About while staying paused
  pad.axes[1] = 0;
  h.stepRaf(200);
  pad.buttons[0].pressed = true;
  h.stepRaf(16);
  assert.equal(h.infoModal.open, true);
  assert.equal(h.pauseLog.includes(false), false);

  // Close About -> returns to pause menu; press B (1) after guard -> resumes gameplay
  pad.buttons[0].pressed = false;
  h.infoModal.close();
  h.stepRaf(260);
  pad.buttons[1].pressed = true;
  h.stepRaf(16);
  assert.equal(h.dialog.getAttribute('data-open-state'), 'closing');
  h.advanceTime(170);
  assert.equal(h.dialog.open, false);
  assert.equal(h.pauseLog.at(-1), false);
});

test('title screen menu reuses shared native GameMenu component, styling, and audio/input helpers', () => {
  const entrySource = fs.readFileSync('app/one/EpisodeEntry.tsx', 'utf8');
  const settingsMarkup = fs.readFileSync('components/venus-scene/GameSettings.tsx', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');

  assert.match(entrySource, /import GameMenu from '@\/components\/GameMenu';/);
  assert.match(settingsMarkup, /import \{ GameMenuOption \} from '@\/components\/GameMenu';/);
  assert.match(entrySource, /<GameMenu[\s\S]*className="title-menu"[\s\S]*defaultSelectedIndex=\{0\}/);
  assert.doesNotMatch(entrySource, /title-menu-primary|title-menu-secondary/);

  // Shared CSS rules unify .game-menu-option / .title-menu with pause menu styles
  assert.match(css, /\.game-menu-list,\s*\.title-menu,\s*#scene-settings\[data-mode="pause"\] #pause-actions:not\(\[hidden\]\)/);
  assert.match(css, /\.game-menu-option,\s*#scene-settings\[data-mode="pause"\] \.pause-menu-option\s*\{/);
  assert.match(css, /\.game-menu-option\[data-selected="true"\],\s*#scene-settings\[data-mode="pause"\] \.pause-menu-option\[data-selected="true"\]\s*\{/);
  assert.match(css, /\.game-menu-chevron,\s*#scene-settings\[data-mode="pause"\] \.pause-option-chevron\s*\{/);
  assert.match(css, /\.title-menu\s*\{[^}]*--game-menu-text-shadow:/s);
});

