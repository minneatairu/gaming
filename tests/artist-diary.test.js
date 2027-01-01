import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { curlAngle, curlShade, curlStrips, turnForEdge } from '../public/episode-one/page-curl.js';
import { diarySheets, diaryStatus } from '../public/episode-one/artist-diary.js';

const source = readFileSync(new URL('../public/episode-one/artist-diary.js', import.meta.url), 'utf8');
const about = readFileSync(new URL('../components/venus-scene/SceneInfoModal.tsx', import.meta.url), 'utf8');

test('a page lies flat at both ends of a turn and bends on the way', () => {
  for (const along of [0, 0.5, 1]) {
    assert.equal(curlAngle(0, along), 0);
    assert.equal(curlAngle(1, along), Math.PI);
  }
  const { strips, edge } = curlStrips(0.4, 18);
  assert.ok(strips.at(-1).angle - strips[0].angle > 0.8, 'the free edge leads the paper at the spine');
  assert.ok(edge.z > 0.2, 'the page lifts off the book');
  assert.equal(strips[0].x, 0);
});

test('the strips of a page stay joined', () => {
  for (const turn of [0.1, 0.5, 0.9]) {
    const { strips } = curlStrips(turn, 18);
    for (let i = 1; i < strips.length; i++) {
      assert.ok(Math.abs(Math.hypot(strips[i].x - strips[i - 1].x, strips[i].z - strips[i - 1].z) - 1 / 18) < 1e-9);
    }
  }
});

test('the free edge moves steadily across and can follow a hand', () => {
  let before = 1;
  for (let turn = 0.01; turn <= 1; turn += 0.01) {
    const { x } = curlStrips(turn, 18).edge;
    assert.ok(x <= before + 1e-9, `the edge never doubles back (${turn.toFixed(2)})`);
    before = x;
  }
  for (const x of [0.9, 0.3, 0, -0.5, -0.95]) {
    assert.ok(Math.abs(curlStrips(turnForEdge(x, 18), 18).edge.x - x) < 0.01);
  }
});

test('a flat page is fully lit on either side', () => {
  assert.ok(curlShade(0) < 1e-9 && curlShade(Math.PI, true) < 1e-9);
  assert.ok(curlShade(Math.PI * 0.45, true) > 0.1);
});

test('every diary page can be reached with two pages or one', () => {
  for (const single of [false, true]) {
    const { sheets, last } = diarySheets(single);
    const pages = [...sheets.flat(), last];
    for (const page of ['cover', 'entry', 'experiment', 'venus']) assert.equal(pages.filter(name => name === page).length, 1);
  }
  assert.equal(diaryStatus(0, false), 'Cover');
  assert.equal(diaryStatus(2, false), 'Pages 2 and 3 of 3');
  assert.equal(diaryStatus(3, true), 'Page 3 of 3');
});

test('About lists the Artist Diary straight after The History', () => {
  const ids = [...about.matchAll(/\{ id: '(\w+)', tab: '([^']+)'/g)].map(match => match[2]);
  assert.equal(ids[ids.indexOf('The History') + 1], 'Artist Diary');
});

test('the diary ships its own small files and keeps the menu keys to itself', () => {
  for (const file of ['cloth.webp', 'paper.webp', 'front.webp', 'side.webp', 'venus.webp', 'playwrite-es.woff2', 'playwrite-es-OFL.txt', 'page-1.mp3', 'page-2.mp3', 'page-3.mp3', 'cover.mp3']) {
    const url = new URL(`../public/episode-one/diary/${file}`, import.meta.url);
    assert.ok(existsSync(url), file);
    assert.ok(statSync(url).size < 80_000, `${file} is small`);
  }
  assert.doesNotMatch(source, /https?:\/\//);
  assert.match(source, /volume\(readPreferences\(\), 'effects'\)/);
  assert.match(source, /event\.stopPropagation\(\)/);
  assert.match(source, /prefers-reduced-motion/);
});
