const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/episode-one/action-narration.js','utf8').replaceAll('export function','function');
const api=vm.runInNewContext(source+'\n({createActionNarration,desireLaughText,narrationPriority})');
function harness(){
 let time=0, permitted=true, hidden=0;
 const rendered=[],timers=[];
 const controller=api.createActionNarration({render:(...args)=>rendered.push(args),hide:()=>hidden++,allowed:()=>permitted,now:()=>time,schedule:(callback,duration)=>{const timer={callback,duration};timers.push(timer);return timer},cancel:timer=>{timer.cancelled=true}});
 return {controller,rendered,timers,setTime:value=>time=value,setAllowed:value=>permitted=value,get hidden(){return hidden}};
}
test('ka-ching laughs choose Lol or LMAO with six to twelve o characters',()=>{
 for(const prefix of [0,.9]) for(let count=6;count<=12;count++){
  let calls=0;
  const value=(count-6+.1)/7;
  assert.equal(api.desireLaughText(()=>calls++===0?prefix:value),prefix===0?'L'+'o'.repeat(count)+'l!':'LMA'+'O'.repeat(count)+'!');
 }
});
test('action temporarily replaces ordinary narration then restores only its remaining time',()=>{
 const h=harness();h.controller.show('Love at first sight','CUPID-II adds an object',5000);
 h.setTime(1000);assert.equal(h.controller.showAction('jump:1','Excitedly','CUPID-II jumps!',1200),true);
 h.setTime(2200);h.timers.at(-1).callback();
 assert.deepEqual(h.rendered.at(-1),['Love at first sight','CUPID-II adds an object',2800,null]);
});
test('scene messages suppress actions, and late actions are skipped rather than queued',()=>{
 for(const title of ['Awaiting Venus','Venus is late','Paparazzi','Idia','Outside the Museum','Mask of Iyoba Idia']){
  const h=harness();h.controller.show(title,'Scene transition',120000);
  assert.equal(h.controller.showAction('spin','Excitedly','CUPID-III spins!',3000),false);
  assert.equal(h.rendered.length,1);assert.equal(h.timers.length,0);
 }
 const h=harness();h.setAllowed(false);
 assert.equal(h.controller.showAction('laugh','Feeding Venus’ Desire','LMAO!',3000),false);
 h.setAllowed(true);assert.equal(h.rendered.length,0);
});
test('repeated actions extend one message and new narration or navigation cancels stale restoration',()=>{
 const h=harness();h.controller.show('Love at first sight','Original',10000);
 h.controller.showAction('cart-laugh','Feeding Venus’ Desire','Looool!',3000);
 const stale=h.timers.at(-1);
 h.controller.showAction('cart-laugh','Feeding Venus’ Desire','LMAO!',5000);
 assert.equal(h.rendered.at(-1)[1],'Looool!');assert.equal(stale.cancelled,true);
 h.controller.show('Paparazzi','CUPIDs snap Idia',5000);
 const count=h.rendered.length;h.timers.forEach(timer=>timer.callback());assert.equal(h.rendered.length,count);
 h.controller.reset();h.timers.forEach(timer=>timer.callback());assert.equal(h.rendered.length,count);
});
test('expired ordinary messages are not restored, and an early laugh end restores promptly',()=>{
 const h=harness();h.controller.show('Found','Original',1000);
 h.controller.showAction('laugh','Feeding Venus’ Desire','LMAO!',3000);
 h.setTime(3000);h.timers.at(-1).callback();assert.equal(h.hidden,1);assert.equal(h.rendered.length,2);
 const early=harness();early.controller.show('Found','Original',10000);
 early.controller.showAction('laugh','Feeding Venus’ Desire','LMAO!',3000);
 early.setTime(500);early.controller.end('laugh');assert.equal(early.rendered.at(-1)[0],'Found');
});
