const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(file, imports) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, require: name => imports[name] ?? require(name) });
  return module.exports;
}

const auctionImports = {
  "../../public/episode-one/preferences": load("public/episode-one/preferences.js", {}),
  './AuctionItem': load('app/one/AuctionItem.tsx', {}),
  '../auctioneer/generateAuctionList': load('app/auctioneer/generateAuctionList.ts', {}),
  '../auctioneer/items.json': { default: require('../app/auctioneer/items.json') },
};

test('home renders Episode One with its stylesheet, title and two playable portraits', () => {
  const entry = load('app/one/EpisodeEntry.tsx', {
    ...auctionImports,
    '@/lib/title-theme': load('lib/title-theme.ts', {}),
    '../../public/episode-one/character-shadow': load('public/episode-one/character-shadow.js', {}),
  });
  const episode = load('app/one/page.tsx', { './EpisodeEntry': entry, './EpisodeExperience': { default: () => null } });
  const home = load('app/page.tsx', { './one/page': episode, './one/episode-one.css': {} });
  assert.equal(home.metadata.title, undefined);
  assert.equal(load('app/layout.tsx', { './globals.css': {} }).metadata.title, 'BBL: Benin Bronze Lift');
  assert.equal(home.default, episode.default);
  const html = renderToStaticMarkup(React.createElement(home.default));
  assert.match(html, /episode-entry-scene/);
  assert.match(html, /Opponents of repatriation argue that looted West African art/);
  assert.doesNotMatch(html, /episode-entry-portrait/);
  assert.doesNotMatch(html, /optimized/i);
});

test('no downloadable audio clips remain in the public assets or episode runtime', () => {
  const clips = /\.(mp3|wav|m4a|flac|ogg|aac|opus)\b/i;
  assert.deepEqual(fs.readdirSync('public', { recursive: true }).filter(file => clips.test(file)), []);
  for (const path of ['public/episode-one.js', 'app/one/EpisodeExperience.tsx']) {
    assert.doesNotMatch(fs.readFileSync(path, 'utf8'), clips);
  }
});

for (const [index, variant] of ['B', 'Q'].entries()) test(`Choosing Venus(${variant}) generates one auction list and starts the scene`, () => {
  const state = [];
  let cursor;
  const hooks = {
    useRef: () => ({ current: null }),
    useEffect() {},
    useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [state[index], value => { state[index] = value; }];
    },
  };
  const Entry = load('app/one/EpisodeEntry.tsx', {
    ...auctionImports,
    react: hooks,
    '@/lib/title-theme': load('lib/title-theme.ts', {}),
    '../../public/episode-one/character-shadow': load('public/episode-one/character-shadow.js', {}),
  }).default;
  function render() {
    cursor = 0;
    return Entry({ children: null }).props.children;
  }
  const [, context] = render();
  context.props.children.props.onDone();
  const [, intro] = render();
  const portraits = renderToStaticMarkup(intro);
  assert.equal(portraits.match(/class="episode-entry-portrait"/g).length, 2);
  assert.equal(portraits.replace(/<[^>]+>/g, '').trim(), 'Choose Ur VenusVenus(B)Venus(Q)');
  intro.props.children.props.children[1].props.children[index].props.onClick();
  const [scene, exiting] = render();
  const choices = exiting.props.children.props.children[1].props.children;
  choices.forEach((button, i) => {
    assert.equal(Boolean(button.props.children[0].props['data-selected']), i === index);
  });
  const auction = scene.props.children.props.value;
  assert.equal(auction.length, 15);
  assert.equal(new Set(auction.map(item => item.price_id)).size, 15);
  assert.ok(auction.every((item, i) => item.price_category !== auction[i - 1]?.price_category));
  assert.equal(scene.props['data-entering'], true);
  assert.equal(scene.props['data-idia'], variant);
  assert.match(exiting.props.className, /episode-entry-exiting/);
  const target = {};
  exiting.props.onAnimationEnd({ target, currentTarget: target, animationName: 'episode-entry-exit' });
  const [activeScene, panel] = render();
  assert.equal(activeScene.props.children.props.value, auction);
  assert.equal(activeScene.props['aria-hidden'], undefined);
  assert.equal(panel, false);
});
