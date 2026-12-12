const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ribbons = 'data:text/javascript;base64,' + Buffer.from(fs.readFileSync('public/episode-one/reaction-ribbons.js','utf8')).toString('base64');
const source = fs.readFileSync('public/episode-one/symbol-reactions.js', 'utf8').replace('./reaction-ribbons.js?v=shared-ribbons-20261009',ribbons);
const load = () => import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
test('reactions respect length, distraction and weather meanings', async () => {
 const { generateSymbols, weatherSymbols } = await load();
 for (let i = 0; i < 100; i++) {
  assert.ok([5,7,9].includes(generateSymbols().length));
  assert.ok([7, 9].includes(generateSymbols('excited', true).length));
  assert.ok(!/[♡♥☆✧]/.test(generateSymbols('distracted').join('')));
  assert.ok(!/[❥❣❀❁❃❋]/.test(generateSymbols().join('')));
 }
 assert.deepEqual(weatherSymbols(0, false), ['☾']);
 assert.deepEqual(weatherSymbols(3, true), ['☁']);
 assert.deepEqual(weatherSymbols(63, true), ['☂', '💧']);
 assert.deepEqual(weatherSymbols(999, true), []);
 assert.ok([5,7,9].includes(generateSymbols('mixed', false, weatherSymbols(63, true)).length));
});
test('new speech or navigation cancels a pending silent reaction', async () => {
 const { createSymbolReactions } = await load();
 const timers = [];
 const originalFetch = global.fetch;
 global.fetch = async () => ({ ok: false });
 try {
  const controller = createSymbolReactions({schedule: cb => timers.push(cb), allowed: () => true});
  const guard = {hasLanded:true, model:{visible:true}, speechBubble:{classList:{contains:()=>false}}};
  for(let i=0;i<4;i++) controller.afterSpoken(guard, 'excited', 3000, ()=>true);
  assert.ok(timers.length >= 1);
  controller.clear();
  // Rendering would require document: no callback should reach it after cancellation.
  timers.forEach(cb=>cb());
  assert.equal(controller.has(guard), false);
 } finally { global.fetch = originalFetch; }
});
test('Venus message can give two visible Cupids distinct cancellable bubbles', async () => {
 const {createSymbolReactions} = await load();
 const timers=[], nodes=[]; let sounds=0;
 const originalFetch=global.fetch, originalDocument=global.document, originalRandom=Math.random;
 Math.random=()=>.99;
 const makeNode=()=>({style:{},attributes:{},children:[],setAttribute(key,value){this.attributes[key]=value},append(node){this.children.push(node)},remove(){this.removed=true}});
 global.fetch=async()=>({ok:false});
 global.document={createElement:makeNode,body:{append(node){nodes.push(node)}}};
 try {
  const controller=createSymbolReactions({schedule:cb=>timers.push(cb),allowed:()=>true,onShow:()=>sounds++});
  const guard=visible=>({hasLanded:true,model:{visible},speechBubble:{classList:{contains:()=>false}}});
  const cupids=[guard(true),guard(true),guard(false)];
  controller.respondToVenus(cupids);
  assert.equal(nodes.length,2);
  assert.equal(sounds,2);
  assert.notEqual(nodes[0].attributes['data-reaction-style'], nodes[1].attributes['data-reaction-style']);
  assert.notEqual(nodes[0].attributes['data-reaction-mood'], nodes[1].attributes['data-reaction-mood']);
  assert.equal(controller.has(cupids[0]),true);
  assert.equal(controller.has(cupids[1]),true);
  assert.equal(controller.has(cupids[2]),false);
  timers[0]();
  assert.equal(controller.has(cupids[0]),false);
  assert.equal(controller.has(cupids[1]),true);
  controller.clear();assert.ok(nodes.every(node=>node.removed));
 } finally {global.fetch=originalFetch;global.document=originalDocument;Math.random=originalRandom;}
});
test('Venus replies vary in length and symbol mix even with repeated random choices', async () => {
 const {chooseVenusResponses} = await load();
 const random = Math.random;
 Math.random = () => 0;
 try {
  const replies = chooseVenusResponses(8);
  assert.equal(new Set(replies.map(symbols=>symbols.join(''))).size,8);
  assert.equal(new Set(replies.map(symbols=>symbols.length)).size,8);
  replies.forEach(symbols=>{ assert.ok(symbols.length>=5); assert.ok(new Set(symbols).size>=1); });
  const four = chooseVenusResponses(4);
  assert.deepEqual(four.map(symbols=>symbols.length).sort((a,b)=>a-b),[5,6,7,9]);
  assert.equal(new Set(four.map(symbols=>[...new Set(symbols)].sort().join(''))).size,4);
 } finally {Math.random=random;}
});

