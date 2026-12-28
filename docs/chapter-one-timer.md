# Chapter I time limit

The ten-minute allocation is configured by `CHAPTER_ONE_TIME_LIMIT_SECONDS` in `public/episode-one/chapter-timer.js`. Change that one constant for playtesting; the clock and runtime telemetry use the same value. Unit tests can also inject `durationSeconds` into `createChapterTimer`.

The timer starts on the existing tutorial-to-mission handoff after FUND and the opening. First-time tutorials and tutorial replay do not consume mission time. Returning players and Skip activate the same clock. HOLD never starts it. Chapter I restart uses the existing reload path, and `beginEpisode` resets the timer for a fresh run.

Only active gameplay delta advances the clock. Existing pause paths for the expanded map, profile, menus, help, sign inspection and hidden tabs freeze it without rounding away fractional seconds. Pursuit, outages, power-ups and ordinary collections continue consuming time. Funding success stops it at the existing `bbl-completion-start` event before clinic activity. Chapter II retains its existing unlimited elapsed-time display.

At expiration, the shared Game Over cleanup stops gameplay, interaction, auctioneer and CUPID pursuit. A distinct `time` reason shows TIME'S UP; it never spends or resets the three selection chances. Wrong selections still use the `chances` outcome.

Actual elapsed gameplay seconds remain available internally, separately from the countdown text. Funding completion freezes Chapter I time before the clinic sequence, which then hands off directly to Chapter II.
