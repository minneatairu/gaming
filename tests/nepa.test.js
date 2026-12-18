const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync('public/episode-one/nepa.js', 'utf8');
const createPowerCycle = new Function(source.replaceAll('export ', '') + '\nreturn createPowerCycle;')();

test('starts powered silently, then alternates normal outages and restorations', () => {
  const events = [];
  const advance = createPowerCycle(v => events.push(v), cue => events.push(cue), () => 0.5);
  advance(0);
  advance(59);
  assert.deepEqual(events, [false]);
  advance(1);
  advance(29);
  assert.deepEqual(events, [false, true, 'off']);
  advance(1);
  advance(59);
  assert.deepEqual(events, [false, true, 'off', false, 'on']);
  advance(1);
  assert.deepEqual(events.slice(-2), [true, 'off']);
});

test('starts dark silently, briefly restores power and schedules another outage interval', () => {
  const events = [];
  const advance = createPowerCycle(v => events.push(v), cue => events.push(cue), () => 0);
  advance(0);
  advance(14);
  assert.deepEqual(events, [true]);
  advance(1);
  advance(1);
  assert.deepEqual(events, [true, false, 'on']);
  advance(1);
  advance(14);
  assert.deepEqual(events, [true, false, 'on', true, 'off']);
  advance(1);
  assert.deepEqual(events.slice(-2), [false, 'on']);
});
