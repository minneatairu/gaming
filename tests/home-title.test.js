const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(file, overrides = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const localRequire = name => {
    if (overrides[name]) return overrides[name];
    if (name === '@/components/Starfield') return load('components/Starfield.jsx', overrides);
    if (name === '@/components/TitleScreen') return load('components/TitleScreen.tsx', overrides);
    if (name === '@/lib/title-theme') return load('lib/title-theme.ts', overrides);
    if (name === 'next/navigation') return { useRouter: () => ({ push() {} }) };
    return require(name);
  };
  vm.runInNewContext(code, { module, exports: module.exports, require: localRequire, window: overrides.window, Audio: overrides.Audio });
  return module.exports;
}

test('homepage renders its complete title and start control before effects or timers run', () => {
  const Home = load('components/HomeTitleScreen.tsx').default;
  const html = renderToStaticMarkup(React.createElement(Home));
  assert.match(html, /VENUS<br\/>OF<br\/>BENIN/);
  assert.match(html, /title-screen-start-text">start/);
  assert.doesNotMatch(html, /opacity:0(?:;|")/);
  assert.match(html, /pointer-events-auto/);
  assert.match(html, /id="episode-starfield"/);
});

test('blocked session storage and failed sound playback do not block start navigation', () => {
  const destinations = [];
  const hooks = { ...React, useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}], useEffect() {} };
  const Home = load('components/HomeTitleScreen.tsx', {
    react: hooks,
    'next/navigation': { useRouter: () => ({ push: path => destinations.push(path) }) },
    window: { sessionStorage: { setItem() { throw new Error('Storage blocked'); } } },
    Audio: class { play() { return Promise.reject(new Error('Audio blocked')); } },
  }).default;
  const tree = Home();
  tree.props.children[1].props.onStart();
  assert.deepEqual(destinations, ['/episodes']);
});
