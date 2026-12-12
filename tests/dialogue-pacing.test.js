const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one.js', 'utf8');
function extract(name) {
  const start = source.indexOf(`        function ${name}(`);
  const end = source.indexOf('\n        function ', start + 1);
  return source.slice(start, end);
}

const constants = source.match(/        const DIALOGUE_GAP_MIN_MS[^;]*;\s*const DIALOGUE_GAP_MAX_MS[^;]*;/)[0];

test('CUPIDs pause four to five seconds between turns and eight to twelve seconds between exchanges', () => {
  for (const [random, expected] of [[0, 4000], [0.5, 4500], [1, 5000]]) {
    const context = { Math: Object.assign(Object.create(Math), { random: () => random }) };
    vm.runInNewContext(constants + extract('dialogueTurnGapMs') + extract('dialogueExchangeGapSeconds'), context);
    for (const exhausted of [false, true]) {
      assert.equal(context.dialogueTurnGapMs(exhausted), expected);
      assert.equal(context.dialogueExchangeGapSeconds(exhausted), 8 + random * 4);
    }
  }
});

test('bubbles last three to five seconds and allow more reading time for longer lines', () => {
  const context = {};
  vm.runInNewContext(extract('dialogueLineDuration'), context);
  assert.equal(context.dialogueLineDuration('Hi!'), 3000);
  assert.equal(context.dialogueLineDuration('one two three four five six seven eight nine ten'), 4000);
  assert.equal(context.dialogueLineDuration('one\ttwo\nthree four five six seven eight nine ten'), 4000);
  assert.equal(context.dialogueLineDuration('one two three four five six seven eight nine ten $500'), 4700);
  assert.equal(context.dialogueLineDuration(Array(40).fill('word').join(' ')), 5000);
});

test('Idia and her escort stay quiet after crossing and leave a gap before the reply', () => {
  const replies = [];
  const listing = { id: '1', title: 'Queen Idia pendant' };
  const escort = { model: { visible: true }, hasLanded: true, speak: (...args) => replies.push(args) };
  const exchange = { escort, stage: 'next', nextAt: 0, listings: [listing] };
  const bubble = { classList: { remove() {}, toggle(name, visible) { bubble.visible = visible; } } };
  const context = {
    sceneTime: 12.99, idiaCrossingDialogueResumeAt: 13, idiaListingResumeAt: 0,
    idiaPlayer: { visibleModel: {} }, idiaEscortCupid: escort, idiaConversation: exchange,
    isPaused: false, document: { hidden: false }, isInfoModalOpen: () => false,
    isLaughterEffectsTakeoverActive: () => false, idiaListingBubble: bubble,
    idiaReadListingIds: new Set(), idiaPlayerGallery: Symbol(), recordSessionFind() {},
    recordListingRead() {}, playSpeechBubbleSound() {},
    rateIdiaListing(current) { current.reply = 'Great find.'; current.stage = 'reply'; },
  };
  const start = source.indexOf('        function updateIdiaConversation(');
  vm.runInNewContext(source.slice(start, source.indexOf('        async function rateIdiaListing(', start)), context);
  context.updateIdiaConversation();
  assert.equal(exchange.stage, 'next');
  context.sceneTime = 13;
  context.updateIdiaConversation();
  assert.equal(bubble.textContent, listing.title);
  assert.equal(bubble.visible, true);
  context.sceneTime = 18.5;
  context.updateIdiaConversation();
  assert.equal(bubble.visible, false);
  assert.equal(replies.length, 0);
  context.sceneTime = 21;
  context.updateIdiaConversation();
  assert.deepEqual(replies, [['Great find.', 3500, true]]);
  assert.equal(exchange.nextAt, 27.5);

  Object.assign(exchange, { stage: 'filler', filler: 'Hmmm!', reply: 'Not for the cart.', reaction: '????????' });
  context.sceneTime = 27.5;
  context.updateIdiaConversation();
  assert.deepEqual(replies.at(-1), ['Hmmm!', 1600, true]);
  assert.equal(bubble.visible, false);
  context.sceneTime = 29.9;
  context.updateIdiaConversation();
  assert.equal(replies.length, 2);
  context.sceneTime = 30;
  context.updateIdiaConversation();
  assert.deepEqual(replies.at(-1), ['Not for the cart.', 3500, true]);
  assert.equal(bubble.visible, false);
  context.sceneTime = 35;
  context.updateIdiaConversation();
  assert.equal(bubble.textContent, '????????');
  assert.equal(bubble.visible, true);
  context.sceneTime = 37.5;
  context.updateIdiaConversation();
  assert.equal(bubble.visible, false);
  assert.equal(exchange.nextAt, 40.5);
});
