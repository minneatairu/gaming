import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawMinimapCartography } from '../public/episode-one/minimap-cartography.js';

const igunStreetSource = readFileSync(new URL('../public/episode-one/igun-street.js', import.meta.url), 'utf8');
const episodeOneSource = readFileSync(new URL('../public/episode-one.js', import.meta.url), 'utf8');

describe('Restitution FM — placement & exterior landmark structure', () => {
  it('places Restitution FM on the right side of Igùn Street ~2 houses past the gate without shifting PRNG', () => {
    assert.match(igunStreetSource, /const isRestitutionFmSlot = side === 1 && \(rightSideHouseCount === 2 \|\| rightSideHouseCount === 3\);/);
    assert.match(igunStreetSource, /function buildRestitutionFm\(slots\)/);
    assert.match(igunStreetSource, /const restitutionFm = buildRestitutionFm\(houses\.filter\(house => house\.isRestitutionFmSlot\)\);/);
    // Verify clinic selection explicitly excludes the Restitution FM slots.
    assert.match(igunStreetSource, /!house\.isRestitutionFmSlot && \(house\.c === PINK \|\| house\.c === '#A97772'\)/);
  });

  it('recreates the reference architectural form with central terracotta rotunda, columns, curved steps, and flanking wings', () => {
    assert.match(igunStreetSource, /const TERRACOTTA = '#8E3728'/);
    assert.match(igunStreetSource, /const CREAM_STUCCO = '#CAB89E'/);
    assert.match(igunStreetSource, /const JADE_GREEN = '#2A7A60'/);
    assert.match(igunStreetSource, /const GREEN_GLASS = '#2D8A57'/);
    assert.match(igunStreetSource, /for \(const ang of \[-1\.02, -0\.51, 0, 0\.51, 1\.02\]\)/);
    assert.match(igunStreetSource, /IGÙN STREET, BENIN CITY/);
    assert.match(igunStreetSource, /RESTITUTION FM/);
    assert.match(igunStreetSource, /100% REPATRIATED\. 100% AUTHENTIC\./);
  });

  it('includes lightweight radio transmission infrastructure: angled satellite dish, red-and-white lattice tower, smaller antennas, and blinking red lights', () => {
    assert.match(igunStreetSource, /Large angled parabolic satellite dish on central rotunda rooftop/);
    assert.match(igunStreetSource, /const TOWER_RED = '#BA2D25'/);
    assert.match(igunStreetSource, /const TOWER_WHITE = '#EAE8E0'/);
    assert.match(igunStreetSource, /const col = t % 2 === 0 \? TOWER_RED : TOWER_WHITE;/);
    assert.match(igunStreetSource, /FM broadcast Yagi & dipole directional antenna attachments/);
    assert.match(igunStreetSource, /Smaller Rooftop Antennas/);
    assert.match(igunStreetSource, /const towerBeaconPoints = \[/);
    assert.match(igunStreetSource, /blink: true/);
  });

  it('enforces exterior-only collision (no accessible interior) and registers the building footprint in mapGeometry', () => {
    assert.match(igunStreetSource, /Solid exterior-only collision boxes \(no accessible interior\)/);
    assert.match(igunStreetSource, /for \(const \[x0, , z0, x1, , z1\] of restitutionFm\.collisionBoxes\) obstacles\.push\(\[x0, z0, x1, z1\]\);/);
    assert.match(igunStreetSource, /for \(const b of restitutionFm\.collisionBoxes\) boxes\.push\(b\);/);
    assert.match(igunStreetSource, /isRestitutionFm: true/);
    assert.match(igunStreetSource, /restitutionFm: restitutionFm \?/);
  });
});

describe('Restitution FM — lighting, ON AIR signage, and NEPA integration', () => {
  it('illuminates main signage at night, renders ON AIR sign & lit windows, and switches them off during NEPA outages', () => {
    assert.match(igunStreetSource, /const stationPowered = !nepa;/);
    assert.match(igunStreetSource, /const signIlluminated = stationPowered && settings\.street > 0\.05;/);
    assert.match(igunStreetSource, /draw\(restitutionFm\.fasciaMesh, signIlluminated \? 1 : 12, restitutionFm\.fasciaTexture\);/);
    assert.match(igunStreetSource, /stationPowered \? restitutionFm\.onAirLitTexture : restitutionFm\.onAirOffTexture/);
    assert.match(igunStreetSource, /if \(stationPowered && activity\) draw\(restitutionFm\.litWindowsMesh, 9\);/);
    assert.match(igunStreetSource, /if \(restitutionFm && !nepa\)/);
    // Verify no extra dynamic point lights were added inside lights() for Restitution FM
    const lightsFnMatch = igunStreetSource.match(/function lights\(\) \{[\s\S]*?\n  \}/);
    assert.ok(lightsFnMatch, 'lights() should exist');
    assert.doesNotMatch(lightsFnMatch[0], /restitutionFm/);
  });

  it('keeps NEPA power state synchronized with street.setBlackout and radio broadcast restoration', () => {
    assert.match(episodeOneSource, /street\.setBlackout\(blackout\);/);
    assert.match(episodeOneSource, /window\.dispatchEvent\(new CustomEvent\('venus-power-change', \{ detail: \{ blackout \} \}\)\);/);
  });

  it('draws the curved rotunda footprint cleanly in minimap cartography', () => {
    const ops = [];
    const mockCtx = {
      clearRect() {},
      fillRect(...args) { ops.push(['fillRect', ...args]); },
      strokeRect(...args) { ops.push(['strokeRect', ...args]); },
      save() {},
      restore() {},
      beginPath() {},
      closePath() {},
      moveTo() {},
      lineTo() {},
      ellipse(...args) { ops.push(['ellipse', ...args]); },
      arc(...args) { ops.push(['arc', ...args]); },
      fill() { ops.push(['fill']); },
      stroke() { ops.push(['stroke']); },
      setLineDash() {},
      fillText() {},
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: '',
      textBaseline: '',
    };

    const fillStyles = [];
    const trackedCtx = {
      ...mockCtx,
      fillRect(...args) {
        fillStyles.push(this.fillStyle);
        ops.push(['fillRect', ...args]);
      },
      fill() {
        fillStyles.push(this.fillStyle);
        ops.push(['fill']);
      },
    };

    drawMinimapCartography(
      trackedCtx,
      {
        bounds: { west: -19.4, east: 22, south: -30, north: 151 },
        roads: [],
        sidewalks: [],
        houses: [
          {
            x: 11.63,
            z: 25.08,
            w: 6.43,
            d: 11.6,
            side: 1,
            isClinic: false,
            isRestitutionFm: true,
            rotundaX: 10.65,
            rotundaZ: 25.08,
            rotundaR: 2.74,
          },
        ],
        stalls: [],
      },
      200,
      300,
      { detailed: true },
    );

    assert.ok(ops.some(([op]) => op === 'ellipse'), 'Restitution FM rotunda arc should be drawn on the cartography canvas');
    assert.ok(fillStyles.includes('#92C5EB'), 'Restitution FM footprint should be highlighted in pastel blue (#92C5EB)');
  });
});

describe('Restitution FM — continuous curved open brickwork and Stick No Bills typography', () => {
  const episodeCss = readFileSync(new URL('../app/one/episode-one.css', import.meta.url), 'utf8');
  const episodeMarkup = readFileSync(new URL('../app/one/EpisodeExperience.tsx', import.meta.url), 'utf8');

  it('replaces the solid terracotta upper semicylindrical wall with continuous curved open brickwork reusing Igùn Street patterns', () => {
    assert.match(igunStreetSource, /function breezeBlockProfile\(pattern\)/);
    assert.match(igunStreetSource, /function curvedBreezeBlockBand\(cx, cz, outerR, depth, yBottom, yTop, aStart, aEnd, cols, rows, pattern, col\)/);
    assert.match(igunStreetSource, /const \{ pts, outer \} = breezeBlockProfile\(pattern\);/);
    assert.match(
      igunStreetSource,
      /curvedBreezeBlockBand\(cx, cz, rotundaR, 0\.16, 3\.98, rotundaH - 0\.11, 1\.54, -1\.54, 22, 7, 'diamond'/,
      'upper rotunda façade should wrap continuous curved diamond open brickwork around the entire 1.54..-1.54 arc',
    );
    assert.doesNotMatch(
      igunStreetSource,
      /cylBand\(cx, cz, rotundaR, rotundaR, 3\.89, rotundaH, 16, 1\.54, -1\.54, TERRACOTTA/,
      'solid terracotta cylinder wall should be replaced by curved open brickwork',
    );
  });

  it('uses Stick No Bills for Restitution FM signage, radio HUD, and vehicle license plates with font-load refresh', () => {
    // 3D Restitution FM fascia & ON AIR lightboxes
    assert.match(igunStreetSource, /fgCtx\.font = '700 36px "Stick No Bills"/);
    assert.match(igunStreetSource, /fgCtx\.font = '800 98px "Stick No Bills"/);
    assert.match(igunStreetSource, /fgCtx\.font = '700 38px "Stick No Bills"/);
    assert.match(igunStreetSource, /onAirLitCtx\.font = '800 56px "Stick No Bills"/);
    assert.match(igunStreetSource, /onAirOffCtx\.font = '800 56px "Stick No Bills"/);

    // On-screen radio HUD
    const radioHudRule = episodeCss.match(/#restitution-radio-hud\s*\{[^}]*\}/);
    assert.ok(radioHudRule, 'expected #restitution-radio-hud rule');
    assert.match(radioHudRule[0], /font-family:\s*"Stick No Bills"/);

    // Vehicle license plates & font-load refresh
    assert.match(igunStreetSource, /function plateTexture\(number, existingTexture = null\)/);
    assert.match(igunStreetSource, /ctx\.font = '800 26px "Stick No Bills"/);
    assert.match(igunStreetSource, /ctx\.font = '700 11px "Stick No Bills"/);
    assert.match(igunStreetSource, /ctx\.font = '800 50px "Stick No Bills"/);
    assert.match(igunStreetSource, /refreshPlateTextures\?\.\(\);/);
  });

  it('exposes Restitution FM as a pastel-blue landmark on the compact minimap alongside BBL Clinic', () => {
    assert.match(episodeMarkup, /id="episode-map-radio"/);
    assert.match(episodeMarkup, />Restitution FM<\/span>/);
    assert.match(episodeCss, /\.episode-map-radio-label\s*\{[^}]*color:\s*#92C5EB;/s);
    assert.match(episodeOneSource, /const radioMarker = document\.getElementById\('episode-map-radio'\);/);
    assert.match(episodeOneSource, /street\.spawn\('radio'\)/);
  });
});
