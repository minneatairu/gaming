// Final canvas treatment for the intro and clinic cinematics. It runs after the
// street and Three.js scene have been composited, before DOM UI is painted.
export const CINEMATIC_LOOK_PRESETS = Object.freeze({
  opening: { contrast: 0.075, black: 0.025, warmth: 0.018, highlight: 0.075, grain: 0.012 },
  repatriation: { contrast: 0.085, black: 0.025, warmth: 0.023, highlight: 0.08, grain: 0.014 },
  venus: { contrast: 0.055, black: 0.015, warmth: 0.012, highlight: 0.095, grain: 0.011 },
  sisterhood: { contrast: 0.07, black: 0.02, warmth: 0.018, highlight: 0.085, grain: 0.012 },
  ambition: { contrast: 0.08, black: 0.025, warmth: 0.015, highlight: 0.08, grain: 0.013 },
  bronze: { contrast: 0.09, black: 0.025, warmth: 0.025, highlight: 0.1, grain: 0.013 },
  decision: { contrast: 0.065, black: 0.02, warmth: 0.015, highlight: 0.08, grain: 0.01 },
  briefing: { contrast: 0.065, black: 0.02, warmth: 0.018, highlight: 0.085, grain: 0.011 },
  handoff: { contrast: 0.06, black: 0.02, warmth: 0.015, highlight: 0.08, grain: 0.01 },
  clinic: { contrast: 0.07, black: 0.02, warmth: 0.018, highlight: 0.09, grain: 0.011 },
});

