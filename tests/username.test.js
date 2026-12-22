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

test('generateUsername always prefixes unconditional_ with a deduplicated fruit, vegetable, or grain', () => {
  const { FRUITS, VEGETABLES, GRAINS, USERNAME_WORDS, USERNAME_PREFIX, generateUsername, isValidUsername } = load('app/one/username.ts');
  assert.ok(FRUITS.length >= 20);
  assert.ok(VEGETABLES.length >= 20);
  assert.ok(GRAINS.length >= 10);
  assert.equal(USERNAME_WORDS.length, FRUITS.length + VEGETABLES.length + GRAINS.length);
  assert.equal(new Set(USERNAME_WORDS).size, USERNAME_WORDS.length, 'username word list should not contain duplicates');
  for (let i = 0; i < USERNAME_WORDS.length; i++) {
    const name = generateUsername(() => (i + 0.5) / USERNAME_WORDS.length);
    assert.equal(name, `${USERNAME_PREFIX}${USERNAME_WORDS[i]}`);
    assert.equal(isValidUsername(name), true);
  }
  assert.equal(generateUsername(() => 1), `${USERNAME_PREFIX}${USERNAME_WORDS[USERNAME_WORDS.length - 1]}`);
  assert.equal(generateUsername(() => -1), `${USERNAME_PREFIX}${USERNAME_WORDS[0]}`);
});

test('ensureUsername generates once, persists in storage, and reuses valid stored names', () => {
  const { ensureUsername, USERNAME_STORAGE_KEY } = load('app/one/username.ts');
  const store = new Map();
  const storage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
  const first = ensureUsername(storage, () => 0);
  assert.equal(first, 'unconditional_mango');
  assert.equal(store.get(USERNAME_STORAGE_KEY), 'unconditional_mango');
  // Subsequent calls reuse the stored username instead of overwriting it.
  const second = ensureUsername(storage, () => 0.5);
  assert.equal(second, 'unconditional_mango');
  // Corrupted stored values are replaced with a fresh valid username.
  store.set(USERNAME_STORAGE_KEY, 'not-valid!');
  const repaired = ensureUsername(storage, () => 0.5);
  assert.match(repaired, /^unconditional_[a-z]+$/);
  assert.equal(store.get(USERNAME_STORAGE_KEY), repaired);
});

test('EpisodePlayerUsername renders the provided username above the map', () => {
  const { PlayerUsernameContext, EpisodePlayerUsername } = load('app/one/PlayerUsername.tsx');
  const emptyHtml = renderToStaticMarkup(
    React.createElement(PlayerUsernameContext.Provider, { value: null }, React.createElement(EpisodePlayerUsername)),
  );
  assert.equal(emptyHtml, '');
  const populatedHtml = renderToStaticMarkup(
    React.createElement(PlayerUsernameContext.Provider, { value: 'unconditional_guava' }, React.createElement(EpisodePlayerUsername)),
  );
  assert.match(populatedHtml, /id="episode-player-username"/);
  assert.ok(populatedHtml.includes('unconditional_guava'));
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
