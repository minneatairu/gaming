const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/episode-one.js','utf8');
const start=source.indexOf('        async function playIdiaBellSound()');
const end=source.indexOf('        let paparazziClickBuffer',start);
function harness(){
 let resolve,played=0;
 const pending=new Promise(done=>resolve=done);
 const context=vm.createContext({sceneGeneration:1,isMuted:false,isPaused:false,isInfoModalOpen:()=>false,
  idiaSequence:{active:true,phase:'roaming'},loadIdiaBellSound:()=>pending,masterGainNode:{},
  trackSceneAudioNode:node=>node,getAudioContext:()=>({state:'running',createBufferSource:()=>({connect(){},disconnect(){},start(){played++}}),createGain:()=>({gain:{},connect(){},disconnect(){}})})});
 vm.runInContext(source.slice(start,end),context);
 return {context,resolve,get played(){return played}};
}
test('Idia bell follows walking and discards late loads after navigation or workout starts',async()=>{
 for (const cancel of [ctx=>ctx.sceneGeneration++,ctx=>ctx.idiaSequence.phase='pressing',ctx=>ctx.isMuted=true]) {
  const h=harness(),play=h.context.playIdiaBellSound();cancel(h.context);h.resolve({});await play;assert.equal(h.played,0);
 }
 const h=harness(),play=h.context.playIdiaBellSound();h.resolve({});await play;assert.equal(h.played,1);
});
