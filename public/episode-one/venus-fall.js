// Venus losing her footing: tripping, slipping, turning an ankle, toppling off an edge or being
// thrown from a roof, then lying there a moment and getting up. Traced from people doing the same in
// Carnegie Mellon's motion capture library (90_16 to 90_18, 140_01 to 140_09). Each fall is a few key poses with her hands and feet placed on real ground, laid
// over whatever she was doing and taken off again. The street player decides when she falls.
//
// Lengths are in leg lengths and angles in radians, in her own frame: x is her left, y is up,
// z is ahead. Poses are written for a fall onto her right side and mirrored for her left.
// hip: middle of her pelvis. turn: pitch, yaw, roll. spine: pitch and roll shared along her back.
// loose: how far her head and feet go with her body instead of the ground, as she rolls.
// head: pitch and yaw against the world. hands, feet: wrists and ankles, [left, right].
const FADE = .32; // How long she takes to come out of it into her own stance, as she finishes standing.
const PALM = .11; // How high her wrist is with her palm flat on the ground, nails and all.
const CATCH = .1; // Seconds from her stride into a fall that starts on the ground.

export const FALLS = {
  forward: [
    { at: 0, hip: [0, .98, .02], turn: [.5, 0, -.05], spine: [.1, 0], head: [-.1, 0], hands: [[.3, .75, .85], [-.32, .6, .9]], feet: [[.12, .28, -.42], [-.12, .22, -.12]], sole: [.9, .5], knees: [[.1, 0, 1], [-.1, 0, 1]] },
    { at: .13, hip: [0, .48, .02], turn: [1.12, 0, -.08], spine: [.12, 0], head: [.2, 0], hands: [[.26, .07, .78], [-.3, .07, .72]], feet: [[.16, .16, -.6], [-.14, .16, -.56]], sole: [2.3, 2.3], knees: [[.15, -.5, 1], [-.1, -.5, 1]] },
    { at: .32, hip: [-.03, .34, .0], turn: [.98, .2, -.4], spine: [.16, .05], head: [.62, .1], hands: [[.2, .07, .7], [-.34, .07, .55]], feet: [[.42, .14, -.42], [.3, .13, -.62]], sole: [2.6, 2.6], knees: [[.4, -.2, 1], [-.3, -.5, 1]] },
    { at: .6, hip: [-.03, .29, .0], turn: [.88, .24, -.42], spine: [.14, .04], head: [.7, .12], hands: [[.2, .07, .68], [-.33, .07, .52]], feet: [[.42, .14, -.42], [.3, .13, -.62]], sole: [2.6, 2.6], knees: [[.4, -.2, 1], [-.3, -.5, 1]] },
  ],
  backward: [
    { at: 0, hip: [0, .9, -.08], turn: [-.38, 0, .04], spine: [.16, 0], head: [.12, 0], hands: [[.62, 1.25, -.2], [-.6, 1.1, .05]], feet: [[.14, .26, .4], [-.14, .3, .22]], sole: [-.3, -.1], knees: [[.1, .4, 1], [-.1, .4, 1]] },
    { at: .15, hip: [0, .18, -.12], turn: [-.46, 0, 0], spine: [.1, 0], head: [.1, 0], hands: [[.3, .08, -.58], [-.32, .08, -.54]], feet: [[.18, .3, .72], [-.16, .36, .66]], sole: [-.5, -.4], knees: [[.15, 1, .4], [-.15, 1, .4]] },
    { at: .34, hip: [0, .15, -.12], turn: [-.5, .04, -.04], spine: [.2, 0], head: [.25, 0], hands: [[.3, .08, -.58], [-.32, .08, -.54]], feet: [[.2, .29, .62], [-.16, .3, .84]], sole: [-.1, -.25], knees: [[.2, 1, .3], [-.2, 1, .2]] },
    { at: .62, hip: [0, .16, -.12], turn: [-.3, .04, -.06], spine: [.26, 0], head: [.4, .1], hands: [[.3, .08, -.54], [-.32, .08, -.5]], feet: [[.2, .28, .56], [-.16, .3, .84]], sole: [0, -.25], knees: [[.2, 1, .3], [-.2, 1, .2]] },
  ],
  sideways: [
    { at: 0, hip: [-.06, .95, 0], turn: [.1, 0, .5], spine: [.08, -.1], head: [0, 0], hands: [[.7, 1.35, .15], [-.75, .75, .25]], feet: [[.36, .36, -.05], [.1, .24, .08]], sole: [.2, .1], knees: [[.2, 0, 1], [-.1, 0, 1]] },
    { at: .14, hip: [-.1, .32, .0], turn: [.25, 0, .72], spine: [.12, -.1], head: [.2, 0], hands: [[.25, .5, .5], [-.72, .07, .3]], feet: [[.5, .3, -.05], [.36, .28, -.2]], sole: [.6, 1.5], knees: [[.3, .3, 1], [-.2, 0, 1]] },
    { at: .34, hip: [-.08, .28, .0], turn: [.78, .2, 0], spine: [.14, 0], head: [.6, .1], hands: [[.14, .07, .62], [-.44, .07, .44]], feet: [[.44, .14, -.36], [.32, .13, -.54]], sole: [2.5, 2.5], knees: [[.4, -.1, 1], [-.3, -.4, 1]] },
    { at: .62, hip: [-.05, .29, .0], turn: [.84, .24, -.44], spine: [.14, .04], head: [.68, .12], hands: [[.19, .07, .66], [-.35, .07, .52]], feet: [[.42, .14, -.42], [.3, .13, -.62]], sole: [2.6, 2.6], knees: [[.4, -.2, 1], [-.3, -.5, 1]] },
  ],
};
// Running, a toe catches: one wild step to save it, then knees, palms and chest, with her heels kicking up behind.
FALLS.trip = [
  { at: 0, hip: [0, 1, .02], turn: [.28, 0, -.03], spine: [.06, 0], head: [.1, 0], hands: [[.36, .95, .4], [-.4, .9, .1]], feet: [[.12, .28, .15], [-.12, .32, -.45]], sole: [0, .9], knees: [[.1, 0, 1], [-.1, 0, 1]] },
  { at: .17, hip: [0, .86, .08], turn: [.72, 0, -.06], spine: [.1, 0], head: [-.05, 0], hands: [[.38, .95, .8], [-.42, .8, .8]], feet: [[.13, .28, .2], [-.13, .36, -.55]], sole: [.1, 1.3], knees: [[.1, .2, 1], [-.1, -.2, 1]] },
  { at: .34, hip: [0, .52, .08], turn: [1.08, 0, -.05], spine: [.06, 0], head: [0, 0], hands: [[.3, .16, .88], [-.34, .1, .86]], feet: [[.14, .24, -.5], [-.14, .2, -.62]], sole: [1.9, 2.2], knees: [[.15, -.4, 1], [-.1, -.5, 1]] },
  { at: .48, hip: [0, .25, .03], turn: [1.38, 0, -.03], spine: [-.03, 0], head: [.35, .1], hands: [[.38, .07, .76], [-.4, .07, .74]], feet: [[.16, .52, -.72], [-.18, .44, -.78]], sole: [2.5, 2.4], knees: [[.2, -1, .3], [-.2, -1, .3]] },
  { at: .7, hip: [0, .2, 0], turn: [1.45, 0, 0], spine: [-.02, 0], head: [.75, .25], hands: [[.38, .07, .7], [-.42, .07, .66]], feet: [[.18, .2, -.9], [-.2, .16, -.92]], sole: [2.5, 2.5], knees: [[.3, -1, .2], [-.3, -1, .2]] },
];
// Her heel skates away: both legs fly up, she sits down hard and is rocked onto her back.
FALLS.slip = [
  { at: 0, hip: [0, 1, 0], turn: [-.05, 0, .04], spine: [.02, 0], head: [.05, 0], hands: [[.5, 1, .1], [-.48, 1.05, .1]], feet: [[.11, .28, .35], [-.12, .28, -.15]], sole: [-.1, .2], knees: [[.1, .2, 1], [-.1, .2, 1]] },
  { at: .15, hip: [0, .92, -.04], turn: [-.42, 0, .05], spine: [.08, 0], head: [.1, 0], hands: [[.66, 1.5, .1], [-.66, 1.3, -.05]], feet: [[.12, .42, .7], [-.13, .28, .25]], sole: [-.5, -.2], knees: [[.1, .6, 1], [-.1, .5, 1]] },
  { at: .3, hip: [0, .54, -.06], turn: [-.72, 0, .02], spine: [.12, 0], head: [-.05, 0], hands: [[.62, .9, -.4], [-.6, .7, -.45]], feet: [[.13, .85, .8], [-.15, .58, .8]], sole: [-.9, -.6], knees: [[.1, 1, .5], [-.1, 1, .5]] },
  { at: .41, hip: [0, .19, -.08], turn: [-.78, 0, 0], spine: [.14, 0], head: [.1, 0], hands: [[.4, .08, -.56], [-.42, .08, -.52]], feet: [[.14, .92, .66], [-.16, .72, .78]], sole: [-1, -.8], knees: [[.12, 1, .3], [-.12, 1, .3]] },
  { at: .58, hip: [0, .19, -.08], turn: [-1.1, 0, 0], spine: [.12, 0], head: [-.3, 0], hands: [[.52, .08, -.52], [-.54, .08, -.46]], feet: [[.16, .96, .5], [-.18, .8, .64]], sole: [-1, -.8], knees: [[.15, .8, .6], [-.15, .9, .5]] },
  { at: .86, hip: [0, .17, -.1], turn: [-.72, 0, -.03], spine: [.2, 0], head: [.15, .1], hands: [[.4, .08, -.56], [-.42, .08, -.52]], feet: [[.18, .28, .66], [-.18, .29, .84]], sole: [-.1, -.25], knees: [[.2, 1, .3], [-.2, 1, .2]] },
];
// An ankle turns as she steps down: she drops onto one knee and one palm, and no further.
FALLS.stumble = [
  { at: 0, hip: [0, 1.06, .02], turn: [.2, 0, -.02], spine: [.04, 0], head: [.15, 0], hands: [[.42, .98, .25], [-.42, .95, .05]], feet: [[.12, .28, .1], [-.12, .36, -.4]], sole: [0, .8], knees: [[.1, 0, 1], [-.1, 0, 1]] },
  { at: .16, hip: [0, .96, .08], turn: [.5, 0, -.05], spine: [.1, 0], head: [.25, 0], hands: [[.58, 1.05, .45], [-.62, 1, .3]], feet: [[.12, .32, -.34], [-.13, .28, .48]], sole: [.7, 0], knees: [[.1, 0, 1], [-.1, .2, 1]] },
  { at: .36, hip: [0, 1, .06], turn: [.36, 0, .04], spine: [.08, 0], head: [.25, 0], hands: [[.6, 1.1, .2], [-.56, 1.05, .25]], feet: [[.13, .28, .4], [-.12, .32, -.25]], sole: [0, .6], knees: [[.1, .1, 1], [-.1, 0, 1]] },
  { at: .62, hip: [.01, 1.12, .03], turn: [.12, 0, 0], spine: [.06, 0], head: [.1, 0], hands: [[.4, .98, .14], [-.42, .97, .1]], feet: [[.13, .28, .1], [-.13, .28, -.04]], sole: [0, .06], knees: [[.1, 0, 1], [-.1, 0, 1]] },
];
// Lying across the way she is travelling and turned over by it, limbs held in. `over` is how far she has rolled.
function rolled(at, over, hip) {
  const lie = 1.5, c = Math.cos(lie), s = Math.sin(lie), C = Math.cos(over), S = Math.sin(over);
  const turn = ([x, y, z]) => { const u = x * c - y * s, v = x * s + y * c; return [u, v * C - z * S, v * S + z * C]; };
  const put = point => turn(point).map((n, i) => n + [0, hip, 0][i]);
  return {
    at, hip: [0, hip, 0], turn: [over, 0, lie], spine: [.05, 0], head: [0, 0], loose: 1, sole: [1, 1],
    hands: [put([.16, .62, .3]), put([-.16, .66, .3])].map(([x, y, z]) => [x, Math.max(.2, y), z]), feet: [put([.11, -.86, -.16]), put([-.11, -.9, -.04])],
    knees: [turn([.1, 0, 1]), turn([-.1, 0, 1])],
  };
}
// Thrown from a speeding roof: onto her side, once right over, and a skid to a stop.
FALLS.thrown = [
  { at: 0, hip: [-.03, .85, 0], turn: [.35, 0, .5], spine: [.08, -.05], head: [.1, 0], hands: [[.5, 1.1, .5], [-.6, .6, .6]], feet: [[.3, .34, -.3], [.1, .28, -.1]], sole: [.7, .4], knees: [[.2, 0, 1], [-.1, 0, 1]] },
  { at: .12, hip: [-.03, .4, 0], turn: [.4, 0, 1.05], spine: [.1, -.05], head: [.1, 0], hands: [[-.3, .3, .5], [-.72, .22, .4]], feet: [[.68, .3, -.25], [.56, .24, -.1]], sole: [1, .9], knees: [[.3, 0, 1], [0, 0, 1]], loose: .5 },
  rolled(.24, .75, .26), rolled(.33, 1.57, .22), rolled(.42, 2.36, .26), rolled(.51, 3.14, .28), rolled(.6, 3.93, .3),
  rolled(.7, 4.71, .29), rolled(.82, 5.5, .3), rolled(.98, 6.1, .27), rolled(1.2, 6.45, .27),
];
// Pushed from behind she is already headlong as she meets the ground, and goes on down as in any fall forward.
FALLS.pushed = [
  { at: 0, hip: [0, .78, .02], turn: [.98, 0, -.06], spine: [.04, 0], head: [-.2, 0], hands: [[.28, .36, .95], [-.3, .28, .98]], feet: [[.14, .34, -.62], [-.12, .3, -.44]], sole: [1.5, 1.2], knees: [[.1, -.2, 1], [-.1, -.2, 1]] },
  { ...FALLS.trip[3], at: .13 }, { ...FALLS.trip[4], at: .38 },
];
// She comes to her feet over where she stood, so as she goes down her body ends up behind that spot
// instead of sliding back to it as she rises.
const set = (key, by) => {
  const move = ([x, y, z]) => [x, y, z + by];
  return { ...key, hip: move(key.hip), hands: key.hands.map(move), feet: key.feet.map(move) };
};
const settle = (kind, by) => { FALLS[kind] = FALLS[kind].map((key, i) => (by[i] ? set(key, by[i]) : key)); };
settle('forward', [0, -.1, -.2, -.2]);
settle('sideways', [0, -.1, -.2, -.2]);
settle('backward', [0, -.3, -.45, -.45]);
settle('slip', [0, -.1, -.3, -.45, -.45, -.45]);
settle('thrown', [0, 0, 0, 0, 0, 0, -.05, -.1, -.15, -.2, -.2]);
const later = (keys, by, over = 0) => keys.map(key => ({ ...key, at: key.at + by, turn: [key.turn[0] + over, key.turn[1], key.turn[2]] }));
// A shoe or palm on the ground stays exactly where it is from key to key until she lifts it.
const FRONT_FOOT = [.13, .28, -.05], BACK_FOOT = [-.12, .31, -.88];
// Up from one knee: she leans over her front foot, pushes, and brings the other up beside it.
const RISE = [
  { at: 0, hip: [0, .49, -.38], turn: [.54, 0, -.05], spine: [.12, 0], head: [.15, 0], hands: [[.2, .6, .34], [-.25, .07, .2]], feet: [FRONT_FOOT, BACK_FOOT], sole: [0, 1.2], knees: [[.2, .5, 1], [-.1, -.6, 1]] },
  { at: .32, hip: [.02, .6, -.28], turn: [.7, 0, -.02], spine: [.12, 0], head: [.12, 0], hands: [[.21, .68, .32], [-.3, .42, .2]], feet: [FRONT_FOOT, BACK_FOOT], sole: [0, 1.2], knees: [[.2, .4, 1], [-.1, -.3, 1]] },
  { at: .62, hip: [.03, .9, -.13], turn: [.44, 0, 0], spine: [.1, 0], head: [.08, 0], hands: [[.25, .84, .22], [-.35, .78, .16]], feet: [FRONT_FOOT, [-.12, .36, -.74]], sole: [0, 1.15], knees: [[.15, .2, 1], [-.1, 0, 1]] },
  { at: .95, hip: [.01, 1.12, -.04], turn: [.14, 0, 0], spine: [.05, 0], head: [.03, 0], hands: [[.32, 1, .06], [-.36, 1, .04]], feet: [FRONT_FOOT, [-.1, .28, -.09]], sole: [0, 0], knees: [[.1, 0, 1], [-.1, 0, 1]] },
  { at: 1.2, hip: [0, 1.18, -.01], turn: [.02, 0, 0], spine: [.02, 0], head: [0, 0], hands: [[.34, 1.1, .02], [-.36, 1.1, 0]], feet: [FRONT_FOOT, [-.1, .28, -.09]], sole: [0, 0], knees: [[.1, 0, 1], [-.1, 0, 1]] },
];
// One foot comes forward from under her, out past her hip: there is no room for it to go straight through.
const through = (at, hands) => ({ at, swing: true, hip: [-.05, .52, -.34], turn: [.8, 0, -.18], spine: [.08, 0], head: [.25, 0], hands,
  feet: [[.4, .36, -.46], BACK_FOOT], sole: [.9, 1.2], knees: [[1, .25, .7], [-.1, -.6, 1]] });
