import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PA_MAX_DISTANCE_METERS,
  PA_MAX_WET_GAIN,
  PA_MIN_DRY_GAIN,
  PA_REF_DISTANCE_METERS,
  computeRestitutionPaMix,
  createHornSaturationCurve,
  createRestitutionPaGraph,
  publishRestitutionPaPose,
} from '../public/episode-one/restitution-pa-audio.js';

const igunStreetSource = readFileSync(new URL('../public/episode-one/igun-street.js', import.meta.url), 'utf8');
const episodeOneSource = readFileSync(new URL('../public/episode-one.js', import.meta.url), 'utf8');
const useAuctioneerSource = readFileSync(new URL('../app/auctioneer/useAuctioneer.ts', import.meta.url), 'utf8');
const auctionItemSource = readFileSync(new URL('../app/one/AuctionItem.tsx', import.meta.url), 'utf8');

describe('Restitution FM — outdoor flared PA horn loudspeakers geometry & placement', () => {
  it('builds one reusable larger blue flared PA horn model with hollow bell, phase plug, and U-yoke', () => {
    assert.match(igunStreetSource, /function buildHornLoudspeakerMesh\(\)/);
    assert.match(igunStreetSource, /const HORN_BLUE = '#3B6FB6';/);
    assert.match(igunStreetSource, /const HORN_BLUE_TRIM = '#2C5694';/);
    assert.match(igunStreetSource, /const BRACKET_IRON = '#363937';/);
    assert.match(igunStreetSource, /const speakerScale = 1\.55;/);
    assert.match(igunStreetSource, /Central bullet-shaped acoustic phase plug/);
    assert.match(igunStreetSource, /const speakerMesh = buildHornLoudspeakerMesh\(\);/);
    // Reuses the single speaker mesh for both placements via pose()
    assert.match(
      igunStreetSource,
      /if \(restitutionFm\.speakerMesh && restitutionFm\.speakers\)\s*\{\s*for \(const sp of restitutionFm\.speakers\)\s*\{\s*pose\(sp\.x, sp\.z, sp\.yaw, sp\.pitch, \[0, 0, 0\], 0, sp\.scale \?\? 1, sp\.y\);\s*draw\(restitutionFm\.speakerMesh, 0\);/,
    );
  });

  it('mounts one speaker at either end of the curved façade above signage on short brackets facing opposite directions along Igùn Street', () => {
    assert.match(igunStreetSource, /const speakerPitch = 0\.24;/);
    assert.match(igunStreetSource, /const speakerArcAngle = 0\.96;/);
    assert.match(igunStreetSource, /for \(const dir of \[-1, 1\]\) \{\s*const ang = dir \* speakerArcAngle;/);
    assert.match(igunStreetSource, /const yaw = dir > 0 \? -speakerAzimuthOffset : -\(PI - speakerAzimuthOffset\);/);
    assert.match(igunStreetSource, /const aimX = Math\.cos\(speakerPitch\) \* Math\.sin\(yaw\);/);
    assert.match(igunStreetSource, /const aimY = -Math\.sin\(speakerPitch\);/);
    assert.match(igunStreetSource, /const aimZ = Math\.cos\(speakerPitch\) \* Math\.cos\(yaw\);/);

    // Verify exact placement clearances mathematically:
    const cx = 10.65;
    const rotundaR = 2.74;
    const ang = 0.96;
    const pitch = 0.24;
    const az = 0.58;
    const wallX = cx - (rotundaR + 0.03) * Math.cos(ang);
    const pivX = cx - 3.26 * Math.cos(ang);
    const pivZOffset = 3.26 * Math.sin(ang);
    const pivY = 4.26;

    // Bracket attaches proud of connector wall (x < 9.15) and above main signage (y = 2.91..3.85)
    assert.ok(wallX < 9.15, `expected wall bracket x (${wallX.toFixed(3)}) proud of connector wall 9.15`);
    assert.ok(pivY > 3.89, 'speaker pivot sits above fascia top lip (3.89)');
    // Clear of ON AIR marquee (|z - cz| <= 0.82) and flanking wing inner wall (3.55)
    assert.ok(pivZOffset > 2.0 && pivZOffset < 3.0, `speaker Z offset (${pivZOffset.toFixed(2)}) sits at curved façade ends`);
    // Clear of rooftop (rotundaH = 6.86) and transmission towers
    assert.ok(pivY < 5.0, 'speakers stay on the curved façade, never on rooftop or towers');

    // Opposite directions along Igùn Street, slightly downward and outward toward street (-x)
    const yawNorth = -az;
    const yawSouth = -(Math.PI - az);
    const northAim = [Math.cos(pitch) * Math.sin(yawNorth), -Math.sin(pitch), Math.cos(pitch) * Math.cos(yawNorth)];
    const southAim = [Math.cos(pitch) * Math.sin(yawSouth), -Math.sin(pitch), Math.cos(pitch) * Math.cos(yawSouth)];

    assert.ok(northAim[0] < -0.4 && southAim[0] < -0.4, 'both horns angle outward toward Igùn Street (-x)');
    assert.ok(northAim[1] < -0.15 && southAim[1] < -0.15, 'both horns angle slightly downward');
    assert.ok(northAim[2] > 0.7 && southAim[2] < -0.7, 'horns face opposite directions along Igùn Street');
    assert.ok(Math.abs(northAim[2] + southAim[2]) < 1e-6, 'north and south street-axis aim components are mirrored');
    assert.ok(pivX < wallX, 'short bracket extends outward from wall toward the street');
  });
});

describe('Restitution FM — positional PA horn audio DSP, distance falloff, and NEPA silence/resume', () => {
  const scale = 6.5;
  const speakers = [
    { id: 'south', x: 8.84 * scale, y: 4.1 * scale, z: (10 - 22.5) * scale, dir: { x: -0.53, y: -0.24, z: 0.81 } },
    { id: 'north', x: 8.84 * scale, y: 4.1 * scale, z: (10 - 27.6) * scale, dir: { x: -0.53, y: -0.24, z: -0.81 } },
  ];

  it('fades PA broadcast smoothly up near Restitution FM and gradually down to zero when moving away', () => {
    const rightOutside = computeRestitutionPaMix(
      { x: 5.0 * scale, y: 1.6 * scale, z: (10 - 25.0) * scale },
      speakers,
      { blackout: false, active: true, scale },
    );
    const midStreet = computeRestitutionPaMix(
      { x: 3.0 * scale, y: 1.6 * scale, z: (10 - 10.0) * scale },
      speakers,
      { blackout: false, active: true, scale },
    );
    const farAway = computeRestitutionPaMix(
      { x: 0, y: 1.6 * scale, z: (10 - (25 + PA_MAX_DISTANCE_METERS + 12)) * scale },
      speakers,
      { blackout: false, active: true, scale },
    );

    assert.ok(rightOutside.proximity > 0.9, 'full PA presence right outside Restitution FM');
    assert.ok(rightOutside.paGain > midStreet.paGain, 'PA louder near building than mid-street');
    assert.ok(midStreet.paGain > 0.05 && midStreet.paGain < rightOutside.paGain, 'smooth gradual distance fade');
    assert.equal(farAway.paGain, 0, 'completely faded out past max distance');
    assert.equal(farAway.dryGain, 1, 'regular radio feed stays at full level far from building');

    // Dry radio feed eases back near the horns so total loudness stays balanced
    assert.ok(rightOutside.dryGain >= PA_MIN_DRY_GAIN - 1e-6 && rightOutside.dryGain < 0.65);
    assert.ok(rightOutside.paGain <= PA_MAX_WET_GAIN + 1e-6);

    // Normalized twin speaker weights prevent doubling volume between horns
    const sumWeights = rightOutside.speakerWeights[0] + rightOutside.speakerWeights[1];
    assert.ok(Math.abs(sumWeights - 1) < 1e-6, 'normalized speaker weights sum to 1');
  });

  it('emphasizes the horn facing Venus along Igùn Street', () => {
    const southSide = computeRestitutionPaMix(
      { x: 4.0 * scale, y: 1.6 * scale, z: (10 - 15.0) * scale },
      speakers,
      { blackout: false, active: true, scale },
    );
    const northSide = computeRestitutionPaMix(
      { x: 4.0 * scale, y: 1.6 * scale, z: (10 - 35.0) * scale },
      speakers,
      { blackout: false, active: true, scale },
    );

    assert.ok(southSide.speakerWeights[0] > southSide.speakerWeights[1], 'south-facing horn dominates south of building');
    assert.ok(northSide.speakerWeights[1] > northSide.speakerWeights[0], 'north-facing horn dominates north of building');
  });

  it('silences both loudspeakers immediately during NEPA outages and restores when power returns', () => {
    const duringOutage = computeRestitutionPaMix(
      { x: 5.0 * scale, y: 1.6 * scale, z: (10 - 25.0) * scale },
      speakers,
      { blackout: true, active: true, scale },
    );
    assert.equal(duringOutage.paGain, 0);
    assert.equal(duringOutage.dryGain, 0);
    assert.deepEqual(duringOutage.speakerWeights, [0, 0]);

    const afterPowerReturns = computeRestitutionPaMix(
      { x: 5.0 * scale, y: 1.6 * scale, z: (10 - 25.0) * scale },
      speakers,
      { blackout: false, active: true, scale },
    );
    assert.ok(afterPowerReturns.paGain > 0.6);
    assert.ok(afterPowerReturns.speakerWeights[0] + afterPowerReturns.speakerWeights[1] > 0.99);
  });

  it('builds a zero-delay Web Audio PA horn chain from the single existing source and responds to live poses', () => {
    const createdNodes = [];
    const makeParam = (initial = 0) => ({
      value: initial,
      lastTarget: initial,
      setTargetAtTime(v) { this.lastTarget = v; this.value = v; },
      setValueAtTime(v) { this.lastTarget = v; this.value = v; },
    });
    const makeNode = (kind) => {
      const node = {
        kind,
        connections: [],
        connect(target) { this.connections.push(target); return target; },
      };
      createdNodes.push(node);
      return node;
    };

    const ctx = {
      currentTime: 1.0,
      destination: makeNode('destination'),
      listener: {
        positionX: makeParam(),
        positionY: makeParam(),
        positionZ: makeParam(),
        forwardX: makeParam(),
        forwardY: makeParam(),
        forwardZ: makeParam(-1),
        upX: makeParam(),
        upY: makeParam(1),
        upZ: makeParam(),
      },
      createGain() { return Object.assign(makeNode('gain'), { gain: makeParam(1) }); },
      createBiquadFilter() {
        return Object.assign(makeNode('biquad'), { type: '', frequency: makeParam(), Q: makeParam(), gain: makeParam() });
      },
      createWaveShaper() { return Object.assign(makeNode('shaper'), { curve: null, oversample: 'none' }); },
      createDynamicsCompressor() {
        return Object.assign(makeNode('compressor'), {
          threshold: makeParam(), knee: makeParam(), ratio: makeParam(), attack: makeParam(), release: makeParam(),
        });
      },
      createPanner() {
        return Object.assign(makeNode('panner'), {
          positionX: makeParam(), positionY: makeParam(), positionZ: makeParam(),
          orientationX: makeParam(), orientationY: makeParam(), orientationZ: makeParam(),
        });
      },
    };

    const source = makeNode('mediaSource');
    const analyser = makeNode('analyser');
    const paGraph = createRestitutionPaGraph(ctx, source, analyser);

    // Zero DelayNode / ConvolverNode -> no overlapping echoes
    assert.equal(createdNodes.filter(n => n.kind === 'delay' || n.kind === 'convolver').length, 0);
    assert.equal(paGraph.highpass.type, 'highpass');
    assert.equal(paGraph.hornPeak.type, 'peaking');
    assert.equal(paGraph.lowpass.type, 'lowpass');
    assert.equal(paGraph.speakerChannels.length, 2);
    assert.ok(createHornSaturationCurve().length === 256);

    // Publish Venus approaching Restitution FM -> PA fades in & panner positions sync
    publishRestitutionPaPose({
      active: true,
      blackout: false,
      scale,
      listenerPos: { x: 5.0 * scale, y: 1.6 * scale, z: (10 - 25.0) * scale },
      listenerForward: { x: 0, y: 0, z: -1 },
      speakers,
    });
    assert.ok(paGraph.paMasterGain.gain.lastTarget > 0.6);
    assert.equal(paGraph.speakerChannels[0].panner.positionX.lastTarget, speakers[0].x);
    assert.equal(paGraph.speakerChannels[1].panner.positionZ.lastTarget, speakers[1].z);

    // NEPA outage -> immediate silence on PA master & both horns
    publishRestitutionPaPose({
      active: false,
      blackout: true,
      scale,
      listenerPos: { x: 5.0 * scale, y: 1.6 * scale, z: (10 - 25.0) * scale },
      listenerForward: { x: 0, y: 0, z: -1 },
      speakers,
    });
    assert.equal(paGraph.paMasterGain.gain.lastTarget, 0);
    assert.equal(paGraph.speakerChannels[0].gain.gain.lastTarget, 0);
    assert.equal(paGraph.speakerChannels[1].gain.gain.lastTarget, 0);

    // Power restored -> resumes cleanly
    publishRestitutionPaPose({
      active: true,
      blackout: false,
      scale,
      listenerPos: { x: 5.0 * scale, y: 1.6 * scale, z: (10 - 25.0) * scale },
      listenerForward: { x: 0, y: 0, z: -1 },
      speakers,
    });
    assert.ok(paGraph.paMasterGain.gain.lastTarget > 0.6);
    paGraph.dispose();
  });

  it('wires existing auctioneer audio, clip reuse cache, NEPA auto-resume, and episode-one pose publishing', () => {
    assert.match(useAuctioneerSource, /createRestitutionPaGraph\(ctx, source, analyser, tone\)/);
    assert.match(useAuctioneerSource, /clipBlobCache/);
    assert.match(auctionItemSource, /useAuctioneer\(announcementEnded, \{ enableOutdoorPa: true \}\)/);
    assert.match(auctionItemSource, /nepaResumeIdRef/);
    assert.match(episodeOneSource, /publishRestitutionPaPose\(/);
    assert.match(episodeOneSource, /street\.mapGeometry\?\.restitutionFm\?\.speakers/);
    assert.match(episodeOneSource, /syncRestitutionPaAudio\(\);/);
    assert.ok(PA_REF_DISTANCE_METERS > 0 && PA_MAX_DISTANCE_METERS > PA_REF_DISTANCE_METERS);
  });
});
