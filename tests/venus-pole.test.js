const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const load = () => import('../public/episode-one/venus-pole.js');
const near = (a, b, by, what) => a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < by, `${what} ${i}: ${n} and ${b[i]}`));
const radius = .145;
// Plays [seconds, speed] stretches from a height off the ground, sixty times a second.
function play(routine, stretches, from = 0, reducedMotion = false) {
  const frames = [];
  let height = from;
  for (const [seconds, speed] of stretches) for (let i = 0; i < Math.round(seconds * 60); i++) {
    height = Math.max(0, height + speed / 60);
    frames.push({ height, ...routine.step(1 / 60, { radius, climbed: height - from, height, reducedMotion }) });
  }
  return frames;
}

test('every climb starts in her opening line, one arm overhead and one leg swept out', async () => {
  const { createPoleRoutine, opening, ENTRANCE, HANDS, HAND_SIZE, FOOT, HIP } = await load();
  const routine = createPoleRoutine(), line = opening(radius, 1, 0);
  assert.ok(line[HANDS + HAND_SIZE + 2] > line[HANDS + 2] + .6, 'right hand high, left low');
  assert.ok(line[FOOT + 1] > 1, 'left foot far from the pole');
  for (let climb = 0; climb < 2; climb++) {
    routine.reset();
    const last = play(routine, [[ENTRANCE + .1, 0]], climb).at(-1);
    near(last.pose, line, .12, 'opening');
    assert.ok(Math.abs(last.spin) < .02);
    assert.ok(last.pose[HIP + 2] > 1.4);
    play(routine, [[1, 1]], climb);
  }
  const street = fs.readFileSync('public/episode-one/street-player.js', 'utf8');
  assert.equal(Number(street.match(/POLE_ENTRANCE = ([.\d]+)/)[1]), ENTRANCE, 'she waits exactly that long before climbing');
});

test('what grips the pole stays put while she climbs past it', async () => {
  const { pull, PULL } = await load();
  const still = (pick, from, to) => assert.ok(Math.abs((pick(pull(from)) + from * PULL) - (pick(pull(to)) + to * PULL)) < 1e-9);
  still(p => p.feet, .42, .98);
  still(p => p.hands[0], .02, .70);
  still(p => p.hands[1], .72, .98);
  for (let p = 0; p < 1; p += .01) {
    const { loose } = pull(p);
    assert.ok([loose.feet, ...loose.hands].filter(n => n > .01).length <= 1, 'only one grip moves at a time');
    near([pull(p).feet, pull(p).body, ...pull(p).hands], [pull(p + .001).feet, pull(p + .001).body, ...pull(p + .001).hands], .02, 'seam');
  }
});

test('the routine flows without a jump, and she lands facing the pole in her opening line', async () => {
  const { createPoleRoutine, opening } = await load();
  const frames = play(createPoleRoutine(), [[.7, 0], [2.4, 1.1], [1, 0], [.3, -1.7], [.4, 0], [2, -1.7]]);
  for (let i = 1; i < frames.length; i++) {
    near(frames[i].pose, frames[i - 1].pose, .17, `frame ${i}`);
    assert.ok(Math.abs(frames[i].spin - frames[i - 1].spin) < .16, `spin at ${i}`);
  }
  const landed = frames.find((f, i) => i > 60 && f.height === 0), turns = landed.spin / (2 * Math.PI);
  assert.ok(Math.abs(turns - Math.round(turns)) < .02 && turns > .5, `${turns} turns`);
  near(landed.pose, opening(radius, 1, 0), .45, 'landing');
});

test('with reduced motion she neither swings in nor spins', async () => {
  const { createPoleRoutine } = await load();
  for (const { spin } of play(createPoleRoutine(), [[.3, 0], [2, 1.1], [2, -1.7]], 0, true)) assert.equal(Math.abs(spin), 0);
});
