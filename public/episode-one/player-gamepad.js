// Standard mapping uses the same held actions and camera drag as keyboard/mouse.
// No synthetic keyboard events or alternate movement physics.
// The left stick moves; the D-pad and right stick click are single presses.
const presses = { jumped: 0, climbed: 1, skipTutorial: 8, recentered: 11, viewSwitched: 12, sat: 13 };

export function createPlayerGamepadInput(readPads = () => globalThis.navigator?.getGamepads?.() || [], now = () => performance.now()) {
  let previous = {}, lastPoll = -Infinity;
  return function poll(enabled = true) {
    const result = { held: [], lookX: 0, lookY: 0, zoom: 0, climbHeld: false, active: false };
    for (const name in presses) result[name] = false;
    // B also closes menus. After a pause, one still held down is not a new press.
    const time = now(), resumed = time - lastPoll > 250;
    lastPoll = time;
    let pads;
    try { pads = readPads(); } catch { previous = {}; return result; }
    const pad = Array.from(pads || []).find(p => p?.connected && p.mapping === 'standard' &&
      (p.buttons?.some(b => b?.pressed) || p.axes?.some(a => Math.abs(a) > 0.25)));
    const pressed = index => Boolean(pad?.buttons?.[index]?.pressed);
    const before = previous;
    previous = {};
    for (const name in presses) previous[name] = pressed(presses[name]);
    if (!enabled || !pad) return result;
    const axis = index => {
      const value = Number(pad.axes?.[index]) || 0;
      return Math.abs(value) > 0.25 ? Math.max(-1, Math.min(1, value)) : 0;
    };
    const x = axis(0), y = axis(1);
    if (x < 0) result.held.push('left');
    if (x > 0) result.held.push('right');
    if (y < 0) result.held.push('forward');
    if (y > 0) result.held.push('backward');
    if (pressed(10)) result.held.push('shift');
    result.lookX = axis(2);
    result.lookY = axis(3);
    // Triggers are analogue: the left one draws the view back and the right one brings it in.
    const trigger = index => pressed(index) ? Number(pad.buttons[index].value) || 1 : 0;
    result.zoom = trigger(6) - trigger(7);
    for (const name in presses) {
      result[name] = previous[name] && !before[name] && !(resumed && name !== 'jumped' && name !== 'skipTutorial');
    }
    result.climbHeld = previous.climbed;
    result.active = result.held.length > 0 || !!result.lookX || !!result.lookY || !!result.zoom ||
      Object.values(previous).some(Boolean);
    return result;
  };
}
