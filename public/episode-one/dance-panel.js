// The dance menu at home: press a move and she does it, press it again and she stops. All moves goes through them in turn.
export function createDancePanel({ styles, onPick }) {
  const element = document.createElement('div');
  element.id = 'home-moves';
  element.hidden = true;
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Dance moves');
  const buttons = ['All moves', ...styles.map(({ name }) => name)].map((name, key) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.setAttribute('aria-keyshortcuts', String(key));
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => { onPick(key ? key - 1 : null); button.blur(); });
    element.append(button);
    return button;
  });
  return {
    element,
    /** `move` is the number of the one she is doing, or null while she goes through them all. */
    update({ shown, dancing, move }) {
      if (element.hidden === shown) element.hidden = !shown;
      if (!shown) return;
      buttons.forEach((button, key) => {
        const on = String(dancing && move === (key ? key - 1 : null));
        if (button.getAttribute('aria-pressed') !== on) button.setAttribute('aria-pressed', on);
      });
    },
  };
}
