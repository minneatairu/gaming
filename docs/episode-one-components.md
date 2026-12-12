# Episode One scene components

The latest standalone Venus app has been ported into the Next.js Episode One page at `/one`.
The page composition is `app/one/EpisodeExperience.tsx`; its content and guard assignments
are in `components/venus-scene/sceneContent.ts`.

Reusable UI lives in `components/venus-scene/`:

- `SceneCanvas`: scene mount point and transition clip path.
- `SceneTicker`: ticker cards driven by the supplied data sources.
- `SceneControls`, `SceneInfoModal`, and `GuardRoster`: controls and text overlays.

`app/one/EpisodeHud.tsx` supplies Episode One's narrative copy to the reusable modal.
`app/one/episode-one.css` supplies this installation's visual treatment. The Three.js
animation and media timing live in `public/episode-one.js`; network reads are isolated
in `public/episode-one/data-sources.js`. The runtime reads the same content configuration
as React from the inert `#episode-config` JSON script. This keeps video URLs and the
CUPID-to-source mapping in one place.

An exhibition page can import these components and supply its own content and layout.
If it embeds this exact interactive scene, mount one scene instance on the page:
the Three.js runtime currently targets the stable DOM IDs used by Episode One.
