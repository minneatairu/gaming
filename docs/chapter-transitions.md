# Continuous chapter transitions

The Chapter I clinic cinematic retains its transformation and camera-return sequence. Its existing `bbl-completion-ready` event automatically dispatches the existing INVEST reducer action once. This advances the same fund into Chapter II with its sales, receipts, beneficiary allocations, surplus and mission target intact.

`fund-decision` is now a hidden event/state bridge rather than an interactive dialog. Gameplay completion mounts no results, choice, naming, certificate or download interface. Chapter II completion likewise leaves the player in the current environment with the existing pause and exit controls available.

The runtime waits for the clinic camera restoration to finish before presenting the existing CHAPTER II text for 3.2 seconds. It reuses the freestanding chapter typography and a quiet cinematic tone. The title does not intercept input or pause gameplay. Its timer follows scene time and its animation respects a user pause; automatic entry never overrides a paused menu. Existing auction/audio resumption and Chapter II chance initialization run once through the original completion-exit event.

Validation covers duplicate and out-of-phase completion events, real ledger preservation, camera restoration ordering, title/audio cleanup and pause preservation. Browser checks exercise both chapter completions without modal screens or certificate issuance.
