import test from 'node:test';
import assert from 'node:assert/strict';
import { announcedBronzeTarget } from '../public/episode-one/announced-bronze-target.js';
import { buildTacticalDirectory, TACTICAL_MAP_COLORS } from '../public/episode-one/tactical-map.js';

test('RB² proximity follows only the latest announced bronze', () => {
  const targets = [
    { id: 'announced', x: 10, y: 2, z: 15 },
    { id: 'unannounced', x: 1, y: 2, z: 1 },
  ];
  assert.deepEqual(announcedBronzeTarget(targets, 'announced'), [targets[0]]);
  assert.deepEqual(announcedBronzeTarget(targets, 'announced', 'announced'), []);
  assert.deepEqual(announcedBronzeTarget(targets, 'missing'), []);
  assert.deepEqual(announcedBronzeTarget(targets, null), []);
});

test('the tactical map shows every placed bronze with one red marker type', () => {
  const directory = buildTacticalDirectory({}, {
    venus: { x: 0, z: 0 },
    bronzes: [
      { id: 'eligible', name: 'Bronze head', x: 2, z: 3 },
      { id: 'ineligible', name: 'Bronze figure', x: 4, z: 5 },
    ],
  });
  assert.equal(TACTICAL_MAP_COLORS.bronze, '#ef4444');
  assert.deepEqual(directory.bronzes.map(({ bronzeId, kind }) => [bronzeId, kind]), [
    ['eligible', 'bronze'], ['ineligible', 'bronze'],
  ]);
});
