const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/episode-one/idia-bronze-material.js','utf8').replaceAll('export ','');
const api=vm.runInNewContext(source+'\n({applyIdiaBronzeMaterial,IDIA_BRONZE_COLOR})');
test('tonal bronze keeps surface maps disabled and anchors broad shades before skinning',()=>{
 const env={},material={color:{set(v){this.value=v;}},emissive:{set(v){this.value=v;}},map:{},normalMap:{},bumpMap:{},roughnessMap:{},metalnessMap:{},clearcoat:1};
 api.applyIdiaBronzeMaterial(material,env);
 assert.equal(material.color.value,api.IDIA_BRONZE_COLOR);
 for(const key of ['map','normalMap','bumpMap','roughnessMap','metalnessMap'])assert.equal(material[key],null);
 assert.equal(material.metalness,.45);assert.equal(material.roughness,.6);assert.equal(material.envMap,env);
 assert.equal(material.clearcoat,0);
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <skinning_vertex>',fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>'};
 material.onBeforeCompile(shader);
 assert.ok(shader.vertexShader.indexOf('vIdiaBronzePosition = position') < shader.vertexShader.indexOf('#include <skinning_vertex>'));
 assert.match(shader.fragmentShader,/smoothstep\(-0.65, 0.65/);
 assert.doesNotMatch(shader.fragmentShader,/texture2D|dFdx|dFdy/);
 assert.equal(material.customProgramCacheKey(),'idia-restored-warm-bronze-v6');
});
