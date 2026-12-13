const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('CUPID identities follow the selected guard and the current escort assignment', () => {
  const script = fs.readFileSync('public/episode-one.js', 'utf8');
  const fields = {};
  const guardsById = [{ guardName: 'CUPID-II' }, { guardName: 'CUPID-IV' }];
  const scene = vm.createContext({
    guardsById, idiaEscortCupid: guardsById[0],
    document: { getElementById(id) {
      if (id === 'cupid-id-headshot') return null;
      return fields[id] ??= {};
    } },
  });
  vm.runInContext(script.slice(script.indexOf('function updateCupidIdCard'), script.indexOf('function openCupidIdCard')), scene);
  for (const escort of guardsById) {
    scene.idiaEscortCupid = escort;
    guardsById.forEach((guard, i) => {
      scene.updateCupidIdCard(i);
      const loyal = guard === escort;
      assert.equal(fields['cupid-id-name'].textContent, guard.guardName);
      assert.equal(fields['cupid-behavior'].textContent, loyal ? 'Loyal' : 'Obstructive');
      assert.equal(fields['cupid-ability'].textContent, loyal ? 'Companionship' : 'Encirclement');
      assert.equal(fields['cupid-trait'].textContent, loyal ? 'Threat' : 'Eliminable');
      assert.equal(fields['cupid-trait-value'].textContent, loyal ? 'None' : 'No');
    });
  }
});
