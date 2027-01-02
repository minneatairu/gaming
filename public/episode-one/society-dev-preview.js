// Temporary Development Preview & Performance Benchmark for Society (Phase 4B.1).
//
// Displays all five Society members together on Igùn Street under the live game lighting
// environment, with VENUS centrally positioned, floating permanent identifiers, live
// central color preset editing, independent animation & BBL transformation toggles,
// and an automated 1-character vs 5-character performance benchmark.

import {
  SOCIETY_MEMBER_BY_ID,
  SOCIETY_NPC_MEMBER_IDS,
  SOCIETY_PREVIEW_LINEUP_ORDER,
} from './society-presets.js?v=society-v1';

/**
 * Computes summary frame metrics from an array of frame duration samples (ms)
 * plus Three.js renderer.info snapshots and optional JS heap readings.
 */
export function summarizeBenchmarkSamples({
  label,
  activeCharacters,
  frameTimesMs,
  drawCalls,
  triangles,
  geometries,
  textures,
  jsHeapBytes = null,
}) {
  const valid = frameTimesMs.filter(v => Number.isFinite(v) && v > 0);
  const sorted = [...valid].sort((a, b) => a - b);
  const avgFrameMs = valid.length
    ? valid.reduce((sum, v) => sum + v, 0) / valid.length
    : 0;
  const p95Index = sorted.length ? Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95)) : 0;
  const p95FrameMs = sorted.length ? sorted[p95Index] : 0;
  const avgFps = avgFrameMs > 0 ? 1000 / avgFrameMs : 0;

  return {
    label,
    activeCharacters,
    samples: valid.length,
    avgFps: Math.round(avgFps * 10) / 10,
    avgFrameMs: Math.round(avgFrameMs * 100) / 100,
    p95FrameMs: Math.round(p95FrameMs * 100) / 100,
    drawCalls: Math.round(drawCalls || 0),
    triangles: Math.round(triangles || 0),
    geometries: Math.round(geometries || 0),
    textures: Math.round(textures || 0),
    jsHeapMB: Number.isFinite(jsHeapBytes) && jsHeapBytes > 0
      ? Math.round((jsHeapBytes / (1024 * 1024)) * 100) / 100
      : null,
  };
}

/**
 * Compares single-character baseline metrics against 5-character ensemble scenarios
 * and flags any notable bottlenecks (geometry/texture duplication, frame-time spikes).
 */
