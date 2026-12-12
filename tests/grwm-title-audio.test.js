const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('public/episode-one/grwm-title-audio.js','utf8').replace('export function','function');
const {createGrwmTitleAudio}=vm.runInNewContext(code+'\n({createGrwmTitleAudio})');
test('GRWM title audio fades in, pauses with scene, fades out over 1.5s and resets on navigation',()=>{
 const audio={volume:1,currentTime:0,paused:true,play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}};
 const settings={muted:false,volume:1};
 const controller=createGrwmTitleAudio({audio,getAudio:()=>settings});
 controller.begin();assert.equal(audio.volume,0);
 controller.update(.4);assert.equal(audio.volume,.5);
 controller.update(10,true);assert.equal(audio.paused,true);assert.equal(audio.volume,.5);
 controller.update(.4);assert.equal(audio.volume,1);assert.equal(audio.paused,false);
 controller.fadeOut();controller.update(.75);assert.equal(audio.volume,.5);
 settings.muted=true;controller.update(0);assert.equal(audio.muted,true);
 controller.update(.75);assert.equal(audio.volume,0);assert.equal(audio.paused,true);
 controller.begin();controller.update(.8);controller.reset();assert.equal(audio.paused,true);assert.equal(audio.currentTime,0);
});
