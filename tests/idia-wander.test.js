const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/episode-one/idia-sequence.js','utf8');
const code=source.slice(source.indexOf('export function idiaWanderPath'),source.indexOf('export function smoothIdiaYaw')).replaceAll('export function','function');
const path=vm.runInNewContext(code+'\nidiaWanderPath');
test('Idia uses short interior crossings with smooth movement in either direction',()=>{
 for(const direction of [-1,1])for(const fromCenter of [false,true])for(let i=0;i<30;i++){
  const points=path(i*.3,direction,fromCenter);
  assert.ok(points.some(p=>Math.hypot(p.x,p.z*1.5)<12));
  assert.ok(points.every(p=>Math.hypot(p.x,p.z*1.5)<=24.1));
  let length=0;
  for(let n=1;n<points.length;n++){const step=Math.hypot(points[n].x-points[n-1].x,points[n].z-points[n-1].z);assert.ok(step<2);length+=step;}
  assert.ok(length<100);
 }
});

test('Idia can walk straight left to right or right to left, and choose distinct bends',()=>{
 const left=path(Math.PI,1,false,()=>0), right=path(0,1,false,()=>0);
 assert.ok(left.every(p=>Math.abs(p.z)<1e-10));
 assert.ok(right.every(p=>Math.abs(p.z)<1e-10));
 assert.ok(left.every((p,i)=>i===0||p.x>left[i-1].x));
 assert.ok(right.every((p,i)=>i===0||p.x<right[i-1].x));
 const diagonal=path(Math.PI,1,false,()=>.5), bent=path(Math.PI,1,false,()=>.9);
 assert.ok(Math.abs(diagonal.at(-1).z)>3);
 assert.ok(bent.some(p=>Math.abs(p.z)>2));
});
test('Idia always exits toward the horizon with varied horizontal positions',()=>{
 const exit=vm.runInNewContext(code+'\nidiaExitDestination');
 for (const value of [0,.1,.5,.9,1]) {
  const destination=exit(()=>value);
  assert.equal(destination.z,-60);
  assert.ok(Math.abs(destination.x)<=18);
 }
 assert.notEqual(exit(()=>.1).x,exit(()=>.9).x);
});
