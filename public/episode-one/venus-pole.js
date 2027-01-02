// Venus's pole routine, after a dancer's: she catches the pole in a long line, one arm overhead and one leg swept out;
// climbs by drawing her knees up, clasping, and standing tall on the clasp; sits and opens an arm when she
// stops; and comes down turning round the pole, stepping out into the line she began with.
//
// Everything here is numbers, free of any skeleton; venus-climb.js puts her on them. Places are street metres round
// the pole: an angle (0 on the far side of it from her, a quarter turn to her left, a half turn nearest her), a
// distance from its middle, and a height above where her soles would be.
export const PULL = .58; // How far one pull takes her.
export const ENTRANCE = .6; // Seconds her opening line takes before she climbs; street-player.js waits for it.
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const smooth = (n, a = 0, b = 1) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };
const frac = n => n - Math.floor(n), PI = Math.PI;

// How far something on the pole is from its middle height as she climbs past: it keeps still, then moves up one pull.
const hold = (p, from, to) => PULL * (smooth(p, from, to) - p);
const FEET = [0, .40], RIGHT = [.46, .70], LEFT = [.72, .96], RISE = [.16, .92];
// Whether her feet and hands are on the pole at each moment of a pull (0 while they hold, 1 midway to a new place).
export const pull = phase => {
  const p = frac(phase), loose = ([a, b]) => Math.sin(PI * clamp((p - a) / (b - a)));
  return { body: hold(p, ...RISE), feet: hold(p, ...FEET), hands: [hold(p, ...LEFT), hold(p, ...RIGHT)], loose: { feet: loose(FEET), hands: [loose(LEFT), loose(RIGHT)] } };
};

// A whole figure: hips, how she is turned and bent (radians), then left and right hand and foot.
const figure = (hip, turn, hands, feet) => [...hip, ...turn, ...hands.flat(), ...feet.flat()];
export const HIP = 0, TURN = 3, HANDS = 10, FOOT = 18, HAND_SIZE = 4, FOOT_SIZE = 8;
// hip: angle, distance, height.  turn: yaw, lean, roll, bend of her spine, then her head's nod, turn and tilt.
// hand: angle, distance, height, and 1 when it is off the pole.  foot: angle, distance, height, toes down, toes turned out, knee x, y, z.

// The line she starts in. `t` is how far her leg has swept round, and `time` keeps it alive.
export function opening(radius, t, time) {
  const swept = smooth(t), sway = Math.sin(time * 1.7) * swept;
  return figure([PI - .58 - sway * .04, radius + .26, 1.53], [.05, .04 - .05 * swept, .05 + .05 * swept + sway * .02, -.05, -.10, .34 * swept, .10],
    [[1.9, radius + .05, 1.86, 0], [-1.9, radius + .065, 2.70, 0]],
    [[1.15 + 1.0 * swept + sway * .04, radius + .75 + .62 * swept, .72 + .04 * sway + .12 * Math.sin(PI * swept), .95, 1.35, .7, .6, .35],
      [-2.3, radius + .17, .385, 0, -.4, -.3, 0, 1]]);
}
// Climbing: knees to her chest, then tall. Each pull she opens a little to the other side.
export function climbing(radius, phase) {
  const at = pull(phase), tuck = clamp((at.feet - at.body) / (PULL * .8)), side = Math.sin(phase * PI), far = at.loose.feet * .05;
  return figure([PI + side * .10, radius + .25 + .15 * tuck, 1.36 + at.body], [side * .16, .09, side * -.05, -.07 + .16 * tuck, -.24, side * .22, side * .08],
    [0, 1].map(i => [(i ? -1 : 1) * 1.95, radius + .05 + i * .015 + .05 * at.loose.hands[i], (i ? 2.47 : 2.36) + at.hands[i], at.loose.hands[i] * .35]),
    [0, 1].map(i => [(i ? -1 : 1) * (.85 + .2 * at.loose.feet), radius + (i ? .18 : .16) + far, .48 + at.feet + (i ? .06 : 0), .6, (i ? -1 : 1) * .55, (i ? -1 : 1) * .35, .35, .75]));
}
// Resting partway up: thighs round the pole, leaning away from it, one arm open.
export function sitting(radius, time) {
  const breath = Math.sin(time * 1.5);
  return figure([PI - .12, radius + .28, 1.30], [.14, -.20 - .02 * breath, -.06, -.08, -.10, .38, .12],
    [[2.05 + .05 * breath, radius + 1.0, 2.2 + .03 * breath, 1], [-1.95, radius + .065, 2.34, 0]],
    [[.85, radius + .16, .58, .65, .55, .6, .3, .65], [-.85, radius + .18, .50, .65, -.55, -.6, .3, .65]]);
}
// Sliding down: long, one arm high, head back.
export function sliding(radius, time) {
  const breath = Math.sin(time * 2.1);
  return figure([PI - .2, radius + .26, 1.38], [.10, -.14, -.04, -.10, -.22, .30 + .04 * breath, .14],
    [[1.95, radius + .05, 1.84, 0], [-1.95, radius + .065, 2.42, 0]],
    [[.85, radius + .16, .50, .7, .55, .6, .2, .65], [-.85, radius + .18, .58, .7, -.55, -.6, .3, .65]]);
}

