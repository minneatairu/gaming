const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
test('a blocked scene suppresses direct starbursts as well as queued bursts', () => {
  const text=fs.readFileSync('public/episode-one/starbursts.js','utf8').replaceAll('export function','function');
  const create=vm.runInNewContext(text+'\ncreateStarburstController',{
    document:{createElement(){throw Error('No burst should be created');},querySelectorAll(){throw Error('No burst should be inspected');}},
  });
  const bursts=create({isBlocked:()=>true,isInfoModalOpen:()=>false,isLaughterTakeoverActive:()=>false,sceneTimeout(){throw Error('No burst should be scheduled');},playPriceStarburstSound(){throw Error('No burst sound should play');}});
  bursts.renderDialogueStarburst('OMG',2000);
  bursts.showDialogueStarburst('OMG',2000);
  bursts.processStarburstQueue();
});
