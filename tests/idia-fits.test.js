const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const read=name=>fs.readFileSync('public/episode-one/'+name,'utf8').replace(/^import .*;\n/gm,'').replaceAll('export ','');
const {applyIdiaFit}=vm.runInNewContext(read('idia-bodysuit.js')+'\n'+read('idia-fits.js')+'\n({applyIdiaFit})');
test('Idia(Q) always uses the leopard texture and dark metal head',()=>{
 class Color{constructor(value){this.value=value}set(value){this.value=value}}
 class BufferAttribute{constructor(array,size){this.array=array;this.itemSize=size}}
 const indices={count:1,getX:()=>0,getY:()=>0,getZ:()=>0,getW:()=>0};
 const weights={getX:()=>1,getY:()=>0,getZ:()=>0,getW:()=>0};
 const mesh={skeleton:{bones:[{name:'headx'}]},geometry:{computeBoundingBox(){},boundingBox:{min:{x:0,y:0,z:0},max:{x:1,y:1,z:1}},getAttribute:n=>n==='skinIndex'?indices:weights,setAttribute(){}}};
 const mat={color:new Color(),emissive:new Color(),clearcoat:1},map={};
 applyIdiaFit({Color,BufferAttribute},mesh,mat,map);
 assert.equal(mat.color.value,0xffffff);
 assert.equal(mat.map,map);
 assert.equal(mat.envMap,null);
 assert.equal(mat.customProgramCacheKey(),'idia-dark-metal-head-v5');
});

test('accessories stay silver',()=>{
 const {applyIdiaSilver}=vm.runInNewContext(read('idia-fits.js')+'\n({applyIdiaSilver})');
 const material={color:{set(value){this.value=value}},clearcoat:1};
 const silverEnv={};
 applyIdiaSilver(material,silverEnv);
 assert.equal(material.color.value,'#d8dce2');
 assert.equal(material.envMap,silverEnv);
 assert.equal(material.roughness,.04);
});

test('Idia(Q) hides the three Muse groups and leaves other nodes visible', () => {
 const hide = vm.runInNewContext(read('idia-fits.js') + '\nhideIdiaQMuses');
 const nodes = ['MuseOne', 'musetwo', 'Muse_Three.001', 'musefour', 'shoes', 'body'].map(name => ({ name, visible: true }));
 hide({ traverse: visit => nodes.forEach(visit) });
 assert.deepEqual(nodes.map(node => node.visible), [false, false, false, true, true, true]);
});
