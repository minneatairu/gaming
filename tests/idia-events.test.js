const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one/idia-sequence.js', 'utf8');
const start = source.indexOf('export function randomIdiaPressDuration');
const end = source.indexOf('export function smoothIdiaYaw');
const api = vm.runInNewContext(source.slice(start, end).replaceAll('export function', 'function') + '\n({ randomIdiaPressDuration, idiaBoomLabel, chooseIdiaPressPace, idiaPressSpeed, idiaWalkBurstSpeed })');

test('Idia press-up duration stays between 15 and 20 seconds', () => {
  assert.equal(api.randomIdiaPressDuration(() => 0), 15);
  assert.equal(api.randomIdiaPressDuration(() => 0.5), 17.5);
  assert.equal(api.randomIdiaPressDuration(() => 1), 20);
});

test('flight starburst varies from three to eight o characters', () => {
  for (let count = 3; count <= 8; count++) {
    const label = api.idiaBoomLabel(() => (count - 3 + 0.1) / 6);
    assert.equal(label, `B${'o'.repeat(count)}m`);
  }
});


test('workouts can accelerate, decelerate, or maintain a constant pace', () => {
  for (const [mode, direction] of [[0.1, 1], [0.5, -1], [0.9, 0]]) {
    let call = 0;
    const pace = api.chooseIdiaPressPace(() => call++ === 0 ? mode : 0.5);
    assert.equal(Math.sign(pace.end - pace.start), direction);
    let previous = api.idiaPressSpeed(pace, 0);
    for (let i = 1; i <= 100; i++) {
      const speed = api.idiaPressSpeed(pace, i / 100);
      assert.ok(speed >= 0.4 && speed <= 0.7);
      if (direction > 0) assert.ok(speed >= previous);
      if (direction < 0) assert.ok(speed <= previous);
      if (!direction) assert.equal(speed, previous);
      previous = speed;
    }
  }
});


test('walking bursts start and end at baseline and stay within the selected peak', () => {
  for (const peak of [3.3, 3.45, 3.6]) {
    assert.equal(api.idiaWalkBurstSpeed(peak, 0), 3);
    assert.equal(api.idiaWalkBurstSpeed(peak, 1), 3);
    assert.equal(api.idiaWalkBurstSpeed(peak, 0.5), peak);
    for (let i = 0; i <= 100; i++) {
      const speed = api.idiaWalkBurstSpeed(peak, i / 100);
      assert.ok(speed >= 3 && speed <= peak);
      const animationSpeed = speed / 3;
      assert.ok(animationSpeed >= 1 && animationSpeed <= 1.20000001);
    }
  }
});
test('Idia and her paparazzi cue wait for every Cupid, including a late departure',()=>{
 const events=[];
 const early={model:{visible:false}},late={model:{visible:true}};
 const character={root:{visible:false}};
 const ctx=vm.createContext({phase:'preparing',elapsed:25,departures:[{guard:early},{guard:late}],character,onArrival(){},onEnter(){assert.equal(late.model.visible,false);events.push('paparazzi')},walkAgain(){events.push('walk')},displayName:()=> 'Idia(Q-2)',narrate(){}});
 const start=source.indexOf("    if (phase === 'preparing') {");
 vm.runInContext('function tick(){'+source.slice(start,source.indexOf("    if (phase === 'outside-pass')",start))+'}',ctx);
 ctx.tick();assert.equal(character.root.visible,false);assert.equal(ctx.phase,'preparing');assert.deepEqual(events,[]);
 late.model.visible=false;ctx.tick();assert.equal(character.root.visible,true);assert.equal(ctx.phase,'entering');assert.deepEqual(events,['walk']);
});

