import * as radioHistory from '../app/one/radioHistory.ts';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  barScaleForLevel,
  computeSpeechRms,
  RADIO_BAR_COUNT,
  RESTING_BAR_SCALE,
  sampleVocalBars,
  stepBarLevels,
} from '../app/one/radioWaveform.ts';

const css = readFileSync(new URL('../app/one/episode-one.css', import.meta.url), 'utf8');
const useAuctioneerSource = readFileSync(new URL('../app/auctioneer/useAuctioneer.ts', import.meta.url), 'utf8');
const auctionItemSource = readFileSync(new URL('../app/one/AuctionItem.tsx', import.meta.url), 'utf8');
const radioHudSource = readFileSync(new URL('../app/one/RestitutionRadioHud.tsx', import.meta.url), 'utf8');
const episodeScript = readFileSync(new URL('../public/episode-one.js', import.meta.url), 'utf8');
const notificationsScript = readFileSync(new URL('../public/episode-one/notifications.js', import.meta.url), 'utf8');

describe('Restitution FM — real audio waveform DSP', () => {
  it('returns flat zero levels during silence or speech pauses (no simulated motion)', () => {
    const silentFreq = new Uint8Array(128).fill(0);
    const silentTime = new Uint8Array(256).fill(128);
    assert.equal(computeSpeechRms(silentTime), 0);

    const bars = sampleVocalBars(silentFreq, silentTime);
    assert.equal(bars.length, RADIO_BAR_COUNT);
    assert.ok(bars.every(level => level === 0));
    assert.equal(barScaleForLevel(bars[0]), RESTING_BAR_SCALE);
  });

  it('responds proportionally to real vocal speech amplitude and frequency energy', () => {
    const quietTime = new Uint8Array(256);
    const loudTime = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      quietTime[i] = Math.round(128 + Math.sin(i * 0.4) * 8);
      loudTime[i] = Math.round(128 + Math.sin(i * 0.4) * 56);
    }

    const freq = new Uint8Array(128).fill(0);
    // Populate human vocal spectrum bins (~200 Hz to 3.2 kHz at 48 kHz / 256 FFT)
    for (let b = 1; b <= 20; b++) {
      freq[b] = 175;
    }

    const quietBars = sampleVocalBars(freq, quietTime);
    const loudBars = sampleVocalBars(freq, loudTime);

    const quietAvg = quietBars.reduce((sum, v) => sum + v, 0) / quietBars.length;
    const loudAvg = loudBars.reduce((sum, v) => sum + v, 0) / loudBars.length;

    assert.ok(quietAvg > 0, 'quiet speech should register above zero');
    assert.ok(loudAvg > quietAvg * 1.5, 'louder speech should produce taller waveform bars');
    assert.ok(loudBars.every(v => v >= 0 && v <= 1), 'bar levels stay normalized within [0, 1]');
  });

  it('decays smoothly to a settled flat resting state when the presenter stops speaking', () => {
    let levels = new Array(RADIO_BAR_COUNT).fill(0.8);
    let settled = false;
    for (let step = 0; step < 30; step++) {
      const result = stepBarLevels(levels, new Array(RADIO_BAR_COUNT).fill(0), false, 0.033);
      levels = result.levels;
      settled = result.settled;
      if (settled) break;
    }
    assert.equal(settled, true, 'inactive waveform should settle so rAF suspends');
    assert.ok(levels.every(v => v === 0), 'settled levels should return cleanly to zero');
  });
});