const KEYS = ['contrast', 'black', 'warmth', 'highlight', 'grain'];
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function createCinematicLook(renderer) {
  const gl = renderer.getContext();
  const vertex = `attribute vec2 position;
    varying vec2 uv;
    void main() { uv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }`;
  const fragment = `precision mediump float;
    varying vec2 uv;
    uniform sampler2D sceneColor;
    uniform vec2 resolution;
    uniform vec4 grade;
    uniform float highlight;
    uniform float gradeMix;
    uniform float grainMix;
    uniform float grainSize;
    uniform float grainPhase;
    void main() {
      vec4 source = texture2D(sceneColor, uv);
      vec3 color = source.rgb;
      float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      // Work on luminance so dark skin and the street palette retain their hue.
      float gradedLuma = clamp((luma - 0.5) * (1.0 + grade.x) + 0.5, 0.0, 1.0);
      gradedLuma -= grade.y * (1.0 - smoothstep(0.08, 0.5, luma));
      gradedLuma -= highlight * smoothstep(0.62, 1.0, luma) * (luma - 0.62);
      vec3 graded = color * (max(0.0, gradedLuma) / max(luma, 0.035));
      float mids = smoothstep(0.12, 0.4, luma) * (1.0 - smoothstep(0.62, 0.93, luma));
      graded += vec3(1.0, 0.35, -0.24) * grade.z * mids;
      color = mix(color, clamp(graded, 0.0, 1.0), gradeMix);
      // Interleaved grain is stable within a frame and drifts between frames.
      vec2 grainCell = floor(gl_FragCoord.xy / grainSize);
      float noise = fract(52.9829189 * fract(dot(grainCell + grainPhase, vec2(0.06711056, 0.00583715)))) - 0.5;
      float grainMask = smoothstep(0.035, 0.28, luma) * (1.0 - 0.35 * smoothstep(0.75, 1.0, luma));
      color += noise * grade.w * grainMix * grainMask;
      gl_FragColor = vec4(clamp(color, 0.0, 1.0), source.a);
    }`;
  function shader(type, source) {
    const value = gl.createShader(type);
    gl.shaderSource(value, source);
    gl.compileShader(value);
    if (!gl.getShaderParameter(value, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(value);
      gl.deleteShader(value);
      throw new Error(`Cinematic look shader: ${error}`);
    }
    return value;
  }
  const vs = shader(gl.VERTEX_SHADER, vertex);
  const fs = shader(gl.FRAGMENT_SHADER, fragment);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Cinematic look program: ${gl.getProgramInfoLog(program)}`);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const texture = gl.createTexture();
  const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  let width = 0, height = 0, mix = 0, phase = 0;
  const values = { contrast: 0, black: 0, warmth: 0, highlight: 0, grain: 0 };
  const controls = {
    grading: true,
    grain: true,
    labGrade: null,
    grainIntensity: 1,
    grainSize: 1.35,
    grainSpeed: 1,
    transitionSeconds: 0.65,
    presets: Object.fromEntries(Object.entries(CINEMATIC_LOOK_PRESETS).map(([name, preset]) => [name, { ...preset }])),
  };
  // GPU timing is optional. The rolling CPU frame interval works everywhere.
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') || gl.getExtension('EXT_disjoint_timer_query');
  const webgl2Timer = Boolean(ext && gl.beginQuery);
  let pending = null, active = null, lastFrame = 0;
  const samples = { cinematic: [], baseline: [] };
  function record(bucket, fps, gpuMs) {
    const list = samples[bucket];
    list.push({ fps, gpuMs });
    if (list.length > 120) list.shift();
  }
  function beginFrame() {
    const now = performance.now();
    const fps = lastFrame ? 1000 / Math.max(1, now - lastFrame) : null;
    lastFrame = now;
    const bucket = mix > 0.01 && (controls.grading || controls.grain) ? 'cinematic' : 'baseline';
    active = { bucket, fps, query: null };
    if (ext && !pending && !gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      const query = webgl2Timer ? gl.createQuery() : ext.createQueryEXT();
      if (webgl2Timer) gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
      else ext.beginQueryEXT(ext.TIME_ELAPSED_EXT, query);
      active.query = query;
    }
  }
  function endFrame() {
    if (!active) return;
    if (active.query) {
      if (webgl2Timer) gl.endQuery(ext.TIME_ELAPSED_EXT);
      else ext.endQueryEXT(ext.TIME_ELAPSED_EXT);
      pending = active;
    } else record(active.bucket, active.fps, null);
    active = null;
    if (!pending) return;
    const ready = webgl2Timer ? gl.getQueryParameter(pending.query, gl.QUERY_RESULT_AVAILABLE) : ext.getQueryObjectEXT(pending.query, ext.QUERY_RESULT_AVAILABLE_EXT);
    if (!ready) return;
    const gpuMs = !gl.getParameter(ext.GPU_DISJOINT_EXT)
      ? (webgl2Timer ? gl.getQueryParameter(pending.query, gl.QUERY_RESULT) : ext.getQueryObjectEXT(pending.query, ext.QUERY_RESULT_EXT)) / 1e6
      : null;
    record(pending.bucket, pending.fps, gpuMs);
    if (webgl2Timer) gl.deleteQuery(pending.query);
    else ext.deleteQueryEXT(pending.query);
    pending = null;
  }
  function metrics() {
    return Object.fromEntries(Object.entries(samples).map(([name, entries]) => {
      const average = key => {
        const data = entries.map(entry => entry[key]).filter(Number.isFinite);
        return data.length ? data.reduce((a, b) => a + b, 0) / data.length : null;
      };
      return [name, { frames: entries.length, fps: average('fps'), gpuMs: average('gpuMs') }];
    }));
  }
  function render(delta, presetName = null) {
    const target = presetName && controls.presets[presetName] ? controls.presets[presetName] : null;
    const lab = controls.labGrade;
    const blend = 1 - Math.exp(-Math.max(0, delta) / Math.max(0.05, controls.transitionSeconds));
    mix += ((target ? 1 : 0) - mix) * blend;
    for (const key of KEYS) values[key] += ((target?.[key] || 0) - values[key]) * blend;
    phase += Math.max(0, delta) * clamp(controls.grainSpeed, 0, 10) * 19.7;
    if ((mix < 0.002 && !lab) || (!controls.grading && !controls.grain)) return;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    // Avoid allocating an unsupported full-screen copy for saved Look Lab grades.
    if (!w || !h || gl.isContextLost() || w > maxTextureSize || h > maxTextureSize) return;
    renderer.resetState();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (w !== width || h !== height) {
      width = w; height = h;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    // Copy the finished scene on the GPU; no readback or additional scene render.
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
    gl.useProgram(program);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.viewport(0, 0, w, h);
    const attribute = gl.getAttribLocation(program, 'position');
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(gl.getUniformLocation(program, 'sceneColor'), 0);
    gl.uniform2f(gl.getUniformLocation(program, 'resolution'), w, h);
    const cinematicScale = lab ? mix : 1;
    gl.uniform4f(gl.getUniformLocation(program, 'grade'), values.contrast * cinematicScale + (lab?.contrast || 0), values.black * cinematicScale + (lab?.black || 0),
      values.warmth * cinematicScale + (lab?.warmth || 0), (values.grain * cinematicScale + (lab?.grain || 0)) * clamp(controls.grainIntensity, 0, 4));
    gl.uniform1f(gl.getUniformLocation(program, 'highlight'), values.highlight * cinematicScale + (lab?.highlight || 0));
    gl.uniform1f(gl.getUniformLocation(program, 'gradeMix'), controls.grading ? (lab ? 1 : mix) : 0);
    gl.uniform1f(gl.getUniformLocation(program, 'grainMix'), controls.grain ? (lab ? 1 : mix) : 0);
    gl.uniform1f(gl.getUniformLocation(program, 'grainSize'), clamp(controls.grainSize, 0.75, 4));
    gl.uniform1f(gl.getUniformLocation(program, 'grainPhase'), phase);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(attribute);
    gl.depthMask(true);
    renderer.resetState();
  }
  function dispose() {
    if (pending?.query) {
      if (webgl2Timer) gl.deleteQuery(pending.query);
      else ext.deleteQueryEXT(pending.query);
    }
    gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  }
  return { controls, render, beginFrame, endFrame, metrics, dispose };
}
