import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as tone from '../public/episode-one/radio-tone.js';

const source = fs.readFileSync(new URL('../public/episode-one/story-radio.js', import.meta.url), 'utf8');
const { createStoryRadio } = vm.runInThisContext(`(({ fillCrackle, fillHiss }) => {
  ${source.replace(/^import .*$/gm, '').replaceAll('export ', '')}
  return { createStoryRadio };
})`)(tone);

function fakeContext() {
  const param = value => ({ value, cancelScheduledValues() {}, setTargetAtTime(next) { this.value = next; } });
  const live = new Set(), tapsAt = [];
  const node = extra => ({ connect(to) { return to; }, disconnect() {}, ...extra });
  return {
    live, tapsAt, currentTime: 0, sampleRate: 4000,
    createGain: () => node({ gain: param(1) }),
    createBiquadFilter: () => node({ frequency: param(0), Q: param(0), gain: param(0) }),
    createWaveShaper: () => node({}),
    createStereoPanner: () => node({ pan: param(0) }),
    createDelay: () => { const item = node({ delayTime: param(0) }); tapsAt.push(item); return item; },
    createBufferSource: () => {
      const item = node({ start() { live.add(item); }, stop() { live.delete(item); } });
      return item;
    },
    createBuffer: (_channels, length, rate) => {
      const data = new Float32Array(length);
      return { duration: length / rate, getChannelData: () => data };
    },
  };
}

test('static runs only while a story sound is on air', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const context = fakeContext(), output = {};
  const radio = createStoryRadio(() => ({ context, output, oldRadio: true }));
  assert.ok(radio.input('nepa'));
  assert.ok(context.tapsAt.length > 0, 'the sound echoes off the street');
  assert.equal(context.live.size, 0);
  radio.start('nepa', 3);
  assert.equal(context.live.size, 2);
  t.mock.timers.tick(2900);
  assert.equal(context.live.size, 2);
  t.mock.timers.tick(200); // The cue ends, then its static fades.
  t.mock.timers.tick(2000);
  assert.equal(context.live.size, 0);
  radio.start('cupids', Infinity);
  t.mock.timers.tick(60000);
  assert.equal(context.live.size, 2, 'the ring song stays on air until it ends');
  radio.stop('cupids');
  t.mock.timers.tick(2000);
  assert.equal(context.live.size, 0);
});

test('turning the old radio effect off removes static, and cutting scene audio starts afresh', () => {
  const context = fakeContext();
  let output = {}, oldRadio = false;
  const radio = createStoryRadio(() => ({ context, output, oldRadio }));
  radio.start('cupids', Infinity);
  assert.equal(context.live.size, 0);
  oldRadio = true;
  radio.start('cupids', Infinity);
  assert.equal(context.live.size, 2);
  oldRadio = false;
  const input = radio.input('cupids');
  assert.equal(context.live.size, 0);
  oldRadio = true;
  radio.start('cupids', Infinity);
  output = {};
  assert.notEqual(radio.input('cupids'), input);
  assert.equal(context.live.size, 0);
  assert.equal(createStoryRadio(() => ({ context: null, output: null })).input('nepa'), null);
});

test('close-up CUPID voices stay outside the radio', () => {
  const audio = fs.readFileSync(new URL('../public/episode-one/cupid-encirclement-audio.js', import.meta.url), 'utf8');
  for (const name of ['playSadHop', 'updateSolo']) {
    const body = audio.slice(audio.indexOf(`function ${name}(`));
    assert.match(body.slice(0, 300), /direct: output = radio/);
  }
});
