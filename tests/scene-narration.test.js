const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one.js', 'utf8');
const start = source.indexOf('        function sentenceCaseNarration');
const end = source.indexOf('        function formatNarrationListingPrice', start);

test('narration waits for the video grid exit and then shows title-case titles', () => {
  const classes = new Set();
  const attrs = {};
  const nodes = {
    'scene-narration-panel': { classList: { contains: value => classes.has(value), add: value => classes.add(value), remove: value => classes.delete(value), toggle: (value, enabled) => enabled ? classes.add(value) : classes.delete(value) }, setAttribute: (key, value) => attrs[key] = value },
    'scene-narration-kicker': { append(...children) { this.children = children; } },
    'scene-narration-body': {
      replaceChildren(...children) { this.children = children; },
    },
  };
  let timeout;
  const sandbox = {actionNarration:null,
    COMIC_SYMBOLS: ['♡', '♥', '✦', '✧', '✶', '✷', '☽'],
    Math: Object.assign(Object.create(Math), { random: () => 0 }),
    document: { getElementById: id => nodes[id], createElement: tagName => ({ tagName }) },
    window: { clearTimeout() {}, setTimeout(callback) { timeout = callback; return 1; } },
  };
  vm.createContext(sandbox);
  vm.runInContext('let sceneNarrationReady = false; let sceneNarrationTimeout = null;\n' + source.slice(start, end), sandbox);
  vm.runInContext("showSceneNarration('Meanwhile…', 'WALKER HEADS TO A MUSEUM.');", sandbox);
  assert.equal(classes.has('visible'), false);
  assert.equal(nodes['scene-narration-kicker'].textContent, undefined);
  vm.runInContext("sceneNarrationReady = true; showSceneNarration('Meanwhile…', 'WALKER HEADS TO A MUSEUM.');", sandbox);
  assert.equal(nodes['scene-narration-kicker'].textContent, 'Meanwhile');
  assert.equal(nodes['scene-narration-body'].textContent, 'Walker heads to a Museum.');
  vm.runInContext("showSceneNarration('AT VENUS LAB…', 'CUPIDS BEGIN PATROL.');", sandbox);
  assert.equal(nodes['scene-narration-kicker'].textContent, 'At Venus Lab');
  vm.runInContext("showSceneNarration('At the Museum', 'Idia wanders.');", sandbox);
  assert.equal(nodes['scene-narration-kicker'].textContent, 'At the Museum');
  vm.runInContext("showSceneNarration('At the Museum', 'Idia(Q-2) and Idia(B) walk in.');", sandbox);
  assert.deepEqual(nodes['scene-narration-body'].children, [
    'Idia', { tagName: 'sup', className: 'idia-suffix', textContent: '(Q-2)' },
    ' and Idia', { tagName: 'sup', className: 'idia-suffix', textContent: '(B)' }, ' walk in.',
  ]);
  assert.equal(classes.has('visible'), true);
  assert.equal(attrs['aria-hidden'], 'false');
  vm.runInContext("showSceneNarration('Venus is late', 'I’ll be right there!');", sandbox);
  assert.equal(classes.has('has-unread-message'), true);
  timeout();
  assert.equal(classes.has('visible'), false);
  assert.equal(classes.has('has-unread-message'), false);
  vm.runInContext("showSceneNarration('Venus is late', 'I’ll be right there!');", sandbox);
  vm.runInContext("showSceneNarration('Mask of Iyoba Idia', 'Location: British Museum');", sandbox);
  assert.equal(nodes['scene-narration-kicker'].textContent, 'Mask of Iyoba Idia');
  assert.equal(classes.has('has-unread-message'), false);
  assert.equal(nodes['scene-narration-body'].textContent, 'Location: British Museum');
  timeout();
  assert.equal(classes.has('visible'), false);
  assert.equal(attrs['aria-hidden'], 'true');
});


test('narration preserves museum and city capitalization', () => {
  const sandbox = {actionNarration:null,};
  vm.createContext(sandbox);
  vm.runInContext(source.slice(start, source.indexOf('        function showSceneNarration', start)), sandbox);
  assert.equal(sandbox.sentenceCaseNarration('Location: British Museum, London'), 'Location: British Museum, London');
  assert.equal(sandbox.sentenceCaseNarration('AT VENUS HQ'), 'At Venus HQ');
  assert.equal(sandbox.sentenceCaseNarration('Finding Idia… 50%'), 'Finding Idia… 50%');
  assert.equal(sandbox.sentenceCaseNarration('Idia(Q) walks in.\nQ:Quadruped'), 'Idia(Q) walks in.\nQ:Quadruped');
});

test('wishlist narrative titles use six words followed by two to four question symbols',()=>{
 const sandbox={actionNarration:null,palettes:{curious:{centers:['◌','◇','∘']}}};vm.createContext(sandbox);
 const begin=source.indexOf('        function shortNarrationListingTitle');
 vm.runInContext(source.slice(begin,source.indexOf('        function formatNarrationListingPrice',begin)),sandbox);
 for(let i=0;i<50;i++){
  const title=sandbox.shortNarrationListingTitle('Antique Benin bronze plaque with royal figures and attendants');
  assert.match(title,/^Antique Benin bronze plaque with royal(?: [◌◇∘]){2,4}$/);
  assert.ok(!title.includes('…'));
 }
 assert.equal(sandbox.shortNarrationListingTitle('Bronze head'),'Bronze head');
 assert.equal(sandbox.shortNarrationListingTitle('  One   two three four five six  '),'One two three four five six');
 assert.equal(sandbox.shortNarrationListingTitle(null),'This object');
});

test('listing titles retain title case inside sentence-case wishlist narration',()=>{
 const bodyEnd=source.indexOf('        function showSceneNarration',start);
 const ctx=vm.createContext({});vm.runInContext(source.slice(start,bodyEnd),ctx);
 assert.equal(ctx.sentenceCaseNarration('CUPID-II ADDS antique benin bronze royal plaque TO THE WISHLIST.'),
  'CUPID-II adds Antique Benin Bronze Royal Plaque to the wishlist.');
});

test('the pause notice resumes manual playback and respects a gallery pause', () => {
  const vm = require('node:vm');
  const episode = require('node:fs').readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        function resumeFromPauseNotice');
  const end = episode.indexOf('        sceneStatusNotice?.addEventListener', start);
  let resumes = 0;
  const context = vm.createContext({
    sceneStatusNotice: { hasAttribute: name => name === 'data-resume' },
    manuallyPaused: true, activeCupidCardGuardId: null, viewingIdiaGallery: true,
    isInfoModalOpen: () => false, syncScenePause: () => resumes++, updateSceneStatusNotice() {},
  });
  vm.runInContext(episode.slice(start, end), context);
  const event = { preventDefault() {}, stopPropagation() {} };
  context.resumeFromPauseNotice(event);
  assert.equal(resumes, 0);
  context.viewingIdiaGallery = false;
  context.resumeFromPauseNotice(event);
  assert.equal(context.manuallyPaused, false);
  assert.equal(resumes, 1);
});
