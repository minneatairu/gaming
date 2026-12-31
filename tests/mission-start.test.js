import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGameplayTutorial, TUTORIAL_STORAGE_KEY } from '../public/episode-one/gameplay-tutorial.js';

test('completion shows the chapter title before enabling mission systems', () => {
  const changes = [];
  const t = createGameplayTutorial({ getStorage: () => null, onChange: s => changes.push(s) });
  t.enter({ funded: true });
  t.complete();
  assert.equal(t.snapshot.startPhase, 'title');
  assert.equal(t.snapshot.missionReady, false);
  assert.equal(t.suspended, true);
  assert.equal(t.snapshot.handoff, true);
  assert.equal(t.missionDelta(100), 0, 'never charge a stale completion frame');
  t.update(.1);
  assert.equal(t.missionDelta(.1), 0, 'mission time waits while title is visible');
  t.update(0);
  assert.equal(t.snapshot.handoff, true);
  t.update(3);
  assert.equal(t.snapshot.handoff, true);
  t.update(.1);
  assert.equal(t.snapshot.handoff, false);
  assert.equal(t.snapshot.missionReady, true);
  assert.equal(t.missionDelta(.1), 0);
  t.update(.1);
  assert.equal(t.missionDelta(.1), .1);
  assert.equal(changes.filter(s => s.startPhase === 'title').length, 1);
  assert.equal(t.complete(), false, 'late callbacks cannot launch the mission twice');
});

test('skip, returning players and retries share the title-first transition', () => {
  for (const route of ['skip', 'completed', 'dismissed', 'retry']) {
    const t = createGameplayTutorial({ getStorage: () => ({ getItem: key => key === TUTORIAL_STORAGE_KEY ? route : null, setItem() {} }) });
    t.enter({ funded: true, retry: route === 'retry' });
    if (route === 'skip') t.dismiss();
    assert.equal(t.snapshot.startPhase, 'title', route);
    assert.equal(t.snapshot.missionReady, false, route);
    assert.equal(t.suspended, true, route);
    t.update(.016);
    assert.equal(t.missionDelta(.016), 0);
    assert.equal(t.snapshot.handoff, true);
  }
});

test('chapter presentation has no confirmation or countdown', () => {
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(markup, /id="mission-start"[^>]*>[\s\S]*?<span className="mission-chapter-number">CHAPTER I<\/span>[\s\S]*?<span className="mission-chapter-name">The Liquidation<\/span>/);
  assert.match(markup, /id="chapter-two-title"[^>]*>[\s\S]*?<span className="mission-chapter-number">CHAPTER II<\/span>[\s\S]*?<span className="mission-chapter-name">The Industrialization<\/span>/);
  assert.match(css, /\.mission-chapter-number\s*\{[^}]*font-weight:\s*800;/);
  assert.match(css, /\.mission-chapter-name\s*\{[^}]*text-transform:\s*none;/);
  assert.match(css, /\.intro-title,\s*\.mission-chapter-name\s*\{[^}]*font-family:\s*"strenuous",\s*sans-serif;[^}]*font-weight:\s*900;/);
  assert.doesNotMatch(markup, /tutorial-completion|begin-auction|mission-start-number|TUTORIAL COMPLETE|GO!/);
  assert.doesNotMatch(runtime, /playMissionCountdownCue|countdownNumber|tutorial\.launching|previousMissionConfirm/);
});
