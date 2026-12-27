export default function MissionGuidance() {
  return (
    <div
      id="mission-guidance" data-tutorial-hud="objectives"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-objective="listen"
      data-visible="false"
      hidden
    >
      <p className="mission-guidance-text">
        Listen to the <strong className="mission-guidance-key">auctioneer</strong>.
      </p>
    </div>
  );
}