// How she gets up depends on how she is lying. On her side: over onto her hands and knees, then up from one.
const SIDE = [
  { at: 1, hip: [-.01, .42, -.28], turn: [1.02, .04, -.08], spine: [.08, 0], head: [.25, .03], hands: [[.2, .07, .48], [-.33, .07, .32]], feet: [[.3, .15, -.72], BACK_FOOT], sole: [2.2, 1.2], knees: [[.3, -.5, 1], [-.1, -.6, 1]] },
  through(1.26, [[.2, .14, .42], [-.33, .07, .32]]),
  ...later(RISE, 1.52),
];
// Face down: palms under her, her chest first, then her hips back over her knees.
const FRONT = [
  { at: .98, hip: [0, .2, 0], turn: [1.4, 0, 0], spine: [-.06, 0], head: [.5, .1], hands: [[.38, .07, .7], [-.42, .07, .66]], feet: [[.18, .15, -.9], [-.2, .15, -.92]], sole: [2.5, 2.5], knees: [[.3, -1, .2], [-.3, -1, .2]] },
  { at: 1.36, hip: [0, .43, -.2], turn: [1.24, 0, 0], spine: [-.02, 0], head: [.35, 0], hands: [[.38, .07, .7], [-.42, .07, .66]], feet: [[.18, .15, -.9], [-.15, .2, -.9]], sole: [2.4, 1.7], knees: [[.2, -.8, 1], [-.2, -.8, 1]] },
  through(1.64, [[.34, .14, .6], [-.4, .07, .6]]),
  ...later(RISE, 1.9),
];
// On her back: she sits up, draws her heels in one after the other, and pushes off the hands behind her.
const BACK_HANDS = [[.4, .08, -1.01], [-.42, .08, -.97]], LEFT_HEEL = [.14, .28, -.03], RIGHT_HEEL = [-.14, .28, -.09];
const BACK = [
  { at: 1.16, hip: [0, .17, -.55], turn: [-.4, 0, -.04], spine: [.24, 0], head: [.3, .1], hands: BACK_HANDS, feet: [[.18, .28, .21], RIGHT_HEEL], sole: [-.1, 0], knees: [[.2, 1, .3], [-.25, 1, .2]] },
  { at: 1.5, hip: [0, .22, -.5], turn: [-.02, 0, -.08], spine: [.24, 0], head: [.25, 0], hands: [[.3, .55, -.15], BACK_HANDS[1]], feet: [LEFT_HEEL, RIGHT_HEEL], sole: [0, 0], knees: [[.3, 1, .5], [-.35, 1, .4]] },
  { at: 1.86, hip: [.01, .46, -.29], turn: [.72, 0, -.05], spine: [.16, 0], head: [.18, 0], hands: [[.26, .6, .24], [-.42, .34, -.3]], feet: [LEFT_HEEL, RIGHT_HEEL], sole: [0, 0], knees: [[.3, .5, 1], [-.35, .5, 1]] },
  { at: 2.2, hip: [.01, .84, -.14], turn: [.52, 0, -.01], spine: [.12, 0], head: [.1, 0], hands: [[.28, .76, .2], [-.37, .72, .1]], feet: [LEFT_HEEL, RIGHT_HEEL], sole: [0, 0], knees: [[.2, .2, 1], [-.22, .2, 1]] },
  { ...RISE[4], at: 2.66, feet: [LEFT_HEEL, RIGHT_HEEL] },
];
// A turned ankle already has her on that knee.
FALLS.misstep = [
  { at: 0, hip: [-.03, .97, 0], turn: [.12, 0, -.12], spine: [.04, .03], head: [.15, 0], hands: [[.5, 1.05, .15], [-.5, .9, .2]], feet: [[.13, .28, .04], [-.12, .28, -.05]], sole: [0, .25], knees: [[.1, 0, 1], [-.1, 0, 1]] },
  { at: .15, hip: [-.06, .72, -.15], turn: [.34, 0, -.26], spine: [.08, .06], head: [.25, 0], hands: [[.6, 1.05, .1], [-.5, .45, .2]], feet: [[.13, .28, -.03], [-.14, .32, -.58]], sole: [0, .9], knees: [[.25, .3, 1], [-.2, .1, 1]] },
  { at: .3, hip: [-.04, .44, -.37], turn: [.62, 0, -.16], spine: [.12, .02], head: [.4, 0], hands: [[.25, .62, .3], [-.28, .07, .2]], feet: [FRONT_FOOT, BACK_FOOT], sole: [0, 1.2], knees: [[.3, .5, 1], [-.15, -.6, 1]] },
  { at: .62, hip: [-.03, .46, -.37], turn: [.66, 0, -.1], spine: [.14, 0], head: [.6, -.2], hands: [[.2, .58, .33], [-.25, .07, .2]], feet: [FRONT_FOOT, BACK_FOOT], sole: [0, 1.2], knees: [[.25, .5, 1], [-.12, -.6, 1]] },
];
export const GET_UPS = {
  forward: SIDE, sideways: SIDE, pushed: FRONT, trip: FRONT, backward: BACK, slip: BACK,
  misstep: later(RISE, .8), thrown: later(SIDE, .6, 2 * Math.PI), stumble: [],
};

