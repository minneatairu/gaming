const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('CUPID identities follow the selected guard', () => {
  const script = fs.readFileSync('public/episode-one.js', 'utf8');
  const fields = {};
  const guardsById = [{ guardName: 'CUPID-II' }, { guardName: 'CUPID-IV' }];
  const scene = vm.createContext({
    guardsById,
    document: { getElementById(id) {
      if (id === 'cupid-id-headshot') return null;
      return fields[id] ??= {};
    } },
  });
  vm.runInContext(script.slice(script.indexOf('function updateCupidIdCard'), script.indexOf('function openCupidIdCard')), scene);
  guardsById.forEach((guard, i) => {
    scene.updateCupidIdCard(i);
    assert.equal(fields['cupid-id-name'].textContent, guard.guardName);
    assert.equal(fields['cupid-behavior'].textContent, 'Obstructive');
    assert.equal(fields['cupid-ability'].textContent, 'Encirclement');
    assert.equal(fields['cupid-trait'].textContent, 'Eliminable');
    assert.equal(fields['cupid-trait-value'].textContent, 'No');
  });
});
