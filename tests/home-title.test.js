const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(file, imports, globals = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { ...globals, module, exports: module.exports, require: name => imports[name] ?? require(name) });
  return module.exports;
}

const gameButton = load('components/GameButton.tsx', {});
const howToPlayModal = load('components/venus-scene/HowToPlayModal.tsx', {
  '@/components/GameButton': gameButton,
  './SceneInfoModal.module.css': { default: {} },
});
const sceneInfoModal = load('components/venus-scene/SceneInfoModal.tsx', {
  '@/components/GameButton': gameButton,
  './IgunStreetIRL': { default: () => null },
  './SceneInfoModal.module.css': { default: {} },
});
const auctionImports = {
  '@/components/GameButton': gameButton,
  '@/components/venus-scene/HowToPlayModal': howToPlayModal,
  '@/components/venus-scene/SceneInfoModal': sceneInfoModal,
  '../auctioneer/proceeds': load('app/auctioneer/proceeds.ts', {}),
  './Runway': { default: () => null },
  './MissionBriefing': load('app/one/MissionBriefing.tsx', { '@/components/GameButton': gameButton, './funding': load('app/one/funding.ts', {}), './missionHints': load('app/one/missionHints.ts', {}) }),
  "../../public/episode-one/preferences": load("public/episode-one/preferences.js", {}),
  './AuctionItem': load('app/one/AuctionItem.tsx', { '@/components/GameButton': gameButton,
    '../auctioneer/items.json': { default: require('../app/auctioneer/items.json') },
    '../auctioneer/proceeds': load('app/auctioneer/proceeds.ts', {}),
    '../auctioneer/useAuctioneer': {}, '../auctioneer/catalogue.module.css': {},
  }),
  './PlayerUsername': load('app/one/PlayerUsername.tsx', {}),
  './username': load('app/one/username.ts', {}),
  '../auctioneer/generateAuctionList': load('app/auctioneer/generateAuctionList.ts', {}),
  '../auctioneer/items.json': { default: require('../app/auctioneer/items.json') },
};

test('home renders Episode One with its stylesheet, title and Play button', () => {
  const entry = load('app/one/EpisodeEntry.tsx', {
    ...auctionImports,
    '@/lib/title-theme': load('lib/title-theme.ts', {}),
    '../../public/episode-one/character-shadow': load('public/episode-one/character-shadow.js', {}),
  });
  const episode = load('app/one/page.tsx', { './EpisodeEntry': entry, './EpisodeExperience': { default: () => null } });
  const home = load('app/page.tsx', { './one/page': episode, './one/episode-one.css': {} });
  assert.equal(home.metadata.title, undefined);
  assert.equal(load('app/layout.tsx', { './globals.css': {}, './game-button.css': {}, '@/components/ButtonSounds': {} }).metadata.title, 'Unconditionally');
  assert.equal(home.default, episode.default);
  const html = renderToStaticMarkup(React.createElement(home.default));
  assert.match(html, /episode-entry-scene/);
  assert.match(html, /<h1 class="intro-title" aria-label="unconditionally"><span>unconditionally<\/span><\/h1>.*<nav class="title-menu" aria-label="Main menu">.*Play.*How to Play.*About.*<\/nav>/);
  assert.match(html, /id="how-to-play-modal"/);
  assert.match(html, /id="info-modal"/);
  assert.doesNotMatch(html, /id="replay-intro"/);
  assert.doesNotMatch(html, /Opponents of repatriation/);
  assert.doesNotMatch(html, /episode-entry-portrait/);
  assert.doesNotMatch(html, /optimized/i);
});

test('only the two NEPA transition clips are shipped as audio assets', () => {
  const clips = /\.(mp3|wav|m4a|flac|ogg|aac|opus)\b/i;
  assert.deepEqual(fs.readdirSync('public', { recursive: true }).filter(file => clips.test(file)).sort(), [
    'episode-one/nepa-off.mp3', 'episode-one/nepa-on.mp3',
  ]);
  for (const path of ['public/episode-one.js', 'app/one/EpisodeExperience.tsx']) {
    assert.doesNotMatch(fs.readFileSync(path, 'utf8'), clips);
  }
});

