const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('Museum visits use the HQ orbit limits after the scripted camera moves', () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('            const museumOrbitAvailable');
  const end = episode.indexOf('            controls.update();', start);
  const updateOrbit = new vm.Script(`{${episode.slice(start, end)}}`);
  const controls = { minPolarAngle: 0, maxPolarAngle: Math.PI / 2, minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity };
  const context = vm.createContext({
    controls,
    museumCameraLocked: true,
    walkerExitCameraLocked: false,
    cameraFocusTransition: null,
    idiaPlayer: { active: false, entranceCameraActive: false },
    idiaSequence: { phase: 'roaming' },
  });

  updateOrbit.runInContext(context);
  assert.deepEqual(controls, {
    enableRotate: true, minPolarAngle: 0, maxPolarAngle: Math.PI / 2,
    minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity,
  });

  context.idiaPlayer.active = true;
  updateOrbit.runInContext(context);
  assert.equal(controls.enableRotate, true);

  context.idiaPlayer.entranceCameraActive = true;
  updateOrbit.runInContext(context);
  assert.equal(controls.enableRotate, false);

  context.idiaPlayer.entranceCameraActive = false;
  context.cameraFocusTransition = {};
  updateOrbit.runInContext(context);
  assert.equal(controls.enableRotate, false);

  context.cameraFocusTransition = null;
  context.museumCameraLocked = false;
  updateOrbit.runInContext(context);
  assert.equal(controls.enableRotate, true);

  context.walkerExitCameraLocked = true;
  updateOrbit.runInContext(context);
  assert.equal(controls.enableRotate, false);
});
