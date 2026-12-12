const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one.js', 'utf8');
const start = source.indexOf('            triggerExcitedJump(');
const end = source.indexOf('            triggerAnxiousHop(', start);

test('distracted jumps retain their movement and sound without an excited starburst', () => {
  let sounds = 0;
  const bursts = [];
  const guard = { isMother: false, id: 1, model: {}, hasLanded: true, excitementJumpDuration: 0 };
  const sandbox = { guard, narrateExcitedAction() {}, playBoingSound: () => sounds++, renderDialogueStarburst: label => bursts.push(label) };
  vm.createContext(sandbox);
  vm.runInContext(`guard.jump = ({ ${source.slice(start, end)} }).triggerExcitedJump;`, sandbox);
  guard.jump(false);
  assert.equal(guard.excitementJumpDuration, 0.78);
  assert.equal(guard.excitementJumpHeight, 8.5);
  assert.equal(sounds, 1);
  assert.deepEqual(bursts, []);
  guard.excitementJumpDuration = 0;
  guard.jump();
  assert.equal(sounds, 2);
  assert.equal(bursts.length, 1);
  assert.ok(['OMG', 'EXCITED'].includes(bursts[0]));
});