test('Play prepares Venus B once while HOLD leaves the scene hidden without an auction', async () => {
  const submissions = [];
  let visitor;
  const rememberedChoice = JSON.stringify({ choice: 'FUND', savedAt: Date.now() });
  const game = React.createElement('main');
  const state = [];
  let cursor;
  const effects = [];
  let scheduledSlide;
  const window = {
    setTimeout(callback, delay) {
      assert.equal(delay, 5000);
      scheduledSlide = callback;
      return callback;
    },
    clearTimeout(callback) {
      if (scheduledSlide === callback) scheduledSlide = undefined;
    },
  };
  const hooks = {
    useCallback: callback => callback,
    useRef: () => state[cursor++] ??= { current: null },
    useEffect(effect) { effects.push(effect); },
    useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [state[index], value => { state[index] = value; }];
    },
  };
  let assignedUsername = null;
  const info = { open: true, close() { this.open = false; } };
  const Entry = load('app/one/EpisodeEntry.tsx', {
    ...auctionImports,
    react: hooks,
    './username': load('app/one/username.ts', {}, {
      localStorage: {
        getItem: key => key === 'unconditional-username' ? assignedUsername : null,
        setItem: (key, value) => {
          if (key === 'unconditional-username') assignedUsername = value;
          else assert.fail('unexpected username cache write');
        },
      },
    }),
    '@/lib/title-theme': load('lib/title-theme.ts', {}),
    '../../public/episode-one/character-shadow': load('public/episode-one/character-shadow.js', {}),
  }, {
    window,
    document: { getElementById: id => (id === 'info-modal' ? info : null) },
    AbortController, AbortSignal, crypto: require('node:crypto'),
    localStorage: {
      getItem: key => key === 'bbl-intro-visitor' ? visitor : key === 'unconditional-username' ? assignedUsername : rememberedChoice,
      setItem: (key, value) => {
        if (key === 'bbl-intro-visitor') visitor = value;
        else if (key === 'unconditional-username') assignedUsername = value;
        else assert.fail('unexpected intro cache write');
      },
    },
    fetch: async (url, options) => {
      if (url === '/api/game-plays') return { ok: true, json: async () => ({ plays: 23 }) };
      submissions.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ hold: 12, fund: 1 }) };
    },
  }).default;
  function render() {
    cursor = 0;
    effects.length = 0;
    return Entry({ children: game }).props.children;
  }
  function findButton(label, element = render()[1]) {
    if (!React.isValidElement(element)) return;
    if (element.type === gameButton.default && (element.props['aria-label'] ?? element.props.children) === label) return element.props.onClick;
    if (typeof element.type === 'function') return findButton(label, element.type(element.props));
    for (const child of React.Children.toArray(element.props.children)) {
      const click = findButton(label, child);
      if (click) return click;
    }
  }
  render();
  effects.forEach(effect => effect());
  assert.doesNotMatch(renderToStaticMarkup(render()[1]), /role="progressbar"/);
  assert.equal(scheduledSlide, undefined);
  findButton('Play')();
  assert.ok(renderToStaticMarkup(render()[1]).includes('2/5'));
  effects.find(effect => effect.name === 'scheduleIntroSlide')();
  assert.ok(scheduledSlide);
  const advanceHistory = scheduledSlide;
  scheduledSlide = undefined;
  advanceHistory();
  assert.ok(renderToStaticMarkup(render()[1]).includes('3/5'));
  findButton('Previous slide')();
  findButton('Previous slide')();
  assert.ok(findButton('Play'));
  effects.find(effect => effect.name === 'scheduleIntroSlide')();
  assert.equal(scheduledSlide, undefined);
  findButton('Play')();
  for (const text of ['2097', 'But', 'After all,']) {
    assert.ok(renderToStaticMarkup(render()[1]).includes(text));
    findButton('Continue')();
  }
  render();
  effects.find(effect => effect.name === 'scheduleIntroSlide')();
  assert.equal(scheduledSlide, undefined);
  assert.match(renderToStaticMarkup(render()[1]), /Will U fund her <strong>BBL<\/strong> or hold the Benin Bronzes in the <strong>West<\/strong>\?/);
  const hold = findButton('Hold');
  await Promise.all([hold(), hold()]);
  const [inactive, outcome] = render();
  assert.equal(inactive.props.children.props.children, game);
  assert.equal(inactive.props['data-preloading'], true);
  assert.equal(inactive.props['aria-hidden'], true);
  assert.equal(inactive.props.children.props.value.length, 0);
  assert.match(renderToStaticMarkup(outcome), /class="mission-amount venus-label".*aria-label="You \+ 11" aria-live="polite".*Visitors have chosen to HOLD/);
  assert.equal(assignedUsername, null);
  findButton('Reconsider')();
  await findButton('Fund')();
  assert.deepEqual(submissions, [{ visitor, choice: 'HOLD' }, { visitor, choice: 'FUND' }]);
  assert.match(assignedUsername, /^unconditional_[a-z]+$/i);
  const missionHtml = renderToStaticMarkup(render()[1]);
  assert.ok(missionHtml.includes(assignedUsername), 'Fund mission page should display the generated username');
  assert.match(missionHtml, /YOUR MISSION.*\$17,145/);
  assert.match(missionHtml, /LIQUIDATE.*WORTH OF BENIN BRONZES.*<strong>1.*Player supports the BBL/);
  assert.doesNotMatch(missionHtml, /<button/);
  const [scene, exiting] = render();
  assert.equal(scene.props.children.props.children, game);
  const auction = scene.props.children.props.value;
  assert.equal(auction.length, 15);
  assert.equal(new Set(auction.map(item => item.price_id)).size, 15);
  assert.ok(auction.every((item, i) => item.price_category !== auction[i - 1]?.price_category));
  assert.equal(scene.props['aria-hidden'], true);
  assert.equal(scene.props['data-idia'], 'B');
  assert.equal(scene.props['data-preloading'], undefined);
  assert.equal(exiting.props['data-mission'], true);
  const target = {};
  exiting.props.onAnimationEnd({ target, currentTarget: target, animationName: 'episode-entry-exit' });
  const [activeScene, panel, replay] = render();
  assert.equal(activeScene.props.children.props.value, auction);
  assert.equal(activeScene.props['aria-hidden'], undefined);
  assert.equal(panel, false);

  // Run the mounted scene effects without starting WebGL.
  const renderedAfterStart = render();
  activeScene.ref.current = { focus() {} };
  replay.ref.current = { showModal() { this.open = true; }, close() { this.open = false; } };
  effects.forEach(effect => effect());
  const begin = findButton('Replay Intro', React.createElement(React.Fragment, null, renderedAfterStart[4].props.children));
  assert.ok(begin, 'Replay Intro button should appear inside About modal during gameplay');
  function replayButton(name) { return findButton(name, render()[2]); }
  begin();
  assert.equal(info.open, false);
  assert.equal(replayButton('Play'), undefined);
  assert.ok(replayButton('Continue'));
  replayButton('Previous slide')();
  replayButton('Play')();
  for (let i = 0; i < 2; i++) replayButton('Continue')();
  assert.equal(replayButton('Continue'), undefined);
  assert.match(renderToStaticMarkup(render()[2]), /Repatriation is unconditional/);
  assert.equal(replayButton('Fund'), undefined);
  assert.equal(replayButton('Hold'), undefined);
  replayButton('Return to Game')();
  info.open = true;
  begin();
  assert.ok(replayButton('Continue'));
  replayButton('Exit Replay')();
  assert.equal(replay.ref.current.open, false);
  assert.equal(render()[0].props.children.props.value, auction);
  assert.equal(render()[0].props.children.props.children, game);
  assert.equal(submissions.length, 2);

  state.length = 0;
  render();
  effects.forEach(effect => effect());
  assert.ok(findButton('Play'));
  assert.equal(submissions.length, 2);
});

test('mission amount advances in thousands and stops at the configured goal', () => {
  const { nextAmount, default: Mission } = auctionImports['./MissionBriefing'];
  const { goal } = load('app/one/funding.ts', {});
  let amount = 0;
  for (let n = 1; n <= 17; n++) {
    amount = nextAmount(amount);
    assert.equal(amount, n * 1000);
  }
  assert.equal(nextAmount(amount), goal);
  assert.equal(nextAmount(goal), goal);
  const html = renderToStaticMarkup(React.createElement(Mission, { playerCount: 42, playCount: 1234, reduced: true }));
  assert.match(html, /<strong>42<\/strong>Players support the BBL/);
  assert.match(html, /1,234 games started/);
  assert.match(renderToStaticMarkup(React.createElement(Mission, { playCount: 0 })), /0 games started/);
  assert.match(renderToStaticMarkup(React.createElement(Mission, { playCount: 'unavailable' })), /Play count unavailable/);
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(Mission, { replay: true, playCount: 1234 })), /games started/);
  assert.doesNotMatch(html, /mission-flare|<button/);
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(Mission)), /Players support/);
});
