const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one/idia-sequence.js', 'utf8');
const code = source.slice(source.indexOf('export function idiaPushUpBeat'), source.indexOf('\n}', source.indexOf('export function idiaPushUpBeat')) + 2).replace('export ', '');
const { idiaPushUpBeat } = vm.runInNewContext(code + '\n({ idiaPushUpBeat })');

test('push-up sounds alternate at each half-cycle midpoint and follow clip duration', () => {
  for (const duration of [2, 4, 8]) {
    assert.equal(idiaPushUpBeat(0, duration), -1);
    assert.equal(idiaPushUpBeat(duration * 0.24, duration), -1);
    assert.equal(idiaPushUpBeat(duration * 0.25, duration), 0);
    assert.equal(idiaPushUpBeat(duration * 0.74, duration), 0);
    assert.equal(idiaPushUpBeat(duration * 0.75, duration), 1);
    assert.equal(idiaPushUpBeat(duration * 1.25, duration), 2);
    assert.equal(idiaPushUpBeat(duration * 1.75, duration), 3);
  }
  assert.equal(idiaPushUpBeat(1, 0), -1);
});
