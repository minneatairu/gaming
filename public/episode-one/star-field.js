// The night sky over the street. One set of points, fixed to the world's directions, so it turns
// with the camera yet stays endlessly far behind the roofs. Street light washes the faint ones out;
// in a blackout the faint stars come through.
const COUNT = 4200;
const smooth = (a, b, n) => { const t = Math.min(1, Math.max(0, (n - a) / (b - a))); return t * t * (3 - 2 * t); };

// The same sky every night.
export function skyRandom(seed = 1897) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Directions on the upper half of a unit ball, with how bright each star is, its tint and its beat.
export function scatterStars(count = COUNT, random = skyRandom()) {
  const places = new Float32Array(count * 3), traits = new Float32Array(count * 4);
  // A third gather along a loose band leaning across the street, the way the Milky Way does.
  const pole = [.72, .36, .59], size = Math.hypot(...pole);
  for (let i = 0; i < count; i++) {
    let d;
    do {
      // More of them stand low, in the strip of sky over the roofs that play looks at.
      const y = random() < .45 ? random() ** 1.2 * .5 : random() * 2 - 1, turn = random() * Math.PI * 2, out = Math.sqrt(1 - y * y);
      d = [out * Math.cos(turn), y, out * Math.sin(turn)];
      if (i % 3 === 0) {
        const off = d.reduce((sum, n, k) => sum + n * pole[k] / size, 0), keep = (random() + random() - 1) * .24;
        d = d.map((n, k) => n + (keep - off) * pole[k] / size);
        const long = Math.hypot(...d);
        d = d.map(n => n / long);
      }
    } while (d[1] < .03);
    places.set(d, i * 3);
    // Very few are bright, and those in the band are mostly faint dust.
    const bright = random() ** (i % 3 === 0 ? 5 : 3.2);
    traits.set([bright, random(), random() * Math.PI * 2, .5 + random() * 1.3], i * 4);
  }
  return { places, traits };
}

// How far the eye has opened to the dark: slowly in, and quicker out when the lights return.
export function adaptToDark(now, dark, delta) {
  return now + (dark - now) * (1 - Math.exp(-Math.max(0, delta) * (dark > now ? .55 : 1.4)));
}

export function createStarField({ THREE, scene }) {
  const { places, traits } = scatterStars();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
  geometry.setAttribute('star', new THREE.BufferAttribute(traits, 4));
  const uniforms = { dark: { value: 0 }, time: { value: 0 }, twinkle: { value: 1 }, dot: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: false,
    // Light only ever adds, and its alpha never falls below its colour.
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: /* glsl */`
      attribute vec4 star; // brightness, tint, phase, pace
      uniform float dark, time, twinkle, dot;
      varying vec3 glow;
      void main() {
        // Only the camera's turn matters, and the point always lands just short of the far plane.
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position.z = gl_Position.w * .999999;
        // The town's own light hangs over the roofs and hides what is low or faint.
        float clear = smoothstep(-.06, mix(.3, .2, dark), position.y);
        float seen = smoothstep(mix(.04, -.08, dark), mix(.24, .05, dark), star.x + clear * .06) * mix(.3, 1., clear);
        // Low stars shimmer most, seen through more air.
        float shimmer = twinkle * mix(.5, .2, clear) * step(.35, fract(star.y * 7.));
        float level = seen * mix(.85, 1.15, dark) * mix(mix(.34, .46, dark), 1., star.x) * (1. - shimmer * (.5 + .5 * sin(time * star.w * 2.4 + star.z)));
        vec3 tint = star.y < .2 ? vec3(1., .83, .66) : star.y > .72 ? vec3(.72, .83, 1.) : vec3(.95, .96, 1.);
        glow = tint * level;
        gl_PointSize = level < .004 ? 0. : dot * (2. + 3. * star.x);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 glow;
      void main() {
        float away = length(gl_PointCoord - .5) * 2.;
        vec3 light = glow * exp(-away * away * 2.6) * smoothstep(1., .7, away);
        gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)));
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'star-field';
  points.frustumCulled = false;
  points.renderOrder = -10;
  scene.add(points);
  return {
    points,
    // `power` is how much of the supply reaches the viewer, and `height` the canvas in real pixels.
    update({ delta, power, height, still, visible }) {
      points.visible = visible;
      if (!visible) return;
      uniforms.dark.value = adaptToDark(uniforms.dark.value, smooth(0, 1, 1 - power), delta);
      uniforms.twinkle.value = still ? 0 : 1;
      if (!still) uniforms.time.value = (uniforms.time.value + delta) % 3600;
      uniforms.dot.value = Math.max(1, height / 900);
    },
    dispose() { points.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}
