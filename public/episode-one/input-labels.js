// The game's text is written for the keyboard. These turn it into what the player is holding:
// 'keyboard', 'gamepad' or 'touch'.
const padKeys = { E: 'X', Space: 'A', G: 'B', X: 'D-pad ↓', W: 'Stick ↑', S: 'Stick ↓', 'W/S': 'Stick ↑↓', 'A/D': 'Stick ←→' };
const touchKeys = { Space: 'Jump', W: 'Stick ↑', S: 'Stick ↓', 'W/S': 'Stick ↑↓', 'A/D': 'Stick ←→' };

/** The key beside a world prompt. On a touch screen the prompt itself is the button. */
export function keyLabel(key, device) {
  if (device === 'touch') return '';
  return device === 'gamepad' ? padKeys[key] ?? key : key;
}

/** A line of 'key · action' pairs. */
export function actionText(text, device) {
  if (device === 'touch') {
    text = text.replace(/X to cancel/, 'tap Cancel').replace(/X × 2/, 'Tap Stand × 2').replace(/(^|· )[GX] · /g, '$1');
  } else if (device !== 'gamepad') return text;
  const keys = device === 'touch' ? touchKeys : padKeys;
  return text.replace(/(^|· )(W\/S|A\/D|Space|[WSGX])(?= ·| to cancel| × 2)/g, (_, before, key) => before + keys[key]);
}

const keepCase = to => from => /^[A-Z]/.test(from) ? to[0].toUpperCase() + to.slice(1) : to;
const sentences = {
  gamepad: [
    [/WASD(?:\/arrows| or arrow keys)/g, 'the left stick'],
    [/\bSpace\b/g, 'A'],
    [/\bhold Shift\b/gi, keepCase('hold L3')],
    [/\bpress G\b/gi, keepCase('press B')],
    [/\bpress V\b/gi, keepCase('press D-pad ↑')],
    [/\bdrag to scan\b/g, 'use the right stick to scan'],
    [/1–3/g, 'LB, RB or Y'],
    [/Click or press Esc/g, 'Press B'],
  ],
  touch: [
    [/WASD(?:\/arrows| or arrow keys)/g, 'the thumbstick'],
    [/\bpress Space\b/gi, keepCase('tap Jump')],
    [/\bSpace\b/g, 'Jump'],
    [/\bhold Shift\b/gi, keepCase('turn on Run')],
    [/\bpress G\b/gi, keepCase('tap Climb')],
    [/\bpress V\b/gi, keepCase('tap View')],
    [/ \((?:or press )?1–3\)/g, ''],
    [/Click or press Esc/g, 'Tap'],
  ],
};

/** A hint written as a sentence. */
export function hintText(text, device) {
  return (sentences[device] ?? []).reduce((line, [from, to]) => line.replace(from, to), text);
}
