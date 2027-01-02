const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, imports = {}, globals = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { ...globals, module, exports: module.exports, require: name => imports[name] ?? require(name) });
  return module.exports;
}

test('prompt-based username utilities pick between the two prompts, strip spaces/unsupported characters, format live usernames, and persist confirmed values', () => {
  const {
    USERNAME_PREFIX,
    USERNAME_STORAGE_KEY,
    USERNAME_PROMPTS,
    pickUsernamePrompt,
    sanitizeUsernameSuffix,
    buildUsername,
    formatUsername,
    isValidUsername,
    readStoredUsername,
    saveUsername,
  } = load('app/one/username.ts');

  assert.equal(USERNAME_PREFIX, 'Unconditional_');
  assert.deepEqual(Array.from(USERNAME_PROMPTS), [
    'Your alias is Unconditional + the last thing you ate.',
    'Your alias is Unconditional + the last thing you bought.',
  ]);
  assert.equal(pickUsernamePrompt(() => 0), 'Your alias is Unconditional + the last thing you ate.');
  assert.equal(pickUsernamePrompt(() => 0.49), 'Your alias is Unconditional + the last thing you ate.');
  assert.equal(pickUsernamePrompt(() => 0.5), 'Your alias is Unconditional + the last thing you bought.');
  assert.equal(pickUsernamePrompt(() => 0.99), 'Your alias is Unconditional + the last thing you bought.');

  // Sanitization removes spaces and unsupported characters.
  assert.equal(sanitizeUsernameSuffix('  guava  '), 'guava');
  assert.equal(sanitizeUsernameSuffix('Iced Coffee! @#$'), 'IcedCoffee');
  assert.equal(sanitizeUsernameSuffix('   !!!   '), '');
  assert.equal(buildUsername('guava'), 'Unconditional_Guava');
  assert.equal(buildUsername('Iced Coffee!'), 'Unconditional_IcedCoffee');
  assert.equal(buildUsername('PS5'), 'Unconditional_PS5');
  assert.equal(buildUsername('   !!!   '), '');
  assert.equal(formatUsername('unconditional_guava'), 'Unconditional_Guava');
  assert.equal(isValidUsername('Unconditional_Guava'), true);
  assert.equal(isValidUsername('Unconditional_'), false);
  assert.equal(isValidUsername('Unconditional_Bad Name'), false);

  // Persistence saves valid confirmed usernames and ignores invalid or empty values.
  const store = new Map();
  const storage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
  assert.equal(readStoredUsername(storage), null);
  assert.equal(saveUsername('   ', storage), null);
  assert.equal(store.has(USERNAME_STORAGE_KEY), false);

  assert.equal(saveUsername('Unconditional_Guava', storage), 'Unconditional_Guava');
  assert.equal(store.get(USERNAME_STORAGE_KEY), 'Unconditional_Guava');
  assert.equal(readStoredUsername(storage), 'Unconditional_Guava');

  // Legacy lowercase stored usernames upgrade cleanly on read.
  store.set(USERNAME_STORAGE_KEY, 'unconditional_mango');
  assert.equal(readStoredUsername(storage), 'Unconditional_Mango');

  // Corrupted stored values return null instead of auto-generating a name.
  store.set(USERNAME_STORAGE_KEY, 'not-valid!');
  assert.equal(readStoredUsername(storage), null);
});

test('gameplay, profile, map, onboarding and completion do not require player aliases', () => {
  for (const file of ['EpisodeExperience', 'EpisodeHud', 'EpisodeEntry', 'MissionBriefing']) {
    const source = fs.readFileSync(`app/one/${file}.tsx`, 'utf8');
    assert.doesNotMatch(source, /EpisodePlayerUsername|PlayerProfileUsernameRow|usePlayerUsername|readStoredUsername|<UsernameCreation/);
  }
  const source = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
  assert.doesNotMatch(source, /UsernameCreation|onViewCertificate|cert-sig-mark|saveUsername/);
});
