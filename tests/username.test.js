const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(file, imports = {}, globals = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { ...globals, module, exports: module.exports, require: name => imports[name] ?? require(name) });
  return module.exports;
}

test('generateUsername always prefixes Unconditional_ with a title-cased deduplicated fruit, vegetable, or grain', () => {
  const { FRUITS, VEGETABLES, GRAINS, USERNAME_WORDS, USERNAME_PREFIX, formatUsername, generateUsername, isValidUsername } = load('app/one/username.ts');
  assert.ok(FRUITS.length >= 20);
  assert.ok(VEGETABLES.length >= 20);
  assert.ok(GRAINS.length >= 10);
  assert.equal(USERNAME_WORDS.length, FRUITS.length + VEGETABLES.length + GRAINS.length);
  assert.equal(new Set(USERNAME_WORDS).size, USERNAME_WORDS.length, 'username word list should not contain duplicates');
  for (let i = 0; i < USERNAME_WORDS.length; i++) {
    const name = generateUsername(() => (i + 0.5) / USERNAME_WORDS.length);
    assert.equal(name, formatUsername(`${USERNAME_PREFIX}${USERNAME_WORDS[i]}`));
    assert.equal(isValidUsername(name), true);
  }
  assert.equal(generateUsername(() => 1), formatUsername(`${USERNAME_PREFIX}${USERNAME_WORDS[USERNAME_WORDS.length - 1]}`));
  assert.equal(generateUsername(() => -1), formatUsername(`${USERNAME_PREFIX}${USERNAME_WORDS[0]}`));
});

test('ensureUsername generates once, persists in storage, upgrades legacy lowercase names, and reuses valid stored names', () => {
  const { ensureUsername, USERNAME_STORAGE_KEY } = load('app/one/username.ts');
  const store = new Map();
  const storage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
  const first = ensureUsername(storage, () => 0);
  assert.equal(first, 'Unconditional_Mango');
  assert.equal(store.get(USERNAME_STORAGE_KEY), 'Unconditional_Mango');
  // Subsequent calls reuse the stored username instead of overwriting it.
  const second = ensureUsername(storage, () => 0.5);
  assert.equal(second, 'Unconditional_Mango');
  // Legacy lowercase stored usernames are upgraded to Title Case in place.
  store.set(USERNAME_STORAGE_KEY, 'unconditional_guava');
  const upgraded = ensureUsername(storage, () => 0.5);
  assert.equal(upgraded, 'Unconditional_Guava');
  assert.equal(store.get(USERNAME_STORAGE_KEY), 'Unconditional_Guava');
  // Corrupted stored values are replaced with a fresh valid username.
  store.set(USERNAME_STORAGE_KEY, 'not-valid!');
  const repaired = ensureUsername(storage, () => 0.5);
  assert.match(repaired, /^Unconditional_[A-Z][a-z]+$/);
  assert.equal(store.get(USERNAME_STORAGE_KEY), repaired);
});

test('EpisodePlayerUsername renders the provided username in title case above the map', () => {
  const { PlayerUsernameContext, EpisodePlayerUsername } = load('app/one/PlayerUsername.tsx');
  const emptyHtml = renderToStaticMarkup(
    React.createElement(PlayerUsernameContext.Provider, { value: null }, React.createElement(EpisodePlayerUsername)),
  );
  assert.equal(emptyHtml, '');
  const populatedHtml = renderToStaticMarkup(
    React.createElement(PlayerUsernameContext.Provider, { value: 'unconditional_guava' }, React.createElement(EpisodePlayerUsername)),
  );
  assert.match(populatedHtml, /id="episode-player-username"/);
  assert.ok(populatedHtml.includes('Unconditional_Guava'));
});

test('EpisodeExperience places EpisodePlayerUsername inside #episode-stats above #episode-scene-map and VenusFund uses it in the certificate', () => {
  const experience = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const statsIndex = experience.indexOf('id="episode-stats"');
  const usernameIndex = experience.indexOf('<EpisodePlayerUsername />');
  const mapIndex = experience.indexOf('id="episode-scene-map"');
  assert.ok(statsIndex > 0 && usernameIndex > statsIndex && mapIndex > usernameIndex,
    'EpisodePlayerUsername must be rendered inside #episode-stats above #episode-scene-map');

  const venusFund = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
  assert.match(venusFund, /\{username \?\? "The player"\} hereby acknowledges the unconditional return of the Benin Bronzes/);
});
