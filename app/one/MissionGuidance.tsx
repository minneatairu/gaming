export default function MissionGuidance() {
  return (
    <div
      id="mission-guidance" data-tutorial-hud="objectives"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-visible="false"
      hidden
    >
      <p className="mission-guidance-text" />
    </div>
  );
}
