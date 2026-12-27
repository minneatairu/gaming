const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(file, imports = {}, globals = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { ...globals, module, exports: module.exports, require: name => imports[name] ?? require(name) });
  return module.exports;
}

test('prompt-based username utilities pick between the two prompts, strip spaces/unsupported characters, format live usernames, and persist confirmed values', () => {
  const {
    USERNAME_PREFIX,
    USERNAME_STORAGE_KEY,
    USERNAME_PROMPTS,
    pickUsernamePrompt,
    sanitizeUsernameSuffix,
    buildUsername,
    formatUsername,
    isValidUsername,
    readStoredUsername,
    saveUsername,
  } = load('app/one/username.ts');

  assert.equal(USERNAME_PREFIX, 'Unconditional_');
  assert.deepEqual(Array.from(USERNAME_PROMPTS), [
    'Your alias is Unconditional + the last thing you ate.',
    'Your alias is Unconditional + the last thing you bought.',
  ]);
  assert.equal(pickUsernamePrompt(() => 0), 'Your alias is Unconditional + the last thing you ate.');
  assert.equal(pickUsernamePrompt(() => 0.49), 'Your alias is Unconditional + the last thing you ate.');
  assert.equal(pickUsernamePrompt(() => 0.5), 'Your alias is Unconditional + the last thing you bought.');
  assert.equal(pickUsernamePrompt(() => 0.99), 'Your alias is Unconditional + the last thing you bought.');

  // Sanitization removes spaces and unsupported characters.
  assert.equal(sanitizeUsernameSuffix('  guava  '), 'guava');
  assert.equal(sanitizeUsernameSuffix('Iced Coffee! @#$'), 'IcedCoffee');
  assert.equal(sanitizeUsernameSuffix('   !!!   '), '');
  assert.equal(buildUsername('guava'), 'Unconditional_Guava');
  assert.equal(buildUsername('Iced Coffee!'), 'Unconditional_IcedCoffee');
  assert.equal(buildUsername('PS5'), 'Unconditional_PS5');
  assert.equal(buildUsername('   !!!   '), '');
  assert.equal(formatUsername('unconditional_guava'), 'Unconditional_Guava');
  assert.equal(isValidUsername('Unconditional_Guava'), true);
  assert.equal(isValidUsername('Unconditional_'), false);
  assert.equal(isValidUsername('Unconditional_Bad Name'), false);

  // Persistence saves valid confirmed usernames and ignores invalid or empty values.
  const store = new Map();
  const storage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
  assert.equal(readStoredUsername(storage), null);
  assert.equal(saveUsername('   ', storage), null);
  assert.equal(store.has(USERNAME_STORAGE_KEY), false);

  assert.equal(saveUsername('Unconditional_Guava', storage), 'Unconditional_Guava');
  assert.equal(store.get(USERNAME_STORAGE_KEY), 'Unconditional_Guava');
  assert.equal(readStoredUsername(storage), 'Unconditional_Guava');

  // Legacy lowercase stored usernames upgrade cleanly on read.
  store.set(USERNAME_STORAGE_KEY, 'unconditional_mango');
  assert.equal(readStoredUsername(storage), 'Unconditional_Mango');

  // Corrupted stored values return null instead of auto-generating a name.
  store.set(USERNAME_STORAGE_KEY, 'not-valid!');
  assert.equal(readStoredUsername(storage), null);
});