test('live Venus reactions include all preview styles and distinct mood families',async()=>{
 const {chooseVenusReactions}=await load();
 for(let i=0;i<30;i++){
  const reactions=chooseVenusReactions(4);
  assert.equal(new Set(reactions.map(r=>r.style)).size,3);
  assert.equal(new Set(reactions.map(r=>r.mood)).size,4);
  assert.deepEqual(reactions.map(r=>r.centers.length).sort((a,b)=>a-b),[5,6,7,9]);
  const sprawling=reactions.find(r=>r.style==='sprawling');
  assert.ok(sprawling.symbols.replace(/\s|\uFE0E/g,'').length>sprawling.centers.length);
  reactions.forEach(r=>assert.ok(!/[\n❥❣❀❁❃❋]/u.test(r.symbols)));
 }
});
test('preview and live generators share lengths, accents, frames and quiet distracted symbols',async()=>{
 const {generateCupidReaction}=await import(ribbons);
 for(const style of ['compact','wavy','sprawling'])for(let i=0;i<30;i++){
  const r=generateCupidReaction('distracted',style);
  assert.ok([5,7,9].includes(r.centers.length));
  assert.ok(!/[♡♥☆✩✧✿]/u.test(r.symbols));
  assert.ok(!r.symbols.includes('\n'));
 }
 const preview=fs.readFileSync('public/cupid-reactions-preview.html','utf8');
 assert.ok(preview.includes("import { palettes, generateCupidReaction }"));
});
test('a listing question can receive a symbol reply from another Cupid, and cancellation blocks it',async()=>{
 const {createSymbolReactions}=await load();
 const originalFetch=global.fetch, originalDocument=global.document, originalRandom=Math.random;
 const timers=[],nodes=[];let sounds=0;
 global.fetch=async()=>({ok:false});Math.random=()=>0;
 global.document={createElement:()=>({style:{},setAttribute(){},append(){},remove(){}}),body:{append(node){nodes.push(node)}}};
 try{
  const controller=createSymbolReactions({schedule:(cb,delay)=>timers.push({cb,delay}),allowed:()=>true,onShow:()=>sounds++});
  const guard=()=>({hasLanded:true,model:{visible:true},speechBubble:{classList:{contains:()=>false}}});
  const speaker=guard(), responder=guard();
  assert.equal(controller.replyToQuestion([speaker,responder],speaker,'curious',3000,()=>true),true);
  assert.equal(timers[0].delay,3030);assert.equal(nodes.length,0);
  timers.shift().cb();
  assert.equal(controller.has(speaker),false);assert.equal(controller.has(responder),true);assert.equal(sounds,1);
  timers.length=0;
  controller.replyToQuestion([speaker,responder],speaker,'curious',3000,()=>true);
  controller.clear();timers.forEach(timer=>timer.cb());assert.equal(sounds,1);
  assert.equal(controller.replyToQuestion([speaker],speaker,'curious',3000,()=>true),false);
 }finally{global.fetch=originalFetch;global.document=originalDocument;Math.random=originalRandom;}
});
test('only one or two Cupids respond to Venus, even when all four are visible',async()=>{
 const {createSymbolReactions}=await load();
 const originalFetch=global.fetch,originalDocument=global.document,originalRandom=Math.random;
 global.fetch=async()=>({ok:false});
 try{
  for(const [random,count] of [[0,1],[.99,2]]){
   const nodes=[];Math.random=()=>random;
   global.document={createElement:()=>({style:{},setAttribute(){},append(){},remove(){}}),body:{append(node){nodes.push(node)}}};
   const cupids=Array.from({length:4},()=>({hasLanded:true,model:{visible:true},speechBubble:{classList:{contains:()=>false}}}));
   const controller=createSymbolReactions({schedule(){},allowed:()=>true});
   controller.respondToVenus(cupids);
   assert.equal(nodes.length,count);assert.equal(cupids.filter(guard=>controller.has(guard)).length,count);
  }
 }finally{global.fetch=originalFetch;global.document=originalDocument;Math.random=originalRandom;}
});

test('seller stars use positive feedback boundaries and skip missing or invalid data', async () => {
 const {sellerStarReaction}=await load();
 for(const [percentage,stars] of [[100,5],[99,5],[98.9,4],[97,4],[96.9,3],[95,3],[94.9,2],[90,2],[89.9,1],[0,1]]) {
  const reaction=sellerStarReaction(String(percentage));
  assert.equal(reaction.symbols,'★'.repeat(stars)+'☆'.repeat(5-stars));
  assert.equal(reaction.style,'compact');assert.equal(reaction.mood,'seller-rating');
 }
 assert.equal(sellerStarReaction('99.7%').symbols,'★★★★★');
 for(const invalid of [null,undefined,'','  ','unknown',-1,101,Infinity,{},false]) assert.equal(sellerStarReaction(invalid),null);
});

test('seller reaction renders only five stars with the usual bubble sound and cancels on navigation', async () => {
 const {createSymbolReactions}=await load();
 const originalFetch=global.fetch,originalDocument=global.document,originalRandom=Math.random;
 const timers=[],nodes=[];let sounds=0;
 const makeNode=()=>({style:{},attributes:{},children:[],setAttribute(key,value){this.attributes[key]=value},append(node){this.children.push(node)},remove(){this.removed=true}});
 global.fetch=async()=>({ok:false});global.document={createElement:makeNode,body:{append:node=>nodes.push(node)}};Math.random=()=>0;
 try {
  const guard={hasLanded:true,model:{visible:true},speechBubble:{classList:{contains:()=>false}}};
  const controller=createSymbolReactions({schedule:cb=>timers.push(cb),allowed:()=>true,onShow:()=>sounds++});
  assert.equal(controller.reactToSeller(guard,{seller:{feedbackPercentage:'97.5'}},3000,()=>true),true);
  timers.shift()();assert.equal(sounds,1);assert.equal(nodes.length,1);
  assert.equal(nodes[0].children.map(node=>node.textContent.replace(/\uFE0E/g,'')).join(''),'★★★★☆');
  assert.match(nodes[0].attributes['aria-label'],/97.5% positive feedback/);
  assert.match(nodes[0].className,/speech-bubble/);
  assert.equal(controller.reactToSeller(guard,{seller:null},3000,()=>true),false);
  assert.equal(controller.reactToSeller(guard,{seller:{feedbackPercentage:'99'}},3000,()=>true),true);
  controller.clear();timers.forEach(cb=>cb());assert.equal(nodes.length,1);
  assert.equal(controller.has(guard),false);
 } finally {global.fetch=originalFetch;global.document=originalDocument;Math.random=originalRandom;}
});
