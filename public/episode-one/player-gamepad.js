// Standard mapping uses the same held actions and camera drag as keyboard/mouse.
// No synthetic keyboard events or alternate movement physics.
export function createPlayerGamepadInput(readPads = () => globalThis.navigator?.getGamepads?.() || [], now = () => performance.now()) {
  let previousJump = false, previousSkip = false, previousClimb = false, lastPoll = -Infinity;
  return function poll(enabled = true) {
    const result = { held: [], lookX: 0, lookY: 0, jumped: false, climbed: false, climbHeld: false, skipTutorial: false, active: false };
    // B also closes menus. After a pause, one still held down is not a new press.
    const time = now(), resumed = time - lastPoll > 250;
    lastPoll = time;
    let pads;
    try { pads = readPads(); } catch { previousJump = false; previousSkip = false; previousClimb = false; return result; }
    const pad = Array.from(pads || []).find(p => p?.connected && p.mapping === 'standard' &&
      (p.buttons?.some(b => b?.pressed) || p.axes?.some(a => Math.abs(a) > 0.25)));
    const pressed = index => Boolean(pad?.buttons?.[index]?.pressed);
    const jump = pressed(0), skip = pressed(8), climb = pressed(1);
    if (resumed) previousClimb = climb;
    if (!enabled || !pad) { previousJump = jump; previousSkip = skip; previousClimb = climb; return result; }
    const axis = index => {
      const value = Number(pad.axes?.[index]) || 0;
      return Math.abs(value) > 0.25 ? Math.max(-1, Math.min(1, value)) : 0;
    };
    const x = axis(0), y = axis(1);
    if (x < 0 || pressed(14)) result.held.push('left');
    if (x > 0 || pressed(15)) result.held.push('right');
    if (y < 0 || pressed(12)) result.held.push('forward');
    if (y > 0 || pressed(13)) result.held.push('backward');
    if (pressed(10)) result.held.push('shift');
    result.lookX = axis(2);
    result.lookY = axis(3);
    result.jumped = jump && !previousJump;
    result.climbed = climb && !previousClimb;
    result.climbHeld = climb;
    result.skipTutorial = skip && !previousSkip;
    result.active = result.held.length > 0 || !!result.lookX || !!result.lookY || jump || skip || climb;
    previousJump = jump;
    previousSkip = skip;
    previousClimb = climb;
    return result;
  };
}