const flatten = key => [...key.hip, ...key.turn, ...key.spine, ...key.head, ...key.hands.flat(), ...key.feet.flat(), ...key.sole, ...key.knees.flat(), key.loose ?? 0];
const TRACKS = Object.fromEntries(Object.entries(FALLS).map(([kind, keys]) =>
  [kind, [...keys, ...GET_UPS[kind]].map(key => ({ at: key.at, up: GET_UPS[kind].includes(key), swing: key.swing, values: flatten(key) }))]));
const END = Object.fromEntries(Object.entries(TRACKS).map(([kind, keys]) => [kind, keys.at(-1).at]));

// How high her ankle must be for her shoe to clear the ground, by how far the foot is pitched.
const CLEAR = [[-.6, .32], [0, .27], [.6, .34], [1.2, .31], [1.8, .16], [2.5, .13]];
export function ankleClearance(sole) {
  let i = 1;
  while (i < CLEAR.length - 1 && sole > CLEAR[i][0]) i++;
  const [a, from] = CLEAR[i - 1], [b, to] = CLEAR[i];
  return from + (to - from) * Math.min(1, Math.max(0, (sole - a) / (b - a)));
}

// One smooth motion through the keys, never overshooting them: a hand on the ground stays on it.
export function fallPoseAt(kind, time, out = []) {
  const keys = TRACKS[kind] ?? TRACKS.forward;
  let i = 0;
  while (i < keys.length - 2 && time > keys[i + 1].at) i++;
  const a = keys[i], b = keys[i + 1], span = b.at - a.at, t = Math.min(1, Math.max(0, (time - a.at) / span));
  const slope = (k, n) => {
    if (k === 0) return (keys[1].values[n] - keys[0].values[n]) / (keys[1].at - keys[0].at);
    if (k === keys.length - 1) return 0;
    const back = (keys[k].values[n] - keys[k - 1].values[n]) / (keys[k].at - keys[k - 1].at);
    const on = (keys[k + 1].values[n] - keys[k].values[n]) / (keys[k + 1].at - keys[k].at);
    return back * on <= 0 ? 0 : 2 * back * on / (back + on);
  };
  for (let n = 0; n < a.values.length; n++) {
    const p = a.values[n], q = b.values[n], u = slope(i, n) * span, w = slope(i + 1, n) * span;
    out[n] = p + t * (u + t * (3 * (q - p) - 2 * u - w + t * (2 * (p - q) + u + w)));
  }
  // Getting up, a hand or foot that moves along the ground is picked up and put down.
  if (b.up) for (const n of a.swing || b.swing ? [10, 13] : [10, 13, 16, 19]) {
    const step = Math.hypot(b.values[n] - a.values[n], b.values[n + 2] - a.values[n + 2]);
    if (step > .1) out[n + 1] += Math.min(.1, step * .22) * Math.sin(Math.PI * t) ** 2;
  }
  return out;
}

