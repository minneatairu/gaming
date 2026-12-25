import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { createBblCinematic } from '../public/episode-one/bbl-cinematic.js';
import { bblShots } from '../public/episode-one/cinematic.js';

class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  length() { return Math.sqrt(this.lengthSq()); }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
}
class Euler { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } }
class Group { constructor() { this.position = new Vector3(); this.rotation = new Euler(); this.children = []; } add(c) { this.children.push(c); } removeFromParent() {} }
class Mesh { constructor(g, m) { this.geometry = g; this.material = m; this.position = new Vector3(); } }
class BoxGeometry { dispose() {} }
class MeshStandardMaterial { dispose() {} }
const THREE = {
  Vector3, Euler, Group, Mesh, BoxGeometry, MeshStandardMaterial,
  MathUtils: {
    clamp: (v, min, max) => Math.max(min, Math.min(max, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    degToRad: d => d * Math.PI / 180,
  },
};

const css = readFileSync(new URL('../app/one/episode-one.css', import.meta.url), 'utf8');
const venusMenuCss = readFileSync(new URL('../app/one/VenusMenu.module.css', import.meta.url), 'utf8');
const episodeEntry = readFileSync(new URL('../app/one/EpisodeEntry.tsx', import.meta.url), 'utf8');
const sceneInfoModal = readFileSync(new URL('../components/venus-scene/SceneInfoModal.tsx', import.meta.url), 'utf8');
const episodeExperience = readFileSync(new URL('../app/one/EpisodeExperience.tsx', import.meta.url), 'utf8');
const missionBriefing = readFileSync(new URL('../app/one/MissionBriefing.tsx', import.meta.url), 'utf8');
const venusFund = readFileSync(new URL('../app/one/VenusFund.tsx', import.meta.url), 'utf8');
const episodeScript = readFileSync(new URL('../public/episode-one.js', import.meta.url), 'utf8');
const cupidAudioScript = readFileSync(new URL('../public/episode-one/cupid-encirclement-audio.js', import.meta.url), 'utf8');

describe('Title rename, Explore removal, pink clinic timer, power-up sizing, counter audio, and oval dash animation', () => {
  it('replaces all instances of Unconditionally Yours with Yours Unconditionally', () => {
    assert.doesNotMatch(episodeEntry, /Unconditionally Yours/i);
    assert.doesNotMatch(sceneInfoModal, /Unconditionally Yours/i);
    assert.match(episodeEntry, /Yours Unconditionally/);
    assert.match(sceneInfoModal, /About Yours Unconditionally/);
  });

  it('removes the Explore Igùn Street button and its listener', () => {
    assert.doesNotMatch(episodeExperience, /auction-explore|Explore Igùn Street/);
    assert.doesNotMatch(episodeScript, /auction-explore/);
  });

  it('colors the BBL clinic timer pink', () => {
    const readout = css.match(/\.bbl-clock-readout\s*\{[^}]*\}/);
    assert.ok(readout);
    assert.match(readout[0], /color:\s*#ff69b4/);
  });

  it('enlarges power-up images and removes all drop-shadows/box-shadows around them', () => {
    const slot = css.match(/\.powerup-slot\s*\{[^}]*\}/);
    const icon = css.match(/\.powerup-icon\s*\{[^}]*\}/);
    const img = css.match(/\.powerup-icon img\s*\{[^}]*\}/);
    assert.ok(slot && icon && img);
    assert.match(slot[0], /width:\s*78px/);
    assert.match(icon[0], /width:\s*66px/);
    assert.match(icon[0], /filter:\s*none/);
    assert.match(icon[0], /box-shadow:\s*none/);
    assert.match(img[0], /filter:\s*none/);
    assert.match(img[0], /box-shadow:\s*none/);
    const powerupSection = css.slice(css.indexOf('.powerup-slot {'), css.indexOf('/* Hover / focus tooltip'));
    assert.doesNotMatch(powerupSection, /drop-shadow\(/);
  });

  it('wires money counter sound into the fund screen and live fund counter', () => {
    assert.match(missionBriefing, /playMoneyCounterTick/);
    assert.match(missionBriefing, /playMoneyCounterComplete/);
    assert.match(venusFund, /playMoneyCounterTick/);
  });

  it('animates the dashed oval border in the customizer and respects reduced motion', () => {
    assert.match(venusMenuCss, /\.medal\[aria-pressed=true\] \.ring\s*\{[^}]*animation:\s*ringFlow/s);
    assert.match(venusMenuCss, /@keyframes ringFlow\s*\{\s*to\s*\{\s*stroke-dashoffset:\s*-10;\s*\}\s*\}/);
    assert.match(venusMenuCss, /@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\.medal\[aria-pressed=true\] \.ring/s);
  });

  it('removes the leopard-print background from the HOLD and FUND screens', () => {
    assert.match(css, /\.episode-entry\[data-mission\]::before,\s*\.episode-entry:has\(\[data-screen="mission"\], \[data-screen="hold"\]\)::before\s*\{\s*display:\s*none;\s*\}/);
  });
});

