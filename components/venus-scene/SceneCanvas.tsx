export default function SceneCanvas() {
  return (
    <>
      <svg width="0" height="0" className="episode-clip-definitions" aria-hidden="true">
        <defs>
          <clipPath id="explode-clip">
            <circle id="c0" cx="0" cy="0" r="10000" />
          </clipPath>
        </defs>
      </svg>
      <div id="canvas-container" aria-label="Autonomous CUPID scene" />
    </>
  );
}
