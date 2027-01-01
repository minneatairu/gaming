// The dance menu at home: every move in its turn, or only the ones she picks, in the order she picks them.
const PLACES = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

export function createDancePanel({ styles, onAuto, onMove }) {
  const element = document.createElement('div');
  element.id = 'home-moves';
  element.hidden = true;
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Dance moves');
  const add = (key, name, press) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = '<span></span><b aria-hidden="true"></b>';
    button.firstElementChild.textContent = name; // Its key is left out: beside the order of her moves it only confuses.
    button.setAttribute('aria-keyshortcuts', key);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => { press(); button.blur(); });
    element.append(button);
    return button;
  };
  const auto = add('0', 'Auto dance', onAuto), moves = styles.map(({ name }, index) => add(String(index + 1), name, () => onMove(index)));
  const hint = document.createElement('p');
  element.append(hint);
  const put = (node, key, value) => { if (node[key] !== value) node[key] = value; };
  const mark = (node, name, value) => { if (node.getAttribute(name) !== value) node.setAttribute(name, value); };
  return {
    element,
    /** `routine` is the moves she picked, in order, or null. `current` is the move being danced, or -1 before she joins in. */
    update({ shown, routine, current }) {
      put(element, 'hidden', !shown);
      if (!shown) return;
      mark(auto, 'aria-pressed', String(!routine));
      moves.forEach((button, index) => {
        const place = routine ? routine.indexOf(index) + 1 : 0;
        mark(button, 'aria-pressed', String(place > 0));
        mark(button, 'data-current', String(index === current));
        put(button.lastElementChild, 'textContent', place && routine.length > 1 ? PLACES[place - 1] : '');
        mark(button, 'aria-label', styles[index].name + (place ? `, ${PLACES[place - 1]} in your routine` : ''));
      });
      put(hint, 'textContent', !routine ? 'Pick moves to make your own routine'
        : routine.length === 1 ? 'Locked on this move. Pick more to add them' : 'Your moves repeat in this order');
    },
  };
}
