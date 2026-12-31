import test from 'node:test';
import assert from 'node:assert/strict';
import { applySceneToneMapping } from '../public/episode-one/scene-look.js';
import { CINEMATIC_LOOK_PRESETS } from '../public/episode-one/cinematic-look.js';

test('the scene uses its soft-shadow curve while silver keeps its contrast', () => {
  const THREE = { CustomToneMapping: 5, ShaderChunk: { tonemapping_pars_fragment: 'before vec3 CustomToneMapping( vec3 color ) { return color; }' } };
  const renderer = {};
  applySceneToneMapping(THREE, renderer);
  applySceneToneMapping(THREE, renderer);
  const source = THREE.ShaderChunk.tonemapping_pars_fragment;
  assert.equal(renderer.toneMapping, THREE.CustomToneMapping);
  assert.equal(source.split('vec3 CustomToneMapping(').length, 2, 'installed once');
  assert.match(source, /#ifdef SILVER_FINISH\s+return ACESFilmicToneMapping/);
});

test('cutscene looks have no film grain', () => {
  for (const preset of Object.values(CINEMATIC_LOOK_PRESETS)) assert.equal('grain' in preset, false);
});
