const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one/museum-grwm.js', 'utf8').replaceAll('export function', 'function');
const api = vm.runInNewContext(source + '\n({ selectGrwmVideos, createMuseumGrwm, parseGrwmVtt, grwmCaptionAt })', { fetch: async path => ({ ok: true, text: async () => fs.readFileSync('public' + path, 'utf8') }) });

function classes() {
  const names = new Set();
  return {
    add: (...values) => values.forEach(value => names.add(value)),
    remove: (...values) => values.forEach(value => names.delete(value)),
    contains: value => names.has(value),
  };
}
function harness({ narrate = () => {}, onAwaitingComplete = () => {}, captionElement = null, captions = {}, intro = null, onPhotoshoot = null, onMuseumReady = () => {} } = {}) {
  const timers = [];
  const events = [];
  const overlay = { classList: classes(), setAttribute() {}, querySelector: () => captionElement };
  const videos = [0, 1].map(() => ({
    classList: classes(), currentTime: 0, duration: 10, ended: false,
    plays: 0, pauses: 0,
    load() { this.currentTime = 0; this.ended = false; },
    play() { this.plays++; return Promise.resolve(); },
    pause() { this.pauses++; }, removeAttribute() {},
  }));
  const sequence = api.createMuseumGrwm({
    pool: ['a', 'b', 'c'], captions, intro, overlay, video: videos[0], nextVideo: videos[1],
    sceneTimeout: (callback, delay) => timers.push({ callback, delay }),
    narrate, onAwaitingComplete, onPhotoshoot, onMuseumReady, getAudio: () => ({ muted: false, volume: 0.5 }),
    onEndWord: index => events.push(`end-word-${index}`),
    onHideCupids: () => events.push('hide'),
    onReturnCupids: ready => { events.push('return'); ready(); },
    onIdia: () => events.push('idia'),
  });
  function fire(delay) {
    const index = timers.findIndex(timer => timer.delay === delay);
    assert.ok(index >= 0, `Missing ${delay}ms timer`);
    timers.splice(index, 1)[0].callback();
  }
  function start() {
    sequence.begin(); fire(5200); videos[0].onplaying(); fire(650);
  }
  return { sequence, videos, overlay, events, fire, start, timers };
}

test('GRWM selects two or three distinct clips from its own pool', () => {
  const pool = ['a', 'b', 'c', 'd', 'a'];
  for (const [value, count] of [[0.1, 2], [0.9, 3]]) {
    const selected = api.selectGrwmVideos(pool, () => value);
    assert.equal(selected.length, count);
    assert.equal(new Set(selected).size, count);
    assert.ok(selected.every(url => pool.includes(url)));
  }
});

test('title expands out while the first video fades in once playback starts', () => {
  const { sequence, videos, overlay, events, fire } = harness();
  sequence.begin();
  assert.deepEqual(events, []); // CUPIDs remain visible under the title.
  assert.equal(sequence.blocksDialogue, true);
  assert.equal(overlay.classList.contains('title-visible'), true);
  assert.equal(overlay.classList.contains('glitch-active'), false);
  assert.ok(videos.every(video => video.src)); // Preloaded during the title.
  fire(5200);
  assert.equal(overlay.classList.contains('title-visible'), true);
  assert.equal(overlay.classList.contains('videos-visible'), false);
  videos[0].onplaying();
  assert.deepEqual(events, ['hide']);
  assert.equal(overlay.classList.contains('title-visible'), true);
  assert.equal(overlay.classList.contains('title-exiting'), true);
  assert.equal(overlay.classList.contains('circle-reveal'), false);
  assert.equal(overlay.classList.contains('videos-visible'), true);
  fire(3200);
  assert.equal(overlay.classList.contains('title-visible'), false);
  assert.equal(overlay.classList.contains('title-exiting'), false);
});

test('next video starts before the current video ends without clearing its picture', () => {
  const { sequence, videos, start, fire } = harness();
  start();
  const oldSource = videos[0].src;
  videos[0].currentTime = 9.1;
  sequence.update(0.1, false);
  assert.equal(videos[1].plays, 1);
  assert.equal(videos[0].src, oldSource);
  assert.equal(videos[0].pauses, 0);
  assert.equal(videos[0].classList.contains('active'), true);
  // Even an ended frame stays visible while the incoming video buffers.
  videos[0].onended();
  assert.equal(videos[0].classList.contains('active'), true);
  videos[1].onplaying();
  assert.equal(videos[0].classList.contains('outgoing'), true);
  assert.equal(videos[1].classList.contains('active'), true);
  sequence.update(0.325, false);
  assert.equal(videos[0].volume, 0.25);
  assert.equal(videos[1].volume, 0.25);
  fire(650);
  assert.equal(videos[0].pauses, 1);
  assert.equal(videos[0].classList.contains('outgoing'), false);
});

