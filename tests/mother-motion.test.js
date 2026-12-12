const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');

const episodeSource = readFileSync('public/episode-one.js', 'utf8');

test('keeps the mother walking animation active during low-speed navigation', () => {
    assert.match(episodeSource, /const movementThreshold = 0\.08;/);
    assert.doesNotMatch(episodeSource, /const movementThreshold = this\.isMother/);
});