export function buildBenchmarkComparison(baseline, scenarios) {
  const rows = scenarios.map(scenario => {
    const drawCallDelta = scenario.drawCalls - baseline.drawCalls;
    const triangleDelta = scenario.triangles - baseline.triangles;
    const geometryDelta = scenario.geometries - baseline.geometries;
    const textureDelta = scenario.textures - baseline.textures;
    const frameTimeDeltaMs = Math.round((scenario.avgFrameMs - baseline.avgFrameMs) * 100) / 100;
    const fpsDelta = Math.round((scenario.avgFps - baseline.avgFps) * 10) / 10;
    const heapDeltaMB = (scenario.jsHeapMB !== null && baseline.jsHeapMB !== null)
      ? Math.round((scenario.jsHeapMB - baseline.jsHeapMB) * 100) / 100
      : null;

    return {
      ...scenario,
      deltas: {
        drawCalls: drawCallDelta,
        triangles: triangleDelta,
        geometries: geometryDelta,
        textures: textureDelta,
        frameTimeMs: frameTimeDeltaMs,
        fps: fpsDelta,
        jsHeapMB: heapDeltaMB,
      },
    };
  });

  const bottlenecks = [];
  for (const row of rows) {
    if (row.label === 'all-five-idle' && row.deltas.geometries > 0) {
      bottlenecks.push(`Geometry duplication detected in ${row.label}: +${row.deltas.geometries} geometries`);
    }
    if (row.deltas.textures > 2) {
      bottlenecks.push(`Extra texture allocations in ${row.label}: +${row.deltas.textures} textures`);
    }
    if (row.avgFrameMs > 22 && row.deltas.frameTimeMs > 6) {
      bottlenecks.push(`Elevated frame time in ${row.label}: ${row.avgFrameMs}ms (+${row.deltas.frameTimeMs}ms vs single character)`);
    }
    if (row.deltas.drawCalls > 120) {
      bottlenecks.push(`High draw-call increase in ${row.label}: +${row.deltas.drawCalls} calls`);
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    baseline,
    scenarios: rows,
    bottlenecks,
  };
}

export function createSocietyDevPreview({
  THREE,
  root,
  renderer,
  camera,
  controls,
  street,
  groundLevel,
  idiaPlayer,
  ensemble,
  onEnter = null,
  onExit = null,
  viewport = () => ({ width: window.innerWidth, height: window.innerHeight }),
  renderFrame = null,
}) {
  let active = false;
  let collapsed = false;
  let animationMode = 'idle'; // 'idle' | 'walk'
  let selectedMemberId = 'society-spenda';
  let benchmarkRunning = false;
  let lastBenchmarkReport = null;
  let savedCamera = null;
  let savedVenusPose = null;
  let savedControlsEnabled = true;
  let venusPreviewPos = new THREE.Vector3();
  let venusPreviewYaw = 0;
  let lineupCenter = new THREE.Vector3();

  // Rolling live FPS / frame-time telemetry inside preview.
  let liveFrameSum = 0;
  let liveFrameCount = 0;
  let lastTelemetryUpdate = 0;

  // Pre-allocated scratch vector for screen-space label projection.
  const _proj = new THREE.Vector3();

  let overlayEl = null;
  let labelsLayer = null;
  let labelNodes = new Map();
  let dockEl = null;
  let telemetryEl = null;
  let benchmarkOutEl = null;
  let baseInputEl = null;
  let spotInputEl = null;
  let baseHexEl = null;
  let spotHexEl = null;
  let memberSelectEl = null;
  let animIdleBtn = null;
  let animWalkBtn = null;
  let bblButtons = new Map();
  let toggleCollapseBtn = null;
  let runBenchBtn = null;
  let unsubscribeColors = null;

  function computeLineupCenter() {
    // Open central stretch of Igùn Street where streetlights and sky illuminate all 5 evenly.
    const streetZ = Math.min(street.entranceZ - 26, Math.max(18, street.entranceZ * 0.42));
    const worldZ = (street.entranceZ - streetZ) * street.scale;
    const pos = new THREE.Vector3(0, groundLevel, worldZ);
    pos.y = groundLevel + (street.elevation?.(pos) ?? 0);
    return pos;
  }

  function frameLineupCamera(center) {
    const target = new THREE.Vector3(center.x, center.y + 6.4, center.z);
    // Pull back along +Z looking straight at all 5 members (facing +Z toward the camera).
    camera.fov = 44;
    camera.updateProjectionMatrix();
    camera.position.set(center.x, center.y + 8.6, center.z + 44);
    controls.target.copy(target);
    controls.enabled = true;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.update();
  }

  function ensureDom() {
    if (overlayEl) return;
    overlayEl = document.createElement('div');
    overlayEl.id = 'society-dev-preview';
    overlayEl.className = 'society-dev-preview';
    overlayEl.hidden = true;

    // Minimal top-left spec badge
    const badge = document.createElement('div');
    badge.className = 'society-preview-badge';
    badge.innerHTML = '<strong>Society CHARACTER PREVIEW</strong><span>Igùn Street Lighting · 5 Members</span>';

    // Screen-space member identifier labels layer
    labelsLayer = document.createElement('div');
    labelsLayer.className = 'society-preview-labels';
    labelsLayer.setAttribute('aria-hidden', 'true');
    for (const id of SOCIETY_PREVIEW_LINEUP_ORDER) {
      const meta = SOCIETY_MEMBER_BY_ID.get(id);
      const tag = document.createElement('div');
      tag.className = id === 'society-venus' ? 'society-preview-label is-venus' : 'society-preview-label';
      tag.dataset.memberId = id;
      tag.textContent = meta.displayName;
      labelsLayer.append(tag);
      labelNodes.set(id, tag);
    }

    // Collapsible bottom dock (zero viewport occlusion over the 3D characters)
    const dockWrap = document.createElement('div');
    dockWrap.className = 'society-preview-dock-wrap';

    toggleCollapseBtn = document.createElement('button');
    toggleCollapseBtn.type = 'button';
    toggleCollapseBtn.className = 'society-preview-collapse-btn';
    toggleCollapseBtn.textContent = '▾ Hide Dev Dock';
    toggleCollapseBtn.addEventListener('click', () => {
      collapsed = !collapsed;
      dockWrap.classList.toggle('is-collapsed', collapsed);
      toggleCollapseBtn.textContent = collapsed ? '▴ Show Dev Dock' : '▾ Hide Dev Dock';
    });

    dockEl = document.createElement('div');
    dockEl.className = 'society-preview-dock';

    // Row 1: Animation + BBL per-member toggles + Exit
    const row1 = document.createElement('div');
    row1.className = 'society-preview-row';

    const animGroup = document.createElement('div');
    animGroup.className = 'society-preview-group';
    const animLabel = document.createElement('span');
    animLabel.className = 'society-preview-group-label';
    animLabel.textContent = 'Anim';
    animIdleBtn = document.createElement('button');
    animIdleBtn.type = 'button';
    animIdleBtn.className = 'society-preview-btn is-active';
    animIdleBtn.textContent = 'Idle';
    animIdleBtn.addEventListener('click', () => setLineupAnimation('idle'));
    animWalkBtn = document.createElement('button');
    animWalkBtn.type = 'button';
    animWalkBtn.className = 'society-preview-btn';
    animWalkBtn.textContent = 'Walk All 5';
    animWalkBtn.addEventListener('click', () => setLineupAnimation('walk'));
    animGroup.append(animLabel, animIdleBtn, animWalkBtn);

    const bblGroup = document.createElement('div');
    bblGroup.className = 'society-preview-group';
    const bblLabel = document.createElement('span');
    bblLabel.className = 'society-preview-group-label';
    bblLabel.textContent = 'BBL (Q)';
    bblGroup.append(bblLabel);

    for (const id of SOCIETY_PREVIEW_LINEUP_ORDER) {
      const meta = SOCIETY_MEMBER_BY_ID.get(id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'society-preview-btn society-preview-btn--compact';
      btn.dataset.bblMember = id;
      btn.textContent = meta.displayName;
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', () => { void toggleMemberBbl(id); });
      bblButtons.set(id, btn);
      bblGroup.append(btn);
    }

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'society-preview-btn society-preview-btn--exit';
    exitBtn.textContent = 'Exit Preview';
    exitBtn.addEventListener('click', () => close());

    row1.append(animGroup, bblGroup, exitBtn);

    // Row 2: Central two-tone color preset editor + Benchmark trigger
    const row2 = document.createElement('div');
    row2.className = 'society-preview-row';

    const colorGroup = document.createElement('div');
    colorGroup.className = 'society-preview-group';
    const colorLabel = document.createElement('span');
    colorLabel.className = 'society-preview-group-label';
    colorLabel.textContent = 'Preset';

    memberSelectEl = document.createElement('select');
    memberSelectEl.className = 'society-preview-select';
    memberSelectEl.setAttribute('aria-label', 'Select Society member preset');
    for (const id of SOCIETY_NPC_MEMBER_IDS) {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = SOCIETY_MEMBER_BY_ID.get(id).displayName;
      memberSelectEl.append(opt);
    }
    memberSelectEl.value = selectedMemberId;
    memberSelectEl.addEventListener('change', () => {
      selectedMemberId = memberSelectEl.value;
      syncColorInputs();
    });

    const baseWrap = document.createElement('label');
    baseWrap.className = 'society-preview-swatch';
    baseWrap.textContent = 'Base ';
    baseInputEl = document.createElement('input');
    baseInputEl.type = 'color';
    baseHexEl = document.createElement('code');
    baseInputEl.addEventListener('input', () => {
      ensemble.setMemberColors(selectedMemberId, { baseColor: baseInputEl.value });
      syncColorInputs();
    });
    baseWrap.append(baseInputEl, baseHexEl);

    const spotWrap = document.createElement('label');
    spotWrap.className = 'society-preview-swatch';
    spotWrap.textContent = 'Spots ';
    spotInputEl = document.createElement('input');
    spotInputEl.type = 'color';
    spotHexEl = document.createElement('code');
    spotInputEl.addEventListener('input', () => {
      ensemble.setMemberColors(selectedMemberId, { spotColor: spotInputEl.value });
      syncColorInputs();
    });
    spotWrap.append(spotInputEl, spotHexEl);

    const resetColorsBtn = document.createElement('button');
    resetColorsBtn.type = 'button';
    resetColorsBtn.className = 'society-preview-btn';
    resetColorsBtn.textContent = 'Reset Colors';
    resetColorsBtn.addEventListener('click', () => {
      ensemble.resetColors();
      syncColorInputs();
    });

    colorGroup.append(colorLabel, memberSelectEl, baseWrap, spotWrap, resetColorsBtn);

    const benchGroup = document.createElement('div');
    benchGroup.className = 'society-preview-group';
    runBenchBtn = document.createElement('button');
    runBenchBtn.type = 'button';
    runBenchBtn.className = 'society-preview-btn society-preview-btn--accent';
    runBenchBtn.textContent = 'Run 1 vs 5 Benchmark';
    runBenchBtn.addEventListener('click', () => { void runBenchmark(); });
    telemetryEl = document.createElement('span');
    telemetryEl.className = 'society-preview-telemetry';
    telemetryEl.textContent = 'FPS — · Calls — · Tris —';
    benchGroup.append(runBenchBtn, telemetryEl);

    row2.append(colorGroup, benchGroup);

    benchmarkOutEl = document.createElement('div');
    benchmarkOutEl.className = 'society-preview-bench-out';
    benchmarkOutEl.hidden = true;

    dockEl.append(row1, row2, benchmarkOutEl);
    dockWrap.append(toggleCollapseBtn, dockEl);
    overlayEl.append(badge, labelsLayer, dockWrap);
    root.append(overlayEl);

    unsubscribeColors = ensemble.colorRegistry.subscribe(() => syncColorInputs());
    syncColorInputs();
  }

  function syncColorInputs() {
    if (!baseInputEl || !spotInputEl) return;
    const preset = ensemble.colorRegistry.get(selectedMemberId);
    if (!preset) return;
    baseInputEl.value = preset.baseColor;
    spotInputEl.value = preset.spotColor;
    if (baseHexEl) baseHexEl.textContent = preset.baseColor;
    if (spotHexEl) spotHexEl.textContent = preset.spotColor;
  }

  function syncBblButtons() {
    for (const [id, btn] of bblButtons) {
      const transformed = id === 'society-venus'
        ? idiaPlayer.variant === 'Q'
        : Boolean(ensemble.getMember(id)?.transformed);
      btn.setAttribute('aria-pressed', String(transformed));
      btn.classList.toggle('is-active', transformed);
    }
  }

  function setLineupAnimation(mode) {
    animationMode = mode === 'walk' ? 'walk' : 'idle';
    animIdleBtn?.classList.toggle('is-active', animationMode === 'idle');
    animWalkBtn?.classList.toggle('is-active', animationMode === 'walk');
    const walking = animationMode === 'walk';
    for (let i = 0; i < SOCIETY_NPC_MEMBER_IDS.length; i++) {
      const id = SOCIETY_NPC_MEMBER_IDS[i];
      ensemble.getMember(id)?.setAnimation(animationMode, {
        timeScale: 1,
        phaseOffset: walking ? i * 0.19 : 0,
      });
    }
    if (idiaPlayer.visibleModel) {
      idiaPlayer.poseForCinematic(venusPreviewPos, venusPreviewYaw, 0, true, walking);
    }
  }

  async function toggleMemberBbl(memberId) {
    if (memberId === 'society-venus') {
      const nextForm = idiaPlayer.variant === 'Q' ? 'B' : 'Q';
      await idiaPlayer.switchPlayer(nextForm);
      idiaPlayer.poseForCinematic(venusPreviewPos, venusPreviewYaw, 0, true, animationMode === 'walk');
    } else {
      const member = ensemble.getMember(memberId);
      if (member) {
        await member.setBblForm(member.transformed ? 'B' : 'Q');
      }
    }
    syncBblButtons();
  }

  function updateLabels() {
    if (!active || !labelsLayer) return;
    const { width, height } = viewport();
    camera.updateMatrixWorld();

    for (const id of SOCIETY_PREVIEW_LINEUP_ORDER) {
      const node = labelNodes.get(id);
      if (!node) continue;

      if (id === 'society-venus') {
        if (!idiaPlayer.visibleModel) {
          node.hidden = true;
          continue;
        }
        idiaPlayer.facePosition(_proj);
        _proj.y += (idiaPlayer.height || 11) * 0.22;
      } else {
        const member = ensemble.getMember(id);
        if (!member?.active) {
          node.hidden = true;
          continue;
        }
        member.getHeadWorldPosition(_proj);
        _proj.y += 1.45;
      }

      _proj.project(camera);
      if (_proj.z < -1 || _proj.z > 1 || Math.abs(_proj.x) > 1.05 || Math.abs(_proj.y) > 1.05) {
        node.hidden = true;
        continue;
      }
      const sx = ((_proj.x + 1) * 0.5) * width;
      const sy = ((1 - _proj.y) * 0.5) * height;
      node.hidden = false;
      node.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }

  function updateTelemetry(dt) {
    if (!telemetryEl || !renderer?.info) return;
    if (dt > 0) {
      liveFrameSum += dt * 1000;
      liveFrameCount += 1;
    }
    const now = performance.now();
    if (now - lastTelemetryUpdate < 400) return;
    lastTelemetryUpdate = now;
    const avgMs = liveFrameCount > 0 ? liveFrameSum / liveFrameCount : 0;
    const fps = avgMs > 0 ? Math.round(1000 / avgMs) : 0;
    const calls = renderer.info.render?.calls ?? 0;
    const tris = renderer.info.render?.triangles ?? 0;
    const geos = renderer.info.memory?.geometries ?? 0;
    const texs = renderer.info.memory?.textures ?? 0;
    telemetryEl.textContent = `${fps} FPS (${avgMs.toFixed(1)}ms) · ${calls} calls · ${tris.toLocaleString()} tris · ${geos} geos · ${texs} tex`;
    liveFrameSum = 0;
    liveFrameCount = 0;
  }

  async function open() {
    ensureDom();
    if (active) return true;
    active = true;

    savedCamera = {
      position: camera.position.clone(),
      target: controls.target.clone(),
      fov: camera.fov,
    };
    savedControlsEnabled = controls.enabled;
    if (idiaPlayer.visibleModel) {
      savedVenusPose = {
        position: idiaPlayer.visibleModel.position.clone(),
        yaw: idiaPlayer.visibleModel.rotation.y,
        variant: idiaPlayer.variant,
      };
    }

    onEnter?.();
    idiaPlayer.completeEntranceCamera?.();

    lineupCenter = computeLineupCenter();
    const facingYaw = 0; // Face +Z toward the Igùn Street showcase camera
    const placements = await ensemble.arrangeLineup({
      center: lineupCenter,
      facingYaw,
      spacing: 7.4,
      arcDepth: 2.6,
      animation: animationMode,
      staggerWalkPhases: true,
    });

    const venusPlacement = placements.find(p => p.id === 'society-venus');
    if (venusPlacement) {
      venusPreviewPos.set(venusPlacement.x, venusPlacement.y, venusPlacement.z);
      venusPreviewYaw = venusPlacement.yaw;
      if (idiaPlayer.visibleModel) {
        idiaPlayer.poseForCinematic(venusPreviewPos, venusPreviewYaw, 0, true, animationMode === 'walk');
      }
    }

    frameLineupCamera(lineupCenter);
    overlayEl.hidden = false;
    syncColorInputs();
    syncBblButtons();
    updateLabels();
    renderFrame?.();
    return true;
  }

  function close() {
    if (!active) return false;
    active = false;
    ensemble.deactivateAll();
    if (overlayEl) overlayEl.hidden = true;

    if (savedVenusPose && idiaPlayer.visibleModel) {
      idiaPlayer.poseForCinematic(savedVenusPose.position, savedVenusPose.yaw, 0, true, false);
    }
    if (savedCamera) {
      camera.position.copy(savedCamera.position);
      controls.target.copy(savedCamera.target);
      camera.fov = savedCamera.fov;
      camera.updateProjectionMatrix();
      controls.enabled = savedControlsEnabled;
      controls.update();
    }
    onExit?.();
    return true;
  }

  function update(dt) {
    if (!active) return;
    const step = Math.min(Math.max(dt || 0, 0), 0.1);
    controls.update();
    if (idiaPlayer.visibleModel) {
      idiaPlayer.poseForCinematic(venusPreviewPos, venusPreviewYaw, step, true, animationMode === 'walk');
    }
    ensemble.update(step);
    updateLabels();
    updateTelemetry(step);
  }

  function sampleFrames(label, activeCharacters, sampleCount) {
    return new Promise(resolve => {
      const times = [];
      let lastT = performance.now();
      let remaining = sampleCount;

      function stepFrame(now) {
        const dtMs = now - lastT;
        lastT = now;
        const dtSec = Math.min(0.05, Math.max(0.001, dtMs / 1000));
        if (idiaPlayer.visibleModel) {
          idiaPlayer.poseForCinematic(venusPreviewPos, venusPreviewYaw, dtSec, true, animationMode === 'walk');
        }
        ensemble.update(dtSec);
        renderFrame?.();
        times.push(dtMs);
        remaining -= 1;
        if (remaining <= 0) {
          const info = renderer?.info || {};
          const heapBytes = typeof performance !== 'undefined' && performance.memory
            ? performance.memory.usedJSHeapSize
            : null;
          resolve(summarizeBenchmarkSamples({
            label,
            activeCharacters,
            frameTimesMs: times.slice(2), // drop first 2 warm-up frames
            drawCalls: info.render?.calls ?? 0,
            triangles: info.render?.triangles ?? 0,
            geometries: info.memory?.geometries ?? 0,
            textures: info.memory?.textures ?? 0,
            jsHeapBytes: heapBytes,
          }));
          return;
        }
        requestAnimationFrame(stepFrame);
      }

      requestAnimationFrame(t => {
        lastT = t;
        requestAnimationFrame(stepFrame);
      });
    });
  }

  async function runBenchmark({ sampleCount = 36 } = {}) {
    if (benchmarkRunning) return lastBenchmarkReport;
    benchmarkRunning = true;
    const wasOpen = active;
    if (!wasOpen) await open();
    if (runBenchBtn) {
      runBenchBtn.disabled = true;
      runBenchBtn.textContent = 'Benchmarking…';
    }

    try {
      // Scenario 0: Single-character baseline (Venus only, all 6 NPCs deactivated)
      ensemble.deactivateAll();
      setLineupAnimation('idle');
      renderFrame?.();
      const baseline = await sampleFrames('single-venus-idle', 1, sampleCount);

      // Scenario 1: All 5 active in Idle
      await ensemble.arrangeLineup({
        center: lineupCenter,
        facingYaw: 0,
        spacing: 7.4,
        arcDepth: 2.6,
        animation: 'idle',
      });
      setLineupAnimation('idle');
      const allIdle = await sampleFrames('all-five-idle', 5, sampleCount);

      // Scenario 2: All 5 active walking simultaneously
      setLineupAnimation('walk');
      const allWalk = await sampleFrames('all-five-walking', 5, sampleCount);

      // Scenario 3: Independent BBL transformations (2 members in Quadrup 'Q', 3 in Biped 'B')
      await Promise.all([
        ensemble.getMember('society-spenda').setBblForm('Q'),
        ensemble.getMember('society-xcessive').setBblForm('Q'),
      ]);
      syncBblButtons();
      const mixedBbl = await sampleFrames('all-five-mixed-bbl', 5, sampleCount);

      // Restore all NPCs to Biped 'B' idle cleanly after benchmark
      await Promise.all([
        ensemble.getMember('society-spenda').setBblForm('B'),
        ensemble.getMember('society-xcessive').setBblForm('B'),
      ]);
      setLineupAnimation('idle');
      syncBblButtons();

      const report = buildBenchmarkComparison(baseline, [allIdle, allWalk, mixedBbl]);
      report.resourceStats = ensemble.getResourceStats();
      lastBenchmarkReport = report;

      if (benchmarkOutEl) {
        const lines = [
          `Baseline (1 char): ${baseline.avgFps} FPS · ${baseline.avgFrameMs}ms · ${baseline.drawCalls} calls · ${baseline.triangles.toLocaleString()} tris · ${baseline.geometries} geos · ${baseline.textures} tex`,
          ...report.scenarios.map(s =>
            `${s.label}: ${s.avgFps} FPS (${s.deltas.fps >= 0 ? '+' : ''}${s.deltas.fps}) · ${s.avgFrameMs}ms (${s.deltas.frameTimeMs >= 0 ? '+' : ''}${s.deltas.frameTimeMs}ms) · ${s.drawCalls} calls (+${s.deltas.drawCalls}) · ${s.triangles.toLocaleString()} tris (+${s.deltas.triangles.toLocaleString()}) · geos +${s.deltas.geometries} · tex +${s.deltas.textures}`),
          report.bottlenecks.length
            ? `Bottlenecks: ${report.bottlenecks.join(' | ')}`
            : 'Bottlenecks: None detected (shared geometry/textures verified).',
        ];
        benchmarkOutEl.textContent = lines.join('\n');
        benchmarkOutEl.hidden = false;
      }

      console.info('[Society Performance Benchmark]', report);
      return report;
    } finally {
      benchmarkRunning = false;
      if (runBenchBtn) {
        runBenchBtn.disabled = false;
        runBenchBtn.textContent = 'Run 1 vs 5 Benchmark';
      }
      if (!wasOpen) close();
    }
  }

  function dispose() {
    close();
    unsubscribeColors?.();
    overlayEl?.remove();
    overlayEl = null;
  }

  return {
    open,
    close,
    toggle: () => (active ? close() : open()),
    update,
    setLineupAnimation,
    toggleMemberBbl,
    runBenchmark,
    dispose,
    get active() { return active; },
    get lastBenchmarkReport() { return lastBenchmarkReport; },
  };
}