// How much further she turns on the way down, so that her feet meet the ground facing the pole again.
export const TWIST = 2.1; // Radians for each metre.
export function spinLeft(spin, height) {
  const whole = Math.round((spin + height * TWIST) / (2 * PI)) * 2 * PI;
  return Math.max(0, whole - spin);
}

// Carries the routine from one move to the next.
export function createPoleRoutine() {
  let time = 0, spin = 0, last = null, opened = 1, sat = 0, slid = 0;
  const reset = () => { time = spin = sat = slid = 0; opened = 1; last = null; };
  return {
    reset,
    get spin() { return spin; },
    // `climbed` is how far she is from where she caught it, `height` how far from the ground.
    step(delta, { radius, climbed = 0, height = 1, reducedMotion = false }) {
      const moved = last === null ? 0 : climbed - last, speed = delta > 0 ? moved / delta : 0;
      last = climbed;
      time += delta;
      const ease = rate => 1 - Math.exp(-delta * rate), up = speed > .05, down = speed < -.05;
      // Off the ground she leaves her opening line for good, until she nears the ground again.
      const landing = down ? 1 - smooth(height, .25, .95) : 0, begun = Math.abs(climbed) > .02 || up || down;
      opened += ((begun ? landing : 1) - opened) * (begun ? ease(landing ? 9 : 7.5) : ease(6));
      slid += ((down ? 1 : 0) - slid) * ease(8);
      sat += ((up || down ? 0 : 1) - sat) * ease(up || down ? 6.5 : 3.2);
      if (down && !reducedMotion) spin += spinLeft(spin, height + -moved) * Math.min(1, -moved / Math.max(.02, height - moved));
      else if (up && !reducedMotion) { const home = Math.round(spin / (2 * PI)) * 2 * PI; spin += (home - spin) * ease(4); }
      const enter = reducedMotion ? 1 : clamp(time / ENTRANCE);
      const moves = [[climbing(radius, climbed / PULL), 1], [sitting(radius, reducedMotion ? 0 : time), sat], [sliding(radius, reducedMotion ? 0 : time), slid], [opening(radius, enter, reducedMotion ? 0 : time), opened]];
      const pose = moves[0][0];
      for (const [next, share] of moves.slice(1)) for (let i = 0; i < pose.length; i++) pose[i] += (next[i] - pose[i]) * smooth(share);
      // She swings in from one side as she catches it.
      return { pose, spin: spin - .75 * (1 - smooth(enter)) * smooth(opened) };
    },
  };
}
