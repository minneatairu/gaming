# Ending

The game ends at the clinic transformation. There is one chapter, and nothing is played after it.

Reaching the funding target moves the fund from `personal` to `complete` and dispatches `bbl-completion-start` once. The countdown stops and the clinic film plays: Venus walks to the Restitution Biolab, the player lets her in, 24 hours pass, and she comes out transformed. Skip Epilogue jumps to the same last shot.

When the film reaches that shot it calls `endStory` in `public/episode-one.js`. The shot holds, with the street still moving, behind the closing menu in `app/one/StoryEnding.tsx`. Play Again restarts with the same beneficiaries and lots, and Back to Title returns to the title screen. Both work with keyboard, pointer and controller. If the clinic is unavailable, the menu opens over the street instead.
