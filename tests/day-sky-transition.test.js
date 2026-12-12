const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('public/episode-one/day-sky-transition.js','utf8').replace('export function','function');
const {createDaySkyTransition}=vm.runInNewContext(code+'\n({createDaySkyTransition})');
test('day sky begins on departure, closes inward after walker leaves, and delays Cupid return until finished',()=>{
 const classes=new Set(),element={style:{},classList:{add:v=>classes.add(v),remove:v=>classes.delete(v)}};
 const moon={style:{}};
 let starts=0;const effect=createDaySkyTransition({element,moon,onBegin:()=>starts++,viewport:()=>({width:1000,height:800})});
 effect.update(1,'walk-in');assert.equal(starts,0);assert.equal(effect.active,false);
 effect.update(.6,'walk-out');assert.equal(starts,1);assert.equal(element.style.opacity,'0.5');assert.equal(moon.style.visibility,'hidden');assert.equal(effect.active,true);
 effect.update(.6,'walk-out');assert.equal(element.style.opacity,'1');
 effect.update(.1,'complete');assert.equal(effect.active,true);
 effect.update(1.5,'complete');const halfway=element.style.maskImage;assert.ok(halfway.includes('circle at 50% 25%'));
 effect.update(1.5,'complete');assert.equal(effect.active,false);assert.equal(classes.has('visible'),false);
 effect.update(1,'complete');assert.equal(starts,1);
 effect.reset();effect.update(.6,'walk-out');assert.equal(starts,2);
 effect.reset();assert.equal(effect.active,false);assert.equal(element.style.opacity,'0');assert.equal(element.style.maskImage,'');assert.equal(moon.style.visibility,'');
});
