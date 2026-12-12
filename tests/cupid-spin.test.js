const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one.js', 'utf8');
const start = source.indexOf('        function smoothCupidSpinProgress');
const end = source.indexOf('        function dialogueTurnGapMs', start);
const { smoothCupidSpinProgress } = vm.runInNewContext(source.slice(start, end) + '\n({ smoothCupidSpinProgress })');

test('spin eases to rest without reversing or jumping at its endpoint', () => {
  assert.equal(smoothCupidSpinProgress(0), 0);
  assert.equal(smoothCupidSpinProgress(1), 1);
  assert.equal(smoothCupidSpinProgress(0.5), 0.5);
  let previous = 0;
  for (let i = 1; i <= 100; i++) {
    const current = smoothCupidSpinProgress(i / 100);
    assert.ok(current >= previous);
    previous = current;
  }
  assert.ok(1 - smoothCupidSpinProgress(0.999) < 0.00000002);
});

test('Cupid spins finish on whole turns and retain their final orientation', () => {
  const triggerStart = source.indexOf('            triggerExcitedSpin(');
  const triggerEnd = source.indexOf('\n            }', triggerStart) + 14;
  const updateStart = source.indexOf('                if (this.excitementSpinDuration > 0 &&');
  const updateEnd = source.indexOf('                if (this.model &&', updateStart);
  for (const random of [0.1, 0.9]) {
    const guard = { isMother: false, id: 1, hasLanded: true, model: { rotation: { y: 0.4 } }, excitementSpinDuration: 0, state: 'walking' };
    const context = { guard, smoothCupidSpinProgress, renderDialogueStarburst() {}, narrateExcitedAction() {}, Math: Object.assign(Object.create(Math), { random: () => random }) };
    vm.createContext(context);
    vm.runInContext(`guard.spin = ({ ${source.slice(triggerStart, triggerEnd)} }).triggerExcitedSpin; guard.tick = function(delta) { ${source.slice(updateStart, updateEnd)} };`, context);
    guard.spin(3);
    const turns = guard.excitementSpinTurns;
    assert.ok(Number.isInteger(turns));
    guard.tick(2.999);
    const before = guard.model.rotation.y;
    guard.tick(0.0011);
    assert.ok(Math.abs(guard.model.rotation.y - before) < 0.000001);
    assert.ok(Math.abs(guard.model.rotation.y - (0.4 + Math.PI * 2 * turns)) < 0.000001);
    assert.equal(guard.excitementSpinDuration, 0);
  }
});
