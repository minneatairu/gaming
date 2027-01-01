// Lights at night as the eye really meets them: too bright to look at, so each is a blown-out point
// in a soft glow, with a few faint, uneven rays that keep the same angle whatever the head does.
// What changes is how far they reach: they glint as the eye moves and shrink as something crosses
// the light. The glare belongs to the eye rather than
// the street, so it lies over whatever is in front of it, but only while the light itself is in
// view. All of it is one small texture on one mesh, with no screen-wide pass.
export const GLARE_TILT = 58 * Math.PI / 180;
export const GLARE_SIZE = 512;
const MAX_LIGHTS = 44, REACH = 85;
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));

// Where each picture sits in the texture, in pixels: x, y, width, height.
export const GLARE_CELLS = { streak: [0, 0, 512, 128], halo: [0, 128, 128, 128], tail: [128, 128, 128, 128], rays: [[256, 128, 128, 128], [384, 128, 128, 128]], burst: [[0, 256, 256, 256], [256, 256, 256, 256]] };
const uvOf = ([x, y, w, h]) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(point => point.map(n => n / GLARE_SIZE));
const STREAK_UV = uvOf(GLARE_CELLS.streak), HALO_UV = uvOf(GLARE_CELLS.halo), TAIL_UV = uvOf(GLARE_CELLS.tail), BURST_UVS = GLARE_CELLS.burst.map(uvOf), RAY_UVS = GLARE_CELLS.rays.map(uvOf);

function ray(g, angle, reach, width, strength, stops) {
  g.save();
  g.rotate(angle);
  const fade = g.createLinearGradient(0, 0, reach, 0);
  for (const [t, a] of stops) fade.addColorStop(t, `rgba(255,255,255,${a * strength})`);
  g.fillStyle = fade;
  g.beginPath();
  g.moveTo(0, -width); g.lineTo(reach, 0); g.lineTo(0, width);
  g.fill();
  g.restore();
}
function glow(g, [x, y, w], stops) {
  const r = w / 2, disc = g.createRadialGradient(x + r, y + r, 0, x + r, y + r, r);
  for (const [t, a] of stops) disc.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = disc;
  g.fillRect(x, y, w, w);
}
function inCell(g, [x, y, w, h], draw) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.translate(x + w / 2, y + h / 2);
  draw();
  g.restore();
}

export function paintGlare(g) {
  g.clearRect(0, 0, GLARE_SIZE, GLARE_SIZE);
  g.globalCompositeOperation = 'lighter';
  // A bundle of fine rays fanned a few degrees either side, so the streak frays like the real thing.
  inCell(g, GLARE_CELLS.streak, () => {
    for (const [degrees, length, width, strength] of [[0, 250, 5, .62], [0, 215, 13, .16], [2.6, 205, 2.6, .30], [-3.4, 182, 2.4, .26],
      [6.2, 128, 2.2, .20], [-7.4, 112, 2.2, .18], [12, 66, 2, .14], [-14, 60, 2, .13]]) {
      for (const half of [0, Math.PI]) ray(g, half + degrees * Math.PI / 180, length, width, strength, [[0, 1], [.24, .34], [.6, .08], [1, 0]]);
    }
  });
  // The glow: white-hot in the middle and gone long before any edge could show.
  glow(g, GLARE_CELLS.halo, [[0, 1], [.045, .9], [.09, .46], [.16, .24], [.27, .125], [.42, .058], [.6, .023], [.8, .006], [1, 0]]);
  // A tail lamp only glows: red light behind a dull lens has no point sharp enough for rays.
  glow(g, GLARE_CELLS.tail, [[0, .8], [.1, .62], [.24, .3], [.44, .11], [.7, .028], [1, 0]]);
  // A headlamp aimed at the eye: a blown-out centre, a wide veil, and a crowd of hair-fine rays
  // of every length, gathered in loose clumps. Nothing about it is even, so it never makes a star.
  GLARE_CELLS.burst.forEach((cell, n) => {
    let seed = 11 + n * 97;
    const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
    glow(g, cell, [[0, 1], [.035, 1], [.075, .62], [.14, .30], [.26, .14], [.44, .062], [.68, .02], [1, 0]]);
    inCell(g, cell, () => {
      for (let i = 0; i < 120; i++) {
        const angle = i / 120 * Math.PI * 2 + (random() - .5) * .16;
        const clump = .5 + .28 * Math.sin(angle * 3 + n * 2) + .22 * Math.sin(angle * 7 + 1 + n);
        const reach = 26 + 98 * random() ** 1.9 * (.45 + .75 * clump);
        ray(g, angle, Math.min(124, reach), .55 + random() * .6, .07 + .27 * random() ** 1.5, [[0, 1], [.35, .6], [.75, .2], [1, 0]]);
      }
    });
  });
  // A street lamp's rays, in two sparse handfuls so that some can glint while others fade.
  let seed = 11;
  const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  GLARE_CELLS.rays.forEach((cell, n) => inCell(g, cell, () => {
    for (let i = 0; i < 9; i++) {
      const angle = (i + n * .5 + (random() - .5) * .8) / 9 * Math.PI * 2;
      ray(g, angle, 19 + 43 * random() ** 1.6, .6 + random() * .6, .22 + .5 * random(), [[0, .6], [.18, .6], [.5, .2], [1, 0]]);
    }
  }));
}