test('playlist completion returns CUPIDs before the conversation and Idia phases', () => {
  const { sequence, videos, overlay, events, start, fire } = harness();
  start();
  let active = 0;
  for (let i = 0; i < 3 && sequence.phase === 'videos'; i++) {
    videos[active].onended();
    if (sequence.phase === 'returning') break;
    active = 1 - active;
    videos[active].onplaying();
    fire(650);
  }
  assert.equal(sequence.phase, 'returning');
  assert.equal(overlay.classList.contains('circle-exit'), true);
  assert.equal(overlay.classList.contains('visible'), true);
  assert.deepEqual(events, ['hide', 'return']);
  assert.equal(sequence.blocksDialogue, true);
  fire(3000);
  assert.equal(sequence.blocksDialogue,true);
  fire(4600);
  assert.equal(overlay.classList.contains('visible'), false);
  assert.deepEqual(events, ['hide', 'return']);
  assert.equal(sequence.blocksDialogue, false);
  sequence.dialogueFinished();
  if (sequence.phase === 'conversation') sequence.dialogueFinished();
  assert.deepEqual(events, ['hide', 'return', 'idia']);
});

test('an exhausted conversation pool cannot strand the museum visit or interrupt dialogue', () => {
  const { sequence, videos, events, start, fire } = harness();
  start();
  let active = 0;
  for (let i = 0; i < 3 && sequence.phase === 'videos'; i++) {
    videos[active].onended();
    if (sequence.phase === 'returning') break;
    active = 1 - active; videos[active].onplaying(); fire(650);
  }
  fire(3000);
  assert.equal(sequence.blocksDialogue,true);
  fire(4600);
  sequence.update(100, true);
  assert.equal(events.includes('idia'), false);
  sequence.update(0, false);
  assert.equal(events.includes('idia'), true);
});


test('last clip begins its circle exit before playback ends', () => {
  const { sequence, videos, overlay, start, fire } = harness();
  start();
  let active = 0;
  // Play through the available playlist until the next ended event would finish it.
  // Inspect the preloaded slot: no new source is assigned beyond the final clip.
  const played = new Set([videos[0].src]);
  for (let i = 0; i < 2; i++) {
    const next = 1 - active;
    if (played.has(videos[next].src)) break;
    videos[active].onended();
    active = next;
    played.add(videos[active].src);
    videos[active].onplaying();
    fire(650);
  }
  videos[active].currentTime = 4.5;
  assert.equal(videos[active].ended, false);
  sequence.update(0.1, false);
  assert.equal(sequence.phase, 'videos');
  videos[active].currentTime = 6; sequence.update(.1, false);
  assert.equal(sequence.phase, 'end-fading');
  fire(700);
  assert.equal(sequence.phase, 'returning');
  assert.equal(overlay.classList.contains('circle-exit'), true);
  assert.equal(overlay.classList.contains('video-blurring'), true);
  assert.ok(videos[active].duration - videos[active].currentTime >= 3.7, 'Reserve the title fade and full swipe before video end');
  assert.equal(videos[active].pauses, active === 0 ? 1 : 0);
  assert.equal(overlay.classList.contains('visible'), true);
  videos[active].currentTime += 3.7;
  sequence.update(3, false);
  assert.ok(videos[active].currentTime < videos[active].duration, 'Video has playback remaining throughout the wipe');
  assert.equal(videos[active].pauses, active === 0 ? 1 : 0);
  fire(3000);
  assert.equal(overlay.classList.contains('video-blurring'), false);
});


test('a stalled playing clip requests the next clip while retaining its picture', () => {
  const { sequence, videos, start } = harness();
  start();
  sequence.update(16, false);
  assert.equal(videos[1].plays, 1);
  assert.equal(videos[0].pauses, 0);
  assert.equal(videos[0].classList.contains('active'), true);
});

test('normal playback progress resets the stall timeout', () => {
  const { sequence, videos, start } = harness();
  start();
  for (let i = 0; i < 20; i++) {
    videos[0].currentTime = (i + 1) * 0.1;
    sequence.update(1, false);
  }
  assert.equal(videos[1].plays, 0);
  assert.equal(sequence.phase, 'videos');
});

