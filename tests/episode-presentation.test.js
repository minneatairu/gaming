const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');

test('uses the supplied mother headshot on the CUPID ID card', () => {
  const hud = readFileSync('app/one/EpisodeHud.tsx', 'utf8');
  assert.match(hud, /llba69dpgzvqzgrmta1gz\/muva\.png/);
  assert.doesNotMatch(hud, /src="\/head2\.png"/);
});

test('keeps Benin Bronze listing images out of speech bubbles', () => {
  const episode = readFileSync('public/episode-one.js', 'utf8');
  assert.doesNotMatch(episode, /thought-image-bubble|Benin Bronze listing image|beninThoughtImageUrl/);
});