// How one light smears: half-length of its streak, and how strong, at a distance. Glare is an
// angle in the eye, so far lights keep a visible streak while near ones never fill the screen.
// `spread` is the size of the glow around it.
// Kinds follow the street's: 0 lamp, 1 stall bulb, 2 headlamp, 3 tail lamp, 4 and up LED signs.
export function glareOf({ k, w, brake = 0, facing = 1, distance, dark = 0 }) {
  const aim = k === 2 ? clamp((facing - .2) / .7) ** 1.6 : k === 3 ? clamp((facing - .1) / .6) : k > 3 ? clamp((facing - .1) / .5) : 1;
  const [angle, power] = k === 0 ? [.2, .8] : k === 1 ? [.062, .34] : k === 2 ? [.25, 1] : k === 3 ? (brake ? [.16, 1] : [.055, .85]) : [.13, .3];
  const strength = power * Math.min(1, w) * aim * clamp((distance - 1) / 2.5) * (1 - clamp((distance - REACH * .7) / (REACH * .3)))
    * (1 + .25 * dark);
  const near = distance / (1 + distance * .022);
  // Headlamps dazzle by angle too, and far pairs run together into one light.
  const spread = near * (k === 2 ? .19 * (.35 + .65 * aim) : k === 3 ? (brake ? .13 : .085) : angle * .52);
  return { strength: Math.min(1, strength), length: near * angle * (.55 + .45 * aim), spread };
}

// The same lights lying on a damp road. Each is its own mirror image dragged out toward the
// viewer, so a streak always runs in line with the eye and slides along as you walk. They are
// flat strips on the ground: across is 0 to 1 in u, and v fades either end.
const STEPS = 7;
export function roadStreaks(lit, { cam, face }) {
  const out = [];
  if (cam.y < .1) return out;
  for (const { light, amount, facing } of lit) {
    const { k, w, p, c } = light, x = p[0] - cam.x, z = p[2] - cam.z, along = Math.hypot(x, z);
    const [angle, power] = k === 0 ? [.030, .8] : k === 1 ? [.020, .32] : k === 2 ? [.036, .95] : k === 3 ? [.026, light.brake ? .9 : .5] : [.060, .6];
    const aim = k < 2 ? 1 : clamp((facing - .05) / .6);
    const strength = Math.min(1, w) * power * aim * amount * clamp((along - 1.5) / 2) * (1 - clamp((along - 45) / 30));
    if (strength < .06) continue;
    // Sodium light turns green over the blue night unless it is warmed first.
    const tint = k < 2 ? [c[0], c[1] * .82, c[2] * .62] : c;
    // Where still water would show it, and how far rough stone smears that: far more toward the eye.
    const mirror = along * cam.y / (cam.y + Math.max(.2, p[1]));
    const near = mirror * .4, far = Math.min(along * .97, mirror * 1.5), dx = x / along, dz = z / along;
    const at = (t, side) => {
      const reach = near * (far / near) ** t, half = side * (reach * angle + .035);
      return [cam.x + dx * reach + dz * half, 0, cam.z + dz * reach - dx * half];
    };
    for (let i = 0; i < STEPS; i++) {
      const a = i / STEPS, b = (i + 1) / STEPS;
      for (const [s, e] of [[-1, 0], [0, 1]]) {
        const u = s / 2 + .5, v = e / 2 + .5;
        face([at(a, s), at(a, e), at(b, e), at(b, s)], tint, strength, [[u, a], [v, a], [v, b], [u, b]], out);
      }
    }
  }
  return out;
}

