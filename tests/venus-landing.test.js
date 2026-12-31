import test from 'node:test';
import assert from 'node:assert/strict';
import { createLandingResponse, placeLandingFoot } from '../public/episode-one/venus-landing.js';

function play(options) {
  const landing = createLandingResponse();
  const duration = landing.land(options);
  const frames = [];
  for (let t = 0; t < 2.5; t += 1 / 60) frames.push(landing.step(1 / 60));
  const peak = key => frames.reduce((best, f) => Math.abs(f[key]) > Math.abs(best) ? f[key] : best, 0);
  return { duration, frames, deepest: Math.max(...frames.map(f => f.hip)), peak };
}

test('harder landings sink deeper and take longer to recover', () => {
  const [step, hop, double, drop] = [2, 4.6, 9.3, 14].map(impact => play({ impact }));
  assert.ok(step.deepest < .06, 'stepping down barely dips');
  assert.ok(hop.deepest > step.deepest * 2 && double.deepest > hop.deepest * 2);
  assert.ok(drop.deepest <= .46, 'her hips never reach the ground');
  assert.ok(double.duration > hop.duration);
});

test('she rebounds slightly, then settles completely', () => {
  const { frames } = play({ impact: 9.3 });
  assert.ok(Math.min(...frames.map(f => f.hip)) < 0);
  for (const key of ['hip', 'lean', 'roll', 'arms']) assert.ok(Math.abs(frames.at(-1)[key]) < .01, key);
});

test('her travel tips her the way she was going, and a missing foothold makes her teeter', () => {
  assert.ok(play({ impact: 4.6, forward: 4 }).peak('lean') > play({ impact: 4.6 }).peak('lean'));
  assert.ok(play({ impact: 4.6, sideways: 4 }).peak('roll') > .05);
  assert.ok(play({ impact: 4.6, sideways: -4 }).peak('roll') < -.05);
  assert.equal(play({ impact: 4.6 }).peak('roll'), 0);
  assert.ok(Math.abs(play({ impact: 4.6, edge: 1 }).peak('roll')) > .03);
  assert.equal(play({ impact: 4.6, edge: 1, reducedMotion: true }).peak('roll'), 0);
});

test('the response does not depend on the frame rate', () => {
  const at = fps => {
    const landing = createLandingResponse();
    landing.land({ impact: 8, forward: 3 });
    let body;
    for (let i = 0; i < fps / 5; i++) body = landing.step(1 / fps);
    return body.hip;
  };
  assert.ok(Math.abs(at(30) - at(120)) < .005);
});

test('feet stay on the surface: drawn in at an edge, raised on a step', () => {
  const place = floorAt => placeLandingFoot({ foot: { x: 0, z: 0 }, offsetX: .1, offsetZ: .4, floorAt, leg: 1 });
  assert.deepEqual(place(() => 0), { x: .1, y: 0, z: .4, missed: false });
  assert.deepEqual(place((x, z) => z > .3 ? -Infinity : 0), { x: .05, y: 0, z: .2, missed: true });
  assert.deepEqual(place(() => -Infinity), { x: 0, y: 0, z: 0, missed: true });
  assert.equal(place((x, z) => z > .3 ? .15 : 0).y, .15);
});