test('unavailable first clips eventually release the title and return to the scene', () => {
  const { sequence, overlay, events, fire } = harness();
  sequence.begin(); fire(5200);
  for (let i = 0; i < 3 && sequence.phase === 'title'; i++) sequence.update(31, false);
  assert.equal(sequence.phase, 'returning');
  fire(650);
  fire(4600);
  assert.equal(overlay.classList.contains('visible'), false);
  assert.equal(sequence.blocksDialogue, false);
  assert.deepEqual(events, ['return']);
});

test('failure of an idle preloaded clip does not dismiss a valid first video', () => {
  const { sequence, videos, fire } = harness();
  sequence.begin();
  videos[1].onerror();
  assert.equal(sequence.phase, 'title');
  fire(5200); videos[0].onplaying(); fire(650);
  assert.equal(sequence.phase, 'videos');
});


test('the scene returns under the still-playing final video before the circle closes', () => {
  const { sequence, videos, overlay, events, start, fire } = harness();
  start();
  let active = 0;
  for (let i = 0; i < 3 && sequence.phase === 'videos'; i++) {
    videos[active].onended();
    if (sequence.phase === 'returning') break;
    active = 1 - active; videos[active].onplaying(); fire(650);
  }
  assert.equal(events.includes('return'), true);
  assert.equal(overlay.classList.contains('circle-exit'), true);
  assert.equal(videos[active].classList.contains('active'), true);
  assert.equal(sequence.blocksDialogue, true);
  fire(3000);
  assert.equal(sequence.blocksDialogue,true);
  fire(4600);
  assert.equal(sequence.phase, 'conversation');
});


test('scene navigation can cancel and restart GRWM without leaving dialogue blocked', () => {
  const { sequence, videos, overlay, start, fire } = harness();
  start();
  sequence.reset();
  assert.equal(sequence.phase, 'waiting');
  assert.equal(sequence.blocksDialogue, false);
  assert.equal(overlay.classList.contains('visible'), false);
  assert.ok(videos.every(video => video.pauses > 0));
  sequence.begin();
  assert.equal(sequence.phase, 'title');
  fire(5200); videos[0].onplaying(); fire(650);
  assert.equal(sequence.phase, 'videos');
});


test('the fixed GRWM intro leads two or three distinct clips and is never duplicated', () => {
  for (const [random, count] of [[0.1, 3], [0.9, 4]]) {
    const clips = api.selectGrwmVideos(['intro', 'a', 'b', 'c', 'd'], () => random, 'intro');
    assert.equal(clips[0], 'intro');
    assert.equal(clips.length, count);
    assert.equal(new Set(clips).size, count);
  }
});


test('each GRWM intro can lead the playlist, without other intros appearing as main clips', () => {
  const intros = ['intro-one', 'intro-two', 'intro-three'];
  const pool = [...intros, 'a', 'b', 'c', 'd'];
  for (const [index, random] of [[0, 0.1], [1, 0.5], [2, 0.9]]) {
    const clips = api.selectGrwmVideos(pool, () => random, intros);
    assert.equal(clips[0], intros[index]);
    assert.ok(clips.length === 3 || clips.length === 4);
    assert.ok(clips.slice(1).every(clip => !intros.includes(clip)));
    assert.equal(new Set(clips).size, clips.length);
  }
});

