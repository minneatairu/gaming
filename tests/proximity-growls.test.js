const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/episode-one/proximity-growls.js','utf8');
const load=()=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const guard=(id,x,nav=true)=>({id,radius:3.5,hasLanded:true,state:'walking',navAgent:nav?{}:null,model:{visible:true,position:{x,z:0}}});
test('close encounters trigger with crowd navigation and legacy navigation, without constant repetition',async()=>{
 const {createProximityGrowls}=await load();
 for(const nav of [true,false]){
  let reactions=0;
  const detector=createProximityGrowls({allowed:()=>true,react:()=>{reactions++;return true}});
  const a=guard(0,0,nav),b=guard(1,12,nav);
  detector.update(.1,[a,b]);assert.equal(reactions,1);
  detector.update(10,[a,b]);assert.equal(reactions,1);
  b.model.position.x=30;detector.update(.1,[a,b]);
  b.model.position.x=12;detector.update(.1,[a,b]);assert.equal(reactions,2);
 }
});
test('hidden, departing and blocked Cupids cannot growl, and occupied comic text can retry later',async()=>{
 const {createProximityGrowls}=await load();let allowed=false,reactions=0,free=false;
 const detector=createProximityGrowls({allowed:()=>allowed,react:()=>{if(!free)return false;reactions++;return true}});
 const a=guard(0,0),b=guard(1,12);
 detector.update(.1,[a,b]);allowed=true;
 b.model.visible=false;detector.update(.1,[a,b]);b.model.visible=true;
 b.handoffMotion=true;detector.update(.1,[a,b]);b.handoffMotion=false;
 detector.update(.1,[a,b]);assert.equal(reactions,0);
 free=true;detector.update(.1,[a,b]);assert.equal(reactions,1);
});
test('the visible grrr reaction plays its growl and its old hide timer cannot dismiss newer text',()=>{
 const main=fs.readFileSync('public/episode-one.js','utf8'),timers=[];let sounds=0;
 const element={classList:{toggle(){},add(){this.visible=true},remove(){this.visible=false}},style:{}};
 const ctx=vm.createContext({comicTextElement:element,comicCooldown:0,comicTextToken:0,isInfoModalOpen:()=>false,isLaughterEffectsTakeoverActive:()=>false,playGrowlSound:()=>sounds++,playBoingSound(){},playFartSound(){},sceneTimeout:(cb,delay)=>timers.push({cb,delay})});
 const start=main.indexOf('        function showComicText');
 vm.runInContext(main.slice(start,main.indexOf('        ',main.indexOf('\n        }',start)+10)),ctx);
 assert.equal(ctx.showComicText('Grrrrrrrrr!'),true);assert.equal(sounds,1);assert.equal(element.innerText,'Grrrrrrrrr!');assert.equal(timers[0].delay,1300);
 ctx.showComicText('Boingggg!',true);timers[0].cb();assert.equal(element.classList.visible,true);
 timers[1].cb();assert.equal(element.classList.visible,false);
});
