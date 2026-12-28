const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
const start = source.indexOf('export function findGumPopStartTime(');
const end = source.indexOf('/**', start);
const findStart = vm.runInNewContext(source.slice(start, end).replace('export function', 'function') + '\nfindGumPopStartTime;', { GUM_POP_PEAK: .2 });

test('Meet Venus seeks near the inflated bubble collapse, ignoring earlier flat chewing pulses', () => {
  const sizes = [[.18,.09,.029], [.01,.007,.005], [.0047,.0047,.0047], [.258,.258,.258], [.83,.83,.83], [.0037,.0037,.0037]];
  const track = { name: 'Bone013.scale', times: [ .833, 1.333, 2.333, 2.667, 3, 3.042 ], values: sizes.flat() };
  const time = findStart({ tracks: [track] }, 'Bone013');
  assert.ok(Math.abs(time - 2.862) < .0001);
  assert.ok(time > 2.667 && time < 3, 'first frame begins with the bubble already inflated');
  assert.ok(3.042 - time < .2, 'pop follows within a fraction of a second');
  assert.equal(findStart({ tracks: [track] }, 'OtherBone'), 0);
  assert.equal(findStart(null), 0);
  assert.equal(findStart({ tracks: [{ ...track, values: new Array(18).fill(.02) }] }, 'Bone013'), 0);
});