test('late media callbacks from a stopped GRWM run cannot affect a new run', async () => {
  const h = harness();
  let rejectOld;
  h.videos[0].play = function () {
    this.plays++;
    if (this.plays === 1) return new Promise((resolve, reject) => { rejectOld = reject; });
    return Promise.resolve();
  };
  h.sequence.begin(); h.fire(5200);
  const oldPlaying = h.videos[0].onplaying;
  const oldEnded = h.videos[0].onended;
  const oldError = h.videos[0].onerror;
  h.sequence.reset(); h.sequence.begin(); h.fire(5200);
  rejectOld(new Error('Old play was aborted'));
  await Promise.resolve(); await Promise.resolve();
  oldPlaying(); oldEnded(); oldError();
  assert.equal(h.videos[0].plays, 2);
  assert.equal(h.sequence.phase, 'title');
  assert.equal(h.events.length, 0);
  h.videos[0].onplaying();
  assert.equal(h.sequence.phase, 'videos');
});
test('title boings follow all three staggered parts and cancel when the scene stops', () => {
  const timers = [], heard = [];
  const video = () => ({ classList: classes(), load() {}, pause() {}, removeAttribute() {} });
  const sequence = api.createMuseumGrwm({
    pool: ['a', 'b'], overlay: { classList: classes(), setAttribute() {} }, video: video(), nextVideo: video(),
    sceneTimeout: (callback, delay) => timers.push({ callback, delay }),
    onTitlePart: index => heard.push(index), onIdia() {},
  });
  sequence.begin();
  const cues = timers.filter(timer => timer.delay < 5200);
  assert.deepEqual(cues.map(cue => cue.delay), [0, 1200, 2400]);
  cues.forEach(cue => cue.callback());
  assert.deepEqual(heard, [0, 1, 2]);
  sequence.reset();
  cues.forEach(cue => cue.callback());
  assert.equal(heard.length, 3);
});
test('The End appears only near the last clip and clears on scene reset', () => {
  const h = harness(); h.start();
  h.videos[0].currentTime = 6; h.sequence.update(.1, false);
  assert.equal(h.overlay.classList.contains('end-visible'), false);
  // Three clips may be selected; advance until the last one.
  for (let i = 0; i < 3 && h.sequence.phase === 'videos'; i++) {
    const active = h.videos.find(video => video.classList.contains('active'));
    active.currentTime = 3; h.sequence.update(.1, false);
    assert.equal(h.overlay.classList.contains('end-visible'), false);
    active.currentTime = 4.5; h.sequence.update(.1, false);
    if (h.overlay.classList.contains('end-visible')) break;
    active.onended();
    const next = h.videos.find(video => video !== active); next.onplaying(); h.fire(650);
  }
  assert.equal(h.overlay.classList.contains('end-visible'), true);
  assert.equal(h.overlay.classList.contains('end-first-word'), true);
  assert.equal(h.overlay.classList.contains('end-second-word'), false);
  h.fire(800);
  assert.equal(h.overlay.classList.contains('end-second-word'), true);
  assert.deepEqual(h.events.filter(event => event.startsWith('end-word')), ['end-word-0', 'end-word-1']);
  const active = h.videos.find(video => video.classList.contains('active'));
  active.currentTime = 6; h.sequence.update(.1, false);
  assert.equal(h.overlay.classList.contains('end-visible'), false);
  assert.equal(h.overlay.classList.contains('circle-exit'), false);
  h.fire(700);
  assert.equal(h.overlay.classList.contains('circle-exit'), true);
  h.sequence.reset();
  assert.equal(h.overlay.classList.contains('end-first-word'), false);
  assert.equal(h.overlay.classList.contains('end-second-word'), false);
});

test('Awaiting Venus appears after the video exit and before the late-message callback',()=>{
 for(const cancelled of [false,true]){
  const messages=[];
  const h=harness({narrate:(title,body)=>messages.push([title,body]),onAwaitingComplete:()=>messages.push(['Venus is late','I’ll be right there!'])});
  h.start();
  for(let i=0;i<3&&h.sequence.phase==='videos';i++){
   const active=h.videos.find(video=>video.classList.contains('active'));active.onended();
   if(h.sequence.phase==='returning')break;
   h.videos.find(video=>video!==active).onplaying();h.fire(650);
  }
  assert.deepEqual(messages,[]);
  h.fire(3000);
  assert.deepEqual(messages,[['Awaiting Venus','The CUPIDs are anxious']]);
  assert.equal(h.sequence.blocksDialogue,true);
  if(cancelled)h.sequence.reset();
  h.fire(4600);
  assert.equal(messages.length,cancelled?1:2);
  if(!cancelled)assert.equal(messages[1][0],'Venus is late');
 }
});

test('makeup intro captions switch at the supplied timestamps and disappear at the end', () => {
 const cues=api.parseGrwmVtt(fs.readFileSync('public/captions/makeupintro.vtt','utf8'));
 assert.equal(cues.length,3);
 for(const [time,text] of [[0,''],[3.609,''],[3.61,'Get ready with me'],[4.899,'Get ready with me'],[4.9,'to go to'],[5.819,'to go to'],[5.82,'a museum.'],[7.529,'a museum.'],[7.53,''],[9,'']]) {
  assert.equal(api.grwmCaptionAt(cues,time),text);
 }
});

test('intro captions follow media time and clear on clip changes and scene resets', async () => {
 const captionElement={textContent:''};
 const first=harness({captionElement,captions:{a:'/captions/makeupintro.vtt'},intro:'a'});
 first.start();await new Promise(resolve=>setImmediate(resolve));
 first.videos[0].currentTime=3.7;first.sequence.update(.1,false);
 assert.equal(captionElement.textContent,'Get ready with me');
 first.videos[0].currentTime=5;first.sequence.update(.1,false);
 assert.equal(captionElement.textContent,'to go to');
 first.videos[0].onended();first.videos[1].onplaying();
 assert.equal(captionElement.textContent,'');
 first.sequence.update(.1,false);assert.equal(captionElement.textContent,'');
 first.sequence.reset();assert.equal(captionElement.textContent,'');
 const second=harness({captionElement,captions:{a:'/captions/makeupintro.vtt'},intro:'a'});
 second.start();await new Promise(resolve=>setImmediate(resolve));
 second.videos[0].currentTime=6;second.sequence.update(.1,false);
 assert.equal(captionElement.textContent,'a museum.');
 second.sequence.reset();assert.equal(captionElement.textContent,'');
});