test('UsernameCreation renders heading, fixed prompt, non-editable prefix, real-time sanitized preview, and requires non-empty suffix before CONTINUE', () => {
  const state = [];
  let cursor = 0;
  const hooks = {
    useId: () => ':u:',
    useRef: initial => state[cursor++] ??= { current: initial ?? null },
    useEffect() {},
    useState(initial) {
      const idx = cursor++;
      if (!(idx in state)) state[idx] = typeof initial === 'function' ? initial() : initial;
      return [state[idx], value => { state[idx] = typeof value === 'function' ? value(state[idx]) : value; }];
    },
  };
  const usernameModule = load('app/one/username.ts');
  const UsernameCreation = load('app/one/UsernameCreation.tsx', {
    react: hooks,
    './username': usernameModule,
  }).default;

  const confirmed = [];
  const prompt = 'Your alias is Unconditional + the last thing you ate.';
  function render() {
    cursor = 0;
    return UsernameCreation({ prompt, onConfirm: value => confirmed.push(value) });
  }
  function findByType(el, type) {
    if (!React.isValidElement(el)) return null;
    if (el.type === type) return el;
    for (const child of React.Children.toArray(el.props.children)) {
      const found = findByType(child, type);
      if (found) return found;
    }
    return null;
  }

  // Initial empty state: CONTINUE disabled, submitting does nothing, no example placeholder.
  const initialTree = render();
  const initialHtml = renderToStaticMarkup(initialTree);
  assert.match(initialHtml, /Every Babe needs an alias\./);
  assert.match(initialHtml, /Your alias is Unconditional \+ the last thing you ate\./);
  assert.match(initialHtml, /class="username-creation-prefix"[^>]*>Unconditional_<\/span>/);
  assert.doesNotMatch(initialHtml, /placeholder=/, 'suffix input must have no placeholder text');
  assert.doesNotMatch(initialHtml, /Guava/, 'example placeholder text must be removed');
  assert.match(initialHtml, /class="intro-decision-option username-creation-continue"[^>]*disabled=""/);
  assert.match(initialHtml, /CONTINUE/);

  const form = findByType(initialTree, 'form');
  form.props.onSubmit({ preventDefault() {} });
  assert.deepEqual(confirmed, [], 'empty suffix must block confirmation');

  // Typing spaces & unsupported characters strips them and displays the response directly after Unconditional_.
  const input = findByType(initialTree, 'input');
  input.props.onChange({ target: { value: ' guava! 2 ' } });

  const updatedTree = render();
  const updatedHtml = renderToStaticMarkup(updatedTree);
  assert.match(updatedHtml, /Your alias is Unconditional \+ the last thing you ate\./, 'prompt must stay unchanged throughout interaction');
  assert.match(updatedHtml, /value="Guava2"/, 'input strips spaces/unsupported characters and formats live suffix beside Unconditional_');
  assert.match(updatedHtml, /data-username-live="Unconditional_Guava2"[^>]*>Unconditional_Guava2<\/span>/, 'screen-reader live region updates with complete alias');
  assert.doesNotMatch(updatedHtml, /username-creation-continue"[^>]*disabled=""/, 'CONTINUE enables once suffix is non-empty');

  findByType(updatedTree, 'form').props.onSubmit({ preventDefault() {} });
  assert.deepEqual(confirmed, ['Unconditional_Guava2']);

  // Exiting state locks the form while transitioning smoothly into Shot 8.
  cursor = 0;
  const exitingHtml = renderToStaticMarkup(
    UsernameCreation({ prompt, onConfirm: () => confirmed.push('should-not-fire'), exiting: true }),
  );
  assert.match(exitingHtml, /data-exiting="true"/);
  assert.match(exitingHtml, /username-creation-continue"[^>]*disabled=""/);
});

test('Phase 2 username creation CSS uses left-aligned cinematic layout over live 3D Venus portrait with pink prefix, cream text, minimalist underline, and smooth transition', () => {
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /\.episode-entry\[data-username\]::before,\s*\.episode-entry:has\(\[data-screen="username"\]\)::before\s*\{\s*display:\s*none;/);
  assert.match(css, /\.episode-entry\[data-username\] \.prologue-page\[data-screen="username"\]\s*\{[^}]*align-items:\s*flex-start;[^}]*text-align:\s*left;/s);
  assert.match(css, /\.episode-entry\[data-username\] \.prologue-page\[data-screen="username"\]::before\s*\{[^}]*linear-gradient\(\s*90deg,/s);
  assert.match(css, /\.episode-entry\[data-username\]\[data-username-exiting="true"\] \.prologue-page\[data-screen="username"\]::after\s*\{\s*opacity:\s*1;/);
  assert.match(css, /\.username-creation-stage\s*\{[^}]*align-items:\s*flex-start;[^}]*text-align:\s*left;/s);
  assert.match(css, /\.username-creation-prefix\s*\{[^}]*color:\s*#E9B5CB;/s);
  assert.match(css, /\.username-creation-field\s*\{[^}]*border:\s*0;[^}]*border-bottom:\s*1\.5px solid[^}]*background:\s*transparent;/s);
  assert.match(css, /\.username-creation-input\s*\{[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*color:\s*#faf4e8;[^}]*caret-color:\s*#faf4e8;/s);
  assert.match(css, /\.username-creation-continue\s*\{[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
});

test('EpisodePlayerUsername and PlayerProfileUsernameRow render the confirmed username cleanly', () => {
  const usernameModule = load('app/one/username.ts');
  const { PlayerUsernameContext, EpisodePlayerUsername, PlayerProfileUsernameRow } = load('app/one/PlayerUsername.tsx', {
    './username': usernameModule,
  });
  const emptyHtml = renderToStaticMarkup(
    React.createElement(PlayerUsernameContext.Provider, { value: null }, React.createElement(EpisodePlayerUsername)),
  );
  assert.equal(emptyHtml, '');
  const populatedHtml = renderToStaticMarkup(
    React.createElement(PlayerUsernameContext.Provider, { value: 'unconditional_guava' }, React.createElement(EpisodePlayerUsername)),
  );
  assert.match(populatedHtml, /id="episode-player-username"/);
  assert.ok(populatedHtml.includes('Unconditional_Guava'));

  const emptyProfileRow = renderToStaticMarkup(
    React.createElement(PlayerUsernameContext.Provider, { value: null }, React.createElement(PlayerProfileUsernameRow)),
  );
  assert.equal(emptyProfileRow, '');
  const populatedProfileRow = renderToStaticMarkup(
    React.createElement(PlayerUsernameContext.Provider, { value: 'unconditional_guava' }, React.createElement(PlayerProfileUsernameRow)),
  );
  assert.match(populatedProfileRow, /<dt>Player<\/dt><dd id="venus-player-username"[^>]*>Unconditional_Guava<\/dd>/);
});

test('gameplay, profile, map and onboarding omit player aliases; certificates own naming', () => {
  for (const file of ['EpisodeExperience', 'EpisodeHud', 'EpisodeEntry', 'MissionBriefing']) {
    const source = fs.readFileSync(`app/one/${file}.tsx`, 'utf8');
    assert.doesNotMatch(source, /EpisodePlayerUsername|PlayerProfileUsernameRow|usePlayerUsername|readStoredUsername|<UsernameCreation/);
  }
  const source = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
  assert.match(source, /<UsernameCreation/);
  assert.match(source, /onViewCertificate=\{requestCertificateName\}/);
  assert.match(source, /<span className="cert-sig-mark">\{username \?\? "The player"\}<\/span>/);
  assert.match(source, /<span className="cert-sig-mark cert-sig-venus">Venus<\/span>/);
});

test('certificate name form reuses generation and requires confirmation even for a saved name', () => {
  const username = load('app/one/username.ts');
  const Creation = load('app/one/UsernameCreation.tsx', { './username': username }).default;
  const html = renderToStaticMarkup(React.createElement(Creation, {
    certificate: true,
    prompt: username.USERNAME_PROMPTS[0],
    initialUsername: 'Unconditional_Mango',
    onConfirm() { throw Error('rendering must never confirm or issue'); },
    onCancel() {},
  }));
  assert.match(html, /Name your BBL certificate\./);
  assert.match(html, /value="Mango"/);
  assert.match(html, /VIEW BBL CERTIFICATE/);
  assert.match(html, /BACK TO RESULTS/);
  assert.doesNotMatch(html, /Every Babe needs an alias|>CONTINUE</);
});