test('paparazzi starts once only when Idia reaches the centre', () => {
 let distance=60, shots=0;
 const ctx=vm.createContext({phase:'entering',entrancePose:false,entranceShotTriggered:false,entranceDistance:60,
  character:{root:{position:{distanceTo:()=>distance}},target:{}},onEnter:()=>shots++});
 const start=source.indexOf("    if (phase === 'entering' && !entranceShotTriggered");
 vm.runInContext('function tick(){'+source.slice(start,source.indexOf('    character.mixer.update(delta);',start))+'}',ctx);
 ctx.tick();assert.equal(shots,0);
 distance=31;ctx.tick();assert.equal(shots,0);
 distance=30;ctx.tick();assert.equal(shots,0);
 distance=15;ctx.tick();assert.equal(shots,0);
 distance=1;ctx.tick();assert.equal(shots,1);
 distance=0;ctx.tick();assert.equal(shots,1);
});

test('horizon departures accelerate upward and hide only after the flight finishes',()=>{
 const start=source.indexOf('      if (departure.flightStart) {');
 const end=source.indexOf('      if (!departure.started)',start);
 const position={y:0,lerpVectors(from,to,t){this.y=from.y+(to.y-from.y)*t;}};
 const guard={model:{position,rotation:{z:0},visible:true},state:'walking'};
 const departure={flightStart:{y:0},flightEnd:{y:100},flightElapsed:0,flightTilt:.4};
 const tick=vm.runInNewContext('(delta)=>{for(const departure of departures){const guard=departure.guard;'+source.slice(start,end)+'}}',{
  departures:[Object.assign(departure,{guard})],syncHalo(){},Math
 });
 tick(1.5);assert.equal(guard.model.visible,true);assert.equal(position.y,33);assert.equal(guard.model.rotation.z,.2);
 tick(1.5);assert.equal(guard.model.visible,false);assert.equal(guard.state,'hidden');assert.equal(guard.model.rotation.z,0);
});

test('optional paparazzi pose turns to the viewer, holds, then resumes the same entrance',()=>{
 const calls=[];
 const walk={enabled:false,paused:true,setEffectiveTimeScale(v){calls.push(v);return this},setEffectiveWeight(){return this},fadeIn(){return this},play(){return this}};
 class Vector3 {}
 const ctx=vm.createContext({phase:'paparazzi-pose',poseElapsed:0,poseDuration:2,delta:.6,movementDelta:.1,walkSpeed:3,lastFootfallPhase:1,
  character:{walk,mixer:{update(){}},root:{position:{x:0,z:0},rotation:{y:0}}},
  THREE:{Vector3},world:{worldToLocal:v=>v},camera:{getWorldPosition:()=>({x:0,z:10})},smoothIdiaYaw:()=>.2,updateHeelSounds(){},Math});
 const start=source.indexOf("    if (phase === 'paparazzi-pose') {");
 const end=source.indexOf("    if (phase === 'entering' && !entranceShotTriggered",start);
 vm.runInContext('function tick(){'+source.slice(start,end)+'}',ctx);
 ctx.tick();assert.equal(ctx.phase,'paparazzi-pose');assert.equal(calls.at(-1),0);
 assert.equal(ctx.character.root.rotation.y,.2);
 ctx.delta=2.1;ctx.tick();assert.equal(ctx.phase,'entering');assert.equal(calls.at(-1),1);
 assert.equal(walk.enabled,true);assert.equal(walk.paused,false);assert.equal(ctx.lastFootfallPhase,null);
});


test('Idia’s fly-out clears photos even when the Museum stays open', () => {
  const start = source.indexOf("    } else if (phase === 'flying') {");
  const end = source.indexOf('    if (route.length)', start);
  for (const keepMuseumOpen of [false, true]) {
    const root = { visible: true };
    const events = [];
    const context = vm.createContext({
      phase: 'flying', character: { root }, keepMuseumOpen,
      onExit() { assert.equal(root.visible, false); events.push('clear photos'); },
      beginOutsidePass() { events.push('outside pass'); },
    });
    vm.runInContext('if (false) {' + source.slice(start, end), context);
    assert.equal(context.phase, keepMuseumOpen ? 'waiting-for-player' : 'outside-pass');
    assert.deepEqual(events, keepMuseumOpen ? ['clear photos'] : ['clear photos', 'outside pass']);
  }
});
