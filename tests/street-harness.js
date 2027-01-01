// Builds the real Igùn Street without a browser: drawing calls go nowhere, everything else is the game's own.
const nothing = () => {};

function seedRandom(seed) {
  let s = seed;
  Math.random = () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fakeCanvas() {
  const canvas = { width: 64, height: 64, style: {}, addEventListener: nothing };
  const context = new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'canvas') return canvas;
      if (key === 'measureText') return text => ({ width: 30 * String(text).length, actualBoundingBoxAscent: 30,
        actualBoundingBoxDescent: 8, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 30 });
      if (key === 'getImageData' || key === 'createImageData') return (a, b, w = a, h = b) =>
        ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(4, w * h * 4)) });
      if (/Gradient|Pattern/.test(String(key))) return () => ({ addColorStop: nothing });
      return nothing;
    },
    set(target, key, value) { target[key] = value; return true; },
  });
  canvas.getContext = () => context;
  return canvas;
}

async function buildStreet(seed) {
  seedRandom(seed);
  const pending = () => new Promise(nothing);
  globalThis.document = { createElement: fakeCanvas, addEventListener: nothing,
    fonts: { load: pending, ready: pending(), check: () => true, addEventListener: nothing } };
  globalThis.window = globalThis;
  globalThis.Image = class { addEventListener() {} decode() { return pending(); } };
  const gl = new Proxy({}, { get(_, key) {
    if (/^drawingBuffer/.test(String(key))) return 800;
    if (key === 'getParameter') return () => 1024;
    if (key === 'getShaderPrecisionFormat') return () => ({ precision: 23 });
    if (key === 'getShaderParameter' || key === 'getProgramParameter') return () => true;
    if (/^(create|getUniform)/.test(String(key))) return () => ({});
    if (key === 'getAttribLocation') return () => 1;
    if (key === 'getExtension') return () => null;
    if (/InfoLog$/.test(String(key))) return () => '';
    return /^[A-Z0-9_]+$/.test(String(key)) ? 1 : nothing;
  } });
  const { createIgunStreet } = await import('../public/episode-one/igun-street.js');
  return createIgunStreet({ getContext: () => gl, resetState: nothing }, 0, 16);
}

module.exports = { buildStreet };