describe('Restitution FM — Web Audio AnalyserNode and NEPA sync wiring', () => {
  it('connects the existing auctioneer HTMLAudioElement to a dedicated AnalyserNode without extra API requests', () => {
    assert.match(useAuctioneerSource, /createMediaElementSource\(audio\)/);
    assert.match(useAuctioneerSource, /createAnalyser\(\)/);
    assert.match(useAuctioneerSource, /source\.connect\(analyser\)/);
    assert.match(useAuctioneerSource, /analyser\.connect\(ctx\.destination\)/);
    assert.match(useAuctioneerSource, /new WeakMap<HTMLAudioElement/);
    assert.match(useAuctioneerSource, /if \(!ctx \|\| ctx\.state !== 'running'\) return null;/);
    assert.ok(
      useAuctioneerSource.indexOf('const ctx = primeAudioContext(audio);') > 0 &&
        useAuctioneerSource.indexOf('const ctx = primeAudioContext(audio);') <
        useAuctioneerSource.indexOf("fetch('/api/auctioneer"),
      'AudioContext must be primed synchronously inside the click gesture before awaiting /api/auctioneer',
    );
    // Ensure only the single existing /api/auctioneer fetch exists (no duplicate ElevenLabs calls)
    const fetchMatches = useAuctioneerSource.match(/\/api\/auctioneer/g) ?? [];
    assert.equal(fetchMatches.length, 1);
  });

  it('synchronizes NEPA outages, pause/resume, game over, and audio settings', () => {
    assert.match(episodeScript, /sceneRoot\.dataset\.nepaOutage = blackout \? 'true' : 'false'/);
    assert.match(episodeScript, /new CustomEvent\('venus-power-change', \{ detail: \{ blackout \} \}\)/);
    assert.match(episodeScript, /new Event\('venus-resume'\)/);
    assert.match(episodeScript, /new Event\('venus-audio-settings'\)/);

    assert.match(auctionItemSource, /window\.addEventListener\('venus-power-change', handlePowerChange\)/);
    assert.match(auctionItemSource, /if \(blackout\) stop\?\.\(\)/);
    assert.match(auctionItemSource, /<RestitutionRadioHud/);
    assert.match(auctionItemSource, /data-auction-caption=""/);
    assert.match(notificationsScript, /#restitution-radio-hud/);
  });

  it('uses a station transmission signal independent of speech intensity, with no audio visualizer or status text', () => {
    assert.match(radioHudSource, /const transmitting = !offAir && !paused/);
    assert.match(radioHudSource, /data-transmitting=\{transmitting\}/);
    assert.match(radioHudSource, /data-broadcast=\{broadcastState\}/);
    assert.equal((radioHudSource.match(/className="radio-signal-wave radio-signal-wave--/g) || []).length, 3);
    assert.match(radioHudSource, /<circle cx="14" cy="12"/);
    assert.doesNotMatch(radioHudSource, /radio-waveform|radio-wave-bar|radio-status-dot|radio-status-label|ON AIR|OFF AIR|getByteFrequencyData|requestAnimationFrame/);
  });
});

describe('Restitution FM — borderless HUD styling and visibility rules', () => {
  it('places the borderless radio HUD above the minimap with left alignment and a fixed eight-pixel gap with a compact single-line signal', () => {
    const hudBlock = css.match(/#restitution-radio-hud\s*\{[^}]*\}/);
    assert.ok(hudBlock, 'expected #restitution-radio-hud CSS block');
    assert.match(hudBlock[0], /position:\s*absolute/);
    assert.match(hudBlock[0], /left:\s*0/);
    assert.match(hudBlock[0], /bottom:\s*calc\(100% \+ 8px\)/);
    assert.match(hudBlock[0], /width:\s*100%/);
    assert.match(hudBlock[0], /align-items:\s*center/);
    assert.match(auctionItemSource, /setRadioHost\(document\.getElementById\('episode-stats'\)\)/);
    assert.match(auctionItemSource, /createPortal\(<RestitutionRadioHud/);
    assert.match(hudBlock[0], /background:\s*transparent/);
    assert.match(hudBlock[0], /border:\s*0/);
    assert.match(hudBlock[0], /border-radius:\s*0/);
    assert.match(hudBlock[0], /box-shadow:\s*none/);

    assert.match(hudBlock[0], /flex-direction:\s*row/);
    assert.match(css, /animation: radio-transmit 1\.8s ease-in-out infinite/);
    assert.match(css, /radio-signal-wave--middle[^}]*animation-delay: \.22s/);
    assert.match(css, /radio-signal-wave--outer[^}]*animation-delay: \.44s/);
    assert.match(css, /prefers-reduced-motion: reduce/);
  });

  it('hides the radio HUD outside active gameplay (cinematics, decision, completion, GAME OVER)', () => {
    assert.match(css, /#episode-stats\[hidden\] ~ :is\([^)]*#restitution-radio-hud/);
    assert.match(css, /\.episode-entry-scene\[aria-hidden="true"\] #restitution-radio-hud/);
    assert.match(css, /\.episode-entry-scene\[data-intro-cinematic\] #restitution-radio-hud/);
    assert.match(css, /\.episode-one\[data-bbl-cinematic="film"\] #restitution-radio-hud/);
    assert.match(css, /\.episode-one:has\(#fund-decision\[open\], #auction-game-over\[open\]\) #restitution-radio-hud/);
  });

  it('dims both radio and NEPA during power outages while matching Restitution FM font size, right alignment, ivory icons, and blinking NEPA bolt when powered on', () => {
    assert.match(css, /\.radio-signal\s*\{[^}]*color:\s*#f4e6d0;/);
    assert.match(css, /#restitution-radio-hud\[data-broadcast="off-air"\] :is\(\.radio-toggle, \.radio-expanded\)\s*\{[^}]*opacity:\s*\.48/);
    assert.match(css, /#restitution-radio-hud\[data-transmitting="false"\] \.radio-signal-wave\s*\{[^}]*animation:\s*none/);
    assert.match(css, /\.nepa-power-status\s*\{[^}]*justify-content:\s*space-between;[^}]*color:\s*#f4e6d0;[^}]*font-size:\s*clamp\(\.6rem,\s*1vw,\s*\.78rem\);[^}]*text-align:\s*right;/s);
    assert.match(css, /\.nepa-power-state\s*\{[^}]*color:\s*#f4e6d0;/);
    assert.match(css, /\.nepa-power-status\[data-powered="false"\]\s*\{[^}]*opacity:\s*\.48;/);
    assert.match(css, /\.nepa-power-status\[data-powered="true"\] \.nepa-power-icon\s*\{[^}]*color:\s*#f4e6d0;[^}]*animation:\s*nepa-bolt-blink/s);
    assert.match(css, /\.nepa-power-status\[data-powered="false"\] \.nepa-power-icon\s*\{[^}]*color:\s*#f4e6d0;[^}]*animation:\s*none;/s);
  });
});

it('renders one centered signal dot and three symmetric arc pairs, including during speech pauses', () => {
  const mod = { exports: {} };
  const code = ts.transpileModule(radioHudSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(code, { module: mod, exports: mod.exports, require: name => name === './radioHistory' ? radioHistory : name.includes('preferences') ? { readPreferences: () => ({ auctioneer: 100 }), savePreferences() {} } : createRequire(import.meta.url)(name) });
  const render = props => renderToStaticMarkup(React.createElement(mod.exports.default, props));
  const analyser = { getByteFrequencyData() { throw Error('signal must not sample speech'); } };
  for (const speaking of [true, false]) {
    const html = render({ speaking, offAir: false, analyser });
    assert.match(html, /data-transmitting="true"/);
    assert.match(html, /data-powered="true"[^>]*aria-expanded="false"[^>]*>.*role="status"[^>]*>Power on</s);
    assert.doesNotMatch(html, /NEPA ·/);
    assert.equal((html.match(/<circle /g) || []).length, 1);
    const radioSvg = html.match(/<svg class="radio-signal"[^>]*>([\s\S]*?)<\/svg>/)?.[1] ?? '';
    const paths = [...radioSvg.matchAll(/<path d="([^"]+)"/g)].map(match => match[1]);
    assert.equal(paths.length, 3);
    assert.ok(paths.every(path => (path.match(/M/g) || []).length === 2 && (path.match(/a/g) || []).length === 2));
    assert.doesNotMatch(html, /radio-waveform|radio-wave-bar|ON AIR|OFF AIR/);
  }
  const outage = render({ speaking: true, offAir: true });
  assert.match(outage, /data-transmitting="false"/);
  assert.match(outage, /data-broadcast="off-air"/);
  assert.match(outage, /data-powered="false"[^>]*aria-expanded="false"[^>]*>.*role="status"[^>]*>Power off</s);
  assert.doesNotMatch(outage, /NEPA ·/);
  assert.match(outage, /class="nepa-power-icon"[^>]*>[\s\S]*?stroke-width="2.1"/);
  assert.match(render({ speaking: true, offAir: false, paused: true }), /data-transmitting="false"/);
});

it('never traps gameplay keyboard input inside RestitutionRadioHud or stray HUD button focus during active play', () => {
  const idiaSource = readFileSync(new URL('../public/episode-one/idia-player.js', import.meta.url), 'utf8');
  assert.doesNotMatch(radioHudSource, /onKeyDown=\{event => \{\s*event\.stopPropagation\(\);/);
  assert.doesNotMatch(radioHudSource, /toggle\.current\?\.focus\(/);
  assert.match(radioHudSource, /if \(event\.detail > 0\) event\.currentTarget\.blur\(\);/);
  assert.match(episodeScript, /if \(event\.key !== 'Tab'/);
  assert.match(episodeScript, /sceneCanvas\.addEventListener\('pointerdown'[\s\S]*?restoreGameFocus\(\)/);
  assert.match(idiaSource, /const strayHudButton = Boolean\(/);
});

