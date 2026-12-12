const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const source = fs.readFileSync('public/episode-one/idia-bodysuit.js','utf8').replaceAll('export ', '');
const {createHeadMask} = vm.runInNewContext(source + '\n({createHeadMask})');
const playerSource = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
const playerHeadBone = vm.runInNewContext(playerSource.match(/const headBone = (\/[^\n]+\/);/)[1]);
for(const name of ['head.x','headx','Head','mixamorig:Head','DEF-head','Bip01 Head'])test('head weights match '+name+' without affecting torso or muse bones', () => {
 const root={name:'root'},neck={name:'neckx',parent:root},head={name,parent:neck},ear={name:'ear_l',parent:head};
 const skeleton={bones:[root,neck,head,ear,{name:'leg',parent:root},{name:'HEAD3',parent:root}]};
 const attrs = rows => Object.fromEntries(['getX','getY','getZ','getW'].map((name,k)=>[name,i=>rows[i][k]]));
 const indices={count:5,...attrs([[4,0,0,0],[2,0,0,0],[2,1,0,0],[3,5,0,0],[5,0,0,0]])};
 const weights=attrs([[1,0,0,0],[1,0,0,0],[.5,.5,0,0],[.75,.25,0,0],[1,0,0,0]]);
 const geometry={getAttribute:n=>n==='skinIndex'?indices:weights};
 assert.deepEqual(Array.from(createHeadMask(geometry,skeleton,playerHeadBone)),[0,1,.5,.75,0]);
 if (['head.x', 'headx'].includes(name)) {
  assert.deepEqual(Array.from(createHeadMask(geometry,skeleton)),[0,1,.5,.75,0]);
 }
 assert.equal(createHeadMask({getAttribute:()=>null},skeleton),null);
 const torsoOnly={getAttribute:n=>n==='skinIndex'?{count:1,...attrs([[4,0,0,0]])}:attrs([[1,0,0,0]])};
 assert.equal(createHeadMask(torsoOnly,skeleton,playerHeadBone),null);
});

test('head finish overrides colour, metalness and roughness only within its mask', () => {
 const {applyBodysuitHead}=vm.runInNewContext(source+'\n({applyBodysuitHead})');
 const attr={count:1,getX:()=>0,getY:()=>0,getZ:()=>0,getW:()=>0};
 const weights={getX:()=>1,getY:()=>0,getZ:()=>0,getW:()=>0};
 const geometry={getAttribute:n=>n==='skinIndex'?attr:weights,setAttribute(){}};
 const material={metalness:.1,roughness:.4};
 class Color {constructor(value){this.value=value}}
 class BufferAttribute {constructor(array,size){this.array=array;this.itemSize=size}}
 applyBodysuitHead({Color,BufferAttribute},{geometry,skeleton:{bones:[{name:'headx'}]}},material);
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <emissivemap_fragment>'};
 material.onBeforeCompile(shader);
 assert.equal(shader.uniforms.idiaHeadBronze.value.value,'#52311B');
 assert.match(shader.fragmentShader,/roughnessFactor = mix\(roughnessFactor, 0.35, bronzeHead\)/);
 assert.match(shader.fragmentShader,/metalnessFactor = mix\(metalnessFactor, 1.0, bronzeHead\)/);
 assert.match(shader.fragmentShader,/totalEmissiveRadiance \*= 1.0 - bronzeHead/);
 assert.equal(material.metalness,.1);assert.equal(material.roughness,.4);
});
