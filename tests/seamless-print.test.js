import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PRINT_SAMPLED, seamlessPrint } from '../public/episode-one/seamless-print.js';
import { tintPrint } from '../public/episode-one/venus-style.js';

test('the print ignores how her skin is unwrapped, and bronze and wardrobe tints still go over it', () => {
  const material = {
    customProgramCacheKey: () => 'head',
    onBeforeCompile(shader) { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nBRONZE'); },
  };
  seamlessPrint(material);
  tintPrint(material, { value: [-1, 0, 0] });
  const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <map_pars_fragment>\n#include <map_fragment>' };
  material.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /vPrintAt = position/);
  assert.doesNotMatch(shader.fragmentShader, /vMapUv|#include <map_fragment>/);
  const order = ['printAround();', PRINT_SAMPLED, 'furLight * venusTint', 'BRONZE'].map(part => shader.fragmentShader.lastIndexOf(part));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? 0)), order.join());
  assert.equal(material.customProgramCacheKey(), 'head-seamless-print-venus-print');
});

test('only Venus on two legs wears it', () => {
  const player = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(player, /if \(finish\.map === leopardMap\) \{\s+if \(venus\) \{\s+seamlessPrint\(finish\);/);
});
