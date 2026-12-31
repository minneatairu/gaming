// How NEPA takes the light and brings it back. The supply sags for a couple of seconds, a
// transformer blows, and darkness runs along the street from it, a stretch at a time. Power returns
// the same way, and one building always comes back late.
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = (a, b, n) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };

export const SAG_SECONDS = 2;
const STRETCH = 14, REACH = 11;
const PACE = {
  off: { step: .3, rise: .12, late: 0 },
  on: { step: .4, rise: .22, late: 3.4 },
  // With motion reduced everything simply fades together.
  calm: { step: 0, rise: 1.4, late: 0 },
};
// Two slow dips on the way down: far below three a second, so never a strobe.
export const sagAt = t => 1 - .34 * smooth(0, 1.7, t) - .2 * smooth(.15, .45, t) * (1 - smooth(.5, .85, t)) - .14 * smooth(1.15, 1.45, t);

export function createPowerGrid(late = [0, 0]) {
  let state = 'on', pace = PACE.on, time = 0, from = 0, sagging = -1, sag = 1, events = [], passed = 0;
  const delay = z => {
    const away = Math.abs(z - from) / STRETCH, stretch = Math.floor(away);
    return (stretch + smooth(.7, 1, away - stretch)) * pace.step;
  };
  const waits = ([x, z]) => delay(z) + (Math.abs(z - late[1]) < 4.6 && x * late[0] > 5.5 ? pace.late : 0);
  const at = (x, z) => {
    if (state === 'on') return 1;
    if (state === 'off') return 0;
    const lit = smooth(0, pace.rise, time - waits([x, z]));
    return state === 'going' ? 1 - lit : lit;
  };
  return {
    // How much of the supply reaches a place, and what is left of the voltage.
    at,
    supply: (x, z) => at(x, z) * sag,
    waits,
    get dark() { return state === 'off'; },
    get settled() { return state === 'on' || state === 'off'; },
    warn(calm = false) { if (state === 'on' && !calm) { sagging = 0; events.push({ kind: 'strain' }); } },
    // `origin` is where along the street it starts; without one the change is immediate.
    set(on, origin = null, calm = false) {
      if (on) sag = 1;
      sagging = -1;
      if (origin === null) { state = on ? 'on' : 'off'; sag = 1; return; }
      state = on ? 'coming' : 'going';
      pace = calm ? PACE.calm : on ? PACE.on : PACE.off;
      from = origin; time = 0; passed = calm ? REACH : 0;
    },
    update(delta) {
      if (sagging >= 0) sag = sagAt(sagging += delta);
      if (state === 'on' || state === 'off') return;
      time += delta;
      // Each stretch switches with a clunk, further off every time.
      while (passed < REACH && time >= passed * pace.step) events.push({ kind: 'clunk', on: state === 'coming', distance: passed++ * STRETCH });
      if (time > REACH * pace.step + pace.late + pace.rise) { state = state === 'coming' ? 'on' : 'off'; sag = 1; }
    },
    takeEvents() { const taken = events; events = []; return taken; },
    // The same sums for the street's shader.
    get uniforms() {
      return {
        grid: [from, time, { on: 0, off: 1, going: 2, coming: 3 }[state], sag],
        gridPace: [pace.step, pace.rise, late[1], late[0] * pace.late],
      };
    },
  };
}

// The street's own brightness settings arrive as streetSet and ambSet; every place then works out
// what it is really getting.
export const gridUniforms = `uniform float streetSet,ambSet;uniform vec4 grid,gridPace,arc;float street,amb,blackout,ember,restrike;
void feed(vec3 at){
 float live=1.-step(.5,grid.z);ember=0.;restrike=1.;
 if(grid.z>1.5){
  float away=abs(at.z-grid.x)/${STRETCH}.,stretch=floor(away),wait=(stretch+smoothstep(.7,1.,away-stretch))*gridPace.x;
  if(abs(at.z-gridPace.z)<4.6&&at.x*sign(gridPace.w)>5.5)wait+=abs(gridPace.w);
  float since=grid.y-wait;
  live=smoothstep(0.,gridPace.y,since);
  // Lamp glass glows orange a moment longer; signs come on, drop out once and catch.
  if(grid.z<2.5){ember=live*exp(-1.7*max(since,0.));live=1.-live;}
  else restrike=1.-.88*(smoothstep(.28,.36,since)-smoothstep(.78,.9,since));
 }
 street=streetSet*live*grid.w;blackout=1.-live;amb=mix(.2,ambSet*(.55+.45*grid.w),live);
}
`;
// The transformer's flash on everything around it.
export const arcLight = `if(arc.w>0.){
 vec3 d=surface-arc.xyz;float dd=dot(d,d);
 if(dd<900.){
  float k=arc.w*150./(dd+14.)*(1.-dd/900.),nd=max(dot(nn,-d*inversesqrt(max(dd,.001))),0.);
  vec3 blue=vec3(.66,.82,1.)*k;
  light+=blue*(.18+.5*nd);archDirect+=blue*(.12+.88*nd);paintDirect+=blue*(.12+.88*nd);
 }
}`;

