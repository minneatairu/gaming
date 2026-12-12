const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const scene = fs.readFileSync('public/episode-one.js', 'utf8');

test('CUPID-II keeps the US region and shares the regular child model', () => {
  const config = fs.readFileSync('components/venus-scene/sceneContent.ts', 'utf8');
  assert.match(config, /code: 'CUPID-II'.*symbol: 'US'/);
  assert.match(config, /name: 'CUPID-II', type: 'child'/);
  assert.doesNotMatch(config, /name: 'CUPID-I'|code: 'CUPID-I'/);
  assert.doesNotMatch(scene, /mothership|heeler\.glb|isMother/i);
  assert.doesNotMatch(scene, /gucci|triggerLVPattern|marketQuotes|getCupidStockTrend|episode-soundtrack/i);
});

test('the intro and player share the local fur texture', () => {
  assert.ok(fs.statSync('public/leopard-fur.png').size > 0);
  for (const file of ['app/one/episode-one.css', 'public/episode-one/idia-player.js']) {
    assert.match(fs.readFileSync(file, 'utf8'), /\/leopard-fur\.png/);
  }
});

test('information dialog contains only the four statement paragraphs', () => {
  const hud = fs.readFileSync('app/one/EpisodeHud.tsx', 'utf8');
  const body = hud.split('<SceneInfoModal>')[1].split('</SceneInfoModal>')[0];
  assert.equal(body.match(/<p>/g).length, 4);
  assert.match(body, /<em>BBL: Benin Bronze Lift<\/em>/);
  assert.match(body, /anticipated behaviour of its recipients\.<\/p>/);
  assert.doesNotMatch(body, /<img|<h2|<table/);
});

test('the map retains runtime without the eBay readout or museum photo', () => {
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  assert.match(markup, /id="episode-timecode"/);
  assert.match(markup, /id="episode-scene-map"/);
  assert.doesNotMatch(markup + scene, /eBay Feed|cupid-listing-id|walker-exit-background|recordListingRead/);
});

test('desktop and mobile checkerboards alternate cream and black without a palette draw', () => {
  const vm = require('node:vm');
  const source = fs.readFileSync('public/episode-one/scene-look.js', 'utf8').replaceAll('export ', '');
  const colors = [];
  const ctx = { fillRect() { colors.push(this.fillStyle); } };
  const createFloor = vm.runInNewContext(source + '\ncreateCheckerboardMaterial', {
    document: { createElement: () => ({ getContext: () => ctx }) },
    Math: { random: () => assert.fail('unexpected palette draw') },
  });
  const THREE = {
    CanvasTexture: class { repeat = { set() {} }; },
    MeshBasicMaterial: class {},
  };
  for (const scale of [1, 0.1]) {
    colors.length = 0;
    createFloor(THREE, 240 * scale, scale);
    assert.equal(colors.length, 64);
    colors.forEach((color, i) => assert.equal(color, (Math.floor(i / 8) + i) % 2 ? '#050505' : '#efe7da'));
  }
});
