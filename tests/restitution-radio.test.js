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

  it('implements all three broadcast states and suspends animation when idle, paused, or off-air', () => {
    assert.match(radioHudSource, /RESTITUTION FM/);
    assert.match(radioHudSource, /offAir \? 'OFF AIR' : 'ON AIR'/);
    assert.match(radioHudSource, /data-broadcast=\{broadcastState\}/);
    assert.match(radioHudSource, /if \(offAir \|\| paused\)/);
    assert.match(radioHudSource, /if \(!canSample && !hasResidualMotion\)/);
    assert.match(radioHudSource, /document\.addEventListener\('visibilitychange', handleVisibility\)/);
  });
});

describe('Restitution FM — borderless HUD styling and visibility rules', () => {
  it('places the borderless radio HUD bottom-right directly above #controls-container with green waveform bars', () => {
    const hudBlock = css.match(/#restitution-radio-hud\s*\{[^}]*\}/);
    assert.ok(hudBlock, 'expected #restitution-radio-hud CSS block');
    assert.match(hudBlock[0], /position:\s*fixed/);
    assert.match(hudBlock[0], /right:\s*calc\(12px \+ env\(safe-area-inset-right, 0px\)\)/);
    assert.match(hudBlock[0], /bottom:\s*calc\(64px \+ env\(safe-area-inset-bottom, 0px\)\)/);
    assert.match(hudBlock[0], /background:\s*transparent/);
    assert.match(hudBlock[0], /border:\s*0/);
    assert.match(hudBlock[0], /border-radius:\s*0/);
    assert.match(hudBlock[0], /box-shadow:\s*none/);

    const barBlock = css.match(/\.radio-wave-bar\s*\{[^}]*\}/);
    assert.ok(barBlock, 'expected .radio-wave-bar CSS block');
    assert.match(barBlock[0], /#10b981/);
    assert.match(barBlock[0], /transform:\s*scaleY\(0\.08\)/);
  });

  it('hides the radio HUD outside active gameplay (cinematics, decision, completion, GAME OVER)', () => {
    assert.match(css, /#episode-stats\[hidden\] ~ :is\([^)]*#restitution-radio-hud/);
    assert.match(css, /\.episode-entry-scene\[aria-hidden="true"\] #restitution-radio-hud/);
    assert.match(css, /\.episode-entry-scene\[data-intro-cinematic\] #restitution-radio-hud/);
    assert.match(css, /\.episode-one\[data-bbl-cinematic="film"\] #restitution-radio-hud/);
    assert.match(css, /\.episode-one:has\(#fund-decision\[open\], #auction-game-over\[open\]\) #restitution-radio-hud/);
  });

  it('dims the station identity and freezes the waveform during NEPA OFF AIR state', () => {
    assert.match(css, /#restitution-radio-hud\[data-broadcast="off-air"\]\s*\{[^}]*opacity:/);
    assert.match(css, /#restitution-radio-hud\[data-broadcast="off-air"\] \.radio-wave-bar\s*\{[^}]*transform:\s*scaleY\(0\.08\)/);
  });
});
