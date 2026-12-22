const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const scene = fs.readFileSync('public/episode-one.js', 'utf8');

test('CUPID-II shares the regular child model', () => {
  const config = fs.readFileSync('components/venus-scene/sceneContent.ts', 'utf8');
  assert.match(config, /name: 'CUPID-II', type: 'child'/);
  assert.doesNotMatch(config, /name: 'CUPID-I'|code: 'CUPID-I'/);
  assert.doesNotMatch(scene, /mothership|heeler\.glb|isMother/i);
  assert.doesNotMatch(scene, /gucci|triggerLVPattern|marketQuotes|getCupidStockTrend|episode-soundtrack/i);
});

test('both profile tabs share the leopard frame and the player retains its fur texture', () => {
  const menu = fs.readFileSync('app/one/VenusMenu.tsx', 'utf8');
  assert.equal(menu.match(/<Medallion /g).length, 3);
  assert.match(menu, /\/venus\/frame\.webp/);
  assert.ok(fs.statSync('public/venus/frame.webp').size > 0);
  assert.ok(fs.statSync('public/leopard-fur.png').size > 0);
  assert.match(fs.readFileSync('public/episode-one/idia-player.js', 'utf8'), /\/leopard-fur\.png/);
});

test('information dialog contains only the four statement paragraphs', () => {
  const hud = fs.readFileSync('app/one/EpisodeHud.tsx', 'utf8');
  const body = hud.split('<SceneInfoModal>')[1].split('</SceneInfoModal>')[0];
  assert.equal(body.match(/<p>/g).length, 4);
  assert.match(body, /<strong>BBL: Igún Street<\/strong>/);
  assert.match(body, /the right to decide its fate\.<\/p>/);
  assert.doesNotMatch(body, /<img|<h2|<table/);
});

test('the map retains runtime without the listing readout or museum photo', () => {
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  assert.match(markup, /id="episode-timecode"/);
  assert.match(markup, /id="episode-scene-map"/);
  assert.doesNotMatch(markup + scene, /cupid-listing-id|walker-exit-background|recordListingRead/);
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
