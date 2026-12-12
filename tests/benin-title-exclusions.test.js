const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const moduleStub = { exports: {} };
const code = ts.transpileModule(fs.readFileSync('lib/server/ebay-archive.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
vm.runInNewContext(code, { module: moduleStub, exports: moduleStub.exports, require: () => ({}), process, console });
const { isExcludedBeninTitle, isIyobaIdiaListingTitle } = moduleStub.exports;

test('Brutish Museum book titles are excluded with singular, plural, optional article and punctuation', () => {
  for (const title of [
    'Benin: The Brutish Museums',
    'Benin Brutish Museums',
    'Benin Brutish Museum',
    'BENIN THE BRUTISH MUSEUM',
    'Benin: Brutish—Museums',
    'Benin Brutish   Museum: a new edition',
  ]) assert.equal(isExcludedBeninTitle(title), true, title);
});

test('British Museum bronze titles remain eligible and existing exclusions remain active', () => {
  assert.equal(isExcludedBeninTitle('Benin bronze plaque British Museum'), false);
  for (const title of ['Benin Dan Hicks', 'Benin paperback', 'Benin Yoruba statue']) {
    assert.equal(isExcludedBeninTitle(title), true, title);
  }
});

test('Idia searches require a named Idia or an Idia object from Benin', () => {
  for (const title of ['Iyoba Idia pendant', 'Masque de la Reine Idia', 'Benin Idia bronze head']) {
    assert.equal(isIyobaIdiaListingTitle(title), true, title);
  }
  for (const title of ['Benin bronze plaque', 'Benin Oba bronze head', 'Idia Shroud figurine', 'Hermès Royal Treasure of Benin']) {
    assert.equal(isIyobaIdiaListingTitle(title), false, title);
  }
});
