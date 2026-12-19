const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('runtime panel shows the vehicle total below population counts and refreshes every quarter second', () => {
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const panel = markup.match(/<dl id="game-population"[^>]*>([\s\S]*?)<\/dl>/)[1];
  assert.deepEqual([...panel.matchAll(/<dt>([^<]+)<\/dt>/g)].map(match => match[1]),
    ['Runtime', 'Players', 'CUPIDs', 'Vehicles']);
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const vehicles = [{ state: 'parked' }, { route: {} }, { state: 'cruise' }];
  const vehicleCount = new Function('traffic',
    source.slice(source.indexOf('function vehicleCount()'), source.indexOf('function reset()')) +
    'return vehicleCount;')(vehicles);
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  const field = {};
  const update = new Function('street', 'trafficCount',
    runtime.slice(runtime.indexOf('let nextTrafficReadout'), runtime.indexOf('const episodeTimecode')) +
    'let sceneTime; return t => { sceneTime = t; updateTrafficReadout(); };')({ vehicleCount }, field);
  update(0);
  assert.equal(field.textContent, '3');
  vehicles.pop();
  update(.1);
  assert.equal(field.textContent, '3');
  update(.25);
  assert.equal(field.textContent, '2');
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

test('the collection bus leads Venus and recovers around traffic', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const bus = { x: 3.45, z: 10, a: Math.PI, rate: 2.2, travel: 0 };
  const player = { x: 5, z: 40 };
  let blocked = false;
  const follow = new Function('collectionBus', 'player', 'occupied', 'C', 'PI',
    source.slice(source.indexOf('function followWithCollectionBus'), source.indexOf('function collectionBusRoof')) +
    'return followWithCollectionBus;')(bus, player, () => blocked,
    (n, min, max) => Math.max(min, Math.min(max, n)), Math.PI);
  follow(.025);
  assert.equal(bus.z, 47);
  blocked = true;
  player.z = 53;
  follow(.025);
  assert.ok(bus.z < 53, 'never relocates into occupied space');
  blocked = false;
  follow(.025);
  assert.equal(bus.z, 60);
  player.z = 52;
  follow(.025);
  assert.equal(bus.z, 45);
  assert.equal(bus.a, 0);
});
