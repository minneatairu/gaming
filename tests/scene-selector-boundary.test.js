const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/episode-one.js','utf8');
test('every selector destination stops the whole current scene before opening the next',()=>{
 const events=[];
 const classes={remove(){},toggle(name,visible){if(name==='visible' && visible) events.push('show-museum')}};
 const video={style:{},dataset:{},classList:classes,setAttribute(){},removeAttribute(){events.push('unload-video')},pause(){events.push('pause-video')},load(){events.push('abort-media')}};
 const walker={model:{visible:true},started:true,departed:false,mixer:{stopAllAction(){events.push('stop-walker')}}};
 const walk={reset(){return this},setEffectiveTimeScale(){return this},play(){events.push('restart-cupid')}};
 const guard={model:{visible:true,traverse(){}},mixer:{stopAllAction(){events.push('stop-cupid')}},speechBubble:{classList:classes},walkAction:walk,pickNewTarget(){}};
 const ctx=vm.createContext({
  sceneGeneration:0,sceneTimers:[()=>{}],dialogueRunId:0,excitedJumpSequenceId:0,
  sceneTime:0,sceneNarrationTimeout:null,soundtrackFadeFrame:0,masterGainNode:null,
  defaultControlsDamping:true,controls:{},postNameWalker:walker,guards:[guard],laughingBackgroundVideo:video,
  MUSEUM_FLOOR_DROP: 4, rotatingWorld:{position:{y:-4}},idiaCupidTrail:[],idiaEscortCupid:null,
  idiaOrbit:{update(){}},idiaPlayer:{active:false,stop(){this.active=false;events.push("stop-player")}},daySkyTransition:{reset(){}},grwmTitleAudio:{reset(){}},idiaSceneAudio:{reset(){}},actionNarration:{reset(){}},

  idiaPaparazzi:{reset(){events.push('clear-flashes')}},
  proximityGrowls:{reset(){events.push('clear-growls')}},
  symbolReactions:{clear(){events.push('clear-symbols')}},
  museumGrwm:{reset(){events.push('stop-grwm')},begin(){events.push('open-grwm');assert.equal(ctx.sceneTimers.length,0)}},
  museumReturn:{reset(){events.push('stop-return')}},
  idiaSequence:{reset(){events.push('stop-idia');ctx.sceneTimers.push('reset-effect')},begin(options){ctx.museumOptions=options;events.push('open-idia');assert.equal(ctx.sceneTimers.length,0)}},
  museumWalkerPass:{reset(){events.push('stop-pass')}},
  document:{body:{classList:classes},getElementById:()=>video,querySelectorAll:q=>q==='video'?[video]:[]},
  window:{clearTimeout(){},dispatchEvent(){events.push('scene-change')}},CustomEvent:class{},Event:class{},
  ambientLaughAudio:{pause(){},currentTime:0},cartLaughAudio:{pause(){events.push('stop-laughter')},removeAttribute(){events.push('unload-laughter')},load(){events.push('abort-laughter')}},
  clearIdiaRestThought(){events.push('stop-idia-rest-search')},
  stopIdiaConversation(){events.push('stop-idia-conversation')},closeCupidIdCard(){},clearStarburstQueue(){events.push('clear-starbursts')},
  secondView:{close(){events.push('close-panel-ii')}},
  stopSceneAudioNodes(){events.push('stop-audio')},finishCartLaughTakeover(){},clearSceneReactionsForLaughter(){events.push('clear-bubbles')},
  registerGuardWithNavigation(){},showSceneNarration(){events.push('open-wander')}
 });
 const start=source.indexOf('        function stopCurrentEpisodeScene');
 const museumStart = source.indexOf('        let museumWithoutIdia');
 const museumEnd = source.indexOf('        const idiaSequence =', museumStart);
 vm.runInContext(source.slice(museumStart, museumEnd) +
  source.slice(start,source.indexOf('        const sceneMapButtons',start)),ctx);
 for(const destination of ['grwm','idia','wander','idia','grwm','wander']){
  events.length=0;ctx.rotatingWorld.position.y=-4;ctx.sceneTimers.push('previous-scene-event');
  ctx.navigateEpisodeScene(destination);
  const open=events.indexOf('open-'+destination);
  for(const stopped of ["stop-player",'stop-grwm','stop-idia','stop-pass','stop-cupid','stop-audio','clear-bubbles','abort-media','abort-laughter'])assert.ok(events.indexOf(stopped)>=0&&events.indexOf(stopped)<open,stopped+' precedes '+destination);
  assert.equal(ctx.sceneTimers.length,0);
  assert.equal(walker.started,false);
  assert.equal(ctx.rotatingWorld.position.y,0);
 }
 assert.equal(ctx.sceneGeneration,6);
 assert.equal(ctx.museumOptions.escortCupid,null);
 ctx.idiaEscortCupid=guard;
 ctx.idiaCupidTrail.push({x:0,z:0});
 events.length=0;
 ctx.navigateEpisodeScene('idia',true);
 assert.equal(ctx.museumOptions.escortCupid,guard);
 assert.equal(ctx.idiaCupidTrail.length,1);
 assert.ok(!events.includes('stop-player'));

 const crossingStart = source.indexOf('            onArriveAtHQ:');
 const crossingEnd = source.indexOf('            onBoundaryContact:', crossingStart);
 const crossing = vm.runInContext('({' + source.slice(crossingStart, crossingEnd) + '})', ctx);
 ctx.playAttentionSound = () => events.push('play-attention');
 ctx.updateIdiaCupidTrail = () => {};
 events.length = 0;
 ctx.idiaPlayer.active = true;
 ctx.sceneTime = 10;
 crossing.onArriveAtHQ(false);
 assert.ok(events.indexOf('stop-idia') >= 0 && events.indexOf('stop-idia') < events.indexOf('open-wander'));
 assert.ok(events.indexOf('stop-idia-rest-search') > events.indexOf('stop-idia'));
 assert.ok(events.includes('play-attention'));
 assert.ok(!events.includes('stop-player'));
 assert.equal(ctx.idiaEscortCupid,guard);
 assert.equal(ctx.idiaCrossingDialogueResumeAt,13);
 events.length = 0;
 ctx.sceneTime = 20;
 crossing.onArriveAtMuseum(false);
 assert.ok(events.includes('show-museum'));
 assert.ok(!events.includes('open-idia'));
 assert.ok(!events.includes('stop-player'));
 assert.equal(ctx.rotatingWorld.position.y, -4);
 assert.equal(ctx.idiaCrossingDialogueResumeAt,23);
 assert.equal(events.filter(event => event === 'play-attention').length,1);
 assert.ok(events.includes('close-panel-ii') && events.indexOf('close-panel-ii') < events.indexOf('show-museum'));

 // Map navigation or the video sequence can start a fresh Museum visit without Idia(B).
 ctx.navigateEpisodeScene('grwm');
 assert.equal(ctx.idiaCrossingDialogueResumeAt,0);
 events.length = 0;
 ctx.navigateEpisodeScene('idia');
 assert.ok(events.includes('open-idia'));
 assert.ok(!events.includes('show-museum'));
 assert.equal(ctx.idiaPlayer.active, false);
});