export function createGlare({ face, inView }) {
  const seen = new Map();
  let turn = 0;
  // `lights` need a steady `id`; `cam` is the street's camera and `right`/`up` its screen axes.
  // What could be seen in the last update, for the road to reflect.
  update.lit = [];
  return update;
  function update(lights, { cam, right, up, delta, level, dark = 0 }) {
    const out = [];
    turn++;
    update.lit = [];
    const eye = [cam.x, cam.y, cam.z];
    const ahead = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
    const found = [];
    for (const light of lights) {
      if (light.id === undefined || light.w <= .01) continue;
      const to = light.p.map((n, i) => n - eye[i]), distance = Math.hypot(...to);
      if (distance > REACH || distance < 1 || to[0] * ahead[0] + to[1] * ahead[1] + to[2] * ahead[2] < distance * .35) continue;
      const facing = light.d[0] || light.d[1] ? -(to[0] * light.d[0] + to[2] * light.d[1]) / distance : 1;
      const glare = glareOf({ ...light, facing, distance, dark });
      if (glare.strength > .012) found.push({ light, distance, to, facing, ...glare });
    }
    found.sort((a, b) => b.strength * b.length / b.distance - a.strength * a.length / a.distance);
    found.length = Math.min(found.length, MAX_LIGHTS);
    const kept = new Set();
    found.forEach(({ light, distance, to, facing, strength, length, spread }, n) => {
      const { id, p, c } = light;
      kept.add(id);
      let sight = seen.get(id);
      const fresh = !sight;
      if (fresh) seen.set(id, sight = { open: false, amount: 0 });
      // Whether something stands in the way is looked at a few lights at a time.
      if (fresh || (turn + n) % 4 === 0) sight.open = inView(eye, p, light);
      if (fresh && sight.open) sight.amount = 1;
      // No time passes under reduced motion, so there the light simply comes and goes.
      sight.amount += ((sight.open ? 1 : 0) - sight.amount) * (delta > 0 ? 1 - Math.exp(-delta * 14) : 1);
      if (sight.amount > .01) update.lit.push({ light, facing, amount: sight.amount });
      const shown = strength * sight.amount * level;
      // A motorcycle draws its own, over its own bodywork.
      if (shown < .01 || light.ownGlare) return;
      const near = Math.min(.4, distance * .1), at = p.map((v, i) => v - to[i] / distance * near);
      const color = c.map(v => v + (1 - v) * .22);
      const quad = (along, across, tilt, slide, uv, alpha) => {
        const cos = Math.cos(tilt), sin = Math.sin(tilt);
        const point = (a, b) => at.map((v, i) => v + (a * along * cos - (b * across + slide) * sin) * right[i] + (a * along * sin + (b * across + slide) * cos) * up[i]);
        face([point(-1, 1), point(1, 1), point(1, -1), point(-1, -1)], color, alpha, uv, out);
      };
      const vehicle = light.k === 2 || light.k === 3;
      quad(length, length / 4, GLARE_TILT, 0, STREAK_UV, shown * (light.k === 2 ? .42 : vehicle ? .22 : light.k === 0 ? .15 : .5));
      if (light.k === 2) {
        // Each lamp keeps its own pattern of rays.
        let own = 0;
        for (const letter of String(id)) own = (own * 31 + letter.charCodeAt(0)) % 997;
        quad(spread, spread, own * .63, 0, BURST_UVS[own % 2], shown);
      } else if (light.k === 3) quad(spread, spread, 0, 0, TAIL_UV, shown);
      else if (light.k === 0) {
        quad(spread * 1.7, spread * 1.7, 0, 0, HALO_UV, shown * .9);
        // Moving the head brings different rays up, by where the light stands to it: nothing here runs on a clock.
        const bearing = Math.atan2(to[0], to[2]) * 26 + distance * 2.3, clear = .45 + .55 * sight.amount;
        const glint = [.8 + .2 * Math.sin(bearing), .8 + .2 * Math.sin(bearing * 1.37 + 2)];
        glint.forEach((g, n) => quad(spread * 1.35 * g * clear, spread * 1.35 * g * clear, 0, 0, RAY_UVS[n], shown * .5 * g));
      }
    });
    for (const id of seen.keys()) if (!kept.has(id)) seen.delete(id);
    return out;
  };
}
