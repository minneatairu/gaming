const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('public/episode-one/paparazzi.js','utf8');
const load=()=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('paparazzi selects five to eight flashes at irregular intervals',async()=>{
 const {paparazziTimings}=await load();
 for(const [random,count] of [[0,5],[.5,7],[.99,8]]){
  const times=paparazziTimings(()=>random);assert.equal(times.length,count);assert.equal(times[0],350);
  times.slice(1).forEach((time,index)=>assert.ok(time-times[index]>=650&&time-times[index]<=1100));
 }
});
test('each flash shows CLICK and plays a camera sound, with one paparazzi narrative',async()=>{
 const {createPaparazzi}=await load();const timers=[],messages=[],bursts=[];let sounds=0,flashing=false,captures=0,completions=0;
 const controller=createPaparazzi({schedule:(cb,delay)=>timers.push({cb,delay}),overlay:{classList:{add(){flashing=true},remove(){flashing=false}}},narrate:(...args)=>messages.push(args),burst:(...args)=>bursts.push(args),playClick:()=>sounds++,allowed:()=>true,onShot:()=>captures++,onComplete:()=>completions++});
 controller.begin();const shots=[...timers];assert.ok(shots.length>=5&&shots.length<=8);
 shots.forEach(shot=>shot.cb());assert.equal(sounds,shots.length);assert.equal(bursts.length,shots.length);
 assert.equal(captures,shots.length);assert.equal(completions,1);
 assert.equal(messages.length,1);assert.deepEqual(messages[0].slice(0,2),['Paparazzi','What a show off!']);
 assert.ok(bursts.every(args=>args[0]==='CLICK'&&args[2]===false&&args[5]===true));
 assert.equal(flashing,true);timers.filter(timer=>timer.delay===90).forEach(timer=>timer.cb());assert.equal(flashing,false);
});
test('navigation or a stopped entrance prevents delayed paparazzi shots',async()=>{
 const {createPaparazzi}=await load();
 for(const reason of ['reset','inactive']){
  const timers=[];let active=true,sounds=0;
  const controller=createPaparazzi({schedule:cb=>timers.push(cb),overlay:{classList:{remove(){},add(){}}},narrate(){},burst(){},playClick:()=>sounds++,allowed:()=>active});
  controller.begin();if(reason==='reset')controller.reset();else active=false;
  timers.forEach(cb=>cb());assert.equal(sounds,0);
 }
});

test('DNA interruption preserves an unstarted run and ends a run that took photos', async () => {
 const {createPaparazzi}=await load();
 const scheduled=[];
 let shots=0, completed=0, flashing=false;
 const controller=createPaparazzi({
  schedule: callback => scheduled.push(callback),
  overlay: {classList: {add(){ flashing=true; }, remove(){ flashing=false; }}},
  narrate(){}, burst(){}, playClick(){}, allowed: () => true,
  onShot: () => shots++, onComplete: () => completed++,
 });
 controller.begin();
 assert.equal(controller.interrupt(), false);
 scheduled.splice(0).forEach(callback => callback());
 assert.equal(shots, 0);
 assert.equal(completed, 0);

 controller.begin(false, true);
 assert.equal(shots, 1);
 assert.equal(flashing, true);
 assert.equal(controller.interrupt(), null);
 scheduled.splice(0).forEach(callback => callback());
 assert.equal(shots, 1);
 assert.equal(completed, 1);
 assert.equal(flashing, false);
});

