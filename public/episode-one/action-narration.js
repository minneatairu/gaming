export function desireLaughText(random = Math.random) {
  const prefix = random() < 0.5 ? 'L' : 'LMA';
  const count = 6 + Math.min(6, Math.floor(random() * 7));
  return prefix === 'L' ? `L${'o'.repeat(count)}l!` : `LMA${'O'.repeat(count)}!`;
}

export function narrationPriority(title) {
  return /awaiting venus|venus is late|grwm fit|paparazzi|museum|idia|mask|meanwhile|at venus hq|now disturbed|undisturbed/i.test(title) ? 'scene' : 'ordinary';
}

export function createActionNarration({ render, hide, allowed, now = Date.now, schedule, cancel }) {
  let base = null, action = null, timer = null, revision = 0;
  function cancelTimer() {
    revision++;
    if (timer !== null) cancel(timer);
    timer = null;
  }
  function restore() {
    cancelTimer(); action = null;
    const remaining = base ? base.expiresAt - now() : 0;
    if (remaining > 0) render(base.title, base.body, remaining, base.tone);
    else { base = null; hide(); }
  }
  function show(title, body, duration = 4600, tone = null) {
    cancelTimer(); action = null;
    base = { title, body, tone, expiresAt: now() + duration, priority: narrationPriority(title) };
    render(title, body, duration, tone);
  }
  function showAction(key, title, body, duration) {
    if (!allowed(key) || (base?.priority === 'scene' && base.expiresAt > now())) return false;
    cancelTimer();
    // Repeated jumps retain one message until the latest jump completes.
    if (action?.key === key) body = action.body;
    action = { key, body };
    render(title, body, duration, null);
    const token = revision;
    timer = schedule(() => { if (token === revision) restore(); }, duration);
    return true;
  }
  function end(key) { if (action?.key === key) restore(); }
  function reset() { cancelTimer(); base = action = null; hide(); }
  return { show, showAction, end, reset };
}
