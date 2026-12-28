import test from 'node:test';
import assert from 'node:assert/strict';
import { broadcastSentences, rememberBroadcast } from '../app/one/radioHistory.ts';

test('broadcast history contains full sentences without price sentences or preview entries', () => {
  const history = [{ id: 'heard', text: 'An altar group. One thousand dollars. A bronze head!' }];
  assert.deepEqual(broadcastSentences(history).map(entry => entry.text), ['An altar group.', 'A bronze head!']);
  assert.deepEqual(broadcastSentences([]), []);
  assert.deepEqual(broadcastSentences([{ id: 'heard', text: 'A bronze plaque' }]).map(entry => entry.text), ['A bronze plaque.']);
  assert.ok(broadcastSentences(history).every(entry => entry.broadcastId === 'heard'));
});

test('new broadcasts take priority, repeated broadcasts move to the front and recent history is bounded', () => {
  let history = [];
  for (let i = 0; i < 20; i++) history = rememberBroadcast(history, { id: String(i), text: `Broadcast ${i}.` });
  assert.equal(history.length, 12);
  assert.equal(history[0].id, '19');
  history = rememberBroadcast(history, { id: '15', text: 'A repeated announcement.' });
  assert.equal(history[0].id, '15');
  assert.equal(history.filter(entry => entry.id === '15').length, 1);
  assert.equal(history.length, 12);
  assert.equal(broadcastSentences(history)[0].text, 'A repeated announcement.');
});
