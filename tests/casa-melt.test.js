const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', 'public', 'assets');
const page = fs.readFileSync(path.join(root, 'aistudio', '3d_biped_to_quadruped_transformation_059374fb.html'), 'utf8');

test('/casa loads light copies of both models', () => {
  for (const name of ['venus', 'quad']) {
    assert.ok(page.includes(`'/assets/casa/${name}.glb'`), `${name} is loaded from the site`);
    assert.ok(fs.statSync(path.join(root, 'casa', `${name}.glb`)).size < 2_000_000, `${name}.glb stays under 2 MB`);
  }
});

test('/casa skin, shadow and particles all follow one melt front', () => {
  assert.equal(page.split('0.88 * _mField + morphUneven(vMeltWPos)').length, 2);
  assert.equal(page.split('0.88 * _smField + morphUneven(vMeltWPos)').length, 2);
  assert.equal(page.split('0.88 * evalMorphField(srcW) + morphUneven(srcW)').length, 2);
});
