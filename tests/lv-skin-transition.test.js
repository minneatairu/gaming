const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = readFileSync('public/episode-one.js', 'utf8');

test('LV skin blends in and out and preserves its progress when triggered again', () => {
  const original = { map: {}, clone() { return { ...this }; } };
  const node = { isMesh: true, uuid: 'body', userData: {}, material: original };
  const mother = {
    isMother: true, model: { traverse(fn) { fn(node); } },
    originalMaterials: new Map([['body', original]]), lvShoeMeshes: new Set(),
    lvTransitionMaterials: new Map(), lvBlend: { value: 0 }, lvBlendProgress: 0,
  };
  const sandbox = { mother, lvMaterial: { map: {} }, THREE: { MathUtils: { clamp: (n, a, b) => Math.min(b, Math.max(a, n)) } } };
  vm.createContext(sandbox);
  const trigger = source.slice(source.indexOf('            triggerLVPattern('), source.indexOf('            speak(text'));
  vm.runInContext(`mother.trigger = ({ ${trigger} }).triggerLVPattern;`, sandbox);
  const start = source.indexOf('                if (this.isMother && this.isLVActive)');
  const end = source.indexOf('                if (this.isMother && this.isSecondMama', start);
  vm.runInContext(`mother.tick = function(delta) { ${source.slice(start, end)} };`, sandbox);
  mother.trigger(20);
  assert.equal(mother.lvBlend.value, 0);
  const transitionMaterial = node.material;
  mother.tick(0.75);
  assert.equal(mother.lvBlend.value, 0.5);
  mother.trigger(20);
  assert.equal(mother.lvBlend.value, 0.5);
  assert.equal(node.material, transitionMaterial);
  mother.tick(0.75);
  assert.equal(mother.lvBlend.value, 1);
  mother.tick(17);
  mother.tick(0.75);
  assert.equal(mother.lvBlend.value, 0.5);
  mother.tick(0.75);
  mother.tick(0.75);
  assert.equal(mother.lvBlend.value, 0);
  assert.equal(node.material, original);
  assert.equal(mother.isLVActive, false);
  const shader = { uniforms: {}, fragmentShader: '#include <map_fragment>' };
  transitionMaterial.onBeforeCompile(shader);
  assert.equal(shader.uniforms.lvBlend, mother.lvBlend);
  assert.match(shader.fragmentShader, /mix\(diffuseColor.rgb, lvTexel.rgb, lvBlend\)/);
});