// What flies out of it: white-hot drops that fall, bounce once or twice and redden, and a little smoke.
const DROPS = 60, FALL = 7.5;
export function createSparks(random = Math.random) {
  let drops = [], smoke = [], flash = Infinity, place = null;
  const between = (a, b) => a + random() * (b - a);
  return {
    get flash() { return flash < 1.4 ? clamp(flash / .04) * Math.exp(-flash * 3.6) : 0; },
    get place() { return place; },
    get smoke() { return smoke; },
    get drops() { return drops; },
    burst(at) {
      place = at; flash = 0;
      drops = Array.from({ length: DROPS }, (_, i) => {
        const turn = random() * Math.PI * 2, out = between(.3, 2.6);
        return { wait: i < DROPS * .65 ? 0 : between(.15, .9), x: at[0], y: at[1], z: at[2], vx: Math.cos(turn) * out, vy: between(-.6, 3.4), vz: Math.sin(turn) * out, age: 0, life: between(.9, 2.1) };
      });
      smoke = Array.from({ length: 6 }, (_, i) => ({ x: at[0] + between(-.1, .1), y: at[1], z: at[2] + between(-.1, .1), age: -i * .22, life: between(2.6, 3.8), size: between(.10, .15), soot: .35, turn: random() * 6, spin: between(-.4, .4) }));
    },
    update(delta) {
      flash += delta;
      for (const d of drops) {
        if ((d.wait -= delta) > 0) continue;
        d.age += delta;
        d.vy -= FALL * delta;
        d.x += d.vx * delta; d.y += d.vy * delta; d.z += d.vz * delta;
        if (d.y < .03 && d.vy < 0) { d.y = .03; d.vy *= -.34; d.vx *= .6; d.vz *= .6; }
      }
      drops = drops.filter(d => d.age < d.life);
      for (const p of smoke) { p.age += delta; if (p.age > 0) { p.y += .42 * delta; p.x += .12 * delta; } }
      smoke = smoke.filter(p => p.age < p.life);
    },
    // Each drop as a short streak along its path, always turned to the eye.
    streaks(eye, draw) {
      for (const d of drops) {
        if (d.wait > 0) continue;
        const speed = Math.hypot(d.vx, d.vy, d.vz) || 1, to = [eye.x - d.x, eye.y - d.y, eye.z - d.z], far = Math.hypot(...to) || 1;
        const v = [d.vx / speed, d.vy / speed, d.vz / speed];
        let side = [v[1] * to[2] - v[2] * to[1], v[2] * to[0] - v[0] * to[2], v[0] * to[1] - v[1] * to[0]];
        const wide = Math.hypot(...side) || 1, half = .022 + far * .0017, reach = .05 + speed * .04;
        side = side.map(n => n / wide * half);
        const heat = 1 - d.age / d.life, corner = (a, b) => [d.x + v[0] * reach * a + side[0] * b, d.y + v[1] * reach * a + side[1] * b, d.z + v[2] * reach * a + side[2] * b];
        draw([corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)], [1, .28 + .68 * heat ** .8, .05 + .85 * heat ** 2.2], clamp(heat * 2.4));
      }
    },
  };
}

// The pole whose transformer goes: the nearest one ahead that is far enough off to see whole.
export const pickTransformer = (places, cam) => places.reduce((best, p) => {
  const x = p[0] - cam.x, z = p[2] - cam.z, away = Math.hypot(x, z) || 1;
  const ahead = (x * Math.sin(cam.yaw) + z * Math.cos(cam.yaw)) / away;
  const cost = Math.abs(away - 15) + (1 - ahead) * 26;
  return !best || cost < best.cost ? { cost, place: p } : best;
}, null)?.place ?? null;
