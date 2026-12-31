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

  it('applies the pistachio and terra-cotta architectural palette with warm cream columns/frames/steps, muted green glazing, continuous walls to y = 0, and warm ivory & cobalt blue signage', () => {
    assert.match(igunStreetSource, /const PISTACHIO_WALL = '#B9C6A1'/);
    assert.match(igunStreetSource, /const TERRACOTTA = '#B76747'/);
    assert.match(igunStreetSource, /const WARM_CREAM = '#DAD4B8'/);
    assert.match(igunStreetSource, /const MUTED_GREEN_GLASS = '#76998D'/);
    assert.match(igunStreetSource, /box\(wingCenterX, 0, wingCenterZ, wingW, wingH, wingD, PISTACHIO_WALL, 9\)/);
    assert.match(igunStreetSource, /box\(connX, 0, connZ, rearX - 9\.75, 6\.79, 1\.45, PISTACHIO_SHADOW, 9\)/);
    assert.match(igunStreetSource, /box\(8\.34, 0, cz \+ dir \* 3\.42, 1\.18, 0\.72, 0\.72, PISTACHIO_WALL, 9\)/);
    assert.doesNotMatch(igunStreetSource, /CHOC_PLINTH|JADE_GREEN|#463026|#2A7A60|#7A6C5C|#8E3728|#E9B5CB/);
    assert.doesNotMatch(igunStreetSource, /box\(wingCenterX, 1\.22, wingCenterZ/);
    assert.match(igunStreetSource, /for \(const ang of \[-1\.02, -0\.51, 0, 0\.51, 1\.02\]\)/);
    assert.match(igunStreetSource, /cylBand\(colX, colZ, 0\.140, 0\.136, 1\.78, 2\.88, 8, Math\.PI, -Math\.PI, WARM_CREAM, 9\)/);
    assert.match(igunStreetSource, /cylBand\(cx, cz, rStep, rStep, y0, y1, 16, 1\.24, -1\.24, WARM_CREAM, 9\)/);
    assert.match(igunStreetSource, /'89\.7'/);
    assert.match(igunStreetSource, /'RESTITUTION FM'/);
    assert.match(igunStreetSource, /'THE VOICE OF UNCONDITIONAL RESTITUTION'/);
    assert.doesNotMatch(igunStreetSource, /IGÙN STREET, BENIN CITY/);
    assert.doesNotMatch(igunStreetSource, /100% REPATRIATED\. 100% AUTHENTIC\./);
    assert.doesNotMatch(igunStreetSource, /rotundaWindowSpecs/);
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
  it('illuminates main signage at night, renders a ticking neon ON AIR marquee & lit windows, removes the perpendicular blade, and switches off during NEPA outages', () => {
    assert.match(igunStreetSource, /const stationPowered = powerGrid\.at\(restitutionFm\.x, restitutionFm\.z\) > \.5;/);
    assert.match(igunStreetSource, /const signIlluminated = stationPowered && settings\.street > 0\.05;/);
    assert.match(igunStreetSource, /draw\(restitutionFm\.fasciaMesh, signIlluminated \? 1 : 12, restitutionFm\.fasciaTexture\);/);
    assert.match(igunStreetSource, /restitutionFm\.onAirTicker = \{/);
    assert.match(igunStreetSource, /message: 'ON AIR'/);
    assert.match(igunStreetSource, /makeNeonFace\(onAirSpec\)/);
    assert.match(igunStreetSource, /if \(restitutionFm\.onAirTicker\) \{\s*const sign = restitutionFm\.onAirTicker;[\s\S]*?draw\(sign\.mesh, 13, sign\.texture\);/);
    assert.doesNotMatch(igunStreetSource, /bladeAng|bladeY0|bx0|Projecting perpendicular ON AIR/);
    assert.match(igunStreetSource, /if \(stationPowered && activity\) draw\(restitutionFm\.litWindowsMesh, 9\);/);
    assert.match(igunStreetSource, /if \(restitutionFm && powerGrid\.at\(restitutionFm\.x, restitutionFm\.z\) > \.5\)/);
    // Verify no extra dynamic point lights were added inside lights() for Restitution FM
    const lightsFnMatch = igunStreetSource.match(/function lights\(\) \{[\s\S]*?\n  \}/);
    assert.ok(lightsFnMatch, 'lights() should exist');
    assert.doesNotMatch(lightsFnMatch[0], /restitutionFm/);
  });

  it('keeps NEPA power state synchronized with street.setBlackout and radio broadcast restoration', () => {
    assert.match(episodeOneSource, /street\.setBlackout\(blackout, \{ staged/);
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

  it('renders continuous curved terra-cotta open brickwork reusing Igùn Street patterns', () => {
    assert.match(igunStreetSource, /function breezeBlockProfile\(pattern\)/);
    assert.match(igunStreetSource, /function curvedBreezeBlockBand\(cx, cz, outerR, depth, yBottom, yTop, aStart, aEnd, cols, rows, pattern, col\)/);
    assert.match(igunStreetSource, /const \{ pts, outer \} = breezeBlockProfile\(pattern\);/);
    assert.match(
      igunStreetSource,
      /curvedBreezeBlockBand\(cx, cz, rotundaR, 0\.16, 3\.98, rotundaH - 0\.11, 1\.54, -1\.54, 22, 7, 'diamond', TERRACOTTA\)/,
      'upper rotunda façade should wrap continuous curved terra-cotta diamond open brickwork around the entire 1.54..-1.54 arc',
    );
    assert.doesNotMatch(
      igunStreetSource,
      /cylBand\(cx, cz, rotundaR, rotundaR, 3\.89, rotundaH, 16, 1\.54, -1\.54, TERRACOTTA/,
      'solid upper cylinder wall should be replaced by curved open brickwork',
    );
  });

  it('uses Stick No Bills and weathered warm-ivory / cobalt-blue paint for Restitution FM signage', () => {
    // 3D Restitution FM curved matte painted fascia
    assert.match(igunStreetSource, /fgCtx\.fillStyle = '#E9E2CF';/);
    assert.match(igunStreetSource, /fgCtx\.fillStyle = '#294D91';/);
    assert.match(igunStreetSource, /fgCtx\.fillStyle = '#F5EDDF';/);
    assert.doesNotMatch(igunStreetSource, /#183F35|#102D26|#E9B5CB/);
    assert.match(igunStreetSource, /fgCtx\.font = '700 44px "Stick No Bills"/);
    assert.match(igunStreetSource, /fgCtx\.font = '800 108px "Stick No Bills"/);
    assert.match(igunStreetSource, /fgCtx\.font = '700 30px "Stick No Bills"/);
    assert.match(igunStreetSource, /fgCtx\.createLinearGradient/);
    assert.match(igunStreetSource, /let wearSeed = 897;/);
    assert.doesNotMatch(igunStreetSource, /title: 'Restitution FM',\s*transcript:/);

    // On-screen radio HUD uses the app's default font family
    const radioHudRule = episodeCss.match(/#restitution-radio-hud\s*\{[^}]*\}/);
    assert.ok(radioHudRule, 'expected #restitution-radio-hud rule');
    assert.match(radioHudRule[0], /font-family:\s*var\(--app-font\);/);
    assert.doesNotMatch(radioHudRule[0], /Stick No Bills/);

    // Vehicle license plates & font-load refresh
    assert.match(igunStreetSource, /function plateTexture\(number, existingTexture = null\)/);
    const plateStyle = readFileSync(new URL('../public/episode-one/igun-vehicle-style.js', import.meta.url), 'utf8');
    assert.match(plateStyle, /ctx\.font = '800 26px "Stick No Bills"/);
    assert.match(plateStyle, /ctx\.font = '800 50px "Stick No Bills"/);
    assert.match(igunStreetSource, /refreshPlateTextures\?\.\(\);/);
  });

  it('exposes Restitution FM as a pastel-blue landmark on the compact minimap alongside Quadrupedal Clinic', () => {
    assert.match(episodeMarkup, /id="episode-map-radio"/);
    assert.match(episodeMarkup, />Restitution FM<\/span>/);
    assert.match(episodeCss, /\.episode-map-radio-label\s*\{[^}]*color:\s*#92C5EB;/s);
    assert.match(episodeOneSource, /const radioMarker = document\.getElementById\('episode-map-radio'\);/);
    assert.match(episodeOneSource, /street\.spawn\('radio'\)/);
  });
});
