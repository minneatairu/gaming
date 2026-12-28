export default function InteractionPrompt() {
  return (
    <div
      id="world-interaction-prompt" data-tutorial-hud="interaction"
      className="world-prompt"
      hidden
      aria-live="polite"
    >
      <span className="world-prompt-name" data-prompt-name="" hidden />
      <button type="button" className="world-prompt-action" data-prompt-primary="">
        <kbd className="world-prompt-key" data-prompt-key="" />
        <span className="world-prompt-label" data-prompt-label="" />
      </button>
      <button type="button" className="world-prompt-action world-prompt-secondary" data-prompt-secondary="" hidden>
        <kbd className="world-prompt-key" data-prompt-secondary-key="" />
        <span className="world-prompt-star" data-prompt-secondary-icon="" aria-hidden="true" />
        <span className="world-prompt-label" data-prompt-secondary-label="" />
      </button>
    </div>
  );
}
