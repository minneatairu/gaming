# Igùn Street interactive tutorial

The existing `beginEpisode()` handoff enters the tutorial for a funded mission without a stored tutorial outcome. Retries and exploration keep their existing flow. The tutorial reuses the live street and has no loading screen or cinematic.

`public/episode-one/gameplay-tutorial.js` owns the state. `getGameplayTutorial()` exposes the controller for future stages. Completion and dismissal use the local `igun-street-tutorial-v1` key; partial movement progress is session-only. Storage errors never prevent skipping.

While active, mission time, scheduled mission callbacks, auction playback/rounds, funding credits, penalties, aggressive CUPID behavior, random NEPA changes and power-up unlock progress are suspended. Traffic, character movement and ambient animations continue. Normal pause and menu controls still work. The persistent game disclaimer is hidden during the tutorial and returns for regular gameplay.

HUD elements opt into `data-tutorial-hud` groups. `revealHud(group)` reveals a group without enabling the associated mission mechanics. Space-separated groups allow a shared container to appear when any child group is revealed. Native hidden states are preserved. Tutorial prompts do not use these HUD tags.

## Movement stage

Instructions sit directly beneath the upper-left tutorial label, using freestanding cream text and a dark text shadow. Keyboard hints show only WASD, a mouse-drag icon, Shift, and Space for their respective exercises. Q/E do not rotate or steer Venus; E remains available to object interactions. Camera progress measures accepted drag/right-stick rotation rather than automatic movement-driven camera changes.

The player reports accepted movement distance, running state, actual manual camera rotation and physics-accepted jumps after updating locomotion. Inputs alone never complete an exercise. Vehicle-carried distance is excluded.

Exercises progress automatically: move 8 world units; rotate the camera by a cumulative 60 degrees; sprint at least 6 world units over 0.6 seconds; successfully jump. Each exercise resets its own progress and fades out before the next instruction appears. No action is credited during a transition or pause.

After jumping, a brief completion message precedes `TUTORIAL 2/4`.

## Listening, practice liquidation and evasion

Stage 2 designates the nearest valid existing Bronze and calls the same `useAuctioneer` player and `/api/auctioneer` endpoint used by regular play. A token identifies the one scripted announcement; only its real media `ended` event advances. Other requests cannot replace it. Menus and tab visibility pause/resume the same clip. Errors show a retry control (X/Square on a gamepad) and never silently pass the exercise. The existing ElevenLabs key and voice ID must be configured for live narration.

Stage 3 reveals the minimap and a temporary marker, using the existing pickup and contextual interaction systems in manual-collection mode. E or X/Square liquidates; incorrect selections give corrective feedback without touching auction chances. The existing sale chime, amount feedback and sparkle run for the practice sale. A separate presentation-only funding preview uses the existing funding calculations; the real reducer, sold inventory, collection vehicle, telemetry and auction records are untouched. The preview clears before Stage 4.

Stage 4 relocates one existing CUPID to a clear nearby walkway and uses its normal navigation, walking animation and physical contact to approach Venus. Other CUPIDs remain passive and encirclement is disabled. Evasion requires accepted, non-riding movement and sustained separation. The selected CUPID's original position and behavior are restored after success or skip.

Successful evasion completes `TUTORIAL 4/4`. Cleanup removes temporary markers, practice transactions and CUPID behavior, restores the full HUD and immediately starts regular gameplay while freestanding CHAPTER I / THE LIQUIDATION typography briefly fades in and out. Completion, skipping and returning-player entry share this title. The mission timer, auction playback, penalties, CUPID behavior and randomized NEPA schedule activate as the title appears. The scene, player position and camera remain intact.

There is no NEPA exercise or scripted outage in the tutorial. Normal gameplay retains the existing power system, outage effects, radio reactions and night vision. Replay restores the saved power state and remaining NEPA interval when it ends.

## Replay

The runtime `replayGameplayTutorial()` entry point owns replay setup and cleanup; callers should use that entry point rather than resetting controller state directly. How to Play exposes REPLAY TUTORIAL once gameplay is ready and no tutorial is active. Replay keeps the existing auction chances, sold inventory, funds, elapsed mission time, customization, position and camera. The live pickup instance is hidden and retained while a temporary practice instance uses the same pickup implementation; the original instance is restored on exit. A playing normal announcement is saved and resumed at its previous playback time. Completed/dismissed persistence markers survive replay. Replay is rejected during chapter completion or a pending auction round change. It never calls `beginEpisode` or recreates the mission.

`createTutorialScenario` coordinates these existing services and owns cleanup. Skipping aborts pending narration, invalidates stale completion callbacks, removes markers and practice pickups, resets the preview and temporary audio, restores lighting and CUPID state, and allows regular pickups to be recreated from the unchanged auction list.

Keyboard/mouse hints use existing WASD, mouse click-and-drag, Shift and Space (arrow movement remains available; E is reserved for object interaction) controls. Standard gamepads feed the same locomotion methods: left stick to move (D-pad up switches the camera and D-pad down sits), right stick to look, L3 while moving to sprint, A/Cross to jump, X/Square to liquidate or retry a failed announcement, and View/Select to skip (even while the minimap is revealed). Device changes update hints without resetting exercise progress. Deadzones, button edges and pause seeding prevent drift or repeated jumps/skips.

## Validation

Run `node --test tests/gameplay-tutorial.test.js tests/tutorial-movement.test.js tests/street-player.test.js tests/tutorial-scenario.test.js tests/fund-pickups.test.js` and `npm run build`. The tutorial tests cover persistence, blocked actions, independent HUD reveals, the actual scene loop's suspended mission/active environment behavior, controller locomotion, automatic transitions and completion after Stage 4 CUPID evasion without a scripted outage, completion persistence, replay preservation and cleanup at each stage.


## Radio broadcast history

Restitution FM expands above the minimap into a sentence ticker and narration volume control. Only the existing audio player's successful `ended` event records an announcement; queued, failed, stopped or interrupted recordings never enter the history. The ticker displays the spoken object-description sentence, omits monetary sentences, prioritizes the newest completed broadcast, and cycles the last twelve broadcasts automatically or on click. Older broadcasts use muted gray. Pausing, NEPA and closing the expansion suspend automatic cycling; reduced motion disables slide transitions. The slider shares the existing auctioneer preference and updates both playback and Settings.