test('walking across the center line begins the scene fade in either direction', () => {
 const player = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
 const start = player.indexOf('    const enteringHQ =');
 const end = player.indexOf('    const atBoundary =', start);
 const constants = player.slice(player.indexOf('const HQ_BORDER_Z'), player.indexOf('const MUSEUM_SPAWN_CLEARANCE'));
 const arrivals = [];
 const ctx = vm.createContext({
  atHQ: false, crossingElapsed: null, jumpRequested: false, touchingBoundary: false, step: 0.05,
  root: {position: {z: -0.01}, getWorldPosition: target => target},
  camera: {position: {add() {}}}, controls: {target: {add() {}}}, followTarget: {}, cameraShift: {sub() {}},
  crossingFade: {style: {}}, onArriveAtHQ: jumped => arrivals.push(['HQ', jumped]),
  onArriveAtMuseum: jumped => arrivals.push(['Museum', jumped]),
 });
 vm.runInContext(`${constants}\nfunction updateCrossing() {\n${player.slice(start, end)}\n}`, ctx);
 ctx.updateCrossing();
 assert.equal(ctx.crossingElapsed, null);
 ctx.root.position.z = 0;
 ctx.updateCrossing();
 assert.ok(Number(ctx.crossingFade.style.opacity) > 0);
 assert.deepEqual(arrivals, []);
 for (let frame = 0; frame < 20; frame++) ctx.updateCrossing();
 assert.deepEqual(arrivals, [['HQ', false]]);
 assert.equal(ctx.root.position.z, 0);
 assert.equal(ctx.crossingElapsed, null);

 ctx.root.position.z = -0.01;
 for (let frame = 0; frame < 20; frame++) ctx.updateCrossing();
 assert.deepEqual(arrivals, [['HQ', false], ['Museum', false]]);
 assert.equal(ctx.root.position.z, -0.01);

 ctx.crossingElapsed = 0;
 ctx.jumpRequested = true;
 for (let frame = 0; frame < 20; frame++) ctx.updateCrossing();
 assert.deepEqual(arrivals.at(-1), ['HQ', true]);
 assert.equal(ctx.root.position.z, 42);
});
