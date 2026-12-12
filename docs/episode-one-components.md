# Episode One scene components

The home page and `/one` both render `app/one/EpisodeExperience.tsx`. The roster
is defined in `components/venus-scene/sceneContent.ts`.

`SceneCanvas` mounts the scene. `app/one/EpisodeHud.tsx` provides the controls,
character cards, roster and information modal. The styles live in
`app/one/episode-one.css`.

`public/episode-one.js` runs the Three.js scene and synchronizes step counts
with `/api/cupid-steps`. The runtime uses stable DOM IDs, so mount only one
instance of the scene per page.