test('Idia(Q) shots wait for the DNA panel to close and then wait two seconds', () => {
 const vm=require('node:vm');
 const episode=fs.readFileSync('public/episode-one.js','utf8');
 const start=episode.indexOf('        function queueIdiaPaparazzi');
 const end=episode.indexOf('        const idiaPaparazziPhotos',start);
 const closeStart=episode.indexOf('        function closeIdiaDnaPanel');
 const closeEnd=episode.indexOf("        idiaDnaOverlay.addEventListener('click'",closeStart);
 const starts=[];
 const context=vm.createContext({
  idiaDnaOverlay: {ariaHidden: 'true', dataset: {}},
  idiaDnaFocus: null, idiaPaparazziCue: null, sceneGeneration: 1, sceneTime: 10,
  idiaSequence: {active: true}, idiaPlayer: {presenting: false},
  isIdiaPaparazziSuppressed: () => false, isIdiaCenteredForPaparazzi: () => true,
  idiaPaparazzi: {interrupt: () => null, begin: (...args) => starts.push(args)},
  activePaparazziClicks: new Set(), document: {querySelectorAll: () => []},
 });
 vm.runInContext(episode.slice(start,end)+episode.slice(closeStart,closeEnd),context);
 context.queueIdiaPaparazzi();
 context.updateIdiaPaparazziCue();
 context.idiaDnaOverlay.ariaHidden='false';
 context.interruptIdiaPaparazziForDna();
 context.sceneTime=20;
 context.updateIdiaPaparazziCue();
 assert.deepEqual(starts, []);
 context.closeIdiaDnaPanel();
 context.sceneTime=21.99;
 context.updateIdiaPaparazziCue();
 assert.deepEqual(starts, []);
 context.sceneTime=22;
 context.updateIdiaPaparazziCue();
 assert.deepEqual(starts, [[false, true]]);
});

test('workout gets two or three spaced clicks without replacing its narrative', async () => {
 const {paparazziTimings,createPaparazzi}=await load();
 assert.equal(paparazziTimings(()=>0,true).length,2);
 assert.equal(paparazziTimings(()=>.99,true).length,3);
 const timers=[];let sounds=0,messages=0;
 const controller=createPaparazzi({schedule:(cb,delay)=>timers.push({cb,delay}),overlay:null,narrate:()=>messages++,burst(){},playClick:()=>sounds++,allowed:workout=>workout});
 controller.begin(true);const shots=[...timers];shots.forEach(shot=>shot.cb());
 assert.ok(sounds>=2&&sounds<=3);assert.equal(messages,0);
 assert.ok(shots.every(shot=>shot.delay>=2000&&shot.delay<=12000));
});

test('Idia(B) photos wait for the navigation slides and skip a player who walks before the first shot', async () => {
 const vm = require('node:vm');
 const {createPaparazzi} = await load();
 const episode = fs.readFileSync('public/episode-one.js', 'utf8');
 const cueStart = episode.indexOf('        function updatePlayerPaparazziCue');
 const cueEnd = episode.indexOf('        const idiaPaparazziPhotos', cueStart);
 const checkStart = episode.indexOf('allowed: (workout, afterDna, subject, hasShot) =>');
 const checkEnd = episode.indexOf('        });', checkStart);
 const player = { active: true, atHQ: false, presenting: true, hasWalked: false };
 const timers = [];
 let photos = 0;
 const context = vm.createContext({
  idiaPlayer: player, playerPaparazziQueued: false,
  idiaDnaOverlay: { ariaHidden: 'true' }, idiaJoinDialog: { open: false },
  isInfoModalOpen: () => false, isPaused: false,
 });
 const { allowed } = vm.runInContext(`({${episode.slice(checkStart, checkEnd)}})`, context);
 context.idiaPaparazzi = createPaparazzi({
  schedule: callback => timers.push(callback), overlay: null, allowed,
  narrate() {}, burst() {}, playClick() {}, onShot: () => photos++,
 });
 vm.runInContext(episode.slice(cueStart, cueEnd), context);
 context.updatePlayerPaparazziCue();
 assert.equal(timers.length, 0);
 player.presenting = false;
 player.hasWalked = true;
 context.updatePlayerPaparazziCue();
 assert.equal(timers.length, 0);
 player.hasWalked = false;
 context.updatePlayerPaparazziCue();
 assert.ok(timers.length >= 5);
 player.hasWalked = true;
 timers.splice(0).forEach(callback => callback());
 assert.equal(photos, 0);

 player.hasWalked = false;
 context.playerPaparazziQueued = false;
 context.updatePlayerPaparazziCue();
 const sequence = timers.splice(0);
 context.updatePlayerPaparazziCue();
 assert.equal(timers.length, 0);
 sequence[0]();
 assert.equal(photos, 1);
 player.hasWalked = true;
 sequence.slice(1).forEach(callback => callback());
 assert.equal(photos, sequence.length);
});

