const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/episode-one/starbursts.js','utf8').replaceAll('export function','function');
const {anxietyStarburstLabel}=vm.runInNewContext(source+'\n({anxietyStarburstLabel})');
test('anxiety punctuation alternates and spans six through twelve characters',()=>{
 for(let length=6;length<=12;length++){
  const choices=[.9,(length-6)/7+.0001];
  const label=anxietyStarburstLabel(()=>choices.shift());
  assert.equal(label.length,length);assert.equal(label,'?!'.repeat(6).slice(0,length));
 }
 assert.equal(anxietyStarburstLabel(()=>.999999).length,12);
});

test('additional Aaah bursts contain three to ten A/a letters',()=>{
 for(let count=3;count<=10;count++){
  const choices=[0,(count-3)/8+.0001];
  assert.equal(anxietyStarburstLabel(()=>choices.shift()),'A'+'a'.repeat(count-1)+'h!!!');
 }
});
