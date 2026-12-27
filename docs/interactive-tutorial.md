# Igùn Street interactive tutorial

The existing `beginEpisode()` handoff enters the tutorial for a funded mission without a stored tutorial outcome. Retries and exploration keep their existing flow. The tutorial reuses the live street and has no loading screen or cinematic.

`public/episode-one/gameplay-tutorial.js` owns the state. `getGameplayTutorial()` exposes the controller for future stages. Completion and dismissal use the local `igun-street-tutorial-v1` key; partial movement progress is session-only. Storage errors never prevent skipping.

While active, mission time, scheduled mission callbacks, auction playback/rounds, funding credits, penalties, aggressive CUPID behavior, random NEPA changes and power-up unlock progress are suspended. Traffic, character movement and ambient animations continue. Normal pause and menu controls still work.

HUD elements opt into `data-tutorial-hud` groups. `revealHud(group)` reveals a group without enabling the associated mission mechanics. Space-separated groups allow a shared container to appear when any child group is revealed. Native hidden states are preserved. Tutorial prompts do not use these HUD tags.

## Movement stage

The player reports accepted movement distance, running state, actual manual camera rotation and physics-accepted jumps after updating locomotion. Inputs alone never complete an exercise. Vehicle-carried distance is excluded.

Exercises progress automatically: move 8 world units; rotate the camera by a cumulative 60 degrees; sprint at least 6 world units over 0.6 seconds; successfully jump. Each exercise resets its own progress and fades out before the next instruction appears. No action is credited during a transition or pause.

After jumping, a brief completion message precedes `TUTORIAL · 2/5`. This is an active holding state: it does **not** complete the tutorial, resume mission gameplay, or start auction/liquidation exercises.

Keyboard/mouse hints use existing WASD/arrows, mouse drag/Q/E, Shift and Space controls. Standard gamepads feed the same locomotion methods: left stick/D-pad to move, right stick to look, L3 while moving to sprint, A/Cross to jump, and View/Select to skip. Device changes update hints without resetting exercise progress. Deadzones, button edges and pause seeding prevent drift or repeated jumps/skips.

## Validation

Run `node --test tests/gameplay-tutorial.test.js tests/tutorial-movement.test.js tests/street-player.test.js` and `npm run build`. The tutorial tests cover persistence, blocked actions, independent HUD reveals, the actual scene loop's suspended mission/active environment behavior, controller locomotion, automatic transitions and the Stage 2 holding state.
