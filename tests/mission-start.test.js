import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameplayTutorial, TUTORIAL_STORAGE_KEY } from '../public/episode-one/gameplay-tutorial.js';

test('completion requires explicit confirmation and releases mission systems only at GO', () => {
  const changes = [];
  const t = createGameplayTutorial({ getStorage: () => null, onChange: s => changes.push(s) });
  t.enter({ funded: true }); t.complete();
  t.update(100);
  assert.equal(t.snapshot.startPhase, 'complete');
  assert.equal(t.missionDelta(100), 0);
  t.setInputMode('gamepad');
  assert.equal(t.snapshot.inputMode, 'gamepad');
  assert.equal(t.beginAuction(), true);
  assert.equal(t.beginAuction(), false);
  for (const number of [3, 2, 1]) {
    assert.equal(t.snapshot.startNumber, number);
    assert.equal(t.suspended, true);
    assert.equal(t.missionDelta(1), 0);
    t.update(100); // A stalled frame cannot silently skip a number.
  }
  assert.equal(t.snapshot.startNumber, 'GO!');
  assert.equal(t.suspended, false);
  assert.equal(t.missionDelta(100), 0, 'the release frame cannot charge waiting time');
  t.update(.1);
  assert.equal(t.missionDelta(.1), .1);
  t.update(1);
  assert.equal(t.snapshot.handoff, false);
  assert.deepEqual(changes.filter(s => s.startPhase === 'countdown').map(s => s.startNumber), [3, 2, 1]);
  assert.equal(changes.filter(s => s.startPhase === 'go').length, 1);
});

test('skip, saved completion, saved dismissal and retry share the same launch sequence', () => {
  for (const route of ['skip', 'completed', 'dismissed', 'retry']) {
    const t = createGameplayTutorial({ getStorage: () => ({ getItem: key => key === TUTORIAL_STORAGE_KEY ? route : null, setItem() {} }) });
    t.enter({ funded: true, retry: route === 'retry' });
    if (route === 'skip') t.dismiss();
    assert.equal(t.snapshot.startNumber, 3, route);
    t.update(0);
    assert.equal(t.snapshot.startNumber, 3, 'paused time never advances');
    assert.equal(t.missionDelta(1), 0);
    t.update(1); t.update(1); t.update(1);
    assert.equal(t.snapshot.missionReady, true);
    assert.equal(t.snapshot.startNumber, 'GO!');
  }
});
