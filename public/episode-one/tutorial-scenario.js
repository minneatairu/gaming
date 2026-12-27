// Coordinates existing game services. It never credits the real fund, selects an
// auction lot, or writes an inventory record. Every temporary resource has cleanup.
export function createTutorialScenario({ tutorial, chooseTarget, announce, stopAnnouncement,
  ensurePickups, showMarker, clearMarker, showPractice, clearPractice, clearPickups,
  beginThreat, tickThreat, endThreat, powerOn, restorePower, startOutage = () => {}, tickPower = () => {} }) {
  let previousStage = 0, target = null, token = 0, cleaned = false;
  let practiceShown = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true; token++;
    stopAnnouncement(); clearMarker(); clearPractice(); endThreat(); clearPickups(); restorePower();
  };
  function play() {
    if (!tutorial.active || tutorial.snapshot.stage !== 2 || !target) return;
    const request = ++token;
    tutorial.announcementStarted();
    announce(target.id, request);
  }
  return {
    sync(snapshot) {
      if (!snapshot.active) { if (previousStage) cleanup(); return; }
      if (snapshot.stage === previousStage) return;
      previousStage = snapshot.stage;
      if (snapshot.stage === 2) {
        powerOn(); ensurePickups(); target = chooseTarget();
        if (!target) { tutorial.announcementFailed('No playable Bronze is available. Skip to resume gameplay.'); return; }
        tutorial.designateBronze(target.id); play();
      } else if (snapshot.stage === 3) { stopAnnouncement(); showMarker(target); }
      else if (snapshot.stage === 4) { clearMarker(); clearPractice(); clearPickups(); beginThreat(); }
      else if (snapshot.stage === 5) { endThreat(); startOutage(); }
    },
    announcementEnded(id, request) {
      if (request !== token || !tutorial.active) return false;
      return tutorial.announcementFinished(id);
    },
    announcementFailed(id, request, message) {
      if (request === token && target?.id === id && tutorial.active) tutorial.announcementFailed(message);
    },
    retry: play,
    collect(lot, inReach) {
      if (!inReach || !tutorial.active || tutorial.snapshot.stage !== 3) return false;
      if (!tutorial.practicePickup(lot.id)) return false;
      if (!practiceShown) { practiceShown = true; showPractice(lot); clearMarker(); }
      return true;
    },
    update(delta) {
      if (!tutorial.active) return;
      if (tutorial.snapshot.stage === 4) tickThreat(delta);
      if (tutorial.snapshot.stage === 5 && tutorial.snapshot.exercise === 'nepa-outage') tickPower(delta);
    },
    dispose: cleanup,
  };
}
