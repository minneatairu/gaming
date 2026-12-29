import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(path, 'utf8');

test('gameplay uses one persistent menu with every requested section', () => {
  const menu = read('components/venus-scene/GameSettings.tsx');
  const sections = ['MAP', 'PROFILE', 'GUIDE', 'ABOUT', 'SETTINGS'];
  assert.match(menu, /<dialog id="scene-settings" className="unified-menu"/);
  for (const section of sections) {
    assert.match(menu, new RegExp(`id=\\{\`unified-tab-\\$\\{section\\}\`\\}`));
    assert.match(menu, new RegExp(`id="unified-panel-${section}"`));
  }
  assert.match(menu, /<TacticalMapPanel \/>/);
  assert.match(menu, /<VenusMenu \/>/);
  assert.match(menu, /<GuideContent embedded \/>/);
  assert.match(menu, /<AboutContent embedded/);
  assert.match(menu, /settingCategories = \['Audio', 'Graphics', 'Accessibility', 'Developer'\]/);
});

test('guide includes all placeholder glossary entries and preserves map and profile controllers', () => {
  const guide = read('components/venus-scene/HowToPlayModal.tsx');
  for (const term of ['RB²', 'CUPID', 'NEPA', 'Odeshi', 'Ekpen N’Owa', 'Okada', 'Danfo', 'Keke']) {
    assert.ok(guide.includes(term), `${term} appears in glossary`);
  }
  const map = read('public/episode-one/tactical-map.js');
  assert.match(map, /if \(embedded\) onRequestOpen\?\.\(\)/);
  assert.match(map, /if \(embedded\) onRequestClose\?\.\(\)/);
  const profile = read('public/episode-one/player-menu.js');
  assert.match(profile, /venus-unified-open/);
});

test('menu open and close pause and resume simulation while shortcuts select sections', () => {
  const controller = read('public/episode-one/settings.js');
  const scene = read('public/episode-one.js');
  assert.match(controller, /dialog\.showModal\(\);\s*pause\(true\)/);
  assert.match(controller, /dialog\.close\(\);\s*pause\(false\)/);
  assert.match(controller, /openSection\('SETTINGS'\)/);
  assert.match(controller, /openSection\('MAP'\)/);
  assert.match(scene, /openSection\('GUIDE'\)/);
  assert.match(scene, /openSection\('ABOUT'\)/);
});
