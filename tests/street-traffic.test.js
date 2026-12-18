const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('traffic readout separates locations, counts yielding independently and shows roof rides', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const stats = new Function('traffic', 'player', 'turns', 'horns', 'detours',
    source.slice(source.indexOf('function trafficStats()'), source.indexOf('function reset()')) +
    'return trafficStats();');
  const vehicles = [{ state: 'parked' }, { route: {}, pedYield: true }, { state: 'cruise' }, { pedYield: true }];
  const player = { ride: null };
  assert.deepEqual(stats(vehicles, player, 8, 3, 1), {
    main: 2, side: 1, parked: 1, turns: 8, horns: 3, yielding: 2, detours: 1, riding: false,
  });
  player.ride = vehicles[2];
  assert.equal(stats(vehicles, player, 8, 3, 1).riding, true);
});

test('traffic panel below population refreshes every quarter second', () => {
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  assert.match(markup, /id="game-population"[\s\S]*?<\/div>\s*<section id="game-traffic"/);
  const fields = [...markup.matchAll(/data-traffic="(\w+)"/g)].map(([, traffic]) => ({ dataset: { traffic } }));
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  const indicator = {};
  let horns = 5;
  const update = new Function('street', 'trafficFields', 'ridingIndicator',
    runtime.slice(runtime.indexOf('let nextTrafficReadout'), runtime.indexOf('const episodeTimecode')) +
    'let sceneTime; return t => { sceneTime = t; updateTrafficReadout(); };')({
      trafficStats: () => ({ main: 7, side: 2, parked: 4, turns: 1, horns, yielding: 3, detours: 0, riding: horns > 5 }),
    }, fields, indicator);
  update(0);
  horns++;
  update(.1);
  assert.deepEqual(fields.map(f => f.textContent), ['7', '2', '4', '1', '5', '3', '0']);
  assert.equal(indicator.hidden, true);
  update(.25);
  assert.equal(fields[4].textContent, '6');
  assert.equal(indicator.hidden, false);
});

test('scripted jams wait for play and use a 15% chance per check', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(runtime, /const allowJams = cupidEntranceComplete && idiaPlayer\.hasWalked/);
  const simulate = new Function('roll', `
    const settings = { frequency: ${source.match(/frequency: ([\d.]+),/)[1]} };
    const Math = Object.create(globalThis.Math);
    Math.random = () => roll;
    let jams = 0;
    const jam = () => jams++;
    const rand = () => 12, nepa = false, pedestrians = [];
    ${source.slice(source.indexOf('const firstJamDelay'), source.indexOf('    jamTime = 0,'))} jamTime = 0;
    ${source.slice(source.indexOf('function advanceTraffic('), source.indexOf('  function frame(scene,'))}
    ${source.slice(source.indexOf('function update(dt) {', source.indexOf('function jam()')),source.indexOf('    if (nepa) {\n      spawnTimer'))}
    }
    advanceTraffic(60);
    advanceTraffic(13.9, null, [], true);
    const early = jams;
    advanceTraffic(.2, null, [], true);
    return [early, jams];
  `);
  assert.deepEqual(simulate(.1499), [0, 1]);
  assert.deepEqual(simulate(.15), [0, 0]);
});
