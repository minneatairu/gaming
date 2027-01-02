import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('the society goes by its own name: none of its former ones is left in the game', () => {
  const former = new RegExp(['sister' + 'hood', 'benin ' + 'babes', 's' + 'b2', 's' + 'b²', 'society of the ' + 'home', 'xce' + '\\$', 'society-' + 'xc'].join('|'), 'i'), left = [];
  const look = folder => fs.readdirSync(folder, { withFileTypes: true }).forEach(entry => {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) return look(file);
    if (former.test(entry.name) || (/\.(js|mjs|ts|tsx|css|md)$/.test(entry.name) && former.test(fs.readFileSync(file, 'utf8')))) left.push(file);
  });
  ['app', 'components', 'docs', 'lib', 'public', 'tests', 'tools'].forEach(look);
  assert.deepEqual(left, []);
});
