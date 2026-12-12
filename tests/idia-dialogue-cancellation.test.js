const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/episode-one.js','utf8');
test('Idia entry invalidates dialogue replies and bubble reveals, and clears current reactions',()=>{
 const calls=[];
 const guard={bubbleToken:4,speechBubble:{classList:{remove(){calls.push('bubble-hidden')}}}};
 const context=vm.createContext({dialogueRunId:7,dialogueActive:true,dialogueSelectionInFlight:true,excitedJumpSequenceId:2,excitedJumpSequenceActive:true,guards:[guard],symbolReactions:{clear(){calls.push('symbols-cleared')}},document:{querySelectorAll(){return []}},clearStarburstQueue(){calls.push('starbursts-cleared')},stopSceneAudioNodes(){calls.push('audio-stopped')}});
 const start=source.indexOf('        function stopCupidDialogueForIdia');
 vm.runInContext(source.slice(start,source.indexOf('        const idiaPaparazzi',start)),context);
 context.stopCupidDialogueForIdia();
 assert.equal(context.dialogueRunId,8);assert.equal(context.dialogueActive,false);assert.equal(context.dialogueSelectionInFlight,false);
 assert.equal(context.excitedJumpSequenceId,3);assert.equal(guard.bubbleToken,5);
 assert.deepEqual(calls,['symbols-cleared','bubble-hidden','starbursts-cleared','audio-stopped']);
});
test('a listing claim returning after Idia enters cannot restart the cancelled exchange',async()=>{
 let resolveClaim;
 const context=vm.createContext({sceneGeneration:1,dialogueRunId:1,numGuards:1,
  guards:[{hasLanded:true,model:{visible:true},speechBubble:{},id:0}],idiaEscortCupid:null,
  museumGrwm:{blocksDialogue:false},idiaSequence:{active:false},cupidNamesHaveAppeared:true,
  tickerShown:true,cupidNameSequenceActive:false,isLaughterEffectsTakeoverActive:()=>false,
  infoModal:null,document:{hidden:false,getElementById:()=>null},beninExhaustionNarrated:false,
  dialogueActive:false,dialogueSelectionInFlight:false,sceneTime:10,nextDialogueAt:0,
  idiaCrossingDialogueResumeAt:13,latestRecommendationFeed:{},selectDialogue:()=>({item:{id:'one'}}),
  adaptDialogueToCast:x=>x,markDialogueListingHeard:()=>new Promise(resolve=>resolveClaim=resolve),console});
 const start=source.indexOf('        async function updateDialogue()');
 const end=source.indexOf('            dialogueActive = true;',start);
 vm.runInContext(source.slice(start,end)+'dialogueActive = true; }',context);
 await context.updateDialogue();
 assert.equal(context.dialogueSelectionInFlight,false);
 context.sceneTime=13;
 const pending=context.updateDialogue();
 assert.equal(context.dialogueSelectionInFlight,true);
 context.dialogueRunId++;context.idiaSequence.active=true;context.dialogueSelectionInFlight=false;
 resolveClaim({claimed:true});await pending;
 assert.equal(context.dialogueActive,false);
});
test('laughter fades before its element is removed',()=>{
 const events=[],timers=[];
 const wave={classList:{remove(){events.push('fade')}},remove(){events.push('removed')}};
 const context=vm.createContext({actionNarration:null,cartLaughTakeoverActive:true,cartLaughWaveElement:wave,document:{body:{classList:{remove(){}}}},masterGainNode:null,cartLaughAudioContextWasRunning:false,processStarburstQueue(){},sceneTimeout(callback,delay){timers.push({callback,delay})}});
 const start=source.indexOf('        function finishCartLaughTakeover');
 vm.runInContext(source.slice(start,source.indexOf("        cartLaughAudio.addEventListener('timeupdate'",start)),context);
 context.finishCartLaughTakeover();assert.deepEqual(events,['fade']);assert.equal(timers[0].delay,1250);
 timers[0].callback();assert.deepEqual(events,['fade','removed']);
});
