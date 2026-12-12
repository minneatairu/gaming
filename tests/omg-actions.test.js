const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/episode-one.js','utf8');
function harness(random){
 const timers=[],actions=[],bursts=[];let time=0;
 const guards=[1,2].map(id=>({id,isMother:false,hasLanded:true,model:{visible:true},triggerExcitedSpin(duration){actions.push({kind:'spin',duration});return true},triggerExcitedJump(show){actions.push({kind:'jump',show})}}));
 const ctx=vm.createContext({guards,idiaSequence:{active:false},isInfoModalOpen:()=>false,isGridVisible:false,isLaughterEffectsTakeoverActive:()=>false,Math:Object.assign(Object.create(Math),{random:()=>random}),sceneTimeout(cb,delay){timers.push({cb,at:time+delay})},renderDialogueStarburst(...args){bursts.push({args,time})}});
 const start=source.indexOf('        let excitedJumpSequenceId =');
 vm.runInContext(source.slice(start,source.indexOf('        function isHermesRoyalTreasureListing',start)),ctx);
 function advance(until){while(timers.length){timers.sort((a,b)=>a.at-b.at);if(timers[0].at>until)break;const next=timers.shift();time=next.at;next.cb()}time=until;}
 return {ctx,actions,bursts,advance};
}
test('OMG uses the excited spin or jump actions and repeats across the screen until they finish',()=>{
 for(const random of [0,.7]){
  const h=harness(random);h.ctx.triggerExcitedModeForRecommendation(61,true,'OMG');h.ctx.beginOmgRepeats();
  h.advance(10000);
  assert.ok(h.actions.some(action=>action.kind===(random===0?'spin':'jump')));
  assert.ok(h.bursts.length>=2);
  assert.ok(h.bursts.every(burst=>burst.args[0]==='OMG'&&burst.args[3]===true&&burst.args[5]===true));
  const before=h.bursts.length;h.advance(20000);assert.equal(h.bursts.length,before);
  if(random!==0)assert.ok(h.actions.every(action=>action.show===false));
 }
});
test('OMG repetition cancels when Idia enters or the action sequence is invalidated',()=>{
 for(const cancel of ['idia','scene']){
  const h=harness(.7);h.ctx.triggerExcitedModeForRecommendation(61,true,'OMG');h.ctx.beginOmgRepeats();h.advance(750);
  assert.equal(h.bursts.length,1);
  if(cancel==='idia')h.ctx.idiaSequence.active=true;
  else vm.runInContext('excitedJumpSequenceId++; excitedJumpSequenceActive=false;',h.ctx);
  h.advance(10000);assert.equal(h.bursts.length,1);
 }
});
