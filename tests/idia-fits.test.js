const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const read=name=>fs.readFileSync('public/episode-one/'+name,'utf8').replace(/^import .*;\n/gm,'').replaceAll('export ','');
const {applyIdiaFit}=vm.runInNewContext(read('idia-bodysuit.js')+'\n'+read('idia-bronze-material.js')+'\n'+read('idia-fits.js')+'\n({applyIdiaFit})');
test('switching fits clears old texture, reflection and shader state',()=>{
 class Color{constructor(value){this.value=value}set(value){this.value=value}}
 class BufferAttribute{constructor(array,size){this.array=array;this.itemSize=size}}
 const indices={count:1,getX:()=>0,getY:()=>0,getZ:()=>0,getW:()=>0};
 const weights={getX:()=>1,getY:()=>0,getZ:()=>0,getW:()=>0};
 const mesh={skeleton:{bones:[{name:'headx'}]},geometry:{computeBoundingBox(){},boundingBox:{min:{x:0,y:0,z:0},max:{x:1,y:1,z:1}},getAttribute:n=>n==='skinIndex'?indices:weights,setAttribute(){}}};
 const mat={color:new Color(),emissive:new Color(),clearcoat:1},map={},env={};
 for(const fit of ['leopard','bronze','leopard','bronze']){
  applyIdiaFit({Color,BufferAttribute},mesh,mat,fit,map,env);
  if(fit==='bronze'){
   assert.equal(mat.color.value,'#a66d43');assert.equal(mat.map,null);assert.equal(mat.envMap,env);
   assert.equal(mat.customProgramCacheKey(),'idia-restored-warm-bronze-v6');
  }else{
   assert.equal(mat.color.value,0xffffff);assert.equal(mat.map,map);assert.equal(mat.envMap,null);
   assert.equal(mat.customProgramCacheKey(),'idia-dark-metal-head-v5');
  }
 }
});

test('muses switch between matte bronze and dark brown leopard head finish',()=>{
 const {applyMuseFit}=vm.runInNewContext(read('idia-fits.js')+'\n({applyMuseFit})');
 const material={color:{set(value){this.value=value}},clearcoat:1};
 const bronzeEnv={},silverEnv={};
 for(const fit of ['bronze','leopard','bronze']){
  applyMuseFit(material,fit,bronzeEnv,silverEnv);
  const bronze=fit==='bronze';
  assert.equal(material.color.value,bronze?'#a04a07':'#52311B');
  assert.equal(material.roughness,bronze?.9:.35);
  assert.equal(material.metalness,bronze?.05:1);
  assert.equal(material.envMap,null);
  assert.equal(material.onBeforeCompile,undefined);
 }
});

test('leopard accessories match the glasses and return to gold for bronze',()=>{
 const {applyAccessoryFit,applyIdiaSilver}=vm.runInNewContext(read('idia-fits.js')+'\n({applyAccessoryFit,applyIdiaSilver})');
 const gold={tint:'#ffd700',metalness:1,roughness:.25,envMap:{gold:true},envMapIntensity:1.2};
 const material={color:{set(value){this.value=value}},copy(template){this.color.set(template.tint);for(const key of ['metalness','roughness','envMap','envMapIntensity'])this[key]=template[key];return this}};
 const silverEnv={silver:true};
 const glasses={color:{set(value){this.value=value}}};
 applyIdiaSilver(glasses,silverEnv);
 for(const fit of ['leopard','bronze','leopard','bronze']){
  applyAccessoryFit(material,gold,fit,silverEnv);
  const leopard=fit==='leopard';
  assert.equal(material.color.value,leopard?glasses.color.value:gold.tint);
  for(const property of ['metalness','roughness','envMap','envMapIntensity']){
   assert.equal(material[property],(leopard?glasses:gold)[property]);
  }
 }
});
