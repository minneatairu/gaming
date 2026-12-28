const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync('public/episode-one/cinematic-text-audio.js', 'utf8');
const create = new Function(source.replaceAll('export ', '') + '\nreturn createCinematicTextAudio;')();

function fixture() {
  const voices = [], gains = [], filters = [], buffers = [];
  const param = () => ({ events: [], setValueAtTime(v, t) { this.events.push([v, t]); },
    linearRampToValueAtTime(v, t) { this.events.push([v, t]); },
    exponentialRampToValueAtTime(v, t) { assert.ok(v > 0); this.events.push([v, t]); } });
  const node = () => ({ disconnected: false, connect(next) { return next; }, disconnect() { this.disconnected = true; } });
  const ctx = { state: 'running', currentTime: 12, sampleRate: 44100,
    createOscillator() { const osc = { ...node(), kind: 'osc', frequency: param(), starts: [], stops: [],
      start(t) { this.starts.push(t); }, stop(t) { this.stops.push(t); } }; voices.push(osc); return osc; },
    createBuffer(channels, length, sampleRate) { const data = new Float32Array(length);
      const buf = { channels, length, sampleRate, getChannelData() { return data; } }; buffers.push(buf); return buf; },
    createBufferSource() { const src = { ...node(), kind: 'noise', buffer: null, starts: [], stops: [],
      start(t) { this.starts.push(t); }, stop(t) { this.stops.push(t); } }; voices.push(src); return src; },
    createBiquadFilter() { const filter = { ...node(), type: 'lowpass', frequency: param(), Q: param() }; filters.push(filter); return filter; },
    createGain() { const gain = { ...node(), gain: param() }; gains.push(gain); return gain; },
  };
  const audio = { context: ctx, output: node(), enabled: true };
  return { controller: create(() => audio), audio, ctx, voices, gains, filters, buffers };
}

test('cinematic cues produce sculpted epic low-pass swells, bronze resonance, and deeper funding impact with no pitch-up arcade sweeps', () => {
  const f = fixture();
  for (const cue of ['opening', 'repatriation', 'venus', 'sisterhood', 'ambition', 'bronze', 'decision', 'mission', 'funding', 'beneficiaries']) {
    const beforeVoices = f.voices.length;
    const beforeFilters = f.filters.length;
    assert.equal(f.controller.play(cue), true);
    const voices = f.voices.slice(beforeVoices);
    const filters = f.filters.slice(beforeFilters);
    assert.ok(voices.length >= 4 && voices.length <= 6, `${cue} should layer sub, filtered harmonics, and air`);
    assert.ok(filters.length >= 1, `${cue} should sculpt harmonics through a biquad filter`);
    assert.ok(voices.every(v => v.starts.length === 1 && v.starts[0] === 12), 'layers strike together rather than queuing arcade notes');
    assert.ok(voices.every(v => v.stops[0] >= 12.7 && v.stops[0] <= 13.7), 'epic cinema tails sustain warmly without hanging');
    // No oscillator should pitch upward like a retro arcade jump/blip.
    for (const osc of voices.filter(v => v.kind === 'osc')) {
      const ev = osc.frequency.events;
      assert.ok(ev.at(-1)[0] <= ev[0][0], `${cue} oscillator must not pitch upward`);
    }
  }
  const opening = fixture(), funding = fixture();
  opening.controller.play('opening'); funding.controller.play('funding', 'funding');
  assert.ok(funding.voices[0].frequency.events.at(-1)[0] < opening.voices[0].frequency.events.at(-1)[0]);
  const voicePeak = f => Math.max(...f.gains.slice(1).flatMap(g => g.gain.events.map(e => e[0])));
  assert.ok(voicePeak(funding) > voicePeak(opening));
  assert.ok(voicePeak(funding) < .2);
});

test('mute, suspended audio, missing output and invalid cues allocate no sources and never queue late playback', () => {
  const f = fixture();
  f.audio.enabled = false; assert.equal(f.controller.play('funding'), false);
  f.audio.enabled = true; f.ctx.state = 'suspended'; assert.equal(f.controller.play('opening'), false);
  f.ctx.state = 'running'; const output = f.audio.output; f.audio.output = null;
  assert.equal(f.controller.play('sisterhood'), false);
  f.audio.output = output; assert.equal(f.controller.play('unknown'), false);
  assert.equal(f.voices.length, 0);
  assert.equal(f.controller.play('funding'), true);
  assert.ok(f.voices.length >= 4);
});

test('new reveals replace earlier accents and owner cleanup never stops a subsequent screen or ambience', () => {
  const f = fixture();
  const ambience = f.ctx.createOscillator();
  f.controller.play('bronze', 'intro');
  const old = f.voices.slice(1);
  f.controller.play('funding', 'funding');
  assert.ok(old.every(v => v.disconnected));
  const current = f.voices.slice(1 + old.length);
  f.controller.stop('intro');
  assert.ok(current.every(v => !v.disconnected));
  f.controller.stop('funding');
  assert.ok(current.every(v => v.disconnected));
  assert.equal(ambience.stops.length, 0);
  assert.equal(ambience.disconnected, false);
  assert.ok(f.gains.every(g => g.disconnected));
  assert.ok(f.filters.every(fl => fl.disconnected));
});

test('the real scene wiring silences paused, hidden and muted cues while allowing an explicit intro replay', () => {
  const vm = require('node:vm');
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  const block = runtime.slice(runtime.indexOf('const cinematicTextAudio = createCinematicTextAudio('), runtime.indexOf('const playHeel = createHeelClick();'));
  const f = fixture(), listeners = new Map();
  const context = {
    createCinematicTextAudio: create, audioCtx: f.ctx, masterGainNode: f.audio.output,
    trackSceneAudioNode: node => node, globalVolume: 1, isPaused: false,
    isInfoModalOpen: () => false, introReplay: { open: false }, introCinematic: { active: true },
    sceneEntry: { isConnected: true }, briefingAudio: () => false,
    window: { addEventListener: (name, fn) => listeners.set(name, fn) },
    document: { hidden: false, addEventListener: (name, fn) => listeners.set(name, fn) },
  };
  vm.runInNewContext(block, context);
  const reveal = () => listeners.get('venus-cinematic-text-cue')({ detail: { cue: 'funding', owner: 'funding' } });
  reveal(); const firstBatch = f.voices.length; assert.ok(firstBatch >= 4);
  context.isPaused = true; listeners.get('venus-pause')();
  assert.ok(f.voices.every(v => v.disconnected));
  reveal(); assert.equal(f.voices.length, firstBatch);
  context.introReplay.open = true;
  reveal(); const secondBatch = f.voices.length; assert.equal(secondBatch, firstBatch * 2);
  context.document.hidden = true; listeners.get('visibilitychange')();
  reveal(); assert.equal(f.voices.length, secondBatch);
  assert.ok(f.voices.every(v => v.disconnected));
  context.document.hidden = false; context.isPaused = false; context.introReplay.open = false;
  context.globalVolume = 0; reveal(); assert.equal(f.voices.length, secondBatch);
  context.globalVolume = 1; context.isInfoModalOpen = () => true;
  reveal(); assert.equal(f.voices.length, secondBatch);
  context.isInfoModalOpen = () => false; context.sceneEntry.isConnected = false;
  reveal(); assert.equal(f.voices.length, secondBatch);
});