test('Idia must be visible and near the middle of the camera frame', () => {
 const vm = require('node:vm');
 const episode = fs.readFileSync('public/episode-one.js', 'utf8');
 const start = episode.indexOf('        function isIdiaCenteredForPaparazzi');
 const end = episode.indexOf('        function queueIdiaPaparazzi', start);
 let visible = false;
 const point = { x: 0, y: 0, z: 0.75, project() { return this; } };
 const context = vm.createContext({
  idiaSequence: { getShadowCenter: () => visible }, idiaPaparazziCenter: point, camera: {},
 });
 vm.runInContext(episode.slice(start, end), context);
 assert.equal(context.isIdiaCenteredForPaparazzi(), false);
 visible = true;
 assert.equal(context.isIdiaCenteredForPaparazzi(), true);
 point.x = 0.7;
 assert.equal(context.isIdiaCenteredForPaparazzi(), false);
 point.x = 0;
 point.y = -0.7;
 assert.equal(context.isIdiaCenteredForPaparazzi(), false);
});

test('the star starts Idia(B) once, waits for museum readiness and cancels on navigation', () => {
 const vm = require('node:vm');
 const episode = fs.readFileSync('public/episode-one.js', 'utf8');
 const start = episode.indexOf('        const playIdiaButton =');
 const end = episode.indexOf('        function updateIdiaWalkingInstructions', start);
 const events = {};
 const button = { disabled: false, addEventListener(type, listener) { events[type] = listener; } };
 const click = () => events.click({ stopPropagation() {} });
 let starts = 0;
 const context = vm.createContext({
  document: { getElementById: id => id === 'idia-play-btn' ? button : null },
  window: { addEventListener(type, listener) { events[type] = listener; } },
  idiaSequence: { active: false, phase: 'waiting' },
  idiaPlayer: { active: false, loading: false, start() { starts++; this.loading = true; } },
  isPaused: false, isInfoModalOpen: () => false,
  closeRosterList() {}, closeCupidIdCard() {}, idiaPaparazzi: { reset() {} },
  sceneGeneration: 1,
  navigateEpisodeScene(destination) {
   assert.equal(destination, 'idia');
   events['venus-scene-change']();
   context.idiaSequence.phase = 'loading';
  },
 });
 vm.runInContext(episode.slice(start, end), context);
 click();
 assert.equal(button.disabled, true);
 assert.equal(starts, 0);
 events['venus-scene-change']();
 Object.assign(context.idiaSequence, { active: true, phase: 'roaming', visibleModel: {} });
 context.updatePlayIdia();
 assert.equal(starts, 0);
 assert.equal(button.disabled, false);
 click();
 click();
 assert.equal(starts, 1);
 context.idiaPlayer.loading = false;
 Object.assign(context.idiaSequence, { active: false, phase: 'waiting', visibleModel: null });
 context.updatePlayIdia();
 click();
 Object.assign(context.idiaSequence, { active: true, phase: 'entering', visibleModel: {} });
 context.updatePlayIdia();
 assert.equal(starts, 2);
 assert.doesNotMatch(episode, /idiaJoinDialog/);
});

test('photo row alternates wide shots and close-ups and exposes download only after the final shot', async () => {
 const photosSource = fs.readFileSync('public/episode-one/paparazzi-photos.js');
 const {createPaparazziPhotos} = await import('data:text/javascript;base64,' + photosSource.toString('base64'));
 const prompt = {hidden: true};
 const download = {hidden: true, removeAttribute() { delete this.href; }};
 const status = {};
 let encode;
 const photos = createPaparazziPhotos({canvas: {toBlob(callback) { encode = callback; }}, prompt, download, status});
 photos.queueShot();
 photos.captureCloseUps(() => assert.fail('Wide shots use the main view'));
 photos.captureFrame();
 encode(new Blob(['wide']));
 encode = null;
 await Promise.resolve();
 assert.equal(status.textContent, '1 paparazzi pics');
 assert.equal(prompt.hidden, false);
 assert.equal(download.hidden, true);
 photos.queueShot();
 const done = photos.finish();
 photos.captureCloseUps(() => {
  assert.equal(encode, null);
  return true;
 });
 assert.ok(encode);
 const closeUpEncode = encode;
 photos.captureFrame();
 assert.equal(encode, closeUpEncode);
 encode(new Blob(['close-up']));
 await done;
 assert.equal(status.textContent, '2 paparazzi pics');
 assert.equal(download.hidden, false);
 photos.queueShot();
 photos.captureFrame();
 const canceled = photos.finish();
 photos.clear();
 encode(new Blob(['stale']));
 await canceled;
 assert.equal(prompt.hidden, true);
 assert.equal(download.hidden, true);
});
