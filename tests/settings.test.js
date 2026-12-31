const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function preferences(localStorage) {
  const source = readFileSync('public/episode-one/preferences.js', 'utf8');
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { exports, localStorage });
  return exports;
}

test('preferences persist across sessions with captions, hints and map enabled by default', () => {
  const storage = new Map();
  const store = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
  const { readPreferences, savePreferences, defaults } = preferences(store);
  const values = readPreferences();
  assert.ok(values.captions && values.hints && values.minimap);
  values.walkingStyle = 'turbo';
  values.hints = false;
  values.quality = 'Low';
  values.sensitivity = 185;
  savePreferences(values);
  assert.deepEqual({ ...preferences(store).readPreferences() }, { ...values });
  savePreferences(defaults);
  assert.deepEqual(readPreferences(), defaults);
});

test('invalid settings fall back individually and blocked storage is safe', () => {
  const { readPreferences, defaults } = preferences({
    getItem: () => JSON.stringify({ effects: -1, music: 101, shadows: 'false', quality: 'Ultra', walkingStyle: 'sprint', cameraDistance: 'Orbit', master: 0 }),
  });
  assert.deepEqual({ ...readPreferences() }, { ...defaults, master: 0 });
  const blocked = preferences({});
  blocked.savePreferences(defaults);
  assert.deepEqual(blocked.readPreferences(), blocked.defaults);
});

test('master scales each channel independently', () => {
  const { volume } = preferences({});
  const settings = { master: 50, auctioneer: 80, effects: 0, music: 100 };
  assert.equal(volume(settings, 'auctioneer'), 0.4);
  assert.equal(volume(settings, 'effects'), 0);
  assert.equal(volume(settings, 'music'), 0.5);
});

test('Restitution FM starts off even when an earlier version saved it on', () => {
  const { readPreferences } = preferences({
    getItem: () => JSON.stringify({ restitutionFm: true, music: 40 }),
  });
  assert.equal(readPreferences().fmGameplay, false);
  assert.equal(readPreferences().music, 40);
});