describe('Clinic entrance Cupid hopping higher and higher with sad sounds on Venus arrival', () => {
  it('spawns close to the clinic entrance, starts hopping when Venus arrives, climbs higher each hop, and plays sad sounds', async () => {
    const makeEl = () => ({
      hidden: false,
      dataset: {},
      style: {},
      textContent: '',
      inert: false,
      toggleAttribute(name, force) { if (name === 'hidden') this.hidden = Boolean(force); },
      addEventListener() {},
      removeEventListener() {},
      setAttribute() {},
      removeAttribute() {},
      focus() {},
      querySelectorAll() { return []; },
    });
    const elements = new Map();
    const get = selector => {
      if (!elements.has(selector)) elements.set(selector, makeEl());
      return elements.get(selector);
    };
    const root = {
      dataset: {},
      querySelector: sel => {
        if (sel === '#bbl-cinematic') {
          return {
            hidden: true,
            querySelector: child => get(child),
          };
        }
        return get(sel);
      },
      querySelectorAll: () => [],
    };

    const cupidModel = {
      position: new THREE.Vector3(),
      rotation: new THREE.Euler(),
      scale: new THREE.Vector3(1, 1, 1),
      visible: true,
      removeFromParent() {},
    };
    const companion = () => ({
      model: cupidModel,
      mixer: { update() {} },
      walk: { play() {}, stop() {} },
      rest: { play() {}, stop() {} },
      soleOffset: 0.5,
    });

    const clinic = {
      side: 1,
      arrival: { x: 10, y: 0, z: 0 },
      reveal: { x: 10, y: 0, z: 0 },
      approach: { x: 12, y: 0, z: 0 },
      threshold: { x: 13, y: 0, z: 0 },
      porch: { x: 14, y: 0, z: 0 },
      inside: { x: 16, y: 0, z: 0 },
      lookout: { x: 4, y: 3, z: -2 },
      facade: { x: 13, y: 5, z: 0 },
      facadeWidth: 10,
      facadeHeight: 10,
      door: { x: 14, y: 0, z: 0 },
      doorWidth: 3.6,
      doorHeight: 6,
    };

    const sadCues = [];
    const cinema = createBblCinematic({
      THREE,
      root,
      world: { add() {} },
      camera: {
        fov: 50,
        aspect: 1.6,
        position: new THREE.Vector3(0, 6, -20),
        lookAt() {},
        updateProjectionMatrix() {},
      },
      controls: { target: new THREE.Vector3(), enabled: true },
      street: {
        cinematicClinic: () => clinic,
        cinematicRoute: () => [{ x: 10, y: 0, z: -4 }, { x: 10, y: 0, z: 0 }],
        cinematicCamera: () => 1,
        elevation: () => 0,
        local: p => p,
      },
      player: {
        visibleModel: { position: new THREE.Vector3(10, 0, -4), rotation: new THREE.Euler() },
        height: 4,
        walkSpeed: 4,
        clearInput() {},
        poseForCinematic() {},
        switchPlayer: () => Promise.resolve(),
        relocate() {},
        followCamera() {},
      },
      ground: 0,
      companion,
      lighting: { get: () => false, set() {} },
      sound: (cue, detail) => {
        if (cue === 'cupid-sad') sadCues.push(detail);
      },
      onReady() {},
      onRestore() {},
      reduced: () => false,
      config: { ...bblShots, achievement: 0.1 },
    });

    cinema.start();
    // Wait a microtask for bipedReady promise
    await Promise.resolve();

    // Closer to clinic entrance than the old z + 10 spot
    const entranceDist = Math.hypot(
      cupidModel.position.x - clinic.approach.x,
      cupidModel.position.z - clinic.approach.z,
    );
    assert.ok(entranceDist < 5, `clinic Cupid should stand close to entrance (got dist=${entranceDist})`);
    assert.equal(sadCues.length, 0, 'no sad hops before Venus arrives at the clinic');

    // Walk Venus to the clinic entrance (achievement 0.1s + walk 1.0s)
    for (let i = 0; i < 30; i++) cinema.update(0.05);

    // Record peak Y per hop over several seconds while waiting at the clinic entrance
    const hopPeaks = new Map();
    for (let i = 0; i < 90; i++) {
      cinema.update(0.05);
      const currentHop = sadCues.at(-1);
      if (currentHop !== undefined) {
        const heightAboveGround = cupidModel.position.y - 0.5;
        hopPeaks.set(currentHop, Math.max(hopPeaks.get(currentHop) ?? 0, heightAboveGround));
      }
    }

    assert.ok(sadCues.length >= 4, `expected multiple sad hop cues (got ${sadCues.length})`);
    assert.ok(hopPeaks.get(1) > hopPeaks.get(0), 'hop 1 must be higher than hop 0');
    assert.ok(hopPeaks.get(2) > hopPeaks.get(1), 'hop 2 must be higher than hop 1');
    assert.ok(hopPeaks.get(3) > hopPeaks.get(2), 'hop 3 must be higher than hop 2');
    assert.match(episodeScript, /companion:\s*createClinicCupid/);
    assert.match(cupidAudioScript, /playSadHop/);
  });
});
