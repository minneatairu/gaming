const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/episode-one/laugh-wave.js','utf8');
const load=()=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('laughter has multiple entry angles and enough stream to span a rotated viewport',async()=>{
 const {laughWaveSettings}=await load();const angles=new Set();
 for(const [width,height] of [[390,844],[1920,1080],[2560,1080]])for(let i=0;i<8;i++){
  const result=laughWaveSettings(width,height,3.2,()=>i/8);angles.add(result.angle);
  assert.ok(result.laneWidth>=Math.hypot(width,height)*2);
  const font=Math.max(96,Math.min(width*.22,384));
  assert.ok(result.phraseCount*8*font*.35>=result.laneWidth);
  assert.ok(result.duration>=8);assert.ok(result.duration>=3.2+1.25);
 }
 assert.equal(angles.size,8);assert.ok([...angles].some(angle=>angle>90));assert.ok([...angles].some(angle=>angle<0));
 assert.equal(laughWaveSettings(390,844,12,()=>0).duration,14.5);
});
test('rendered laughter uses two identical streams for a seamless wave',async()=>{
 const {laughWaveSettings}=await load();const nodes=[];
 const create=()=>({children:[],style:{setProperty(key,value){this[key]=value}},classList:{add(){},remove(){}},setAttribute(){},appendChild(child){this.children.push(child)},remove(){},cloneNode(){const copy=create();copy.children=this.children.map(child=>({...child}));return copy;}});
 const main=fs.readFileSync('public/episode-one.js','utf8');
 const ctx=vm.createContext({cartLaughWaveElement:null,cartLaughAudio:{duration:3.2},window:{innerWidth:390,innerHeight:844},laughWaveSettings,document:{createElement:create,body:{appendChild(node){nodes.push(node)}}},requestAnimationFrame(){}});
 const start=main.indexOf('        function createCartLaughWave');
 vm.runInContext(main.slice(start,main.indexOf('        function beginCartLaughTakeover',start)),ctx);
 ctx.createCartLaughWave();
 const wave=nodes[0],lane=wave.children[0],track=lane.children[0];
 assert.equal(lane.id,'cart-laugh-wave-lane');assert.equal(track.children.length,2);
 assert.ok(track.children[0].children.every(letter=>letter.textContent==='h'||letter.textContent==='a'));
 assert.equal(track.children[0].children.map(letter=>letter.textContent).join(''),track.children[1].children.map(letter=>letter.textContent).join(''));
 assert.ok(lane.style['--laugh-wave-angle'].endsWith('deg'));assert.equal(wave.style['--laugh-wave-duration'],'8s');
});