export function createVenusFall(THREE, root, visual) {
  const bones = new Map();
  visual.traverse(node => { if (node.isBone) bones.set(node.name.toLowerCase().replace(/[^a-z0-9]/g, ''), node); });
  const get = name => bones.get(name);
  const hips = get('rootx'), spine = ['spine01x', 'spine02x', 'spine03x'].map(get), head = get('headx');
  const limbs = ['l', 'r'].map(s => ({
    thigh: get(`thighstretch${s}`), shin: get(`legstretch${s}`), foot: get(`foot${s}`), toe: get(`toes01${s}`),
    arm: get(`armstretch${s}`), forearm: get(`forearmstretch${s}`), hand: get(`hand${s}`), finger: get(`cmiddle1${s}`),
    index: get(`cindex1${s}`), pinky: get(`cpinky1${s}`),
  }));
  if (!hips || !head || spine.some(b => !b) || limbs.some(l => !l.thigh || !l.shin || !l.foot || !l.arm || !l.forearm || !l.hand)) return null;
  const moved = [hips, ...spine, head, ...limbs.flatMap(l => [l.thigh, l.shin, l.foot, l.arm, l.forearm, l.hand])];
  const saved = moved.map(() => new THREE.Quaternion()), savedHip = new THREE.Vector3(), wanted = moved.map(() => new THREE.Quaternion()), wantedHip = new THREE.Vector3();
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  let applied = false, weight = 0, state = null, time = 0, air = 0, kind = 'forward', mirror = 1, was = null;
  const pose = [];

  const at = bone => root.worldToLocal(bone.getWorldPosition(V()));
  const frame = () => root.getWorldQuaternion(Q());
  const refresh = bone => bone.updateWorldMatrix(false, true);
  // Turn a bone, in her own frame, by a rotation about her own axes.
  function rotate(bone, turn) {
    const base = frame(), parent = bone.parent.getWorldQuaternion(Q());
    const world = base.clone().multiply(turn).multiply(base.clone().invert());
    bone.quaternion.copy(parent.clone().invert().multiply(world).multiply(parent).multiply(bone.quaternion));
    refresh(bone);
  }
  const aim = (bone, from, to) => rotate(bone, Q().setFromUnitVectors(from.normalize(), to.normalize()));
  function reach(upper, lower, end, target, pole, hinge = 0) {
    const start = at(upper), a = start.distanceTo(at(lower)), b = at(lower).distanceTo(at(end));
    const line = target.clone().sub(start), far = Math.min((a + b) * .999, Math.max(Math.abs(a - b) * 1.01, line.length()));
    line.normalize();
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const along = (a * a - b * b + far * far) / (2 * far), out = Math.sqrt(Math.max(0, a * a - along * along));
    aim(upper, at(lower).sub(start), line.clone().multiplyScalar(along).addScaledVector(pole, out));
    if (hinge) {
      // Her thigh rolls with the way her knee bends, or the skin of her hip wrings. Nearly straight, a knee says little about which way that is.
      const axis = at(lower).sub(start).normalize(), flat = v => v.addScaledVector(axis, -v.dot(axis));
      const lies = flat(at(end).sub(at(lower))), wanted = flat(start.clone().addScaledVector(line, far).sub(at(lower)));
      const sure = Math.min(1, Math.max(0, Math.min(lies.length(), wanted.length()) / hinge - .06) / .2);
      if (sure) rotate(upper, Q().setFromAxisAngle(axis, sure * sure * (3 - 2 * sure) * Math.atan2(axis.dot(lies.clone().cross(wanted)), lies.dot(wanted))));
    }
    const joint = at(lower);
    aim(lower, at(end).sub(joint), start.addScaledVector(line, far).sub(joint));
  }

  function solve(leg) {
    const value = (i, side = false) => pose[i] * (side ? mirror : 1);
    const triple = i => V().set(value(i, true), value(i + 1), value(i + 2));
    // Mirrored, her left limbs take the right ones' places.
    const pick = (start, size, which) => start + size * (mirror < 0 ? 1 - which : which);
    const loose = pose[30];
    hips.position.copy(hips.parent.worldToLocal(root.localToWorld(triple(0).multiplyScalar(leg))));
    const turn = Q().setFromEuler(new THREE.Euler(value(3), value(4, true), value(5, true), 'YXZ'));
    hips.quaternion.copy(hips.parent.getWorldQuaternion(Q()).invert().multiply(frame()).multiply(turn).multiply(upright));
    refresh(hips);
    const bend = Q().setFromEuler(new THREE.Euler(value(6), 0, value(7, true)));
    for (const bone of spine) rotate(bone, turn.clone().multiply(bend).multiply(turn.clone().invert()));
    const faced = frame().invert().multiply(head.getWorldQuaternion(Q()));
    const look = Q().setFromEuler(new THREE.Euler(value(8), value(9, true), 0, 'YXZ')).multiply(headRest);
    rotate(head, faced.clone().slerp(look, .85 * (1 - loose)).multiply(faced.clone().invert()));
    limbs.forEach((l, i) => {
      const side = i ? -1 : 1;
      const wrist = triple(pick(10, 3, i));
      wrist.y = Math.max(wrist.y, PALM);
      wrist.multiplyScalar(leg);
      reach(l.arm, l.forearm, l.hand, wrist, V().set(side * (1 - loose), .15 + loose, -.55 * (1 - loose)));
      const planted = Math.min(1, Math.max(0, (.32 - wrist.y / leg) / .2)) * (1 - loose);
      if (planted && l.finger) {
        // Palm down and flat, fingers ahead.
        const palm = at(l.hand), along = at(l.finger).sub(palm).normalize();
        const want = V().set(side * .35, -.1, (kind === 'backward' || kind === 'slip') && time < 1.5 ? -.8 : 1).normalize();
        const before = l.hand.quaternion.clone();
        aim(l.hand, along, want);
        if (l.index && l.pinky) {
          const across = at(l.index).sub(at(l.pinky)).multiplyScalar(side), n = want.clone();
          const level = V().set(0, 1, 0).cross(n).normalize().multiplyScalar(-1);
          across.addScaledVector(n, -across.dot(n)).normalize();
          rotate(l.hand, Q().setFromAxisAngle(n, Math.atan2(n.dot(across.clone().cross(level)), across.dot(level))));
        }
        l.hand.quaternion.copy(before.slerp(l.hand.quaternion.clone(), planted));
        refresh(l.hand);
      }
      const ankle = triple(pick(16, 3, i));
      const clear = ankleClearance(value(pick(22, 1, i)));
      ankle.y = Math.max(ankle.y, clear + (.1 - clear) * loose);
      const swung = l.foot.quaternion.clone();
      reach(l.thigh, l.shin, l.foot, ankle.multiplyScalar(leg), triple(pick(24, 3, i)), leg);
      const sole = Q().setFromAxisAngle(V().set(1, 0, 0), value(pick(22, 1, i))).multiply(soles[i]);
      l.foot.quaternion.copy(l.foot.parent.getWorldQuaternion(Q()).invert().multiply(frame()).multiply(sole)).slerp(swung, loose);
      refresh(l.foot);
    });
  }
  // How she is built: level head, level hips and flat soles, whatever she is doing now.
  visual.updateWorldMatrix(true, true);
  const built = visual.getWorldQuaternion(Q()).invert();
  const restOf = bone => built.clone().multiply(bone.getWorldQuaternion(Q()));
  const upright = restOf(hips), headRest = restOf(head), soles = limbs.map(l => restOf(l.foot));

  function restore() {
    if (!applied) return;
    moved.forEach((bone, i) => bone.quaternion.copy(saved[i]));
    hips.position.copy(savedHip);
    applied = false;
  }
  return {
    get active() { return weight > .01; },
    get impact() { return state === 'down' ? time : null; },
    restore,
    reset() { restore(); weight = 0; state = was = null; },
    // `slip` and `fallen` come from the street player; either may be null.
    update(delta, { slip = null, fallen = null } = {}) {
      restore();
      const now = fallen ? 'down' : slip ? 'air' : null;
      if (now) {
        kind = (fallen ?? slip).kind;
        mirror = (fallen ?? slip).side === 'left' ? -1 : 1;
      }
      if (now === 'air') { air = state === 'air' ? air + delta : 0; time = 0; }
      if (now === 'down') time = fallen.time;
      else if (!now && state === 'down' || !now && was === 'down') time += delta;
      if (now) was = now;
      const target = now ? 1 : 0;
      weight = now === 'down' ? Math.min(1, weight + delta / CATCH) : target ? Math.min(1, weight + delta / .2) : Math.max(0, weight - delta / FADE);
      state = now;
      if (weight <= .001) { was = null; return false; }

      root.updateMatrixWorld(true);
      moved.forEach((bone, i) => saved[i].copy(bone.quaternion));
      savedHip.copy(hips.position);
      fallPoseAt(kind, was === 'air' ? 0 : time, pose);
      if (was === 'air') flail();
      const leg = at(limbs[0].thigh).distanceTo(at(limbs[0].shin)) + at(limbs[0].shin).distanceTo(at(limbs[0].foot));
      solve(leg);
      applied = true;
      // She is back in her own stance just as she finishes rising, so it is all one movement.
      if (now === 'down') weight = Math.min(weight, Math.max(.002, (END[kind] - time) / FADE));
      const w = weight * weight * (3 - 2 * weight);
      if (w < 1) {
        moved.forEach((bone, i) => bone.quaternion.copy(wanted[i].copy(saved[i]).slerp(bone.quaternion, w)));
        wantedHip.copy(savedHip).lerp(hips.position, w);
        hips.position.copy(wantedHip);
      }
      root.updateMatrixWorld(true);
      return true;
    },
  };
  // Arms wheel and legs kick, wilder at first; then both give way to bracing for the ground.
  function flail() {
    const pushed = kind === 'pushed', wild = Math.exp(-air * (pushed ? 5 : 1.6)), swing = air * 13;
    // Her chest goes before her head and hips do.
    if (pushed) { const jolt = Math.exp(-air * 9); pose[3] -= .45 * jolt; pose[6] -= .2 * jolt; pose[8] -= .4 * jolt; }
    [10, 13].forEach((i, n) => {
      const turn = swing + n * 2.4;
      pose[i + 1] += Math.sin(turn) * .34 * wild + .22 * wild;
      pose[i + 2] += Math.cos(turn) * .3 * wild - .12 * wild;
      pose[i] += (n ? -1 : 1) * .16 * wild;
    });
    pose[18] += Math.sin(swing * .8) * .16 * wild;
    pose[21] -= Math.sin(swing * .8) * .16 * wild;
  }
}
