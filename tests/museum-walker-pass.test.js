const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('public/episode-one/museum-walker-pass.js','utf8');
const load=()=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('walker crosses from either screen edge with varied diagonal angles and no horizon approach',async()=>{
 const {walkerPassBeat,chooseWalkerPassRoute}=await load();
 for (const value of [0,.99]) {
  const route=chooseWalkerPassRoute(()=>value);
  const start=walkerPassBeat(0,route),centre=walkerPassBeat(4,route),end=walkerPassBeat(8,route);
  assert.equal(start.phase,'walk-in');assert.ok(Math.abs(start.x)>1);
  assert.equal(centre.phase,'walk-out');assert.equal(Math.abs(centre.x),0);
  assert.equal(end.phase,'complete');assert.ok(Math.abs(end.x)>1);
  assert.ok(start.x*end.x<0);assert.ok(start.depth>=16 && start.depth<=22);
  assert.equal(Math.sign(start.x),value===0?-1:1);
 }
 const diagonal={side:1,startY:-1.05,endY:-.8,startDepth:16,endDepth:22};
 const start=walkerPassBeat(0,diagonal),end=walkerPassBeat(8,diagonal);
 assert.notEqual(start.y,end.y);assert.notEqual(start.depth,end.depth);
 assert.ok(Number.isFinite(start.yaw));assert.ok(start.yaw<0);
 for (const t of [1,4,7]) assert.ok(Math.abs(walkerPassBeat(t,diagonal).x-walkerPassBeat(t-.0001,diagonal).x)<.001);
});
test('navigation cancels a pending foreground pass and loading failure cannot block Cupid return',async()=>{
 const {createMuseumWalkerPass}=await load();
 class Group {constructor(){this.visible=false;}add(){}}
 let reject;
 const pass=createMuseumWalkerPass({THREE:{Group},loader:{load(url,ok,progress,error){reject=error}},scene:{add(){}},camera:{},narrate(){}});
 pass.begin();assert.equal(pass.active,true);
 pass.reset();assert.equal(pass.active,false);
 const warn=console.warn;console.warn=()=>{};
 try{reject(new Error('Offline'));assert.equal(pass.active,false);}finally{console.warn=warn;}
});
test('walker keeps normal surface depth and shared first-scene colours',async()=>{
 const {prepareMuseumWalkerMaterial}=await load();
 const material={clone(){return {depthTest:false,depthWrite:false,color:{setHex(value){this.value=value}}}}};
 const gold={clone(){return {gold:true,depthTest:false,depthWrite:false}}};
 const body=prepareMuseumWalkerMaterial(material,0x1d8ee5,gold,false);
 assert.equal(body.depthTest,true);assert.equal(body.depthWrite,true);assert.equal(body.color.value,0x1d8ee5);
 const shoe=prepareMuseumWalkerMaterial(material,0x1d8ee5,gold,true);assert.equal(shoe.gold,true);assert.equal(shoe.depthTest,true);
});
test('foreground render keeps the world image and gives walker its own depth buffer',()=>{
 const vm=require('node:vm');const main=fs.readFileSync('public/episode-one.js','utf8');
 const start=main.indexOf('        function renderEpisodeFrame');const end=main.indexOf('        const idiaPaparazzi',start);
 const calls=[];const world={},foreground={},camera={};
 const renderer={autoClear:true,render(scene){calls.push(scene)},clearDepth(){calls.push('depth')}};
 const walker = { visible: true };
 const particle = { visible: true };
 const ctx = vm.createContext({
   renderer, scene: world, camera, museumForegroundScene: foreground, museumWalkerPass: { active: true },
   idiaPlayer: { presenting: false }, idiaShadowFollow: { update() {} },
   idiaDnaOverlay: { dataset: {} }, idiaDnaFocus: null,
   idiaPaparazziPhotos: { captureCloseUps() {}, captureFrame() {} },
   renderIdiaCloseUp() {},
   idiaSequence: { getShadowCenter() { return false; } }, idiaShadowCenter: {},
   sceneRoot: { classList: { contains: name => name === 'cupid-gallery-focused' && ctx.activeCupidCardGuardId !== null } },
   activeCupidCardGuardId: null, idiaIdCamera: null, guards: [],
   postNameWalker: { model: walker }, fartClouds: [{ mesh: particle }],
 });
 vm.runInContext(main.slice(start,end),ctx);ctx.renderEpisodeFrame();
 assert.deepEqual(calls,[world,'depth',foreground]);assert.equal(renderer.autoClear,true);

 ctx.activeCupidCardGuardId = 0;
 calls.length = 0;
 renderer.render = scene => calls.push([scene, walker.visible, particle.visible]);
 ctx.renderEpisodeFrame();
 assert.deepEqual(calls, [[world, false, false]]);
 assert.equal(walker.visible, true);
 assert.equal(particle.visible, true);
});
test('walker footsteps follow both heel strikes including the animation loop wrap',async()=>{
 const {walkerHeelBeats}=await load();
 assert.deepEqual(walkerHeelBeats(null,.8),[]);
 assert.deepEqual(walkerHeelBeats(.2,.3),[.25]);
 assert.deepEqual(walkerHeelBeats(.7,.8),[.75]);
 assert.deepEqual(walkerHeelBeats(.7,.3),[.25,.75]);
 assert.deepEqual(walkerHeelBeats(.3,.4),[]);
});
test('walker makes two or three continuous end-to-end crossings without teleporting at turns',async()=>{
 const {walkerShuttleBeat}=await load();
 const route={side:-1,startY:-1,endY:-.85,startDepth:17,endDepth:21};
 for(const crossings of [2,3]){
  for(let leg=1;leg<crossings;leg++){
   const before=walkerShuttleBeat(leg*8-.00001,route,crossings),after=walkerShuttleBeat(leg*8+.00001,route,crossings);
   assert.ok(Math.abs(before.x-after.x)<.001);assert.ok(Math.abs(before.y-after.y)<.001);
   assert.ok(Math.abs(before.depth-after.depth)<.001);
   assert.ok(Math.cos(before.yaw-after.yaw)<0,'Walker reverses direction at the edge');
   assert.notEqual(after.phase,'complete');
  }
  assert.equal(walkerShuttleBeat(crossings*8,route,crossings).phase,'complete');
 }
});
