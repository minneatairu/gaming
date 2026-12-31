// Lights at night as an astigmatic eye sees them: every one smeared into a long thin streak at
// the same tilt, with a soft halo and a faint double. The glare belongs to the eye rather than
// the street, so it lies over whatever is in front of it, but only while the light itself is in
// view. All of it is one small texture on one mesh, with no screen-wide pass.
export const GLARE_TILT = 58 * Math.PI / 180;
const WIDTH = 512, HEIGHT = 256, MAX_LIGHTS = 44, REACH = 85;
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));

// The streak fills the top half of the texture, the halo a square in the bottom left.
const STREAK_UV = [[0, 0], [1, 0], [1, .5], [0, .5]], HALO_UV = [[0, .5], [.5, .5], [.5, 1], [0, 1]];
export function paintGlare(g) {
  g.clearRect(0, 0, WIDTH, HEIGHT);
  g.save();
  g.beginPath(); g.rect(0, 0, WIDTH, HEIGHT / 2); g.clip();
  g.translate(WIDTH / 2, HEIGHT / 4);
  g.globalCompositeOperation = 'lighter';
  // A bundle of fine rays fanned a few degrees either side, so the streak frays like the real thing.
  for (const [degrees, length, width, strength] of [[0, 250, 5, .62], [0, 215, 13, .16], [2.6, 205, 2.6, .30], [-3.4, 182, 2.4, .26],
    [6.2, 128, 2.2, .20], [-7.4, 112, 2.2, .18], [12, 66, 2, .14], [-14, 60, 2, .13]]) {
    g.save();
    g.rotate(degrees * Math.PI / 180);
    const ray = g.createLinearGradient(-length, 0, length, 0);
    for (const [t, a] of [[0, 0], [.2, .08], [.38, .34], [.5, 1], [.62, .34], [.8, .08], [1, 0]]) ray.addColorStop(t, `rgba(255,255,255,${a * strength})`);
    g.fillStyle = ray;
    g.beginPath();
    g.moveTo(-length, 0); g.lineTo(0, -width); g.lineTo(length, 0); g.lineTo(0, width);
    g.fill();
    g.restore();
  }
  g.restore();
  // The halo: a soft bloom with the faint ring that damp night air and tired eyes add.
  const x = WIDTH / 4, y = HEIGHT * .75, r = HEIGHT / 4, halo = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [t, a] of [[0, .85], [.06, .52], [.16, .24], [.34, .10], [.52, .055], [.62, .075], [.70, .05], [.86, .012], [1, 0]]) halo.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = halo;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

// How one light smears: half-length of its streak, and how strong, at a distance. Glare is an
// angle in the eye, so far lights keep a visible streak while near ones never fill the screen.
// Kinds follow the street's: 0 lamp, 1 stall bulb, 2 headlamp, 3 tail lamp, 4 and up LED signs.
export function glareOf({ k, w, brake = 0, facing = 1, distance, dark = 0 }) {
  const aim = k === 2 ? clamp((facing - .2) / .7) ** 1.6 : k === 3 ? clamp((facing - .1) / .6) : k > 3 ? clamp((facing - .1) / .5) : 1;
  const [angle, power] = k === 0 ? [.2, .8] : k === 1 ? [.062, .34] : k === 2 ? [.25, 1] : k === 3 ? (brake ? [.16, .9] : [.055, .4]) : [.13, .3];
  const strength = power * Math.min(1, w) * aim * clamp((distance - 1) / 2.5) * (1 - clamp((distance - REACH * .7) / (REACH * .3)))
    * (1 + .25 * dark);
  return { strength: Math.min(1, strength), length: distance * angle * (.55 + .45 * aim) / (1 + distance * .022) };
}

export function createGlare({ face, inView }) {
  const seen = new Map();
  let turn = 0;
  // `lights` need a steady `id`; `cam` is the street's camera and `right`/`up` its screen axes.
  return function update(lights, { cam, right, up, delta, level, dark = 0 }) {
    const out = [];
    turn++;
    if (level <= 0) { seen.clear(); return out; }
    const eye = [cam.x, cam.y, cam.z];
    const ahead = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
    const found = [];
    for (const light of lights) {
      if (light.id === undefined || light.w <= .01) continue;
      const to = light.p.map((n, i) => n - eye[i]), distance = Math.hypot(...to);
      if (distance > REACH || distance < 1 || to[0] * ahead[0] + to[1] * ahead[1] + to[2] * ahead[2] < distance * .35) continue;
      const facing = light.d[0] || light.d[1] ? -(to[0] * light.d[0] + to[2] * light.d[1]) / distance : 1;
      const glare = glareOf({ ...light, facing, distance, dark });
      if (glare.strength > .012) found.push({ light, distance, to, ...glare });
    }
    found.sort((a, b) => b.strength * b.length / b.distance - a.strength * a.length / a.distance);
    found.length = Math.min(found.length, MAX_LIGHTS);
    const kept = new Set();
    found.forEach(({ light, distance, to, strength, length }, n) => {
      const { id, p, c } = light;
      kept.add(id);
      let sight = seen.get(id);
      const fresh = !sight;
      if (fresh) seen.set(id, sight = { open: false, amount: 0 });
      // Whether something stands in the way is looked at a few lights at a time.
      if (fresh || (turn + n) % 4 === 0) sight.open = inView(eye, p, light);
      if (fresh && sight.open) sight.amount = 1;
      sight.amount += ((sight.open ? 1 : 0) - sight.amount) * (1 - Math.exp(-delta * 14));
      const shown = strength * sight.amount * level;
      if (shown < .01) return;
      const near = Math.min(.4, distance * .1), at = p.map((v, i) => v - to[i] / distance * near);
      const color = c.map(v => v + (1 - v) * .22);
      const quad = (along, across, tilt, slide, uv, alpha) => {
        const cos = Math.cos(tilt), sin = Math.sin(tilt);
        const point = (a, b) => at.map((v, i) => v + (a * along * cos - (b * across + slide) * sin) * right[i] + (a * along * sin + (b * across + slide) * cos) * up[i]);
        face([point(-1, 1), point(1, 1), point(1, -1), point(-1, -1)], color, alpha, uv, out);
      };
      quad(length, length / 4, GLARE_TILT, 0, STREAK_UV, shown);
      if (light.k === 0 || light.k === 2) {
        quad(length * .8, length / 5, GLARE_TILT, length * .075, STREAK_UV, shown * .3);
        quad(length * .52, length * .52, 0, 0, HALO_UV, shown * .55);
      }
    });
    for (const id of seen.keys()) if (!kept.has(id)) seen.delete(id);
    return out;
  };
}
