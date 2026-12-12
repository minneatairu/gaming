const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const episodeSource = readFileSync('public/episode-one.js', 'utf8');
const episodeExperienceSource = readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
const formatterSource = episodeSource.match(
    /function formatMarketPercentage\(value\) \{[\s\S]*?^        \}/m,
);

assert.ok(formatterSource, 'formatMarketPercentage should exist in episode-one.js');

const formatMarketPercentage = vm.runInNewContext(
    `(${formatterSource[0]})`,
);

test('formats ordinary positive and negative percentages with two decimal places', () => {
    assert.equal(formatMarketPercentage(1.2345), '+1.23%');
    assert.equal(formatMarketPercentage(-1.2345), '-1.23%');
});

test('keeps the neutral representation for zero', () => {
    assert.equal(formatMarketPercentage(0), '0.00%');
    assert.equal(formatMarketPercentage(-0), '0.00%');
});

test('rounds at two decimal places without negative zero', () => {
    assert.equal(formatMarketPercentage(1.23451), '+1.23%');
    assert.equal(formatMarketPercentage(1.235), '+1.24%');
    assert.equal(formatMarketPercentage(-0.0042), '0.00%');
});

test('keeps exactly two decimal places', () => {
    assert.equal(formatMarketPercentage(1.2), '+1.20%');
    assert.equal(formatMarketPercentage(-1.2), '-1.20%');
});

test('loops the split soundtrack throughout episode one', () => {
    assert.match(
        episodeExperienceSource,
        /<audio id="episode-soundtrack" src="\/split\.wav" preload="auto" loop \/>/,
    );
    assert.match(
        episodeSource,
        /episodeSoundtrack\.volume = 0;[\s\S]*?playEpisodeSoundtrack\(\);/,
    );
});

test('fades the episode soundtrack in and out on every loop', () => {
    assert.match(
        episodeSource,
        /const fadeIn = Math\.min\(1, soundtrack\.currentTime \/ SOUNDTRACK_FADE_SECONDS\)/,
    );
    assert.match(
        episodeSource,
        /soundtrack\.volume = globalVolume \* Math\.min\(fadeIn, fadeOut\)/,
    );
});
