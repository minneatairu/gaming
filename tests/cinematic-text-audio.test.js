const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync('public/episode-one/cinematic-text-audio.js', 'utf8');
const create = new Function(source.replaceAll('export ', '') + '\nreturn createCinematicTextAudio;')();

function fixture() {
  const voices = [], gains = [];
  const param = () => ({ events: [], setValueAtTime(v, t) { this.events.push([v, t]); },
    linearRampToValueAtTime(v, t) { this.events.push([v, t]); },
    exponentialRampToValueAtTime(v, t) { assert.ok(v > 0); this.events.push([v, t]); } });
  const node = () => ({ disconnected: false, connect(next) { return next; }, disconnect() { this.disconnected = true; } });
  const ctx = { state: 'running', currentTime: 12,
    createOscillator() { const osc = { ...node(), frequency: param(), starts: [], stops: [],
      start(t) { this.starts.push(t); }, stop(t) { this.stops.push(t); } }; voices.push(osc); return osc; },
    createGain() { const gain = { ...node(), gain: param() }; gains.push(gain); return gain; },
  };
  const audio = { context: ctx, output: node(), enabled: true };
  return { controller: create(() => audio), audio, ctx, voices, gains };
}

test('cinematic cues stay short and restrained, with a deeper, stronger funding impact and no melodic sequence', () => {
  const f = fixture();
  for (const cue of ['opening', 'repatriation', 'venus', 'sisterhood', 'ambition', 'bronze', 'decision', 'mission', 'funding', 'beneficiaries']) {
    const before = f.voices.length;
    assert.equal(f.controller.play(cue), true);
    const voices = f.voices.slice(before);
    assert.ok(voices.length >= 1 && voices.length <= 3);
    assert.ok(voices.every(v => v.starts.length === 1 && v.starts[0] === 12), 'partials strike together rather than queuing notes');
    assert.ok(voices.every(v => v.stops[0] <= 12.6));
  }
  const opening = fixture(), funding = fixture();
  opening.controller.play('opening'); funding.controller.play('funding', 'funding');
  assert.ok(funding.voices[0].frequency.events.at(-1)[0] < opening.voices[0].frequency.events.at(-1)[0]);
  const peak = f => Math.max(...f.gains.flatMap(g => g.gain.events.map(e => e[0])));
  assert.ok(peak(funding) > peak(opening));
  assert.ok(peak(funding) < .2);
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
  assert.equal(f.voices.length, 2);
});

test('new reveals replace earlier accents and owner cleanup never stops a subsequent screen or ambience', () => {
  const f = fixture();
  const ambience = f.ctx.createOscillator();
  f.controller.play('bronze', 'intro');
  const old = f.voices.slice(1);
  f.controller.play('funding', 'funding');
  assert.ok(old.every(v => v.disconnected));
  const current = f.voices.slice(4);
  f.controller.stop('intro');
  assert.ok(current.every(v => !v.disconnected));
  f.controller.stop('funding');
  assert.ok(current.every(v => v.disconnected));
  assert.equal(ambience.stops.length, 0);
  assert.equal(ambience.disconnected, false);
  assert.ok(f.gains.every(g => g.disconnected));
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
  reveal(); assert.equal(f.voices.length, 2);
  context.isPaused = true; listeners.get('venus-pause')();
  assert.ok(f.voices.every(v => v.disconnected));
  reveal(); assert.equal(f.voices.length, 2);
  context.introReplay.open = true;
  reveal(); assert.equal(f.voices.length, 4);
  context.document.hidden = true; listeners.get('visibilitychange')();
  reveal(); assert.equal(f.voices.length, 4);
  assert.ok(f.voices.every(v => v.disconnected));
  context.document.hidden = false; context.isPaused = false; context.introReplay.open = false;
  context.globalVolume = 0; reveal(); assert.equal(f.voices.length, 4);
  context.globalVolume = 1; context.isInfoModalOpen = () => true;
  reveal(); assert.equal(f.voices.length, 4);
  context.isInfoModalOpen = () => false; context.sceneEntry.isConnected = false;
  reveal(); assert.equal(f.voices.length, 4);
});