function endPlaylist(h, finishSwipe = true) {
  h.start();
  for (let i = 0; i < 3 && h.sequence.phase === 'videos'; i++) {
    const active = h.videos.find(video => video.classList.contains('active'));
    active.onended(); if (h.sequence.phase !== 'videos') break;
    h.videos.find(video => video !== active).onplaying(); h.fire(650);
  }
  if (finishSwipe) h.fire(3000);
}


test('circle swipe reveals the first photo directly and anxious narration waits for the shoot', () => {
  const messages = []; let complete, reveal, transition, shots = 0, museums = 0;
  const h = harness({
    onPhotoshoot: (done, ready, options) => { shots++; complete = done; reveal = ready; transition = options; },
    onMuseumReady: () => museums++, narrate: (title, text) => messages.push([title, text]),
    onAwaitingComplete: () => messages.push(['Venus is late']) });
  endPlaylist(h, false);
  assert.equal(h.sequence.phase, 'photoshoot'); assert.equal(shots, 1);
  assert.equal(transition.swipeDuration, 3);
  assert.equal(h.overlay.classList.contains('circle-exit'), true);
  assert.equal(h.overlay.classList.contains('visible'), true);
  assert.equal(h.sequence.blocksDialogue, true); assert.deepEqual(messages, []);
  assert.equal(h.timers.some(timer => timer.delay >= 5000 && timer.delay <= 8000), false);
  h.fire(3000); assert.equal(h.overlay.classList.contains('visible'), false);
  assert.equal(shots, 1); assert.equal(h.sequence.phase, 'photoshoot');
  reveal(); reveal(); assert.equal(museums, 1);
  complete(); complete();
  assert.equal(h.sequence.phase, 're-entering');
  assert.deepEqual(messages, [['Awaiting Venus', 'The CUPIDs are anxious']]);
  assert.equal(h.sequence.blocksDialogue, true); assert.equal(museums, 1);
  h.fire(4600); assert.equal(h.sequence.phase, 'conversation');
  assert.equal(messages.at(-1)[0], 'Venus is late');
});

test('a skipped or unavailable photoshoot still waits for the video swipe before anxious narration', () => {
  const messages = [];
  const h = harness({ onPhotoshoot: done => done(), narrate: title => messages.push(title) });
  endPlaylist(h, false); assert.deepEqual(messages, []); assert.equal(h.sequence.phase, 'photoshoot');
  h.fire(3000); assert.deepEqual(messages, ['Awaiting Venus']);
});

test('scene navigation cancels an overlapping swipe and late photoshoot callbacks', () => {
  for (const beforeSwipeEnd of [false, true]) {
    let complete, reveal, shots = 0, museums = 0, messages = 0;
    const h = harness({ onPhotoshoot: (done, ready) => { shots++; complete = done; reveal = ready; },
      onMuseumReady: () => museums++, narrate: () => messages++ });
    endPlaylist(h, !beforeSwipeEnd); h.sequence.reset();
    reveal(); complete(); if (beforeSwipeEnd) h.fire(3000);
    assert.equal(h.sequence.phase, 'waiting'); assert.equal(h.sequence.blocksDialogue, false);
    assert.equal(shots, 1); assert.equal(museums, 0); assert.equal(messages, 0);
  }
});

test('after the anxious scene Venus sends only the late message', () => {
  const main = fs.readFileSync('public/episode-one.js', 'utf8');
  const marker = '            onAwaitingComplete: ';
  const start = main.indexOf(marker) + marker.length;
  const end = main.indexOf('\n            onReturnCupids:', start);
  const callback = main.slice(start, end).trim().replace(/,$/, '');
  const messages = [], timers = [];
  const context = {
    sceneTime: 100,
    nextDialogueAt: 0,
    showSceneNarration: (...args) => messages.push(args),
    sceneTimeout: (fn, delay) => timers.push({ fn, delay }),
    symbolReactions: { respondToVenus() {} },
    guards: [],
    playVenusLateSound() {},
  };
  vm.runInNewContext('(' + callback + ')()', context);
  for (const timer of timers) timer.fn();
  assert.deepEqual(messages, [['Venus is late', 'I’ll be right there!', 12000]]);
  assert.equal(context.nextDialogueAt, 118);
});
