export default function InteractionPrompt() {
  return (
    <button
      id="world-interaction-prompt"
      className="world-prompt"
      type="button"
      hidden
      aria-live="polite"
    >
      <kbd className="world-prompt-key" data-prompt-key="" />
      <span className="world-prompt-label" data-prompt-label="" />
    </button>
  );
}
