import { createChapterTimer, renderChapterTimer, CHAPTER_ONE_TIME_LIMIT_SECONDS } from '/episode-one/chapter-timer.js?v=final-ten-ticks-v1';
import { createPowerSupplyHistory } from '/episode-one/power-supply-history.js';
import { createTutorialScenario } from '/episode-one/tutorial-scenario.js?v=four-stage-v1';
import { createGameplayTutorial, renderTutorialState } from '/episode-one/gameplay-tutorial.js?v=tutorial-settings-walk-v1';
import { createCinematicTextAudio } from '/episode-one/cinematic-text-audio.js?v=epic-v2';
import { createGumAudio } from '/episode-one/gum-audio.js?v=realistic-pop-only';
import { createClockAudio } from '/episode-one/clock-audio.js?v=real-clock-v1';
import { createBangleAudio } from '/episode-one/bangle-audio.js?v=sliding-bangles-v1';
import { createBblCinematic } from '/episode-one/bbl-cinematic.js?v=realistic-door-v1';
import { createClinicDoor } from '/episode-one/clinic-door.js?v=quadrupedal-clinic-v1';
import { playClinicDoorSound } from '/episode-one/clinic-door-audio.js?v=realistic-door-v1';
import { createIntroCinematic } from '/episode-one/intro-cinematic.js?v=bronze-surfaces-v1';
import { createCinematicLook } from '/episode-one/cinematic-look.js?v=soft-shadows-v1';
import { createBriefingMotorcycle, poseMotorcycleRider, MOTORCYCLE_CAPACITY, motorcycles, setMotorcycleReflections } from '/episode-one/briefing-motorcycle.js?v=home-leopard-v1';
import { createAuctionChances } from '/episode-one/auction-chances.js?v=sb2-phase4a-v1';
import { createNotifications } from '/episode-one/notifications.js?v=notification-feed-v1';
import { createBehaviorCoach } from '/episode-one/behavior-coach.js?v=blue-signs-v1';
import { createMissionGuidance } from '/episode-one/mission-guidance.js?v=notification-feed-v1';
import { createCharacterContacts } from '/episode-one/character-contacts.js?v=seated-blockade-v1';
import { createCupidEncirclement } from '/episode-one/cupid-encirclement.js?v=close-ring-v1';
import { createCupidEncirclementAudio } from '/episode-one/cupid-encirclement-audio.js?v=story-radio-v1';
import { createStoryRadio } from '/episode-one/story-radio.js?v=nearer-radio-v1';
import { createPowerCycle, createPowerAudio } from '/episode-one/nepa.js?v=generators-v1';
import { createPowerSounds } from '/episode-one/power-audio.js?v=generators-v1';
import { createStreetAudio } from '/episode-one/street-audio.js?v=no-generators-v1';
import { publishRestitutionPaPose } from '/episode-one/restitution-pa-audio.js?v=generators-v1';
import { createDancePanel } from '/episode-one/dance-panel.js?v=dance-panel-v6';
import { createHomeWorld } from '/episode-one/home-world.js?v=dance-panel-v6';
import { createStarField } from '/episode-one/star-field.js?v=stars-v2';
import { createIgunStreet } from '/episode-one/igun-street.js?v=traffic-brain-v1';
import { createPowerReaction } from '/episode-one/power-reactions.js?v=no-generators-v1';
import { attachMinimapCartography, computeWaypointEdgeIndicator } from '/episode-one/minimap-cartography.js?v=expanded-spaces-v1';
import { createTacticalMap } from '/episode-one/tactical-map.js?v=bronze-circles-v1';
import { createHeelClick } from '/episode-one/heel-click.js?v=surface-foley-v1';
import { createCastLighting } from '/episode-one/cast-lighting.js';
import { createPopulation } from '/episode-one/population.js?v=hud-hierarchy-v1';
import { readPreferences, volume } from '/episode-one/preferences.js?v=no-breath-v1';
import { setupSettings } from '/episode-one/settings.js?v=no-breath-v1';
import { separateCupids } from '/episode-one/cupid-collisions.js?v=street';
import { createFundPickups } from '/episode-one/fund-pickups.js?v=cardinal-bronzes-v1';
import { createHighValueExtraction, isHighValueRB2 } from '/episode-one/high-value-extraction.js?v=extraction-recovery-v1';
import { createExtractionReadiness } from '/episode-one/extraction-readiness.js?v=phase-2b';
import { createRB2MovingHandover } from '/episode-one/rb2-moving-handover.js?v=extraction-recovery-v1';
import { loadBronzeHead } from '/episode-one/bronze-head.js?v=stairs-bronze-pose-v1';
import { createRB2Proximity } from '/episode-one/rb2-proximity.js?v=bounded-routes-v1';
import { announcedBronzeTarget } from '/episode-one/announced-bronze-target.js?v=announced-only-v1';
import { createCupidDenialCinematic } from '/episode-one/cupid-denial-cinematic.js?v=closeup-rotation-v1';
import { characterShadow } from '/episode-one/character-shadow.js';
import { createMetalEnvironment, addCupidLighting, applySceneToneMapping, DESKTOP_GROUND_LEVEL } from '/episode-one/scene-look.js?v=soft-shadows-v1';
import { createIdiaShadowFollow } from '/episode-one/idia-shadow-follow.js?v=venus-shadow-v1';
import { createPerchShadow } from '/episode-one/perch-shadow.js?v=vehicle-motion-v1';
import { createVanityMirror } from '/episode-one/vanity-mirror.js?v=mirror-reflection-v1';
import { createCupidFinishes, finishCupidMesh, chooseCupidColor, chooseOrangeCupidCount } from '/episode-one/cast.js?v=chameleon-cupid-color-v1';
import { createStylePreview } from '/episode-one/style-preview.js?v=orbit-hint-v1';
import { createVenusStyle } from '/episode-one/venus-style.js?v=compact-panel-v2';
import { createPlayerMenu } from '/episode-one/player-menu.js?v=unified-menu-v1';
import { createIdiaPlayer, MODEL_URL, Q_MODEL_URL } from '/episode-one/idia-player.js?v=dance-panel-v6';
import {
    createIdiaMetalGlints,
    cupidEarringMeshes,
    buildCupidEarringGlintSlots,
    getSharedPetiteStarGlintTextures,
} from '/episode-one/idia-metal-glints.js?v=flare-occlusion-v1';
import { createInteractionPromptController } from '/episode-one/interaction-prompts.js?v=phase-2b';
import { createStarredBronzesStore, starIconSvg, resolveBronzeThumbnail } from '/episode-one/starred-bronzes.js?v=starred-bronzes-v1';
import { sb2ColorPresets } from '/episode-one/sb2-presets.js?v=necklace-model002-v1';
import { createSharedCharacterAssetStore, createSb2Ensemble } from '/episode-one/sb2-characters.js?v=sisters-v1';
import { createSb2PortraitCache } from '/episode-one/sb2-portraits.js?v=necklace-model002-v1';
import { createSb2DevPreview } from '/episode-one/sb2-dev-preview.js?v=necklace-model002-v1';

        import * as THREE from 'three';
        import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
        import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
        import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
        import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

        const settings = readPreferences();
        const rimStrength = { value: settings.visuals ? 1 : 0 };

        const introReplay = document.getElementById('intro-replay');
        const readingDialog = document.getElementById('street-reading');
        const inspectionDialog = document.getElementById('scene-inspection');
        const tacticalMapDialog = document.getElementById('tactical-map-dialog');
        let inspection = null;
        let introCinematic = null;
        function isInfoModalOpen() {
            return Boolean(
                introReplay?.open ||
                inspectionDialog?.open ||
                readingDialog?.open ||
                tacticalMapDialog?.open ||
                document.getElementById('info-modal')?.open ||
                document.getElementById('how-to-play-modal')?.open
            );
        }

        // Content and guard assignments are authored in the reusable React scene config.
        const CUPID_STEP_IDS = ['CUPID-I', 'CUPID-II', 'CUPID-III', 'CUPID-IV'];
        const idiaCharacter = Symbol('Idia');
        let activeCupidCardGuardId = null;
        let idiaIdCamera = null;
        let sceneGeneration = 0;
        function setIdiaLabel(node, text) {
            if (node.textContent === text) return;
            const parts = text.split(/(?<=\bVenus)(\((?:B|Q)\))/);
            if (parts.length === 1) {
                node.textContent = text;
                return;
            }
            node.replaceChildren(...parts.map((part, index) => {
                if (index % 2 === 0) return part;
                const suffix = document.createElement('sup');
                suffix.className = 'idia-suffix';
                suffix.textContent = part;
                return suffix;
            }));
        }

        const CUPID_HEADSHOTS = [
            'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/cupid-ii.png',
            'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/cupid-iii.png',
            'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/cupid-iv.png',
        ];
        const CUPID_HEADSHOT_IMAGES = new Map();
        function getCupidHeadshot(source) {
            if (CUPID_HEADSHOT_IMAGES.has(source)) return CUPID_HEADSHOT_IMAGES.get(source);
            const image = new Image();
            image.decoding = 'async';
            image.src = source;
            CUPID_HEADSHOT_IMAGES.set(source, image);
            return image;
        }
        const CUPID_STEP_STORAGE_KEY = 'venus-cupid-lifetime-steps-v1';
        const CUPID_STEP_DEVICE_KEY = 'venus-cupid-step-device-v1';

        function getCupidStepStorage() {
            try { return window.localStorage; } catch { return null; }
        }

        function getCupidStepDeviceId() {
            const storage = getCupidStepStorage();
            try {
                const stored = storage?.getItem(CUPID_STEP_DEVICE_KEY);
                if (stored && /^[0-9a-f-]{36}$/i.test(stored)) return stored;
            } catch { }
            const randomUUID = window.crypto?.randomUUID?.bind(window.crypto);
            const value = randomUUID
                ? randomUUID()
                : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (token) => {
                    const random = Math.random() * 16 | 0;
                    return (token === 'x' ? random : (random & 0x3 | 0x8)).toString(16);
                });
            try { storage?.setItem(CUPID_STEP_DEVICE_KEY, value); } catch { }
            return value;
        }

        function readCupidStepDeviceCounts() {
            const storage = getCupidStepStorage();
            try {
                const stored = JSON.parse(storage?.getItem(CUPID_STEP_STORAGE_KEY) || '{}');
                return Object.fromEntries(CUPID_STEP_IDS.map((id) => [
                    id,
                    Math.max(0, Math.floor(Number(stored?.[id]) || 0)),
                ]));
            } catch {
                return Object.fromEntries(CUPID_STEP_IDS.map((id) => [id, 0]));
            }
        }

        const cupidStepDeviceId = getCupidStepDeviceId();
        let cupidStepDeviceCounts = readCupidStepDeviceCounts();
        let persistedCupidStepTotals = Object.fromEntries(CUPID_STEP_IDS.map((id) => [id, 0]));
        let persistedCupidDeviceCounts = Object.fromEntries(CUPID_STEP_IDS.map((id) => [id, 0]));
        let cupidStepSyncInFlight = false;

        function saveCupidStepDeviceCounts() {
            try {
                getCupidStepStorage()?.setItem(CUPID_STEP_STORAGE_KEY, JSON.stringify(cupidStepDeviceCounts));
            } catch { }
        }

        function getCupidStepPayload() {
            return { deviceId: cupidStepDeviceId, counts: cupidStepDeviceCounts };
        }

        function hasUnsyncedCupidSteps() {
            return CUPID_STEP_IDS.some((id) => cupidStepDeviceCounts[id] > persistedCupidDeviceCounts[id]);
        }

        function applyCupidStepSnapshot(snapshot) {
            const totals = snapshot?.totals || {};
            const deviceCounts = snapshot?.deviceCounts || {};
            for (const id of CUPID_STEP_IDS) {
                persistedCupidStepTotals[id] = Math.max(0, Number(totals[id]) || 0);
                persistedCupidDeviceCounts[id] = Math.max(0, Number(deviceCounts[id]) || 0);
                cupidStepDeviceCounts[id] = Math.max(cupidStepDeviceCounts[id], persistedCupidDeviceCounts[id]);
            }
            saveCupidStepDeviceCounts();
        }

        async function refreshCupidStepCounts() {
            try {
                const response = await fetch(`/api/cupid-steps?deviceId=${encodeURIComponent(cupidStepDeviceId)}`, { cache: 'no-store' });
                if (!response.ok) throw new Error(`Step count request failed (${response.status}).`);
                applyCupidStepSnapshot(await response.json());
            } catch (error) {
                console.warn('Keeping locally saved CUPID step counts:', error);
            }
        }

        async function syncCupidStepCounts() {
            if (cupidStepSyncInFlight || !hasUnsyncedCupidSteps()) return;
            cupidStepSyncInFlight = true;
            try {
                const response = await fetch('/api/cupid-steps', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(getCupidStepPayload()),
                    keepalive: true,
                });
                if (!response.ok) throw new Error(`Step count sync failed (${response.status}).`);
                applyCupidStepSnapshot(await response.json());
            } catch (error) {
                console.warn('CUPID step counts will retry:', error);
            } finally {
                cupidStepSyncInFlight = false;
            }
        }

        function flushCupidStepCounts() {
            if (!hasUnsyncedCupidSteps() || !navigator.sendBeacon) return;
            const payload = new Blob([JSON.stringify(getCupidStepPayload())], { type: 'application/json' });
            navigator.sendBeacon('/api/cupid-steps', payload);
        }

        function recordCupidStep(guardIndex) {
            const cupidId = CUPID_STEP_IDS[guardIndex];
            if (!cupidId) return;
            cupidStepDeviceCounts[cupidId] += 1;
            saveCupidStepDeviceCounts();
        }

        let cupidEntranceSettling = false;
        let cupidEntranceComplete = false;

        // 2. Scene Setup
        const container = document.getElementById('canvas-container');
        const sceneRoot = container.closest('.episode-one');
        let extractionReadiness = null;
        let movingHandover = null;
        const creditedExtractionIds = new Set();
        const highValueExtraction = createHighValueExtraction(snapshot => {
            window.dispatchEvent(new CustomEvent('venus-rb2-extraction-change', { detail: snapshot }));
        });
        const reclaimHighValueRB2 = id => {
            if (!highValueExtraction.reclaim(id)) return false;
            movingHandover?.reset();
            maybeAdvanceAuctionRound();
            return true;
        };
        sceneRoot.rb2Extraction = Object.freeze({
            snapshot: highValueExtraction.snapshot,
            readiness: () => extractionReadiness?.snapshot() ?? { ready: false, passengerPosition: null, motorcyclePosition: null },
            isCarrying: highValueExtraction.isCarrying,
            attemptRegularBusTransfer: highValueExtraction.attemptRegularBusTransfer,
            reclaim: reclaimHighValueRB2,
            reset: highValueExtraction.reset,
            completeSpecialTransfer: () => {
                const pending = highValueExtraction.snapshot();
                if (!pending.id || creditedExtractionIds.has(pending.id)) return false;
                const lot = highValueExtraction.completeSpecialTransfer();
                if (!lot) return false;
                creditedExtractionIds.add(lot.id);
                window.dispatchEvent(new CustomEvent('bbl-fund-pickup', { detail: {
                    id: lot.id, name: lot.name,
                    image: resolveBronzeThumbnail(auctionLots.find(item => item.id === lot.id) ?? lot),
                    amount: lot.amount,
                } }));
                maybeAdvanceAuctionRound();
                return true;
            },
        });
        window.addEventListener('venus-cupid-bronze-collected', event => {
            reclaimHighValueRB2(event.detail?.id);
        });
        window.addEventListener('pagehide', () => highValueExtraction.reset(), { once: true });
        let tutorialScenario = null;
        let tutorialMapMarker = null, tutorialBronze = null, tutorialGuard = null, savedTutorialGuard = null;
        let tutorialPowerState = null, replayPickups = null;
        let wasMissionReady = false;
        let practiceChimeNodes = [];
        const powerHistory = createPowerSupplyHistory();
        window.__nepaPowerHistory = powerHistory;
        window.dispatchEvent(new Event('venus-power-history-ready'));
        const tutorial = createGameplayTutorial({
            getStorage: () => window.localStorage,
            onChange: snapshot => {
                renderTutorialState(sceneRoot, snapshot);
                tutorialScenario?.sync(snapshot);
                if (!snapshot.active && replayPickups) {
                    updateFundPickups = replayPickups; replayPickups = null;
                    updateFundPickups.setVisible(true);
                }
                window.dispatchEvent(new CustomEvent('venus-tutorial-change', { detail: snapshot }));
                if (snapshot.missionReady && !wasMissionReady) {
                    powerHistory.start(!streetBlackout);
                    if (!exploring) chapterTimer.start();
                    if (!snapshot.replaying) revealChapterHud();
                    clock.getDelta();
                }
                wasMissionReady = snapshot.missionReady;
            },
        });
        sceneRoot.querySelector('#skip-gameplay-tutorial')?.addEventListener('click', event => {
            if (tutorial.dismiss()) {
                clock.getDelta(); // Do not charge a stale frame to the mission on resume.
                syncMissionGuidance();
            }
            if (event.detail > 0) event.currentTarget?.blur?.();
        });
        sceneRoot.querySelector('#gameplay-tutorial-audio-retry')?.addEventListener('click', () => tutorialScenario?.retry());
        window.addEventListener('venus-tutorial-announcement-ended', event => {
            tutorialScenario?.announcementEnded(event.detail?.id, event.detail?.token);
        });
        window.addEventListener('venus-tutorial-announcement-error', event => {
            tutorialScenario?.announcementFailed(event.detail?.id, event.detail?.token, event.detail?.message);
        });
        window.addEventListener('pagehide', () => { if (tutorial.suspended && tutorial.snapshot.replaying) tutorial.dismiss(); else tutorialScenario?.dispose(); });
        window.addEventListener('venus-replay-tutorial', () => requestAnimationFrame(() => replayGameplayTutorial()));
        document.addEventListener('visibilitychange', () => { if (tutorial.suspended) clock.getDelta(); });
        window.addEventListener('keydown', () => tutorial.setInputMode('keyboard'), { capture: true });
        container.addEventListener('pointerdown', () => tutorial.setInputMode('keyboard'), { passive: true });
        container.addEventListener('pointermove', event => {
            if (event.buttons) tutorial.setInputMode('keyboard');
        }, { passive: true });
        let selectedIdia;
        let alternatePlayer;
        const originalName = () => `Venus(${selectedIdia})`;
        const idiaName = () => alternatePlayer || originalName();
        const sceneEntry = container.closest('.episode-entry-scene');
        const loadingElement = document.getElementById('loading');
        const sceneStatusNotice = document.getElementById('scene-status-notice');
        const cupidIdPortrait = document.getElementById('cupid-id-portrait');
        let hoveredCharacter = null;
        const episodeStats = document.getElementById('episode-stats');
        const updatePopulation = createPopulation(document.getElementById('game-population'));
        const episodeTimecode = document.getElementById('episode-timecode');
        const chapterTimer = createChapterTimer();
        let episodeStartedAt = null;
        let displayedEpisodeSeconds = -1;
        let chapterOneIncorrectSelections = 0;
        let chapterOneElapsedSeconds = 0;
        
        const scene = new THREE.Scene();
        const rotatingWorld = new THREE.Group();
        scene.add(rotatingWorld);
        scene.fog = new THREE.Fog(0x000000, 165, 480);

        // Camera Setup
        const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 5200);
        camera.layers.enable(1);
        camera.position.set(0, 6, 58);

        // Renderer Setup
        let renderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        } catch (error) {
            loadingElement.textContent = 'This scene needs WebGL. Enable hardware acceleration in your browser and reload.';
            loadingElement.setAttribute('role', 'alert');
            throw new Error('WebGL initialization failed', { cause: error });
        }
        renderer.setPixelRatio(window.devicePixelRatio);
        resizeSceneRenderer();
        applySceneToneMapping(THREE, renderer);
        const cinematicLook = createCinematicLook(renderer);
        // Developer console: venusCinematicLook.controls, .metrics(). Adjust
        // presets without changing the shipped settings.
        window.venusCinematicLook = cinematicLook;
        window.addEventListener('pagehide', () => cinematicLook.dispose(), { once: true });
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        const yieldToFrame = () => new Promise(resolve => {
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                window.requestAnimationFrame(() => resolve());
            } else {
                setTimeout(resolve, 0);
            }
        });

        const sceneCanvas = renderer.domElement;
        container.appendChild(sceneCanvas);
        await yieldToFrame();

        const { ambientLight, hemiLight, keyLight } = addCupidLighting(THREE, scene);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 2048;
        keyLight.shadow.mapSize.height = 2048;
        keyLight.shadow.camera.near = 0.5;
        keyLight.shadow.camera.far = 220;
        keyLight.shadow.camera.left = -65;
        keyLight.shadow.camera.right = 65;
        keyLight.shadow.camera.top = 65;
        keyLight.shadow.camera.bottom = -65;
        keyLight.shadow.bias = -0.0002;
        keyLight.shadow.radius = 2.0;
        const idiaShadowFollow = createIdiaShadowFollow(keyLight, { close: 36, lift: 5 });
        const idiaShadowCenter = new THREE.Vector3();

        // Environment
        const GROUND_LEVEL = DESKTOP_GROUND_LEVEL;
        let updateFundPickups;
        let usedInitialPickupLayout = false;
        let denialCinematic;
        let denialTimeExpired = false;
        let auctionLots;
        let auctionChances;
        let latestAnnouncedBronzeId = null;
        let gameOver = false;
        let bblCinematic;
        let isPaused = false;
        let encirclement = null;
        let idiaPlayer = null;
        let homeWorld = null;
        // What home keeps off the screen, as in the styles for [data-at-home].
        const HOME_HIDES = `#episode-stats, #episode-timecode, #powerups-hud, #mission-guidance, .venus-fund, .auction-item,
            #restitution-radio-hud, #venus-goals, #roster-list, .game-disclaimer, #controls-container, #home-exit, #home-dance, #home-moves`;
        let sb2DevPreview = null;
        let exploring = false;
        let wrongItemTimer;
        const chanceIndicator = document.getElementById('auction-chances');
        const selectionWarning = document.getElementById('auction-selection-warning');
        const gameOverDialog = document.getElementById('auction-game-over');

        const chanceFlashTimers = new WeakMap();

        function renderChances(chances) {
            const count = chances + (chances === 1 ? ' chance left' : ' chances left');
            chanceIndicator.setAttribute('aria-label', count);
            Array.from(chanceIndicator.children).forEach((marker, index) => {
                const isLost = index >= chances;
                const wasLost = marker.hasAttribute('data-lost');
                const existingTimer = chanceFlashTimers.get(marker);
                if (existingTimer) {
                    window.clearTimeout(existingTimer);
                    chanceFlashTimers.delete(marker);
                }
                if (isLost && !wasLost) {
                    marker.setAttribute('data-lost', '');
                    marker.removeAttribute('data-depleting');
                    // Force reflow so rapid consecutive misses always replay the flash.
                    void marker.offsetWidth;
                    marker.setAttribute('data-depleting', '');
                    chanceFlashTimers.set(marker, window.setTimeout(() => {
                        marker.removeAttribute('data-depleting');
                        chanceFlashTimers.delete(marker);
                    }, 440));
                } else {
                    marker.removeAttribute('data-depleting');
                    marker.toggleAttribute('data-lost', isLost);
                }
            });
            return count;
        }

        const CUPID_ENCIRCLEMENT_COLLECT_SECONDS = 2.0;
        let roundAdvancePending = false;
        let auctionPoolExhausted = false;
        window.addEventListener('venus-auction-pool-exhausted', () => {
            roundAdvancePending = false;
            auctionPoolExhausted = true;
        });

        function showAuctionTargets() {
            latestAnnouncedBronzeId = null;
            const fmEnabled = sceneEntry.dataset.restitutionFm === 'on';
            auctionChances = createAuctionChances(auctionLots, JSON.parse(auctionPanel.dataset.eligibleIds || '[]'), { progressive: fmEnabled });
        }

        window.addEventListener('venus-fm-announced', event => {
            if (sceneEntry.dataset.restitutionFm !== 'on' || !auctionChances) return;
            const id = event.detail?.id;
            if (!auctionChances.unlock(id)) return;
            latestAnnouncedBronzeId = id;
            updateFundPickups?.setValidIds?.(auctionChances.unlockedIds());
        });
        window.addEventListener('venus-fm-mode-changed', event => {
            if (!auctionChances) return;
            const enabled = Boolean(event.detail?.enabled);
            latestAnnouncedBronzeId = null;
            if (enabled) auctionChances.lockAll();
            else auctionChances.unlockAll();
            updateFundPickups?.setValidIds?.(auctionChances.unlockedIds());
        });
        function maybeAdvanceAuctionRound() {
            if (
                tutorial.suspended ||
                denialCinematic?.active ||
                roundAdvancePending ||
                auctionPoolExhausted ||
                exploring ||
                gameOver ||
                !auctionChances ||
                highValueExtraction.isCarrying() ||
                auctionChances.remainingCount() > 0 ||
                fundDialog.dataset.phase === 'decision' ||
                fundDialog.dataset.phase === 'complete'
            ) {
                return;
            }
            roundAdvancePending = true;
            window.dispatchEvent(new Event('venus-advance-auction-round'));
        }

        const starredBronzes = createStarredBronzesStore();
        let bronzeLayerVisible = true;
        let starredLayerVisible = true;
        let gameplayInputMode = 'keyboard';
        let prevMarkPadPressed = false;

        function clearWaypointForBronze(bronzeId, fallbackLocalPos = null) {
            if (!activeCustomWaypoint || typeof tacticalMap?.clearWaypoint !== 'function') return;
            if (bronzeId && activeCustomWaypoint.bronzeId === bronzeId) {
                tacticalMap.clearWaypoint();
                return;
            }
            if (fallbackLocalPos && Number.isFinite(fallbackLocalPos.x) && Number.isFinite(fallbackLocalPos.z)) {
                const dist = Math.hypot(
                    activeCustomWaypoint.x - fallbackLocalPos.x,
                    activeCustomWaypoint.z - fallbackLocalPos.z,
                );
                if (dist <= 6.5) {
                    tacticalMap.clearWaypoint();
                }
            }
        }

        function removeStarredBronzeById(bronzeId, fallbackWorldPos = null) {
            const existing = starredBronzes.get(bronzeId);
            const fallbackLocal = existing
                ? { x: existing.x, z: existing.z }
                : (fallbackWorldPos ? street.local(fallbackWorldPos) : null);
            if (existing) {
                starredBronzes.unmark(bronzeId);
                updateStarredMapMarkers();
                tacticalMap?.refreshSnapshot?.();
            }
            clearWaypointForBronze(bronzeId, fallbackLocal);
            return existing;
        }

        function toggleStarredBronze(candidateItem) {
            if (!candidateItem?.id || !candidateItem?.lot) return false;
            const worldPos = {
                x: Number.isFinite(candidateItem.worldX) ? candidateItem.worldX : candidateItem.x,
                y: Number.isFinite(candidateItem.worldY) ? candidateItem.worldY : candidateItem.y,
                z: Number.isFinite(candidateItem.worldZ) ? candidateItem.worldZ : candidateItem.z,
            };
            const localPos = street.local(worldPos);
            const result = starredBronzes.toggle({
                id: candidateItem.id,
                name: candidateItem.lot.name,
                x: localPos.x,
                z: localPos.z,
                worldX: worldPos.x,
                worldY: worldPos.y,
                worldZ: worldPos.z,
                thumbnail: resolveBronzeThumbnail(candidateItem.lot),
            });
            if (!result.changed || !result.entry) return false;

            if (result.action === 'marked') {
                updateFundPickups?.sparkleById?.(result.entry.id, { reduced: settings.reduced });
                interactionPrompts.flashSecondarySparkle?.();
                playStarMarkChime(true);
                notify('bronzeStarMarked', result.entry.name);
            } else {
                playStarMarkChime(false);
                clearWaypointForBronze(result.entry.id, { x: result.entry.x, z: result.entry.z });
                notify('bronzeStarUnmarked', result.entry.name);
            }

            updateStarredMapMarkers();
            tacticalMap?.refreshSnapshot?.();
            updateInteractionPrompts();
            return true;
        }

        function clearWaypointNearWorldPoint(worldPos) {
            if (!worldPos || !activeCustomWaypoint || typeof tacticalMap?.clearWaypoint !== 'function') return;
            const localPos = street.local(worldPos);
            const dist = Math.hypot(activeCustomWaypoint.x - localPos.x, activeCustomWaypoint.z - localPos.z);
            if (dist <= 6.5) {
                tacticalMap.clearWaypoint();
            }
        }

        function handleCupidCollectBronze({ ballId, cupidId } = {}) {
            if (
                tutorial.suspended ||
                denialCinematic?.active ||
                !ballId ||
                !auctionChances ||
                exploring ||
                gameOver ||
                bblCinematic?.active ||
                fundDialog.dataset.phase === 'decision' ||
                fundDialog.dataset.phase === 'complete'
            ) {
                return false;
            }
            const claim = auctionChances.collectByCupid(ballId);
            if (claim.kind !== 'cupid-collected') return false;
            if (latestAnnouncedBronzeId === ballId) latestAnnouncedBronzeId = null;

            const removed = updateFundPickups?.removeByCupid?.(ballId, {
                reduced: settings.reduced, holdForCinematic: Boolean(denialCinematic),
            });
            const lot = removed?.lot || auctionLots?.find(item => item.id === ballId);
            if (removed?.sphere && denialCinematic) {
                cameraFocusTransition = null;
                idiaPlayer?.clearInput?.();
                if (!denialCinematic.start({
                    sphere: removed.sphere, release: removed.release, lot,
                    cupidName: Number.isInteger(cupidId) ? `CUPID ${String(cupidId).padStart(2, '0')}` : 'CUPID',
                })) removed.release?.();
            }
            removeStarredBronzeById(ballId, removed?.position ?? null);
            if (removed?.position) {
                clearWaypointNearWorldPoint(removed.position);
            }

            cupidRingAudio.stop();
            devBalanceStats.objectsCollectedByCupids += 1;
            logDevBalanceTelemetry('cupid-collected');
            notify('cupidCollected', { id: ballId, name: lot?.name || 'Bronze' });
            window.dispatchEvent(new CustomEvent('venus-cupid-bronze-collected', {
                detail: { id: ballId, name: lot?.name || 'Bronze' },
            }));
            maybeAdvanceAuctionRound();
            return true;
        }

        window.addEventListener('venus-auction-round-advanced', () => {
            roundAdvancePending = false;
            if (tutorial.suspended || !auctionPanel || exploring || gameOver ||
                fundDialog.dataset.phase === 'decision' || fundDialog.dataset.phase === 'complete') {
                return;
            }
            window.requestAnimationFrame(() => {
                if (tutorial.suspended || !auctionPanel || exploring || gameOver ||
                    fundDialog.dataset.phase === 'decision' || fundDialog.dataset.phase === 'complete') {
                    return;
                }
                const nextRaw = auctionPanel.dataset.pickups;
                if (!nextRaw) return;
                try {
                    const nextLots = JSON.parse(nextRaw);
                    if (!Array.isArray(nextLots) || !nextLots.length) return;
                    const previousChances = auctionChances?.getChances?.();
                    auctionLots = nextLots;
                    updateFundPickups?.clear?.();
                    updateFundPickups = null;
                    showAuctionTargets();
                    if (typeof previousChances === 'number' && auctionChances?.setChances) {
                        renderChances(auctionChances.setChances(previousChances));
                    }
                } catch {
                    // Keep existing auction state if dataset could not be parsed.
                }
            });
        });

        function attemptAuctionPickup(lot, bronzeInstance = null) {
            if (gameOver) return false;
            if (tutorial.suspended) {
                if (tutorial.snapshot.stage !== 3) return false;
                const actor = idiaPlayer?.visibleModel?.position;
                const nearby = actor && updateFundPickups?.getNearbyCandidates(actor, tutorialBronze?.id, 11.5).some(item => item.id === lot.id);
                return tutorialScenario?.collect(lot, Boolean(nearby)) ?? false;
            }
            if (highValueExtraction.isCarrying()) {
                notify('extractionPending');
                return false;
            }
            if (bblCinematic?.active || fundDialog.dataset.phase === 'decision') return false;
            const result = auctionChances.select(lot.id);
            if (result.kind === 'ignored') return false;
            if (result.kind === 'collected') {
                if (latestAnnouncedBronzeId === lot.id) latestAnnouncedBronzeId = null;
                encirclement?.onItemCollected(guards, lot.id);
                removeStarredBronzeById(lot.id);
                if (isHighValueRB2(lot)) {
                    highValueExtraction.collect(lot);
                    ensureMovingHandover().holdBronze(lot.id, bronzeInstance);
                    notify('highValueCollected');
                    playHighValueAcquiredCue();
                    return true;
                }
                notify('validSelection');
                window.dispatchEvent(new CustomEvent('bbl-fund-pickup', { detail: {
                    id: lot.id, name: lot.name, image: resolveBronzeThumbnail(lot),
                    amount: lot.amount,
                } }));
                maybeAdvanceAuctionRound();
                return true;
            }

            const { chances } = result;
            window.dispatchEvent(new CustomEvent('venus-bronze-incorrect-attempt', { detail: { id: lot.id } }));
            if (fundDialog.dataset.phase !== 'factory' && fundDialog.dataset.phase !== 'complete') {
                chapterOneIncorrectSelections += 1;
            }
            const count = renderChances(chances);
            notify('wrong', `Incorrect RB² — ${count}.`);
            window.clearTimeout(wrongItemTimer);
            if (chances > 0) {
                playWrongItemCue();
                selectionWarning.querySelector('.wrong-item-chances').textContent = count;
                selectionWarning.hidden = false;
                wrongItemTimer = window.setTimeout(() => { selectionWarning.hidden = true; }, 2600);
                const announcedLotObj = auctionLots.find(item => item.id === auctionPanel?.dataset.announcing);
                behaviorCoach.onWrongPickup({ chances, announcedName: announcedLotObj?.name });
                return false;
            }

            endGameplay('chances');
            return false;
        }

        function endGameplay(reason) {
            if (gameOver) return false;
            gameOver = true;
            highValueExtraction.reset();
            selectionWarning.hidden = true;
            sceneTimers.length = 0;
            controls.enabled = false;
            window.dispatchEvent(new Event('venus-game-over'));
            stopSceneAudioNodes();
            playGameOverCue();
            notices.clear();
            behaviorCoach.clear();
            missionGuidance?.hide();
            encirclement?.reset(guards);
            chapterTimer.stop();
            sceneRoot.dataset.gameOver = 'true';
            gameOverDialog.querySelector('#auction-game-over-title').textContent =
                reason === 'time' ? "TIME'S UP" : 'LIQUIDATION DENIED';
            gameOverDialog.dataset.reason = reason;
            idiaPlayer?.clearInput?.();
            interactionPrompts?.hide();
            if (episodeTimecode) episodeTimecode.dataset.running = 'false';
            gameOverDialog.showModal();
            return true;
        }

        gameOverDialog.addEventListener('cancel', event => event.preventDefault());
        gameOverDialog.addEventListener('keydown', event => event.stopPropagation());
        const buildChapterRetryHash = () => {
            const params = new URLSearchParams({ retry: auctionLots.map(lot => lot.id).join(',') });
            const beneficiaries = sceneRoot.closest('.episode-entry-scene')?.dataset?.missionBeneficiaries;
            if (beneficiaries) params.set('beneficiaries', beneficiaries);
            return params.toString();
        };
        document.getElementById('auction-try-again').addEventListener('click', () => {
            const url = new URL(window.location.href);
            url.hash = buildChapterRetryHash();
            window.history.replaceState(window.history.state, '', url);
            window.location.reload();
        });
        const fundDialog = sceneRoot.querySelector('#fund-decision');
        const chapterTwoTitle = sceneRoot.querySelector('#chapter-two-title');
        let chapterTwoPending = false, chapterTwoStarted = false;
        window.addEventListener('venus-pause', () => { if (chapterTwoTitle) chapterTwoTitle.style.animationPlayState = 'paused'; });
        window.addEventListener('venus-resume', () => { if (chapterTwoTitle) chapterTwoTitle.style.animationPlayState = 'running'; });
        const pickupAmount = document.getElementById('bronze-pickup-amount');
        let pickupAmountTimer;
        const guidanceElement = document.getElementById('mission-guidance');
        const notices = createNotifications(sceneRoot, () => settings.reduced, guidanceElement);
        const { notify } = notices;
        const missionGuidance = createMissionGuidance(guidanceElement, {
            reduced: () => settings.reduced,
            onVisibilityChange: notices.refreshLayout,
        });
        const behaviorCoach = createBehaviorCoach({ notify, hintsEnabled: () => settings.hints });
        const venusFundPanel = sceneRoot.querySelector('.venus-fund');
        venusFundPanel?.addEventListener('toggle', () => {
            if (venusFundPanel.open) behaviorCoach.record('openFund');
        });
        window.addEventListener('keydown', event => {
            if (event.repeat || document.querySelector('dialog[open]')) return;
            if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') behaviorCoach.record('sprint');
            if (event.code === 'KeyV') behaviorCoach.record('switchCamera');
            if (event.code === 'Space') {
                if (idiaPlayer?.variant === 'Q' && idiaPlayer.jumping && !idiaPlayer.ride) behaviorCoach.record('doubleHop');
                behaviorCoach.record('jump');
            }
        });
        document.getElementById('idia-directions')?.addEventListener('pointerdown', event => {
            const btn = event.target?.closest?.('button');
            if (!btn) return;
            if (btn.dataset.move === 'ShiftLeft') behaviorCoach.record('sprint');
            if (btn.dataset.playerAction === 'jump') {
                if (idiaPlayer?.variant === 'Q' && idiaPlayer.jumping && !idiaPlayer.ride) behaviorCoach.record('doubleHop');
                behaviorCoach.record('jump');
            }
            if (btn.dataset.playerAction === 'view') behaviorCoach.record('switchCamera');
        });
        const ALLOCATED_MISSION_SECONDS = CHAPTER_ONE_TIME_LIMIT_SECONDS;
        const devBalanceStats = {
            objectsLiquidated: 0,
            objectsCollectedByCupids: 0,
            totalProceedsUSD: 0,
            beneficiaryProgress: [],
            completedAtSeconds: null,
            completedWithinAllocatedTime: null,
        };
        function readMissionBeneficiaryMeta() {
            const rawIds = sceneEntry?.dataset?.missionBeneficiaries || '';
            const ids = rawIds.split(',').map(part => part.trim()).filter(Boolean);
            const beneficiaryCount = ids.length || Number(venusFundPanel?.dataset.beneficiaryCount) || 1;
            const soleId = beneficiaryCount === 1 ? (ids[0] || 'sb2-venus') : '';
            const soleBeneficiaryName = soleId === 'sb2-venus'
                ? 'VENUS'
                : soleId.startsWith('sb2-')
                    ? `SB²-${soleId.slice(4)}`
                    : '';
            const fundingTargetUSD = Number(sceneEntry?.dataset?.fundingTarget) || 17145;
            return { ids, beneficiaryCount, soleBeneficiaryName, fundingTargetUSD };
        }
        function getDevBalanceSnapshot() {
            const meta = readMissionBeneficiaryMeta();
            const elapsedSeconds = episodeStartedAt === null
                ? 0
                : Math.max(0, Math.floor(sceneTime - episodeStartedAt));
            return {
                beneficiaryCount: meta.beneficiaryCount,
                beneficiaryIds: meta.ids,
                fundingTargetUSD: meta.fundingTargetUSD,
                objectsLiquidated: devBalanceStats.objectsLiquidated,
                objectsCollectedByCupids: devBalanceStats.objectsCollectedByCupids,
                totalProceedsUSD: devBalanceStats.totalProceedsUSD,
                beneficiaryProgress: devBalanceStats.beneficiaryProgress,
                elapsedSeconds,
                timeToTargetSeconds: devBalanceStats.completedAtSeconds,
                allocatedTimeSeconds: ALLOCATED_MISSION_SECONDS,
                completedWithinAllocatedTime: devBalanceStats.completedWithinAllocatedTime,
            };
        }
        function logDevBalanceTelemetry(eventName) {
            if (typeof window === 'undefined') return;
            const snapshot = getDevBalanceSnapshot();
            window.__sb2BalanceTelemetry = snapshot;
            const isLocal = ['localhost', '127.0.0.1'].includes(window.location?.hostname || '');
            if (isLocal || window.__sb2Dev) {
                console.info(`[SB² Balance Telemetry] (${eventName})`, snapshot);
            }
        }
        fundDialog.addEventListener('bronze-sold', ({ detail }) => {
            if (!detail.practice) { addBallToCollectionVehicle(); addFrancBundles(detail.amountUSD); }
            pickupAmount.textContent = detail.amount;
            pickupAmount.toggleAttribute('data-funding-outcome', Boolean(detail.outcome) && !settings.reduced);
            clearTimeout(pickupAmountTimer);
            pickupAmountTimer = window.setTimeout(() => {
                pickupAmount.textContent = '';
                pickupAmount.removeAttribute('data-funding-outcome');
            }, 1800);
            const chime = playPickupChime();
            if (detail.practice) { practiceChimeNodes = chime || []; return; }
            devBalanceStats.objectsLiquidated += 1;
            if (typeof detail.totalProceedsUSD === 'number') {
                devBalanceStats.totalProceedsUSD = detail.totalProceedsUSD;
            }
            if (Array.isArray(detail.beneficiaryProgress)) {
                devBalanceStats.beneficiaryProgress = detail.beneficiaryProgress;
            }
            logDevBalanceTelemetry('bronze-liquidated');
            if (fundDialog.dataset.phase === 'decision') return;
            notify('sale', detail.progressMessage);
            if (fundDialog.dataset.phase === 'complete') return;
            if (Array.isArray(detail.fundedBeneficiaries) && detail.fundedBeneficiaries.length) {
                let queuedIndex = 0;
                notices.enqueue('beneficiaryFunded', detail.fundedBeneficiaries, {
                    delayMs: 1850,
                    onShow: () => {
                        if (queuedIndex > 0) playPickupChime();
                        queuedIndex += 1;
                    },
                });
            } else if (detail.milestones?.length) {
                notify('milestone', detail.milestones.join(' · '));
            }
            const percent = Number(venusFundPanel?.dataset.percent) || 0;
            const nextTier = detail.nextTier
                || venusFundPanel?.dataset.activeMilestone
                || venusFundPanel?.querySelector('[aria-current="step"] [data-stage-name]')?.textContent?.trim()
                || '';
            const meta = readMissionBeneficiaryMeta();
            behaviorCoach.onBronzeCollected({
                percent,
                nextTier,
                beneficiaryCount: meta.beneficiaryCount,
                soleBeneficiaryName: meta.soleBeneficiaryName,
            });
            syncMissionGuidance();
        });
        fundDialog.addEventListener('fund-visibility', () => {
            if (fundDialog.dataset.phase === 'complete' || fundDialog.open) {
                notices.clear();
                behaviorCoach.clear();
                missionGuidance.hide();
            } else {
                syncMissionGuidance();
            }
        });
        window.addEventListener('pagehide', () => {
            notices.clear();
            behaviorCoach.clear();
            missionGuidance.hide();
        });
        let auctionPanel;
        const groundSize = 240;
        const planeGeometry = new THREE.PlaneGeometry(groundSize, groundSize);
        const street = await createIgunStreet(renderer, GROUND_LEVEL, 16.0, { transparentSky: true, async: true, sliceBudgetMs: 4 });
        let streetBlackout = false;
        let extractionMotorcycle = null;
        let extractionMotorcycleLotId = null;
        const extractionRiderIds = ['sb2-2', 'sb2-3'];
        let extractionRiders = [];
        let extractionRecognition = null;
        let extractionRidersReady = false;
        let extractionRiderToken = 0;
        let extractionRiderEnsemble = null;
        let extractionMountChain = Promise.resolve();
        let extractionRetryLotId = null;
        let extractionRetryAt = 0;
        let extractionRetryCount = 0;
        let extractionBikePitch = 0;
        let extractionBikeSpeed = 0;
        const departingExtractions = [];
        const extractionFrustum = new THREE.Frustum();
        const extractionViewMatrix = new THREE.Matrix4();
        const extractionViewSphere = new THREE.Sphere(new THREE.Vector3(), street.scale * 1.6);
        extractionReadiness = createExtractionReadiness(street);
        function cancelExtractionMotorcycle() {
            if (extractionRecognition) {
                camera.position.copy(extractionRecognition.position);
                camera.quaternion.copy(extractionRecognition.quaternion);
                controls.target.copy(extractionRecognition.target);
                extractionRecognition = null;
            }
            extractionRiderToken++;
            extractionReadiness.clear();
            if (extractionMotorcycle) {
                for (const id of extractionRiderIds) extractionRiderEnsemble?.deactivateMember(id);
            }
            extractionRiders = [];
            extractionRidersReady = false;
            street.cancelExtractionMotorcycle();
            extractionMotorcycle?.dispose();
            extractionRiderEnsemble?.dispose();
            extractionRiderEnsemble = null;
            extractionMotorcycle = null;
            extractionMotorcycleLotId = null;
            extractionBikePitch = extractionBikeSpeed = 0;
        }
        function departExtractionMotorcycle() {
            extractionReadiness.clear();
            const vehicle = street.departExtractionMotorcycle();
            if (!vehicle || !extractionMotorcycle) return;
            const departing = {
                lotId: extractionMotorcycleLotId,
                vehicle, bike: extractionMotorcycle, riders: extractionRiders,
                ensemble: extractionRiderEnsemble, handover: movingHandover,
                pitch: extractionBikePitch, speed: extractionBikeSpeed,
            };
            const pending = highValueExtraction.snapshot();
            const target = Number(sceneEntry?.dataset?.fundingTarget) || 17145;
            if (pending.status === 'caught-awaiting-transfer' && devBalanceStats.totalProceedsUSD + pending.amount >= target) {
                extractionRecognition = { departure: departing, elapsed: 0, stage: 'follow',
                    position: camera.position.clone(), quaternion: camera.quaternion.clone(), target: controls.target.clone() };
            }
            movingHandover?.bindDeparture(
                () => departing.riders[1] && {
                    root: departing.riders[1].root,
                    position: departing.bike.root.localToWorld(new THREE.Vector3(0,
                        departing.bike.seats[1].seat[1] + .48, departing.bike.seats[1].seat[2])),
                },
                () => ({ root: departing.bike.root, vehicle }),
            );
            departingExtractions.push(departing);
            extractionMotorcycle = null;
            extractionRiders = [];
            extractionRidersReady = false;
            extractionRiderEnsemble = null;
            movingHandover = null;
            extractionMotorcycleLotId = null;
            extractionBikePitch = extractionBikeSpeed = 0;
        }
        window.addEventListener('venus-rb2-extraction-change', event => {
            if (event.detail?.status === 'reclaimed') {
                extractionRetryLotId = null;
                extractionRetryCount = 0;
                movingHandover?.reset();
                departExtractionMotorcycle();
            } else if (event.detail?.status === 'transferred') {
                extractionRetryLotId = null;
                extractionRetryCount = 0;
                departExtractionMotorcycle();
            } else if (event.detail?.status === 'idle') {
                extractionRetryLotId = null;
                extractionRetryCount = 0;
                movingHandover?.reset();
                cancelExtractionMotorcycle();
                for (const departure of departingExtractions.splice(0)) {
                    departure.handover?.reset();
                    street.removeDepartingExtractionMotorcycle(departure.vehicle);
                    departure.ensemble?.dispose();
                    departure.bike.dispose();
                }
            }
        });
        window.addEventListener('pagehide', () => {
            cancelExtractionMotorcycle();
            for (const departure of departingExtractions.splice(0)) {
                departure.handover?.reset();
                street.removeDepartingExtractionMotorcycle(departure.vehicle);
                departure.ensemble?.dispose();
                departure.bike.dispose();
            }
        }, { once: true });
        function extractionMountFailed() {
            extractionRetryCount++;
            extractionRetryAt = performance.now() + Math.min(30000, 5000 * extractionRetryCount);
            cancelExtractionMotorcycle();
        }
        async function mountExtractionRiders(bike, ensemble, token) {
            if (token !== extractionRiderToken || bike !== extractionMotorcycle) return;
            const pose = street.extractionMotorcyclePose();
            if (!pose) return;
            let members;
            try {
                members = await Promise.all(extractionRiderIds.map(id => ensemble.activateMember(id, {
                    form: 'B', animation: 'idle', position: pose, yaw: pose.yaw,
                }).then(member => {
                    if (member) member.root.visible = false;
                    return member;
                })));
            } catch {
                if (token === extractionRiderToken && bike === extractionMotorcycle) extractionMountFailed();
                return;
            }
            if (token !== extractionRiderToken || bike !== extractionMotorcycle) {
                for (const id of extractionRiderIds) ensemble.deactivateMember(id);
                return;
            }
            const currentPose = street.extractionMotorcyclePose();
            if (!currentPose) { extractionMountFailed(); return; }
            bike.move(currentPose.x, currentPose.y, currentPose.z, currentPose.yaw, currentPose.travel, currentPose.bank);
            for (const member of members) {
                member?.setPosition(currentPose.x, currentPose.y, currentPose.z);
                member?.setRotationY(currentPose.yaw, currentPose.bank);
            }
            const fits = [bike.seats[0], {
                ...bike.seats[1], lean: .14,
                grip: [.23, bike.seats[1].seat[1] + .17, bike.seats[1].seat[2] - .08],
            }];
            if (members.some((member, index) => !member?.setMotorcyclePose?.(poseMotorcycleRider, fits[index], bike.unit))) {
                extractionMountFailed();
                return;
            }
            extractionRiders = members;
            extractionRidersReady = true;
            for (const member of members) member.root.visible = true;
            bike.root.visible = true;
        }
        function updateExtractionMotorcycleTarget() {
            const carried = highValueExtraction.snapshot();
            const venus = idiaPlayer?.visibleModel?.position;
            if (!['awaiting-special-extraction', 'airborne', 'dropped', 'caught-awaiting-transfer'].includes(carried.status) || !venus || gameOver) return;
            if (extractionRetryLotId !== carried.id) {
                extractionRetryLotId = carried.id;
                extractionRetryCount = 0;
                extractionRetryAt = 0;
            }
            if (carried.status !== 'caught-awaiting-transfer' && extractionMotorcycleLotId !== carried.id) {
                if (performance.now() < extractionRetryAt) return;
                cancelExtractionMotorcycle();
                if (street.dispatchExtractionMotorcycle(venus)) {
                    try {
                        extractionMotorcycle = createBriefingMotorcycle(THREE, 2, street.scale);
                        extractionMotorcycle.setRunning(true);
                        rotatingWorld.add(extractionMotorcycle.root);
                        extractionRiderEnsemble = createSb2Ensemble({
                            THREE, world: rotatingWorld, assetStore: sharedCharacterAssets,
                            silverEnvMap, colorRegistry: sb2ColorPresets,
                            lightAt: pos => street.lightAt?.(pos) ?? null,
                            camera,
                            isPointVisible: (from, point) => street.inspectionViewClear ? street.inspectionViewClear(from, point) : true,
                            glintsEnabled: () => settings.visuals && !settings.reduced,
                            reducedMotion: () => settings.reduced,
                        });
                        memberEnsembles.add(extractionRiderEnsemble);
                    } catch (error) {
                        console.error('Extraction motorcycle setup failed', error);
                        extractionMountFailed();
                        return;
                    }
                    extractionMotorcycleLotId = carried.id;
                    const bike = extractionMotorcycle;
                    const ensemble = extractionRiderEnsemble;
                    const token = ++extractionRiderToken;
                    extractionMountChain = extractionMountChain.catch(() => {}).then(() => mountExtractionRiders(bike, ensemble, token)).catch(error => {
                        console.error('Extraction riders failed to mount', error);
                        if (token === extractionRiderToken && bike === extractionMotorcycle) extractionMountFailed();
                    });
                }
            }
            if (extractionMotorcycle) street.setExtractionMotorcycleTarget(movingHandover?.recoveryTarget ?? venus, Boolean(idiaPlayer.ride) && !movingHandover?.recovering, Boolean(movingHandover?.recovering));
        }
        function syncExtractionMotorcyclePose(delta = 0) {
            const pose = street.extractionMotorcyclePose();
            if (!pose) {
                if (extractionMotorcycle) cancelExtractionMotorcycle();
            } else if (extractionMotorcycle) {
                const dynamics = { pitch: extractionBikePitch, speed: extractionBikeSpeed };
                moveExtractionRig(extractionMotorcycle, extractionRiders, pose, delta, dynamics);
                extractionBikePitch = dynamics.pitch;
                extractionBikeSpeed = dynamics.speed;
                if (extractionRidersReady) extractionRiderEnsemble?.update?.(delta);
            }
            camera.updateMatrixWorld();
            extractionFrustum.setFromProjectionMatrix(
                extractionViewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
            for (let i = departingExtractions.length - 1; i >= 0; i--) {
                const departure = departingExtractions[i];
                const departurePose = street.extractionMotorcyclePose(departure.vehicle);
                if (!departurePose) continue;
                moveExtractionRig(departure.bike, departure.riders, departurePose, delta, departure);
                departure.ensemble?.update?.(delta);
                extractionViewSphere.center.set(departurePose.x, departurePose.y + street.scale * .75, departurePose.z);
                const recognizedDeparture = extractionRecognition?.departure === departure;
                if (!departurePose.exitReached || (recognizedDeparture && extractionRecognition.stage === 'follow') ||
                    (!recognizedDeparture && extractionFrustum.intersectsSphere(extractionViewSphere))) continue;
                if (recognizedDeparture) extractionRecognition.stage = 'confirm';
                if (departure.handover?.phase === 'secured' && sceneRoot.rb2Extraction.completeSpecialTransfer()) {
                    departure.handover.markTransferred();
                    interactionPrompts.hide(); notify('extractionSuccessful'); tacticalMap?.refreshSnapshot?.();
                }
                departure.handover?.reset();
                street.removeDepartingExtractionMotorcycle(departure.vehicle);
                departure.ensemble?.dispose();
                departure.bike.dispose();
                departingExtractions.splice(i, 1);
                window.dispatchEvent(new CustomEvent('venus-rb2-extraction-departed', {
                    detail: { id: departure.lotId, transferred: highValueExtraction.snapshot().status === 'transferred' },
                }));
            }
        }
        function moveExtractionRig(bike, riders, pose, delta, dynamics) {
            const acceleration = delta > 0 ? (pose.speed - dynamics.speed) / Math.max(.016, delta) : 0;
            dynamics.speed = pose.speed;
            updateExtractionEngine(pose, acceleration);
            const targetPitch = THREE.MathUtils.clamp(-acceleration * .00035, -.035, .035);
            dynamics.pitch += (targetPitch - dynamics.pitch) * (1 - Math.exp(-5 * Math.max(0, delta)));
            const bump = Math.sin(pose.travel / (street.scale * .72)) * street.scale * .008 * Math.min(1, pose.speed / (street.scale * 5))
                + Math.sin(performance.now() * .075) * street.scale * .0012;
            bike.move(pose.x, pose.y, pose.z, pose.yaw, pose.travel, pose.bank, dynamics.pitch, bump);
            const venus = idiaPlayer.visibleModel?.position;
            const intensity = venus && !pose.departing ? THREE.MathUtils.clamp(1 - Math.hypot(pose.x - venus.x, pose.z - venus.z) / (street.scale * 12), 0, 1) : 0;
            for (const [index, rider] of riders.entries()) {
                if (index === 1 && (dynamics.handover ?? movingHandover)?.recovering) continue;
                rider.setPosition(pose.x, pose.y + bump, pose.z);
                rider.setRotationY(pose.yaw, pose.bank);
                rider.root.rotation.x = dynamics.pitch;
                const handover = dynamics.handover ?? movingHandover;
                const target = index === 1 ? handover?.trackingTarget ?? venus : handover?.recoveryTarget ?? venus;
                if (target) rider.stuntOnMotorcycle?.(delta, target, index === 1, intensity, acceleration, pose.departing);
            }
        }
        const rb2Proximity = createRB2Proximity(document.getElementById('rb2-proximity'), street);
        window.addEventListener('pagehide', () => rb2Proximity.dispose(), { once: true });
        await yieldToFrame();
        const collectionCargo = new THREE.Group();
        const cargoBallRadius = street.scale * 0.23;
        let bronzeHead;
        const francCargo = new Map();
        scene.add(collectionCargo);

        const noteHost = 'https://pub-6ac46bb2758e4dd9acb46b3adf799d66.r2.dev';
        const noteLoader = new THREE.TextureLoader();
        // Stripes follow the thickness of the stack, across the edge of each note.
        const paperTextureCanvas = document.createElement('canvas');
        paperTextureCanvas.width = paperTextureCanvas.height = 128;
        const paperTextureContext = paperTextureCanvas.getContext('2d');
        paperTextureContext.fillStyle = '#18784b';
        paperTextureContext.fillRect(0, 0, 128, 128);
        for (let x = 1; x < 128; x += 4) {
            paperTextureContext.fillStyle = x % 3 === 0 ? '#328762' : '#105c3a';
            paperTextureContext.fillRect(x + Math.round(Math.sin(x * 1.7)), 0, x % 3 === 0 ? 2 : 1, 128);
        }
        const paperTexture = new THREE.CanvasTexture(paperTextureCanvas);
        paperTexture.colorSpace = THREE.SRGBColorSpace;
        const topPaperTexture = paperTexture.clone();
        topPaperTexture.center.set(0.5, 0.5);
        topPaperTexture.rotation = Math.PI / 2;
        const paperEdge = new THREE.MeshStandardMaterial({ map: paperTexture, roughness: 0.9 });
        const paperTop = new THREE.MeshStandardMaterial({ map: topPaperTexture, roughness: 0.9 });
        const noteTint = 0xdeffe2;
        const noteFace = new THREE.MeshStandardMaterial({ color: 0xd8c9a2, roughness: 0.85 });
        noteLoader.load(noteHost + '/francs-front.png', texture => {
            texture.colorSpace = THREE.SRGBColorSpace;
            noteFace.color.set(noteTint);
            noteFace.map = texture;
            noteFace.emissive.set(noteTint);
            noteFace.emissiveMap = texture;
            noteFace.emissiveIntensity = 0.24;
            noteFace.needsUpdate = true;
        }, undefined, () => console.warn('Could not load the franc note artwork'));
        const cashBundleScale = 0.85;
        const bundleWidth = street.scale * 0.645;
        const bundleDepth = street.scale * 0.19;
        const bundleHeight = street.scale * 0.43;
        function paperBundleGeometry(width, height, depth) {
            const geometry = new THREE.BoxGeometry(width, height, depth, 8, 6, 6);
            const vertices = geometry.attributes.position;
            for (let i = 0; i < vertices.count; i++) {
                const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
                const vertical = Math.min(1, Math.abs(y) * 2 / bundleHeight);
                const throughNotes = Math.min(1, Math.abs(z) * 2 / bundleDepth);
                // Slightly rounded shoulders and uneven paper edges, with flat support faces.
                const taper = 1 - 0.025 * vertical ** 3 - 0.014 * throughNotes ** 3;
                const uneven = 0.003 * Math.sin(z / bundleDepth * 31 + y / bundleHeight * 3);
                vertices.setXYZ(i, x * (taper + uneven), y, z * (1 - 0.025 * vertical ** 3));
            }
            geometry.computeVertexNormals();
            return geometry;
        }
        const bundleGeometry = paperBundleGeometry(bundleWidth, bundleHeight, bundleDepth);
        const bandGeometry = paperBundleGeometry(bundleWidth * 0.12, bundleHeight * 1.015, bundleDepth * 1.015);
        const bandMaterial = new THREE.MeshStandardMaterial({
            color: 0x00884b, roughness: 1, transparent: true, opacity: 0.5, depthWrite: false,
        });
        const bundleMaterials = [paperEdge, paperEdge, paperTop, paperTop, noteFace, noteFace];
        const cashRoofLayers = 6;
        const busRoofRows = [0, -1, 1, -2, 2, -3, 3, -4, 4];
        const kekeRoofRows = [0, -1, 1, -2, 2];
        let pendingBundles = 0;

        function francBundleCount(amountUSD) {
            if (!Number.isFinite(amountUSD) || amountUSD <= 0) return 0;
            const dollarsPerBundle = amountUSD <= 100 ? 10
                : amountUSD <= 1_000 ? 100
                : amountUSD <= 10_000 ? 1_000
                : amountUSD <= 100_000 ? 10_000
                : 100_000;
            return Math.max(1, Math.floor(amountUSD / dollarsPerBundle));
        }

        function addFrancBundles(amountUSD) {
            pendingBundles += francBundleCount(amountUSD);
            loadWaitingCash();
        }

        function loadWaitingCash() {
            if (!street.cashCarrier()) street.handOffCashVehicle();
            while (pendingBundles > 0) {
                const vehicle = street.cashCarrier();
                if (!vehicle) return;
                let cargo = francCargo.get(vehicle);
                if (!cargo) {
                    cargo = new THREE.Group();
                    francCargo.set(vehicle, cargo);
                    scene.add(cargo);
                }
                const index = cargo.children.length;
                const bundle = new THREE.Mesh(bundleGeometry, bundleMaterials);
                bundle.add(new THREE.Mesh(bandGeometry, bandMaterial));
                const isBus = vehicle.type === 'bus';
                const rows = isBus ? busRoofRows : kekeRoofRows;
                const bundlesPerLayer = rows.length * 2;
                // Fill both sides of the roof from the center out before stacking above.
                const slot = index % bundlesPerLayer;
                const side = slot % 2 === 0 ? -1 : 1;
                const row = rows[Math.floor(slot / 2)];
                const roofCenter = isBus ? 0 : -0.18 * street.scale;
                cargo.add(bundle);
                bundle.scale.x = bundle.scale.z = cashBundleScale;
                // Seat the rounded paper shoulders just inside the neighboring bundle.
                bundle.position.x = side * bundleWidth * cashBundleScale * 0.475;
                bundle.position.z = roofCenter + row * bundleDepth * cashBundleScale * 0.975;

                let base = 0;
                for (let i = slot; i <= index; i += bundlesPerLayer) {
                    const note = cargo.children[i];
                    const load = (index - i) / bundlesPerLayer;
                    note.scale.y = cashBundleScale * (1 - 0.12 * load / (load + 3));
                    const height = bundleHeight * note.scale.y;
                    note.position.y = base + height / 2;
                    base += height;
                }
                pendingBundles--;
                if (cargo.children.length === bundlesPerLayer * cashRoofLayers) {
                    street.sendCashVehicleToClinic();
                    street.handOffCashVehicle();
                }
            }
        }

        function roofCargoHeight(vehicle, u, w) {
            const scale = street.scale;
            const x = u * scale, z = -w * scale;
            if (street.carriesGoldenBalls(vehicle) && collectionCargo.children.length) {
                const radius = cargoBallRadius + scale * 0.08;
                return x * x + z * z <= radius * radius
                    ? 2 * cargoBallRadius * collectionCargo.children.length / scale
                    : 0;
            }
            const cash = francCargo.get(vehicle);
            if (!cash) return 0;
            const halfWidth = bundleWidth * cashBundleScale / 2 + scale * 0.06;
            const halfDepth = bundleDepth * cashBundleScale / 2 + scale * 0.06;
            let surface = 0;
            for (const note of cash.children) {
                if (Math.abs(x - note.position.x) > halfWidth || Math.abs(z - note.position.z) > halfDepth) continue;
                surface = Math.max(surface, note.position.y + bundleHeight * note.scale.y / 2);
            }
            return surface / scale;
        }

        function addBallToCollectionVehicle() {
            const index = collectionCargo.children.length;
            const head = bronzeHead.clone();
            head.scale.setScalar(2 * cargoBallRadius / bronzeHead.height);
            head.position.set(0, cargoBallRadius * (2 * index + 1), 0);
            collectionCargo.add(head);
        }

        // Receive cast shadows on the street's procedural ground.
        const shadowPlane = new THREE.Mesh(
            planeGeometry,
            new THREE.ShadowMaterial({
                color: 0x000000,
                opacity: 0.54,
                transparent: true,
                depthWrite: false,
                polygonOffset: true,
                polygonOffsetFactor: -2,
                polygonOffsetUnits: -2,
            })
        );
        shadowPlane.rotation.x = -Math.PI / 2;
        shadowPlane.position.y = GROUND_LEVEL + 0.04;
        shadowPlane.receiveShadow = true;
        shadowPlane.renderOrder = 1;
        rotatingWorld.add(shadowPlane);
        const perchShadow = createPerchShadow({
            THREE, world: rotatingWorld, material: shadowPlane.material,
            scale: street.scale, entranceZ: street.entranceZ, groundLevel: GROUND_LEVEL,
        });

        // Lightweight grounded foot contact shadows for Venus and visible Cupids
        // (1 shared 64x64 radial texture + plane geometry, anchors feet on street, verandas, and vehicle roofs).
        const contactShadowGroup = new THREE.Group();
        contactShadowGroup.renderOrder = 2;
        rotatingWorld.add(contactShadowGroup);
        const starField = createStarField({ THREE, scene });
        const vanityMirror = createVanityMirror({
            THREE, renderer, scene, street, hidden: [shadowPlane, perchShadow.mesh, contactShadowGroup, starField.points],
        });
        const contactShadowTexture = (() => {
            const c = document.createElement('canvas');
            c.width = c.height = 64;
            const g = c.getContext('2d');
            const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
            grad.addColorStop(0, 'rgba(0,0,0,0.72)');
            grad.addColorStop(0.45, 'rgba(0,0,0,0.36)');
            grad.addColorStop(0.78, 'rgba(0,0,0,0.10)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = grad;
            g.fillRect(0, 0, 64, 64);
            return new THREE.CanvasTexture(c);
        })();
        const contactShadowGeo = new THREE.PlaneGeometry(1, 1);
        contactShadowGeo.rotateX(-Math.PI / 2);
        const createContactDisc = () => {
            const mat = new THREE.MeshBasicMaterial({
                map: contactShadowTexture,
                transparent: true,
                opacity: 0.55,
                depthWrite: false,
                polygonOffset: true,
                polygonOffsetFactor: -2,
                polygonOffsetUnits: -2,
            });
            const disc = new THREE.Mesh(contactShadowGeo, mat);
            disc.visible = false;
            contactShadowGroup.add(disc);
            return disc;
        };
        const venusContactShadow = createContactDisc();
        const guardContactShadows = new Map();
        // Every group of society members in the scene: the cast, and the pair on each extraction bike.
        const memberEnsembles = new Set(), memberContactShadows = [];
        const updateCharacterContactShadows = (venusPos, lightOpacity) => {
            const enabled = Boolean(settings.shadows);
            contactShadowGroup.visible = enabled;
            if (!enabled) return;
            // With a real shadow on screen, the smudge only needs to plant her feet.
            const baseStrength = (keyLight.castShadow ? 0.6 : 1) * THREE.MathUtils.clamp(0.42 + lightOpacity * 0.55, 0.36, 0.82);
            if (venusPos && idiaPlayer?.visibleModel?.visible) {
                const groundY = GROUND_LEVEL + street.elevation(venusPos);
                const trafficH = venusPos.y > groundY + 6 ? street.cinematicTrafficHeight(venusPos, 0.45) : 0;
                const roofY = trafficH > 0 ? GROUND_LEVEL + trafficH : groundY;
                const playerSupportY = Number.isFinite(idiaPlayer.supportElevation) ? idiaPlayer.supportElevation : groundY;
                const candidateY = Math.max(groundY, roofY <= venusPos.y + 1.5 ? roofY : groundY, playerSupportY <= venusPos.y + 1.5 ? playerSupportY : groundY);
                const supportY = candidateY;
                const lift = Math.max(0, venusPos.y - supportY);
                const footScale = (idiaPlayer.variant === 'Q' ? 8.2 : 6.4) * (1 + Math.min(lift, 16) * 0.035);
                const fade = Math.exp(-lift * 0.11);
                venusContactShadow.visible = fade > 0.04;
                venusContactShadow.position.set(venusPos.x, supportY + 0.08, venusPos.z);
                venusContactShadow.scale.set(footScale, 1, footScale * (idiaPlayer.variant === 'Q' ? 1.25 : 1));
                venusContactShadow.material.opacity = baseStrength * fade;
            } else {
                venusContactShadow.visible = false;
            }
            for (const guard of guards) {
                let disc = guardContactShadows.get(guard);
                if (!disc) {
                    disc = createContactDisc();
                    guardContactShadows.set(guard, disc);
                }
                const model = guard.model;
                if (!model?.visible || guard.ridingMotorcycle) {
                    disc.visible = false;
                    continue;
                }
                const pos = model.position;
                const groundY = GROUND_LEVEL + street.elevation(pos);
                const lift = Math.max(0, guard.encircleHop || 0);
                const fade = Math.exp(-lift * 0.15);
                const size = 5.4 * (1 + lift * 0.04);
                disc.visible = fade > 0.04;
                disc.position.set(pos.x, groundY + 0.07, pos.z);
                disc.scale.set(size, 1, size);
                disc.material.opacity = baseStrength * 0.85 * fade;
            }
            let used = 0;
            for (const ensemble of memberEnsembles) {
                if (!ensemble.hasActiveMembers) continue;
                for (const member of ensemble.getAllNpcMembers()) {
                    if (!member.active || !member.root.visible || member.riding) continue;
                    const pos = member.root.position, groundY = GROUND_LEVEL + street.elevation(pos);
                    const fade = Math.exp(-Math.max(0, pos.y - groundY) * 0.11);
                    if (fade <= 0.04) continue;
                    const disc = memberContactShadows[used] ??= createContactDisc();
                    used++;
                    disc.visible = true;
                    disc.position.set(pos.x, groundY + 0.07, pos.z);
                    disc.scale.set(6.4, 1, 6.4);
                    disc.material.opacity = baseStrength * fade;
                }
            }
            for (let i = used; i < memberContactShadows.length; i++) memberContactShadows[i].visible = false;
        };

        // Controls
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.enableZoom = true;
        controls.minDistance = 5;
        controls.maxDistance = 80;
        controls.maxPolarAngle = Math.PI / 2;
        controls.target.set(0, 4, 0);
        
        controls.autoRotate = false;
        let cameraFocusTransition = null;

        const cupidFocusRotation = new THREE.Quaternion();

        function frameCupid({ guard, toCamera, toTarget, rosterPortrait }) {
            const { model, focusTarget, portraitTarget, focusDistance } = guard;
            model.localToWorld(toTarget.copy(rosterPortrait ? portraitTarget : focusTarget));

            model.getWorldQuaternion(cupidFocusRotation);
            toCamera.set(rosterPortrait ? 0.60 : 0.48, 0, 1).applyQuaternion(cupidFocusRotation)
                .setY(0).normalize().setY(rosterPortrait ? 0.08 : 0.24)
                .setLength(focusDistance * (rosterPortrait ? 1.65 : 1.3)).add(toTarget);
        }

        function focusOnGuard(guard, rosterPortrait = false) {
            if (!guard?.model?.visible || !guard.focusTarget ||
                (!rosterPortrait && idiaPlayer?.entranceCameraActive)) return;

            controls.autoRotate = false;
            const transition = {
                guard,
                rosterPortrait,
                fromCamera: camera.position.clone(),
                toCamera: new THREE.Vector3(),
                fromTarget: controls.target.clone(),
                toTarget: new THREE.Vector3(),
                elapsed: 0,
                duration: 1.25,
            };
            frameCupid(transition);
            if (manuallyPaused) {
                camera.position.copy(transition.toCamera);
                controls.target.copy(transition.toTarget);
                controls.update();
                cameraFocusTransition = null;
                return;
            }
            cameraFocusTransition = transition;
        }

        function transitionCameraToEyeLevel() {
            const target = controls.target.clone();
            const distance = camera.position.distanceTo(target);
            const viewOffset = camera.position.clone().sub(target);
            viewOffset.y = 0;
            if (viewOffset.lengthSq() < 0.001) viewOffset.set(0, 0, 1);
            viewOffset.setLength(distance);

            cameraFocusTransition = {
                fromCamera: camera.position.clone(),
                toCamera: target.clone().add(viewOffset),
                fromTarget: target,
                toTarget: target.clone(),
                elapsed: 0,
                duration: 2.2,
            };
        }

        const venusGoals = document.getElementById('venus-goals');
        let goalActive = false;
        let goalTimer = null;
        function syncMissionGuidance() {
            const clinicReady = Boolean(typeof bblCinematic !== 'undefined' && bblCinematic?.awaitingEntrance);
            const activeGameplay = Boolean(
                !tutorial.suspended &&
                !exploring &&
                episodeStartedAt !== null &&
                !gameOver &&
                !introCinematic?.active &&
                !(typeof bblCinematic !== 'undefined' && bblCinematic?.active) &&
                sceneEntry.getAttribute('aria-hidden') !== 'true' &&
                fundDialog?.dataset.phase !== 'decision' &&
                fundDialog?.dataset.phase !== 'complete' &&
                !fundDialog?.open &&
                !gameOverDialog?.open
            );
            const hidden = Boolean(
                (!activeGameplay && !clinicReady) ||
                introCinematic?.active ||
                (typeof bblCinematic !== 'undefined' && bblCinematic?.active && !clinicReady) ||
                gameOver ||
                fundDialog?.open ||
                gameOverDialog?.open
            );
            const meta = readMissionBeneficiaryMeta();
            missionGuidance.update({
                active: activeGameplay || clinicReady,
                hidden,
                clinicReady,
                encircled: Boolean(typeof encirclement !== 'undefined' && encirclement?.isActive?.()),
                announcing: Boolean(auctionPanel?.dataset.announcing) && auctionPanel.dataset.radioReplay !== 'true',
                radioPlaying: auctionPanel?.dataset.radioPlaying === 'true',
                blackout: sceneRoot.getAttribute('data-nepa-outage') === 'true',
                collectedCount: Number(venusFundPanel?.dataset.lots) || 0,
                fundPercent: Number(venusFundPanel?.dataset.percent) || 0,
                beneficiaryCount: meta.beneficiaryCount,
                soleBeneficiaryName: meta.soleBeneficiaryName,
            });
        }
        function showGoal() {
            if (tutorial.suspended || exploring) return;
            goalActive = true;
            window.clearTimeout(goalTimer);
            goalTimer = window.setTimeout(() => { goalActive = false; }, 3500);
            syncMissionGuidance();
        }
        let identifiedHintShown = false;
        let entranceState = 'idle';

        const fullOrangeCupidCount = chooseOrangeCupidCount();
        const cupidColor = chooseCupidColor();
        let numGuards = null;
        const idiaRosterItem = document.getElementById('idia-roster-item');
        const rosterItems = [];
        document.querySelectorAll('.roster-item:not(#idia-roster-item)').forEach((item, position) => {
            rosterItems[position + 1] = item;
        });
        function updateCupidRoster() {
            if (idiaRosterItem) {
                const idiaVisible = Boolean(idiaPlayer?.visibleModel) && !idiaPlayer?.presenting;
                idiaRosterItem.disabled = !idiaVisible;
                idiaRosterItem.dataset.visible = String(idiaVisible);
            }
            rosterItems.forEach((item, index) => {
                const guard = guardsById[index];
                const visible = Boolean(guard?.model?.visible);
                const status = guard?.performanceRetired ? 'retired' : visible ? 'visible' : guard ? 'offscreen' : 'absent';
                if (item.dataset.presence === status) return;
                item.dataset.presence = status;
                item.dataset.visible = String(visible);
                item.disabled = !guard || guard.performanceRetired === true;
                item.setAttribute('aria-label', `CUPID-${ROMAN_NUMERALS[index]}: ${status === 'retired' ? 'left the scene' : visible ? 'visible in this scene' : guard ? 'not visible in this scene' : 'not in the current cast'}`);
            });
        }
        const WALK_SPEED = 10.2;
        const TURN_SPEED = 2.6;
        const ARRIVAL_DISTANCE = 2.2;
        const ENTRY_RADIUS = 92;
        const PATROL_PHASE = Math.random() * Math.PI * 2;
        const orangeFormation = {
            kind: 'wander',
            nextStartAt: 18 + Math.random() * 72,
            endsAt: 0,
            elapsed: 0,
            centerX: 0,
            centerZ: 0,
            directionX: 1,
            directionZ: 0,
            phase: 0,
            progress: 0,
        }; 
        let previousVenusFormationPosition = null;

        let hudShown = false;

        function applyDimensionalShadow(element) {
            element.style.textShadow = characterShadow(Math.random() * Math.PI * 2);
        }

        function finishCupidEntrance() {
            // Warm the existing cache before ID cards are used.
            CUPID_HEADSHOTS.forEach(source => {
                getCupidHeadshot(source).decode().catch(() => {});
            });
            cupidEntranceSettling = true;
            if (!idiaPlayer?.active && !idiaPlayer?.loading) transitionCameraToEyeLevel();
            sceneTimeout(() => {
                cupidEntranceComplete = true;
                cupidEntranceSettling = false;
            }, 2_300);
        }

        function createSurrealHaloTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 512; 
            canvas.height = 512;
            const ctx = canvas.getContext('2d');

            const cx = 256, cy = 256;
            const maxRadius = 256;

            const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxRadius);
            grad.addColorStop(0.0, 'rgba(255, 150, 0, 0.0)');   
            grad.addColorStop(0.4, 'rgba(255, 150, 0, 0.1)');   
            grad.addColorStop(0.65, 'rgba(255, 230, 80, 1.0)'); 
            grad.addColorStop(0.8, 'rgba(255, 100, 0, 0.8)');   
            grad.addColorStop(1.0, 'rgba(255, 50, 0, 0.0)');    

            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 512, 512);

            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
        }
        
        const surrealHaloTexture = createSurrealHaloTexture();
        
        // Audio API SFX
        let audioCtx = null;
        let masterGainNode = null;
        let extractionEngine = null;
        function updateExtractionEngine(pose, acceleration) {
            if (!audioCtx || !masterGainNode || !settings.streetSound || document.hidden || isPaused || isInfoModalOpen()) return;
            if (!extractionEngine) {
                const motor = audioCtx.createOscillator(), exhaust = audioCtx.createOscillator();
                const filter = audioCtx.createBiquadFilter(), gain = audioCtx.createGain();
                motor.type = 'sawtooth'; exhaust.type = 'triangle'; filter.type = 'lowpass';
                gain.gain.value = 0;
                motor.connect(filter); exhaust.connect(filter); filter.connect(gain); gain.connect(masterGainNode);
                motor.start(); exhaust.start();
                extractionEngine = { motor, exhaust, filter, gain, output: masterGainNode };
            }
            const engine = extractionEngine;
            if (engine.output !== masterGainNode) { engine.gain.disconnect(); engine.gain.connect(masterGainNode); engine.output = masterGainNode; }
            const now = audioCtx.currentTime;
            const rpm = 48 + Math.min(130, pose.speed / street.scale * 15) + Math.max(0, Math.min(35, acceleration * .08));
            const distance = idiaPlayer.visibleModel ? Math.hypot(pose.x - idiaPlayer.visibleModel.position.x, pose.z - idiaPlayer.visibleModel.position.z) / street.scale : 100;
            engine.motor.frequency.setTargetAtTime(rpm, now, .07);
            engine.exhaust.frequency.setTargetAtTime(rpm * .51, now, .08);
            engine.filter.frequency.setTargetAtTime(260 + rpm * 6, now, .08);
            engine.gain.gain.cancelScheduledValues(now);
            engine.gain.gain.setTargetAtTime(.065 / (1 + distance * distance * .014), now, .025);
            // A short watchdog fade silences the engine when gameplay stops updating.
            engine.gain.gain.setTargetAtTime(0, now + .12, .05);
        }
        window.addEventListener('pagehide', () => {
            if (!extractionEngine) return;
            extractionEngine.motor.stop(); extractionEngine.exhaust.stop();
            extractionEngine.gain.disconnect(); extractionEngine = null;
        }, { once: true });
        let globalVolume = 1.0;
        let performanceNoticeTimeout = null;
        const activeSceneAudioNodes = new Set();
        function trackSceneAudioNode(node) {
            activeSceneAudioNodes.add(node);
            node.addEventListener?.('ended', () => activeSceneAudioNodes.delete(node), { once: true });
            return node;
        }
        function stopSceneAudioNodes() {
            if (extractionEngine) {
                extractionEngine.motor.stop(); extractionEngine.exhaust.stop();
                extractionEngine.motor.disconnect(); extractionEngine.exhaust.disconnect();
                extractionEngine.filter.disconnect(); extractionEngine.gain.disconnect();
                extractionEngine = null;
            }
            stopStreetAudio();
            cupidRingAudio?.stop(true);
            for (const node of activeSceneAudioNodes) {
                try { node.stop(); } catch {}
                node.disconnect();
            }
            activeSceneAudioNodes.clear();
            storyRadio?.shutdown();
            // Disconnect delay/reverb tails too; destination effects get a fresh output gain.
            if (masterGainNode && audioCtx) {
                masterGainNode.disconnect();
                masterGainNode = audioCtx.createGain();
                masterGainNode.gain.value = performanceNoticeTimeout === null ? globalVolume : 0;
                masterGainNode.connect(audioCtx.destination);
            }
        }
        function applyEffectsVolume() {
            globalVolume = volume(settings, 'effects');
            if (masterGainNode) masterGainNode.gain.value = performanceNoticeTimeout === null ? globalVolume : 0;
        }

        let playPowerAudio;
        const storyRadio = createStoryRadio(() => ({ context: audioCtx, output: masterGainNode, oldRadio: settings.oldRadio }));
        let permanentClinicDoor = null;
        const restitutionPaSpeakers = (street.mapGeometry?.restitutionFm?.speakers ?? []).map(sp => ({
            id: sp.id,
            x: sp.x * street.scale,
            y: GROUND_LEVEL + sp.y * street.scale,
            z: (street.entranceZ - sp.z) * street.scale,
            dir: {
                x: sp.aim[0],
                y: sp.aim[1],
                z: -sp.aim[2],
            },
        }));
        const _paListenerPos = { x: 0, y: 0, z: 0 };
        const _paForwardVec = new THREE.Vector3();
        const _paListenerForward = { x: 0, y: 0, z: -1 };
        let restitutionPaActive = false;
        function restitutionPaAudible() {
            return sceneEntry.isConnected &&
                !homeWorld?.inside &&
                sceneEntry.getAttribute('aria-hidden') !== 'true' &&
                !gameOver &&
                !isPaused &&
                !document.hidden &&
                !isInfoModalOpen() &&
                !introCinematic?.active &&
                !bblCinematic?.active &&
                !sb2DevPreview?.active;
        }
        function syncRestitutionPaAudio(forceInactive = false) {
            if (!restitutionPaSpeakers.length) return;
            const venusPos = idiaPlayer?.visibleModel?.position ?? null;
            if (venusPos) {
                _paListenerPos.x = venusPos.x;
                _paListenerPos.y = venusPos.y + 1.55 * street.scale;
                _paListenerPos.z = venusPos.z;
            } else {
                _paListenerPos.x = camera.position.x;
                _paListenerPos.y = camera.position.y;
                _paListenerPos.z = camera.position.z;
            }
            camera.getWorldDirection(_paForwardVec);
            _paListenerForward.x = _paForwardVec.x;
            _paListenerForward.y = 0;
            _paListenerForward.z = _paForwardVec.z;
            if (Math.hypot(_paListenerForward.x, _paListenerForward.z) < 1e-4) {
                _paListenerForward.x = 0;
                _paListenerForward.z = -1;
            }
            const staticOn = restitutionPaActive = !forceInactive && restitutionPaAudible();
            publishRestitutionPaPose({
                active: staticOn && !streetBlackout,
                staticOn,
                blackout: streetBlackout,
                scale: street.scale,
                listenerPos: _paListenerPos,
                listenerForward: _paListenerForward,
                speakers: restitutionPaSpeakers,
            });
        }
        // The characters' own lights follow whatever supply reaches Venus, and catch the transformer's flash.
        const poweredLights = [keyLight, ambientLight, hemiLight].map(light => ({ light, full: light.intensity }));
        const powerSounds = createPowerSounds(node => trackSceneAudioNode(node));
        const clinicDoorway = street.cinematicClinic?.()?.threshold;
        let clinicPowered = null;
        function followStreetPower() {
            const { level, flash } = street.powerAt(idiaPlayer?.visibleModel?.position ?? camera.position);
            for (const { light, full } of poweredLights) {
                const gain = level + (light === hemiLight ? flash * 3 : light === ambientLight ? flash : 0);
                light.visible = gain > 0.01;
                light.intensity = full * gain;
            }
            if (permanentClinicDoor?.setPower && clinicDoorway) {
                const powered = street.powerAt(clinicDoorway).level > 0.3;
                if (powered !== clinicPowered) permanentClinicDoor.setPower(clinicPowered = powered);
            }
            noticePower();
            const heard = street.takePowerSounds();
            if (!settings.streetSound || !globalVolume || isPaused || document.hidden || audioCtx?.state !== 'running' || !masterGainNode) return;
            for (const sound of heard) powerSounds.play(audioCtx, masterGainNode, sound);
        }
        // Venus's glance: where to look, and until when.
        let venusNotice = null, venusPowered = true;
        function reactToBlast() {
            const place = settings.reduced ? null : street.powerBlast();
            if (!place) return;
            for (const guard of guards) {
                if (!guard.reaction || !guard.model.visible || !guard.hasLanded) continue;
                const p = guard.model.position, away = Math.hypot(p.x - place.x, p.z - place.z) / street.scale;
                if (away < 60) guard.reaction.bang(place, away, guard.busyWithVenus);
            }
            const p = idiaPlayer?.visibleModel?.position;
            if (p && Math.hypot(p.x - place.x, p.z - place.z) < 45 * street.scale) venusNotice = { ...place, kind: 'blast', until: sceneTime + 1.9 };
        }
        // Everyone looks up at the lamp when the light gets back to where they stand.
        function noticePower() {
            for (const guard of guards) {
                if (!guard.reaction || !guard.model.visible || !guard.hasLanded) continue;
                const powered = streetBlackout ? false : guard.powered === false ? street.powerAt(guard.model.position).level > 0.5 : true;
                if (powered && guard.powered === false && !guard.busyWithVenus) {
                    const lamp = street.lampNear(guard.model.position);
                    if (lamp) guard.reaction.look(lamp, 1.3 + Math.random() * 0.9, 0.1 + Math.random() * 0.5);
                }
                guard.powered = powered;
            }
            const p = idiaPlayer?.visibleModel?.position;
            if (!p) return;
            const powered = streetBlackout ? false : venusPowered ? true : street.powerAt(p).level > 0.5;
            if (powered && !venusPowered) {
                const lamp = street.lampNear(p);
                if (lamp) venusNotice = { ...lamp, kind: 'light', until: sceneTime + 1.7 };
            }
            venusPowered = powered;
        }
        function applyStreetPower(blackout, staged = false) {
            streetBlackout = blackout;
            powerHistory.setPowered(!blackout);
            street.setBlackout(blackout, { staged, calm: settings.reduced });
            sceneRoot.dataset.nepaOutage = blackout ? 'true' : 'false';
            if (blackout && staged) reactToBlast();
            syncRestitutionPaAudio();
            window.dispatchEvent(new CustomEvent('venus-power-change', { detail: { blackout } }));
        }
        const advancePower = createPowerCycle(applyStreetPower, state => {
            if (!tutorial.suspended) {
                notify(state);
                if (state === 'off') behaviorCoach.onPowerOutage();
            }
            // Neighbours down the street, not beside Venus.
            playPowerAudio?.(state, settings.streetSound && globalVolume ? storyRadio.input('nepa') : null, settings.oldRadio ? 0.3 : 0,
                settings.reduced ? 0 : state === 'off' ? 1 : 0.7);
        }, Math.random, () => street.powerWarning(settings.reduced));
        // Initialize with power on before the intro; only active gameplay advances the outage schedule.
        advancePower(0);

        function getAudioContext() {
            if (!audioCtx) {
                const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
                if (AudioCtxClass) {
                    try {
                        audioCtx = new AudioCtxClass();
                        playPowerAudio = createPowerAudio(audioCtx, trackSceneAudioNode, detail => {
                            if (detail.playing) storyRadio.start('nepa', detail.duration, detail.state === 'on' ? 1.4 : 1);
                            else storyRadio.stop('nepa');
                            window.dispatchEvent(new CustomEvent('venus-radio-power-reaction', { detail }));
                        });
                        masterGainNode = audioCtx.createGain();
                        masterGainNode.connect(audioCtx.destination);
                        masterGainNode.gain.value = performanceNoticeTimeout === null ? globalVolume : 0;
                    } catch (e) {
                        console.error("AudioContext creation failed", e);
                    }
                }
            }
            return audioCtx;
        }
        
        function resumeAudioContext() {
            if (gameOver || (isInfoModalOpen() && !introCinematic?.active)) return;
            const ctx = getAudioContext();
            if (ctx && ctx.state === 'suspended' && !isPaused) {
                ctx.resume().catch(e => console.warn("Audio resume blocked", e));
            }
        }

        let streetAudio = null;
        let briefingAudioAttempted = false;
        const briefingAudio = () => sceneEntry.hasAttribute('data-briefing');
        const introCinematicAudio = () => Boolean(introCinematic?.active);
        function stopStreetAudio() {
            streetAudio?.shutdown();
            streetAudio = null;
            street.updateAudio(null, settings);
        }
        function syncStreetAudio() {
            if (!sceneEntry.isConnected || (sceneEntry.getAttribute('aria-hidden') === 'true' && !briefingAudio() && !introCinematicAudio()) ||
                document.hidden || performanceNoticeTimeout !== null || !globalVolume || homeWorld?.inside ||
                !settings.streetSound || (!settings.horns && !settings.ambience)) {
                if (streetAudio) stopStreetAudio();
                return;
            }
            if ((briefingAudio() || introCinematicAudio()) && !briefingAudioAttempted && navigator.userActivation?.hasBeenActive) {
                briefingAudioAttempted = true;
                resumeAudioContext();
            }
            // The game's pause and info dialogs suspend the shared context.
            if ((!introCinematicAudio() && (isPaused || isInfoModalOpen())) || audioCtx?.state !== 'running') return;
            streetAudio ??= createStreetAudio(audioCtx, masterGainNode);
            const ambienceScale = bblCinematic?.active
                ? bblCinematic.ambience
                : introCinematic?.active
                    ? introCinematic.ambience
                    : 1;
            street.updateAudio(streetAudio, settings, ambienceScale * (homeWorld?.streetLevel ?? 1));
        }
        window.addEventListener('pagehide', () => {
            stopStreetAudio();
            cupidRingAudio.stop(true);
            syncRestitutionPaAudio(true);
        });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                stopStreetAudio();
                cupidRingAudio.stop(true);
                syncRestitutionPaAudio(true);
            }
        });

        const cinematicTextAudio = createCinematicTextAudio(() => ({
            context: audioCtx,
            output: masterGainNode,
            track: trackSceneAudioNode,
            enabled: globalVolume > 0 && !document.hidden && sceneEntry.isConnected &&
                (!isPaused || introReplay?.open) && (!isInfoModalOpen() || introReplay?.open) &&
                Boolean(introCinematic?.active || briefingAudio() || (chapterTwoTitle && !chapterTwoTitle.hidden)),
        }));
        window.addEventListener('venus-cinematic-text-cue', event => {
            cinematicTextAudio.play(event.detail?.cue, event.detail?.owner);
        });
        window.addEventListener('venus-cinematic-text-stop', event => cinematicTextAudio.stop(event.detail?.owner));
        window.addEventListener('venus-pause', () => cinematicTextAudio.stop());
        window.addEventListener('pagehide', () => cinematicTextAudio.stop());
        document.addEventListener('visibilitychange', () => { if (document.hidden) cinematicTextAudio.stop(); });

        const playHeel = createHeelClick();
        const playGum = createGumAudio(() => ({ context: audioCtx, output: masterGainNode, enabled: !homeWorld?.inside && globalVolume > 0 && !document.hidden }));
        const playBangles = createBangleAudio(() => ({
            context: audioCtx, output: masterGainNode,
            enabled: !homeWorld?.inside && globalVolume > 0 && !document.hidden && !isPaused && !isInfoModalOpen(),
        }));
        const cupidRingAudio = createCupidEncirclementAudio(() => ({
            context: audioCtx,
            output: storyRadio.input('cupids'),
            direct: masterGainNode,
            enabled: globalVolume > 0 && !document.hidden && !isPaused && !isInfoModalOpen() && performanceNoticeTimeout === null,
        }), {
            onAir: seconds => seconds ? storyRadio.start('cupids', seconds) : storyRadio.stop('cupids'),
        });
        // Her body meeting the ground: a low thump, the slap of her palms just before it, and a scuff.
        function playBodyFall(point, fall) {
            if (audioCtx?.state !== 'running' || !masterGainNode || !globalVolume) return;
            const ctx = audioCtx, rate = ctx.sampleRate;
            const output = ctx.createGain();
            output.gain.value = Math.min(1, .55 + (fall.drop || 0) * .1) * .5 / (1 + camera.position.distanceTo(point) / 90);
            output.connect(masterGainNode);
            const buffer = ctx.createBuffer(1, Math.floor(rate * .6), rate);
            const samples = buffer.getChannelData(0);
            let grit = 0;
            for (let i = 0; i < samples.length; i++) {
                const t = i / rate, noise = Math.random() * 2 - 1, hit = t - .045, drag = t - .1;
                grit += (noise - grit) * .22;
                samples[i] = .3 * noise * Math.exp(-t * 95) * Math.min(1, t * 900)
                    + (hit > 0 ? (.75 * Math.sin(2 * Math.PI * (62 * hit + 2.2 * (1 - Math.exp(-hit * 26)))) * Math.exp(-hit * 15)
                        + .7 * grit * Math.exp(-hit * 38)) * Math.min(1, hit * 500) : 0)
                    + (drag > 0 ? .16 * grit * Math.sin(Math.PI * Math.min(1, drag / .42)) ** 2 : 0);
            }
            const source = trackSceneAudioNode(ctx.createBufferSource());
            source.buffer = buffer;
            source.connect(output);
            source.addEventListener('ended', () => { source.disconnect(); output.disconnect(); }, { once: true });
            // Her knees and hands arrive a moment after her feet do.
            source.start(ctx.currentTime + .06);
        }
        function playRoofKnock(point, strike) {
            if (audioCtx?.state !== 'running' || !masterGainNode || !globalVolume) return;
            const ctx = audioCtx;
            const now = ctx.currentTime;
            const local = camera.worldToLocal(point.clone());
            const distance = local.length();
            const pan = ctx.createStereoPanner();
            pan.pan.value = THREE.MathUtils.clamp(local.x / Math.max(6, distance), -.9, .9);
            const output = ctx.createGain();
            output.gain.value = .32 / (1 + distance / 45);
            output.connect(pan).connect(masterGainNode);
            const length = Math.floor(ctx.sampleRate * .15);
            const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
            const samples = buffer.getChannelData(0);
            const pitch = strike ? 1.08 : 1;
            for (let i = 0; i < length; i++) {
                const t = i / ctx.sampleRate;
                const slap = (Math.random() * 2 - 1) * Math.exp(-t * 135);
                const shell = Math.sin(2 * Math.PI * 185 * pitch * t) * Math.exp(-t * 43) +
                    .32 * Math.sin(2 * Math.PI * 426 * pitch * t) * Math.exp(-t * 51);
                samples[i] = .46 * slap + .34 * shell;
            }
            const source = trackSceneAudioNode(ctx.createBufferSource());
            source.buffer = buffer;
            source.connect(output);
            source.addEventListener('ended', () => { source.disconnect(); output.disconnect(); pan.disconnect(); }, { once: true });
            source.start(now);
        }

        function playLegSwing(point) {
            if (audioCtx?.state !== 'running' || !masterGainNode || !globalVolume || document.hidden || isPaused) return;
            const ctx = audioCtx;
            const duration = .18;
            const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
            const samples = buffer.getChannelData(0);
            for (let i = 0; i < samples.length; i++) {
                const t = i / ctx.sampleRate;
                samples[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * t / duration) ** 2;
            }
            const source = trackSceneAudioNode(ctx.createBufferSource());
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.Q.value = .75;
            filter.frequency.setValueAtTime(900, ctx.currentTime);
            filter.frequency.exponentialRampToValueAtTime(260, ctx.currentTime + duration);
            const gain = ctx.createGain();
            gain.gain.value = .08;
            const pan = ctx.createStereoPanner();
            pan.pan.value = THREE.MathUtils.clamp(camera.worldToLocal(point.clone()).x / 12, -.7, .7);
            source.buffer = buffer;
            source.connect(filter).connect(gain).connect(pan).connect(masterGainNode);
            source.addEventListener('ended', () => { source.disconnect(); filter.disconnect(); gain.disconnect(); pan.disconnect(); }, { once: true });
            source.start();
        }

        // At home she is a leopard: no heels, gum or bangles, and no breath of hers.
        function playHeelClick(detail) {
            if (!homeWorld?.inside && globalVolume > 0 && !document.hidden && !isPaused && !isInfoModalOpen()) {
                const gain = introCinematic?.active ? introCinematic.heelEmphasis : 1;
                playHeel(audioCtx, masterGainNode, trackSceneAudioNode, gain, detail);
            }
        }

        const pawPosition = new THREE.Vector3();
        let pawBuffer;
        function playPawStep(model) {
            if (globalVolume === 0 || audioCtx?.state !== 'running' || !masterGainNode) return;
            const distance = model.getWorldPosition(pawPosition).distanceTo(camera.position);
            if (distance >= 95) return;
            if (!pawBuffer) {
                const rate = audioCtx.sampleRate;
                pawBuffer = audioCtx.createBuffer(1, Math.ceil(rate * 0.12), rate);
                const samples = pawBuffer.getChannelData(0);
                // A cushioned pad landing with a faint brush of toes.
                let pad = 0, brush = 0;
                const low = 1 - Math.exp(-2 * Math.PI * 380 / rate);
                const high = 1 - Math.exp(-2 * Math.PI * 2700 / rate);
                for (let i = 0; i < samples.length; i++) {
                    const t = i / rate;
                    const noise = Math.random() * 2 - 1;
                    pad += low * (noise - pad);
                    brush += high * (noise - brush);
                    const impact = (1 - Math.exp(-650 * t)) * Math.exp(-65 * t);
                    const toes = Math.exp(-130 * Math.abs(t - 0.018));
                    samples[i] = pad * impact + 0.09 * (brush - pad) * toes;
                }
            }
            const source = trackSceneAudioNode(audioCtx.createBufferSource());
            const gain = audioCtx.createGain();
            gain.gain.value = 0.52 * (1 - distance / 95) ** 2;
            source.buffer = pawBuffer;
            source.playbackRate.value = 0.88 + Math.random() * 0.24;
            source.connect(gain).connect(masterGainNode);
            source.start();
        }

        const finalClock = createClockAudio(trackSceneAudioNode);
        function playClockTick(second) {
            if (audioCtx?.state !== 'running' || !masterGainNode || !globalVolume) return;
            finalClock.play(audioCtx, masterGainNode, second);
        }

        function playHighValueAcquiredCue() {
            resumeAudioContext();
            const ctx = getAudioContext();
            if (!ctx || !masterGainNode || !globalVolume) return;
            const now = ctx.currentTime;
            for (const [index, pitch] of [440, 660, 990].entries()) {
                const begin = now + index * .065;
                const end = begin + .22;
                const tone = trackSceneAudioNode(ctx.createOscillator());
                const envelope = ctx.createGain();
                tone.type = 'triangle';
                tone.frequency.setValueAtTime(pitch, begin);
                tone.frequency.exponentialRampToValueAtTime(pitch * 1.17, end);
                envelope.gain.setValueAtTime(0, begin);
                envelope.gain.linearRampToValueAtTime(.15, begin + .018);
                envelope.gain.exponentialRampToValueAtTime(.001, end);
                tone.connect(envelope).connect(masterGainNode);
                tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
                tone.start(begin);
                tone.stop(end);
            }
        }

        function playWrongItemCue() {
            if (audioCtx?.state !== 'running' || !masterGainNode || !globalVolume) return;
            const start = audioCtx.currentTime;
            const voices = [
                { type: 'sawtooth', from: 370, to: 122, delay: 0, duration: 0.32, peak: 0.24 },
                { type: 'triangle', from: 155, to: 65, delay: 0.075, duration: 0.46, peak: 0.34 },
            ];
            for (const { type, from, to, delay, duration, peak } of voices) {
                const attack = start + delay;
                const end = attack + duration;
                const tone = trackSceneAudioNode(audioCtx.createOscillator());
                const envelope = audioCtx.createGain();
                tone.type = type;
                tone.frequency.setValueAtTime(from, attack);
                tone.frequency.exponentialRampToValueAtTime(to, end);
                envelope.gain.setValueAtTime(0, attack);
                envelope.gain.linearRampToValueAtTime(peak, attack + 0.012);
                envelope.gain.exponentialRampToValueAtTime(0.001, end - 0.02);
                envelope.gain.linearRampToValueAtTime(0, end);
                tone.connect(envelope).connect(masterGainNode);
                tone.onended = () => {
                    tone.disconnect();
                    envelope.disconnect();
                };
                tone.start(attack);
                tone.stop(end);
            }
        }

        function playGameOverCue() {
            const ctx = audioCtx;
            if (ctx?.state !== 'running') return;
            const suspend = () => {
                if (gameOver) ctx.suspend().catch(() => {});
            };
            if (!masterGainNode || !globalVolume) {
                suspend();
                return;
            }
            const start = ctx.currentTime;
            const tone = trackSceneAudioNode(ctx.createOscillator());
            const envelope = ctx.createGain();
            const notes = [
                [392, 0, 0.14],
                [311.13, 0.17, 0.14],
                [261.63, 0.34, 0.17],
                [196, 0.55, 0.36],
            ];
            tone.type = 'square';
            for (const [frequency, offset, duration] of notes) {
                const beat = start + offset;
                tone.frequency.setValueAtTime(frequency, beat);
                envelope.gain.setValueAtTime(0, beat);
                envelope.gain.linearRampToValueAtTime(0.18, beat + 0.012);
                envelope.gain.linearRampToValueAtTime(0.10, beat + duration - 0.025);
                envelope.gain.linearRampToValueAtTime(0, beat + duration);
            }
            tone.connect(envelope).connect(masterGainNode);
            tone.onended = () => {
                tone.disconnect();
                envelope.disconnect();
                suspend();
            };
            tone.start(start);
            tone.stop(start + 0.92);
        }

        function playPickupChime() {
            if (audioCtx?.state !== 'running' || !masterGainNode || !globalVolume) return;
            const created = [];
            const now = audioCtx.currentTime;
            const notes = [
                // A low accent, then a rising arpeggio that resolves into a chord.
                { frequency: 130.81, delay: 0, duration: 0.35, peak: 0.15, type: 'sine' },
                { frequency: 392, delay: 0, duration: 0.24, peak: 0.10, type: 'triangle' },
                { frequency: 523.25, delay: 0.10, duration: 0.28, peak: 0.11, type: 'triangle' },
                { frequency: 659.25, delay: 0.20, duration: 0.32, peak: 0.12, type: 'triangle' },
                { frequency: 523.25, delay: 0.32, duration: 0.55, peak: 0.07, type: 'sine' },
                { frequency: 659.25, delay: 0.32, duration: 0.55, peak: 0.07, type: 'sine' },
                { frequency: 783.99, delay: 0.32, duration: 0.62, peak: 0.13, type: 'triangle' },
            ];
            for (const { frequency, delay, duration, peak, type } of notes) {
                const start = now + delay;
                const end = start + duration;
                const tone = trackSceneAudioNode(audioCtx.createOscillator());
                const envelope = audioCtx.createGain();
                created.push(tone);
                tone.type = type;
                tone.frequency.value = frequency;
                envelope.gain.setValueAtTime(0.001, start);
                envelope.gain.exponentialRampToValueAtTime(peak, start + 0.02);
                envelope.gain.exponentialRampToValueAtTime(0.001, end);
                tone.connect(envelope).connect(masterGainNode);
                tone.start(start);
                tone.stop(end);
            }
            return created;
        }

        function playStarMarkChime(marked = true) {
            if (audioCtx?.state !== 'running' || !masterGainNode || !globalVolume) return;
            const now = audioCtx.currentTime;
            const notes = marked
                ? [
                    // Subtle Y2K crystalline sparkle chime (B5 -> E6 with airy harmonic shimmer).
                    { frequency: 987.77, delay: 0.0, duration: 0.16, peak: 0.065, type: 'sine' },
                    { frequency: 1318.51, delay: 0.065, duration: 0.24, peak: 0.075, type: 'triangle' },
                    { frequency: 1975.53, delay: 0.11, duration: 0.22, peak: 0.032, type: 'sine' },
                ]
                : [
                    // Soft descending bell cue when unmarking a location.
                    { frequency: 880.0, delay: 0.0, duration: 0.12, peak: 0.045, type: 'sine' },
                    { frequency: 659.25, delay: 0.055, duration: 0.16, peak: 0.04, type: 'sine' },
                ];
            for (const { frequency, delay, duration, peak, type } of notes) {
                const start = now + delay;
                const end = start + duration;
                const tone = trackSceneAudioNode(audioCtx.createOscillator());
                const envelope = audioCtx.createGain();
                tone.type = type;
                tone.frequency.value = frequency;
                envelope.gain.setValueAtTime(0.0008, start);
                envelope.gain.exponentialRampToValueAtTime(peak, start + 0.015);
                envelope.gain.exponentialRampToValueAtTime(0.0008, end);
                tone.connect(envelope).connect(masterGainNode);
                tone.start(start);
                tone.stop(end);
            }
        }

        function playRingLockCue() {
            if (audioCtx?.state !== 'running' || !masterGainNode || !globalVolume) return;
            const now = audioCtx.currentTime;
            // Playful Ring-Around-the-Rosie bouncing chime cadence (G5 - G5 - E5 - A5 - G5).
            const notes = [
                { frequency: 783.99, delay: 0.00, duration: 0.14, peak: 0.09 },
                { frequency: 783.99, delay: 0.14, duration: 0.12, peak: 0.08 },
                { frequency: 659.25, delay: 0.27, duration: 0.16, peak: 0.10 },
                { frequency: 880.00, delay: 0.43, duration: 0.16, peak: 0.10 },
                { frequency: 783.99, delay: 0.60, duration: 0.26, peak: 0.11 },
            ];
            for (const { frequency, delay, duration, peak } of notes) {
                const start = now + delay;
                const end = start + duration;
                const tone = trackSceneAudioNode(audioCtx.createOscillator());
                const envelope = audioCtx.createGain();
                tone.type = 'triangle';
                tone.frequency.value = frequency;
                envelope.gain.setValueAtTime(0.001, start);
                envelope.gain.exponentialRampToValueAtTime(peak, start + 0.018);
                envelope.gain.exponentialRampToValueAtTime(0.001, end);
                tone.connect(envelope).connect(masterGainNode);
                tone.start(start);
                tone.stop(end);
            }
        }

        function playRingEscapeCue() {
            if (audioCtx?.state !== 'running' || !masterGainNode || !globalVolume) return;
            const now = audioCtx.currentTime;
            // Bright upward vault sparkle when Venus leaps free of the ring.
            const notes = [
                { frequency: 523.25, delay: 0.00, duration: 0.16, peak: 0.09 },
                { frequency: 659.25, delay: 0.08, duration: 0.18, peak: 0.10 },
                { frequency: 783.99, delay: 0.16, duration: 0.22, peak: 0.11 },
                { frequency: 1046.50, delay: 0.24, duration: 0.34, peak: 0.12 },
            ];
            for (const { frequency, delay, duration, peak } of notes) {
                const start = now + delay;
                const end = start + duration;
                const tone = trackSceneAudioNode(audioCtx.createOscillator());
                const envelope = audioCtx.createGain();
                tone.type = 'sine';
                tone.frequency.value = frequency;
                envelope.gain.setValueAtTime(0.001, start);
                envelope.gain.exponentialRampToValueAtTime(peak, start + 0.015);
                envelope.gain.exponentialRampToValueAtTime(0.001, end);
                tone.connect(envelope).connect(masterGainNode);
                tone.start(start);
                tone.stop(end);
            }
        }

        function playSelectionSound() {
            try {
                const ctx = getAudioContext();
                if (!ctx || ctx.state === 'suspended') return;
                
                const now = ctx.currentTime;
                const duration = 1.25;

                // Multi-oscillator otherworldly synthesis
                const osc1 = trackSceneAudioNode(ctx.createOscillator());
                const osc2 = trackSceneAudioNode(ctx.createOscillator());
                const lfo = trackSceneAudioNode(ctx.createOscillator());
                const lfoGain = ctx.createGain();
                const filter = ctx.createBiquadFilter();
                const gain = ctx.createGain();

                // Ethereal pitch glissando
                const baseFreq = 440 + Math.random() * 220;
                osc1.type = 'sine';
                osc1.frequency.setValueAtTime(baseFreq, now);
                osc1.frequency.exponentialRampToValueAtTime(baseFreq * 2.2, now + 0.35);
                osc1.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + duration);

                // Harmonic shimmer layering
                osc2.type = 'triangle';
                osc2.frequency.setValueAtTime(baseFreq * 1.5, now);
                osc2.frequency.exponentialRampToValueAtTime(baseFreq * 2.8, now + 0.4);
                osc2.frequency.exponentialRampToValueAtTime(baseFreq * 0.6, now + duration);

                // Sci-fi vibrato/shimmer LFO modulation
                lfo.type = 'sine';
                lfo.frequency.setValueAtTime(8, now);
                lfo.frequency.linearRampToValueAtTime(26, now + duration);
                lfoGain.gain.setValueAtTime(18, now);

                lfo.connect(lfoGain);
                lfoGain.connect(osc1.frequency);
                lfoGain.connect(osc2.frequency);

                // Resonant sweeping bandpass filter
                filter.type = 'bandpass';
                filter.Q.value = 8.0;
                filter.frequency.setValueAtTime(500, now);
                filter.frequency.exponentialRampToValueAtTime(3400, now + 0.45);
                filter.frequency.exponentialRampToValueAtTime(180, now + duration);

                // Smooth gain envelope with long ethereal tail
                gain.gain.setValueAtTime(0, now);
                gain.gain.linearRampToValueAtTime(0.35, now + 0.08);
                gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

                osc1.connect(filter);
                osc2.connect(filter);
                filter.connect(gain);

                // Direct dry sound path to master
                gain.connect(masterGainNode);

                // --- Echo / Feedback Delay Network ---
                const delayNode = ctx.createDelay(2.0);
                delayNode.delayTime.setValueAtTime(0.22, now); // 220ms echo spacing

                const feedbackGain = ctx.createGain();
                feedbackGain.gain.setValueAtTime(0.55, now); // Decay factor per repeat

                const echoFilter = ctx.createBiquadFilter();
                echoFilter.type = 'lowpass';
                echoFilter.frequency.setValueAtTime(1800, now); // Darken repeats for ethereal spatial depth

                // Connect delay feedback loop: gain -> delay -> filter -> feedback -> delay
                gain.connect(delayNode);
                delayNode.connect(echoFilter);
                echoFilter.connect(feedbackGain);
                feedbackGain.connect(delayNode);

                // Wet output mix node
                const wetGain = ctx.createGain();
                wetGain.gain.setValueAtTime(0.48, now);
                echoFilter.connect(wetGain);
                wetGain.connect(masterGainNode);

                lfo.start(now);
                osc1.start(now);
                osc2.start(now);

                // Allow oscillators to run through delay trail
                lfo.stop(now + duration + 1.8);
                osc1.stop(now + duration);
                osc2.stop(now + duration);
            } catch (e) {
                console.error("Click sound error:", e);
            }
        }

        window.addEventListener('pointerdown', resumeAudioContext);
        window.addEventListener('keydown', resumeAudioContext);
        window.addEventListener('click', resumeAudioContext);

        const clock = new THREE.Clock();
        const guards = [];
        const guardsById = [];
        denialCinematic = createCupidDenialCinematic({
            THREE, scene, sceneRoot: document.getElementById('cupid-denial-layer'), camera, controls,
            cameraClearance: (from, to) => street.cinematicCamera?.(from, to) ?? 1,
            onReturn: () => idiaPlayer.clearInput(),
        });
        window.addEventListener('pagehide', () => denialCinematic.dispose(), { once: true });

        // All characters use one Recast crowd on the scene floor. Character models stay
        // responsible for their own animation; the crowd owns their ground-plane positions.
        let navigationCrowd = null;
        let navigationQuery = null;
        const NAV_CROWD_MAX_RADIUS = 8;
        let navigationPromise = null;
        function ensureNavigationReady() {
            navigationPromise ??= Promise.all([
                import('@recast-navigation/core'),
                import('@recast-navigation/generators'),
            ]).then(async ([recastCore, recastGenerators]) => {
                await yieldToFrame();
                await recastCore.init();
                await yieldToFrame();
                const { positions: floorPositions, indices: floorIndices } = street.floor(GROUND_LEVEL);
                await yieldToFrame();
                const { success, navMesh } = recastGenerators.generateSoloNavMesh(floorPositions, floorIndices, {
                    borderSize: 0,
                    cs: 1.0,
                    ch: 0.2,
                    walkableSlopeAngle: 45,
                    walkableHeight: 1,
                    walkableClimb: 1,
                    walkableRadius: 1,
                    maxEdgeLen: 80,
                    maxSimplificationError: 1.3,
                    minRegionArea: 0,
                    mergeRegionArea: 0,
                    maxVertsPerPoly: 6,
                    detailSampleDist: 6,
                    detailSampleMaxError: 1,
                });
                if (!success || !navMesh) throw new Error('Recast could not build the episode floor navmesh.');
                navigationQuery = new recastCore.NavMeshQuery(navMesh);
                navigationCrowd = new recastCore.Crowd(navMesh, {
                    maxAgents: fullOrangeCupidCount,
                    maxAgentRadius: NAV_CROWD_MAX_RADIUS,
                });
                window.__VENUS_RECAST_NAV_READY__ = true;
                console.info('Recast crowd navigation is active for the Cupids.');
                guards.forEach(registerGuardWithNavigation);
                return true;
            }).catch((error) => {
                window.__VENUS_RECAST_NAV_READY__ = false;
                console.warn('Recast navigation could not initialize; using the scene movement fallback.', error);
                return false;
            });
            return navigationPromise;
        }

        function closestNavigationPoint(position) {
            if (!navigationQuery) return null;
            const result = navigationQuery.findClosestPoint({
                x: position.x,
                y: GROUND_LEVEL,
                z: position.z,
            });
            return result?.success ? result.point : null;
        }

        function registerGuardWithNavigation(guard) {
            if (!navigationCrowd || !guard?.model || !guard.hasLanded || guard.navAgent) return;
            const point = closestNavigationPoint(guard.model.position);
            if (!point) return;
            guard.navAgent = navigationCrowd.addAgent(point, {
                radius: Math.min(NAV_CROWD_MAX_RADIUS, guard.radius + 1.5),
                height: 12,
                maxAcceleration: 16,
                maxSpeed: Math.max(0.1, guard.currentWalkSpeed || guard.walkSpeed || WALK_SPEED),
                collisionQueryRange: 22,
                pathOptimizationRange: Math.max(12, (guard.radius || 3.5) * 5),
                separationWeight: 3.5,
            });
            guard.navRequestedTarget = null;
            guard.navStuckElapsed = 0;
            requestGuardNavigationTarget(guard, guard.targetPosition);
        }

        function requestGuardNavigationTarget(guard, target) {
            if (!navigationQuery || !guard?.navAgent || !target) return;
            const point = closestNavigationPoint(target);
            if (!point) {
                guard.detour = null;
                guard.navRequestedTarget = null;
                return;
            }
            const requested = guard.navRequestedTarget;
            if (requested && requested.distanceToSquared(point) < 1.5) return;
            guard.navRequestedTarget = new THREE.Vector3(point.x, point.y, point.z);
            guard.navAgent.requestMoveTarget({ x: point.x, y: point.y, z: point.z });
        }

        let manuallyPaused = false;
        const pausePlayBtn = document.getElementById('pause-play-btn');
        const pauseIcon = document.getElementById('pause-icon');
        const playIcon = document.getElementById('play-icon');
        let sceneTime = 0;
        let sceneTimers = [];
        let videosPlayingBeforePause = [];

        function sceneTimeout(callback, delay) {
            const generation = sceneGeneration;
            sceneTimers.push({ at: sceneTime + delay / 1000, callback: () => {
                if (generation === sceneGeneration) callback();
            } });
        }

        function syncScenePause() {
            const viewingCupidId = activeCupidCardGuardId !== null || idiaIdCamera !== null;
            if (pausePlayBtn) pausePlayBtn.disabled = viewingCupidId;
            const shouldPause = Boolean(
                fundDialog?.open ||
                manuallyPaused ||
                viewingCupidId ||
                tacticalMapDialog?.open ||
                document.getElementById('players-dialog')?.open ||
                document.getElementById('how-to-play-modal')?.open ||
                document.getElementById('info-modal')?.open ||
                introReplay?.open
            );
            if (isPaused === shouldPause) return;
            isPaused = shouldPause;
            controls.autoRotate = false;
            if (pauseIcon) pauseIcon.style.display = isPaused ? 'none' : '';
            if (playIcon) playIcon.style.display = isPaused ? '' : 'none';
            pausePlayBtn?.setAttribute('aria-label', isPaused ? 'Play scene' : 'Pause scene');
            if (pausePlayBtn) pausePlayBtn.title = isPaused ? 'Play scene' : 'Pause scene';

            if (isPaused) {
                syncRestitutionPaAudio(true);
                window.dispatchEvent(new Event('venus-pause'));
                videosPlayingBeforePause = [...document.querySelectorAll('video')].filter(video => !video.paused);
                videosPlayingBeforePause.forEach(video => video.pause());
                if (audioCtx?.state === 'running') audioCtx.suspend();
            } else {
                videosPlayingBeforePause.forEach(video => video.play().catch(() => {}));
                videosPlayingBeforePause = [];
                resumeAudioContext();
                // The announcements stay on hold for as long as she is home.
                if (!homeWorld?.inside) window.dispatchEvent(new Event('venus-resume'));
            }
        }

        fundDialog.addEventListener('fund-visibility', syncScenePause);

        const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

        let lastViewerInputAt = 0;
        for (const event of ['pointerdown', 'pointermove', 'wheel', 'keydown']) {
            window.addEventListener(event, () => { lastViewerInputAt = sceneTime; }, { capture: true, passive: true });
        }

        class AutonomousGuard {
            constructor(model, mixer, walkAction, startPosition, walkSpeed = WALK_SPEED, id = 0, entryStart = null, initialYaw = null) {
                this.model = model;
                this.mixer = mixer;
                this.walkAction = walkAction;
                this.soloBarking = false;
                this.soloHeadTime = 0;
                this.soloHeadBone = null;
                this.soloHeadBase = null;
                model.traverse(node => {
                    if (!this.soloHeadBone && node.isBone && /^(?:mixamorig\d*|def|bip01)?headx?$/i.test(node.name.replace(/[^a-z0-9]/gi, ''))) {
                        this.soloHeadBone = node;
                    }
                });
                
                this.reaction = null;
                this.powered = true;
                this.id = id;
                this.groupPatternTarget = false;
                this.guardName = `CUPID-${ROMAN_NUMERALS[this.id] || (this.id + 1)}`;

                const uniqueSpeedMultiplier = 0.8 + Math.random() * 0.3;
                this.baseWalkSpeed = walkSpeed * uniqueSpeedMultiplier;
                this.walkSpeed = this.baseWalkSpeed;
                this.currentWalkSpeed = this.baseWalkSpeed;
                this.gaitCadence = 0.8 + Math.random() * 0.3; 

                this.groundY = startPosition.y;
                // Spawn already inside the Igùn Street gate on clear walkways rather than outside in front of the gate.
                this.entryTarget = startPosition.clone();
                if (entryStart) {
                    this.model.position.set(entryStart.x, this.groundY, entryStart.z);
                    this.model.rotation.y = initialYaw ?? Math.atan2(startPosition.x - entryStart.x, startPosition.z - entryStart.z);
                    this.entryDelay = (this.id - 1) * 0.22;
                } else {
                    const angle = Math.atan2(startPosition.x, startPosition.z);
                    this.model.position.set(Math.sin(angle) * ENTRY_RADIUS, this.groundY, Math.cos(angle) * ENTRY_RADIUS);
                    this.model.rotation.y = angle + Math.PI;
                    this.entryDelay = (this.id - 1) * 0.45;
                }
                this.state = 'waiting';
                this.hasLanded = false;
                this.model.visible = false;

                this.radius = 3.4;
                this.navAgent = null;
                this.navRequestedTarget = null;
                this.navStuckElapsed = 0;
                this.lastNavVelocity = new THREE.Vector3();

                this.targetPosition = new THREE.Vector3();
                this.lastPatrolMode = null;
                this.pickNewTarget();
                this.targetProgressTimer = 0;
                this.targetProgressDistance = Infinity;

                if (this.walkAction) {
                    const clipDuration = this.walkAction.getClip().duration;
                    this.walkAction.time = Math.random() * clipDuration;
                    this.walkAction.timeScale = this.gaitCadence;
                }

                this.currentHaloScale = 0; 

                this.haloGroup = new THREE.Group();
                const haloSize = 9.0;
                const haloGeo = new THREE.PlaneGeometry(haloSize, haloSize);
                haloGeo.rotateX(-Math.PI / 2);

                const haloMat = new THREE.MeshBasicMaterial({
                    map: surrealHaloTexture,
                    transparent: true,
                    opacity: 1.0,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    side: THREE.DoubleSide,
                    toneMapped: false
                });

                const haloMesh = new THREE.Mesh(haloGeo, haloMat);
                this.haloGroup.add(haloMesh);
                this.haloGroup.visible = false;
                rotatingWorld.add(this.haloGroup);

                this.lastStepPhase = null;
                this.stepsTaken = 0;
            }

            // Chasing, circling or posing in the tutorial: nothing else may hold this CUPID up.
            get busyWithVenus() {
                return Boolean(this.encirclementManaged || this.encircling || this.tutorialHostile || this.passiveYieldTarget || this.groupPatternTarget);
            }

            pickNewTarget() {
                // Choose a different movement style on each arrival while staying inside the gate with the Bronzes.
                const sampled = Math.random();
                let mode = sampled < 0.55 ? 'wander' : sampled < 0.8 ? 'crossing' : 'nearby';
                if (mode === this.lastPatrolMode) {
                    mode = mode === 'wander' ? 'crossing' : mode === 'crossing' ? 'nearby' : 'wander';
                }
                this.lastPatrolMode = mode;

                this.detour = null;
                const venus = idiaPlayer?.visibleModel?.position;
                const target = street.patrolInsideGate
                    ? street.patrolInsideGate(this.model.position, mode, venus)
                    : street.patrol(this.model.position, mode);
                this.targetPosition.set(target.x, this.groundY, target.z);
                requestGuardNavigationTarget(this, this.targetPosition);
                this.targetProgressTimer = 0;
                this.targetProgressDistance = Infinity;
            }

            updateSoloHead(delta) {
                const head = this.soloHeadBone;
                if (!head) return;
                if (!this.soloBarking) {
                    if (this.soloHeadBase) head.rotation.copy(this.soloHeadBase);
                    this.soloHeadBase = null;
                    this.soloHeadTime = 0;
                    return;
                }
                if (!this.soloHeadBase) this.soloHeadBase = head.rotation.clone();
                this.soloHeadTime += delta;
                const beat = this.soloHeadTime * 18;
                head.rotation.y = this.soloHeadBase.y + Math.sin(beat) * 0.32;
                head.rotation.x = this.soloHeadBase.x + Math.sin(beat * 0.55) * 0.11;
            }

            update(delta, allGuards = [], viewerIdle = false) {
                if (!this.model) return;
                
                this.reaction?.restore();
                if (this.state === 'hidden') return;
                if (this.handoffMotion) {
                    this.mixer?.update(delta);
                    return;
                }

                if (this.state === 'waiting') {
                    this.entryDelay -= delta;
                    if (this.entryDelay > 0) return;
                    this.state = 'entering';
                    this.model.visible = true;
                    this.walkAction?.setEffectiveTimeScale(1.8 * this.gaitCadence).play();
                }

                if (this.state === 'entering') {
                    const step = Math.min(delta, 0.1);
                    const remaining = this.model.position.distanceTo(this.entryTarget);
                    const travel = WALK_SPEED * 1.8 * step;
                    this.mixer?.update(step);
                    if (remaining > travel) {
                        this.model.position.lerp(this.entryTarget, travel / remaining);
                        return;
                    }
                    this.model.position.copy(this.entryTarget);
                    this.walkAction?.setEffectiveTimeScale(this.gaitCadence);
                    this.hasLanded = true;
                    this.state = 'walking';
                    registerGuardWithNavigation(this);
                    this.pickNewTarget();
                    return;
                }

                if (this.mixer) {
                    this.mixer.update(delta);
                }
                this.updateSoloHead(delta);
                const busy = this.busyWithVenus;
                if (!viewerIdle) this.reaction?.apply(delta, { free: !busy && !this.soloBarking, still: settings.reduced ? 0.6 : 1 });
                const watching = !busy && this.reaction?.hold > 0;

                this.trafficYieldSeconds = Math.max(0, (this.trafficYieldSeconds ?? 0) - delta);
                if (this.walkAction) this.walkAction.paused = Boolean(this.holdingPosition || viewerIdle || watching || (this.trafficYieldSeconds > 0 && !this.sidestepping));
                if (viewerIdle || watching || this.trafficYieldSeconds > 0) {
                    this.navAgent?.requestMoveVelocity({ x: 0, y: 0, z: 0 });
                    this.navRequestedTarget = null;
                    return;
                }

                if (this.state === 'walking' && this.walkAction) {
                    const clipDuration = this.walkAction.getClip().duration;
                    if (clipDuration > 0) {
                        const currentPhase = (this.walkAction.time % clipDuration) / clipDuration;
                        const previousPhase = this.lastStepPhase;
                        for (const targetPhase of [0.25, 0.75]) {
                            const crossed = previousPhase != null && (
                                (previousPhase < targetPhase && currentPhase >= targetPhase) ||
                                (previousPhase > currentPhase && (previousPhase < targetPhase || currentPhase >= targetPhase))
                            );
                            if (crossed) {
                                this.stepsTaken += 1;
                                recordCupidStep(this.id);
                            }
                        }
                        this.lastStepPhase = currentPhase;
                    }
                }

                if (!this.encirclementManaged && this.navAgent) {
                    if (this.state === 'walking') {
                        const yieldTarget = this.passiveYieldTarget;
                        // Nobody dawdles in the road: across it they step out briskly.
                        this.currentWalkSpeed = Math.max(yieldTarget ? this.walkSpeed * 1.45 : this.walkSpeed,
                            this.walkSpeed * (street.cupidPace?.(this.model.position) ?? 1));
                        this.navAgent.updateParameters({
                            maxSpeed: Math.max(0.1, this.currentWalkSpeed),
                            radius: Math.min(NAV_CROWD_MAX_RADIUS, this.radius + 1.5),
                        });
                        // Recast sees fixed buildings. Hold a short detour around traffic
                        // until the guard reaches it, then resume the original patrol.
                        if (this.detour && Math.hypot(this.detour.x - this.model.position.x,
                            this.detour.z - this.model.position.z) < ARRIVAL_DISTANCE) this.detour = null;
                        requestGuardNavigationTarget(this, yieldTarget ?? this.detour ?? this.targetPosition);
                    } else {
                        this.navAgent.requestMoveVelocity({ x: 0, y: 0, z: 0 });
                        const stoppedPosition = this.navAgent.position();
                        this.model.position.x = stoppedPosition.x;
                        this.model.position.z = stoppedPosition.z;
                        this.model.position.y = this.groundY;
                        // A velocity request replaces the previous move target; request it
                        // again when this guard becomes mobile.
                        this.navRequestedTarget = null;
                    }
                }

                if (this.state === 'walking' && !this.encirclementManaged) {
                const activeTarget = this.passiveYieldTarget ?? this.targetPosition;
                const direction = new THREE.Vector3(activeTarget.x - this.model.position.x, 0, activeTarget.z - this.model.position.z);
                let distance = direction.length();

                if (this.groupPatternTarget || this.passiveYieldTarget) {
                    this.targetProgressTimer = 0;
                    this.targetProgressDistance = distance;
                } else {
                    this.targetProgressTimer += delta;
                    const targetCheckInterval = 3;
                    const minimumProgress = 1.5;
                    if (this.targetProgressTimer >= targetCheckInterval) {
                        if (distance > ARRIVAL_DISTANCE && distance > this.targetProgressDistance - minimumProgress) {
                            this.pickNewTarget();
                            direction.subVectors(this.targetPosition, this.model.position);
                            direction.y = 0;
                            distance = direction.length();
                        } else {
                            this.targetProgressTimer = 0;
                            this.targetProgressDistance = distance;
                        }
                    }
                }

                this.currentWalkSpeed = Math.max(this.passiveYieldTarget ? this.walkSpeed * 1.45 : this.walkSpeed,
                    this.walkSpeed * (street.cupidPace?.(this.model.position) ?? 1));
                const walkingAnimationTimeScale = Math.max(
                    0.8,
                    (this.currentWalkSpeed / WALK_SPEED) * this.gaitCadence
                );
                if (this.walkAction && (!!this.navAgent)) this.walkAction.timeScale = walkingAnimationTimeScale;

                if (this.navAgent) {
                    const agentPosition = this.navAgent.position();
                    const agentVelocity = this.navAgent.velocity();
                    this.model.position.x = agentPosition.x;
                    this.model.position.z = agentPosition.z;
                    this.model.position.y = this.groundY;

                    const velocity = new THREE.Vector3(agentVelocity.x, 0, agentVelocity.z);
                    const speed = velocity.length();
                    this.lastNavVelocity.copy(velocity);
                    distance = Math.hypot(this.model.position.x - this.targetPosition.x, this.model.position.z - this.targetPosition.z);
                    if (distance <= ARRIVAL_DISTANCE && !this.groupPatternTarget) {
                        this.pickNewTarget();
                        direction.subVectors(this.targetPosition, this.model.position);
                        direction.y = 0;
                        distance = direction.length();
                    }
                    const movementThreshold = 0.08;
                    if (speed > movementThreshold) {
                        const targetRotation = Math.atan2(velocity.x, velocity.z);
                        const rotationDiff = Math.atan2(Math.sin(targetRotation - this.model.rotation.y), Math.cos(targetRotation - this.model.rotation.y));
                        const turnResponse = TURN_SPEED;
                        this.model.rotation.y += rotationDiff * (1 - Math.exp(-turnResponse * delta));
                        this.navStuckElapsed = 0;
                    } else {
                        this.navStuckElapsed += delta;
                        const retargetAfter = 2.8;
                        if (distance > ARRIVAL_DISTANCE && this.navStuckElapsed >= retargetAfter && !this.groupPatternTarget) {
                            this.pickNewTarget();
                            direction.subVectors(this.targetPosition, this.model.position);
                            direction.y = 0;
                            this.navStuckElapsed = 0;
                        }
                        if (this.walkAction) this.walkAction.timeScale = 0;
                    }
                } else if (distance > ARRIVAL_DISTANCE) {
                    const waypoint = street.waypoint(this.model.position, activeTarget);
                    direction.set(waypoint.x - this.model.position.x, 0, waypoint.z - this.model.position.z).normalize();

                    const separation = new THREE.Vector3(0, 0, 0);
                    for (const other of allGuards) {
                        if (other === this || !other.model?.visible) continue;
                        const diff = new THREE.Vector3().subVectors(other.model.position, this.model.position);
                        diff.y = 0;
                        const ahead = direction.dot(diff);
                        const clearance = this.radius + other.radius + 3;
                        if (ahead <= 0 || ahead > clearance + 8) continue;
                        const lateral = direction.x * diff.z - direction.z * diff.x;
                        if (Math.abs(lateral) >= clearance) continue;
                        const steer = (lateral < 0 ? 1 : -1) * (1 - Math.abs(lateral) / clearance)
                            * Math.min(2, (clearance + 8 - ahead) / 4);
                        separation.x -= direction.z * steer;
                        separation.z += direction.x * steer;
                    }

                    const moveDirection = new THREE.Vector3().addVectors(direction, separation);
                    moveDirection.y = 0;
                    if (moveDirection.lengthSq() < 0.04) moveDirection.copy(direction);

                    if (moveDirection.lengthSq() > 0.001) {
                        moveDirection.normalize();

                        const targetRotation = Math.atan2(moveDirection.x, moveDirection.z);
                        // A non-finite rotation must never trap the render loop in angle wrapping.
                        if (!Number.isFinite(this.model.rotation.y)) this.model.rotation.y = targetRotation;
                        const rotationDiff = Math.atan2(
                            Math.sin(targetRotation - this.model.rotation.y),
                            Math.cos(targetRotation - this.model.rotation.y));

                        const turnResponse = TURN_SPEED;
                        this.model.rotation.y += rotationDiff * Math.min(1, turnResponse * delta);

                        // Continue along the steering vector while the model turns; do not
                        // throttle her translation by the angle between old and new headings.
                        this.model.position.addScaledVector(moveDirection, this.currentWalkSpeed * delta);
                    }
                } else if (!this.groupPatternTarget) {
                    this.pickNewTarget();
                }
                }

                if (this.haloGroup) {
                    const isActive = (this.state === 'entering' || this.state === 'walking');
                    const targetHaloScale = isActive ? 1.0 : 0.0;
                    
                    this.currentHaloScale += (targetHaloScale - this.currentHaloScale) * delta * 5.0;
                    
                    if (this.currentHaloScale > 0.01) {
                        this.haloGroup.visible = true;
                        this.haloGroup.scale.set(this.currentHaloScale, this.currentHaloScale, this.currentHaloScale);
                    } else {
                        this.haloGroup.visible = false;
                    }
                    
                    this.haloGroup.position.copy(this.model.position);
                    
                    const forwardDist = 4.5;
                    const forwardOffset = new THREE.Vector3(0, 0, forwardDist).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.model.rotation.y);
                    this.haloGroup.position.add(forwardOffset);

                    this.haloGroup.position.y += 17.0;
                    this.haloGroup.position.y += Math.sin(clock.getElapsedTime() * 3 + this.id) * 0.3; 
                    this.haloGroup.rotation.y += delta * 2.0; 
                }

                if (this.model && this.state !== 'entering' && this.state !== 'waiting') {
                    this.model.position.y = this.groundY;
                }
            }
        }

        function updateCupidIdCard(guardIndex) {
            const guard = guardsById[guardIndex];
            const overlay = document.getElementById('cupid-id-overlay');
            if (!guard || !overlay) return;
            document.getElementById('cupid-id-name').textContent = guard.guardName;
            const headshot = document.getElementById('cupid-id-headshot');
            if (headshot) {
                const headshotSource = CUPID_HEADSHOTS[guardIndex - 1] || CUPID_HEADSHOTS[0];
                headshot.alt = `${guard.guardName} headshot`;
                if (headshot.dataset.source !== headshotSource) {
                    headshot.dataset.source = headshotSource;
                    const cachedImage = getCupidHeadshot(headshotSource);
                    const applyHeadshot = () => {
                        if (
                            activeCupidCardGuardId === guardIndex &&
                            headshot.dataset.source === headshotSource
                        ) {
                            headshot.src = headshotSource;
                        }
                    };
                    if (cachedImage?.complete && cachedImage.naturalWidth > 0) {
                        applyHeadshot();
                    } else {
                        headshot.removeAttribute('src');
                        if (cachedImage) {
                            cachedImage.decode().then(applyHeadshot).catch(applyHeadshot);
                        } else {
                            applyHeadshot();
                        }
                    }
                }
            }
            document.getElementById('cupid-behavior').textContent = 'Obstructive';
            document.getElementById('cupid-ability').textContent = 'Encirclement';
            document.getElementById('cupid-trait').textContent = 'Eliminable';
            document.getElementById('cupid-trait-value').textContent = 'No';
        }

        function openCupidIdCard(guardIndex, rosterPortrait = true) {
            const guard = guardsById[guardIndex];
            activeCupidCardGuardId = guardIndex;
            if (rosterPortrait && !guard.model?.visible) {
                const headshot = CUPID_HEADSHOTS[guardIndex - 1] || CUPID_HEADSHOTS[0];
                sceneRoot.style.setProperty('--cupid-portrait-image', `url("${headshot}")`);
            } else {
                sceneRoot.style.removeProperty('--cupid-portrait-image');
            }
            focusOnGuard(guard, rosterPortrait);
            syncScenePause();
            updateCupidIdCard(guardIndex);
            showCupidIdOverlay(rosterPortrait);
        }

        function openIdiaIdCard() {
            const model = idiaPlayer.presenting ? null : idiaPlayer.visibleModel;
            if (!model) return;
            closeCupidIdCard();
            idiaIdCamera = { position: camera.position.clone(), target: controls.target.clone() };
            const bounds = new THREE.Box3().setFromObject(model);
            const height = bounds.max.y - bounds.min.y;
            const target = bounds.getCenter(new THREE.Vector3());
            target.y = bounds.min.y + height * 0.80;
            const portraitTarget = model.worldToLocal(target);
            const focusDistance = Math.max(controls.minDistance, height * 1.1) / 1.35;
            focusOnGuard({ model, focusTarget: portraitTarget, portraitTarget, focusDistance }, true);
            sceneRoot.style.removeProperty('--cupid-portrait-image');
            const fund = document.querySelector('.venus-fund').dataset;
            document.getElementById('venus-fund-name').textContent = fund.label;
            document.getElementById('venus-fund-percent').textContent = fund.percent + '%';
            setIdiaLabel(document.getElementById('cupid-id-name'), idiaName());
            syncScenePause();
            document.getElementById('idia-id-type').textContent = alternatePlayer ? '' :
                selectedIdia === 'B' ? 'B: Biped' : 'Q: Quadruped';
            showCupidIdOverlay(true);
        }

        function showCupidIdOverlay(rosterPortrait) {
            const overlay = document.getElementById('cupid-id-overlay');
            const card = document.getElementById('cupid-id-card');
            if (card) {
                card.scrollTop = 0;
                card.toggleAttribute('data-idia', Boolean(idiaIdCamera));
                document.getElementById('cupid-profile').hidden = Boolean(idiaIdCamera);
                document.getElementById('idia-id-stats').hidden = !idiaIdCamera;
            }
            sceneRoot.classList.toggle('cupid-roster-portrait', rosterPortrait);
            overlay?.classList.add('visible');
            overlay?.setAttribute('aria-hidden', 'false');
            overlay?.removeAttribute('inert');
            card?.focus({ preventScroll: true });
        }

        window.addEventListener('venus-open-cupid-id', (event) => {
            const guardIndex = CUPID_STEP_IDS.indexOf(event.detail?.cupidId);
            if (guardsById[guardIndex]) openCupidIdCard(guardIndex);
        });

        function closeCupidIdCard() {
            const overlay = document.getElementById('cupid-id-overlay');
            overlay?.classList.remove('visible');
            overlay?.setAttribute('aria-hidden', 'true');
            overlay?.setAttribute('inert', '');
            sceneRoot.classList.remove('cupid-roster-portrait');
            activeCupidCardGuardId = null;
            if (idiaIdCamera) {
                cameraFocusTransition = null;
                camera.position.copy(idiaIdCamera.position);
                controls.target.copy(idiaIdCamera.target);
                controls.update();
                idiaIdCamera = null;
            }
            syncScenePause();
        }

        document.getElementById('cupid-id-overlay')?.addEventListener('click', (event) => {
            if (event.target === event.currentTarget) closeCupidIdCard();
        });
        document.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape' || (activeCupidCardGuardId === null && !idiaIdCamera)) return;
            event.preventDefault();
            event.stopPropagation();
            closeCupidIdCard();
        });



        window.addEventListener('pagehide', flushCupidStepCounts);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) void syncCupidStepCounts();
        });

        function updateEpisodeTimecode() {
            const isCompleted = gameOver || Boolean(bblCinematic?.active) ||
                fundDialog?.dataset?.phase === 'decision' || fundDialog?.dataset?.phase === 'complete';
            if (exploring || !episodeTimecode || sceneEntry?.getAttribute('aria-hidden') === 'true') return;
            if (episodeStartedAt === null) {
                episodeStartedAt = sceneTime;
                void refreshCupidStepCounts();
                window.setInterval(() => void syncCupidStepCounts(), 15_000);
                window.setInterval(() => void refreshCupidStepCounts(), 30_000);
                document.getElementById('controls-container')?.classList.add('visible');
                showGoal('listen');
            }
            const elapsedSeconds = (fundDialog?.dataset?.phase === 'factory' || fundDialog?.dataset?.chapter === '2')
                ? Math.max(0, Math.floor(sceneTime - episodeStartedAt)) : Math.floor(chapterTimer.elapsed);
            episodeTimecode.dataset.elapsedSeconds = String(elapsedSeconds);
            if (isCompleted) return;
            if (fundDialog?.dataset?.phase !== 'factory') {
                renderChapterTimer(episodeTimecode, chapterTimer);
                return;
            }
            // Chapter II retains the existing elapsed clock, without a time limit.
            episodeTimecode.dataset.urgency = 'normal';
            episodeTimecode.dataset.running = 'false';
            episodeTimecode.setAttribute('aria-label', 'Elapsed time');
            if (elapsedSeconds === displayedEpisodeSeconds) return;
            displayedEpisodeSeconds = elapsedSeconds;
            const minutes = Math.floor(elapsedSeconds / 60);
            const seconds = elapsedSeconds % 60;
            episodeTimecode.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        }

        const loader = new GLTFLoader();
        
        const dracoLoader = new DRACOLoader();
        dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.158.0/examples/jsm/libs/draco/');
        loader.setDRACOLoader(dracoLoader);
        bronzeHead = await loadBronzeHead(THREE, loader, street.chairHeight * 0.46);
        window.addEventListener('pagehide', () => bronzeHead.dispose(), { once: true });

        const orangeCupidUrl = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/cupid-igun.glb';
        const wakaUrl = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/waka.glb';
        const createMetalEnvMap = colors => createMetalEnvironment(THREE, colors);
        const silverEnvMap = createMetalEnvMap(['#020305', '#ffffff', '#11151b', '#eeeeff']);
        setMotorcycleReflections(silverEnvMap, THREE);
        street.lightMotorcycles(motorcycles);
        const clinicDoorEnvMap = createMetalEnvMap(['#222630', '#ffffff', '#7a8a9e', '#fff4dc']);
        const initialClinicGeometry = street.cinematicClinic?.();
        permanentClinicDoor = initialClinicGeometry
            ? createClinicDoor({ THREE, clinic: initialClinicGeometry, envMap: clinicDoorEnvMap })
            : null;
        if (permanentClinicDoor) {
            rotatingWorld.add(permanentClinicDoor.group);
            permanentClinicDoor.setPower(!streetBlackout);
        }

        const { applyCastFill, applyRimGlow } = createCastLighting(THREE, rimStrength);

        const stylePreview = createStylePreview(THREE, scene, renderer);
        const cupidFinishes = createCupidFinishes(THREE, cupidColor);
        const venusStyle = createVenusStyle(THREE, loader, stylePreview, cupidFinishes.ear);
        const collectionPassengers = [];
        function positionCollectionPassengers() {
            for (const passenger of collectionPassengers) {
                const { model, forGoldBalls } = passenger;
                const pose = street.collectionBusPassengerPose(forGoldBalls);
                passenger.bus = pose?.bus;
                model.visible = Boolean(pose);
                if (!pose) continue;
                passenger.setVehicleType?.(pose.vehicleType);
                const { x, y, z, yaw } = pose;
                model.position.set(x, y, z);
                model.rotation.y = yaw;
            }
        }

        // Opt in with ?debugCollision=1. No debug meshes are allocated otherwise.
        let collisionOverlay;
        function updateCollisionOverlay() {
            if (!collisionOverlay) {
                const { buildingColliders, obstacles, entranceZ, playerRadius } = street.collisionDebugGeometry;
                const group = new THREE.Group();
                const wire = (boxes, color) => {
                    const vertices = [];
                    for (const [left, bottom, near, right, top, far] of boxes) {
                        const corners = [];
                        for (const y of [bottom, top]) for (const z of [near, far])
                            for (const x of [left, right])
                                corners.push([x * street.scale, GROUND_LEVEL + y * street.scale, (entranceZ - z) * street.scale]);
                        for (const index of [0, 1, 2, 3, 4, 5, 6, 7])
                            for (const bit of [1, 2, 4])
                                if (!(index & bit)) vertices.push(...corners[index], ...corners[index | bit]);
                    }
                    const geometry = new THREE.BufferGeometry();
                    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
                    group.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color })));
                };
                wire(buildingColliders, 0xffad48);
                wire(obstacles.map(([x, z, X, Z]) => [x, .03, z, X, .03, Z]), 0x53d9ff);
                const characterBounds = new THREE.Group();
                group.add(characterBounds);
                rotatingWorld.add(group);
                const ring = new THREE.EdgesGeometry(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true));
                const material = new THREE.LineBasicMaterial({ color: 0x9cff89 });
                collisionOverlay = { characterBounds, ring, material, playerRadius };
            }
            const { characterBounds, ring, material, playerRadius } = collisionOverlay;
            const actors = [
                { model: idiaPlayer.visibleModel, radius: playerRadius * street.scale, height: idiaPlayer.height || 11 },
                ...guards.map(g => ({ model: g.model, radius: g.bodyRadius ?? g.radius, height: 12 })),
            ];
            actors.forEach(({ model, radius, height }, index) => {
                let boundary = characterBounds.children[index];
                if (!boundary) {
                    boundary = new THREE.LineSegments(ring, material);
                    characterBounds.add(boundary);
                }
                boundary.visible = Boolean(model?.visible && radius > 0);
                if (!boundary.visible) return;
                boundary.position.copy(model.position);
                boundary.position.y += height / 2;
                boundary.scale.set(radius, height, radius);
            });
            for (let i = actors.length; i < characterBounds.children.length; i++) characterBounds.children[i].visible = false;
        }
        const showCollisionOverlay = new URLSearchParams(window.location.search).get('debugCollision') === '1';
        let cinematicLookFailed = false;

        function renderEpisodeFrame() {
            const renderStartedAt = performance.now();
            cinematicLook.beginFrame();
            if (showCollisionOverlay) updateCollisionOverlay();
            const roof = street.collectionVehicleRoof();
            collectionCargo.position.set(roof.x, roof.y, roof.z);
            collectionCargo.rotation.y = roof.yaw;
            loadWaitingCash();
            for (const [vehicle, cargo] of francCargo) {
                const roof = street.cashVehicleRoof(vehicle);
                cargo.position.set(roof.x, roof.y, roof.z);
                cargo.rotation.y = roof.yaw;
            }
            positionCollectionPassengers();
            stylePreview.frame();
            const shadowFrameDt = Math.min(0.1, Math.max(0.004, (renderStartedAt - (renderEpisodeFrame.lastAt || renderStartedAt)) / 1000));
            const shadowCenter = idiaPlayer.visibleModel?.getWorldPosition(idiaShadowCenter);
            const shadowLight = shadowCenter && street.shadowLightAt ? street.shadowLightAt(shadowCenter) : null;
            idiaShadowFollow.update(shadowCenter ?? null, shadowLight, shadowFrameDt);
            if (shadowLight) {
                const alphaBlend = 1 - Math.exp(-shadowFrameDt * 6);
                shadowPlane.material.opacity += (shadowLight.opacity * 0.82 - shadowPlane.material.opacity) * alphaBlend;
            }
            shadowPlane.position.set(shadowCenter?.x ?? 0, GROUND_LEVEL + 0.04, shadowCenter?.z ?? 0);
            perchShadow.update(keyLight.castShadow && shadowCenter ? idiaPlayer.shadowSurface : null,
                idiaShadowFollow.offset, idiaPlayer.height);
            for (const ensemble of memberEnsembles) {
                if (ensemble.disposed) memberEnsembles.delete(ensemble);
                else ensemble.settleBangles(isPaused || isInfoModalOpen() ? 0 : shadowFrameDt);
            }
            updateCharacterContactShadows(shadowCenter ?? null, shadowLight?.opacity ?? shadowPlane.material.opacity);
            playBangles(idiaPlayer.settleBangles(isPaused || isInfoModalOpen() ? 0 : Math.min(.1, (renderStartedAt - (renderEpisodeFrame.lastAt || renderStartedAt)) / 1000)));
            const rosterPortrait = sceneRoot.classList.contains('cupid-roster-portrait');
            vanityMirror.update({ player: idiaPlayer, viewer: camera, delta: shadowFrameDt,
                enabled: settings.quality !== 'Low' && !homeWorld?.inside && !rosterPortrait && !introCinematic?.active && !bblCinematic?.active });
            const focused = rosterPortrait;
            const hiddenModels = focused
                ? guards.filter(guard => guard.id !== activeCupidCardGuardId && guard.model?.visible).map(guard => guard.model)
                : [];
            hiddenModels.forEach(model => { model.visible = false; });
            try {
                if (rosterPortrait) {
                    const width = container.clientWidth;
                    const height = container.clientHeight;
                    // The oval's left anchor is its center after the CSS translation.
                    if (width && height && cupidIdPortrait) {
                        camera.setViewOffset(width, height, width / 2 - cupidIdPortrait.offsetLeft, 0, width, height);
                    }
                }
                followStreetPower();
                starField.update({
                    delta: shadowFrameDt, power: street.powerAt(camera.position).level, height: renderer.domElement.height,
                    still: settings.reduced, visible: settings.visuals && !rosterPortrait && !homeWorld?.inside,
                });
                if (homeWorld?.inside) homeWorld.render(renderer, camera);
                else street.frame(scene, camera, idiaPlayer.visibleModel?.position, settings.reduced || (!introCinematic?.active && (isPaused || isInfoModalOpen())), guards, inspectionDialog.open && !settings.reduced, bblCinematic?.speed ?? 1);
                const cinematicPreset = introCinematic?.active ? introCinematic.phase : bblCinematic?.active ? 'clinic' : null;
                if (!cinematicLookFailed) {
                    try {
                        cinematicLook.render(Math.min(0.1, (renderStartedAt - (renderEpisodeFrame.lastAt || renderStartedAt)) / 1000), cinematicPreset);
                    } catch (error) {
                        cinematicLookFailed = true;
                        console.error('Scene grading disabled after a rendering error', error);
                    }
                }
                renderEpisodeFrame.lastAt = renderStartedAt;
                syncStreetAudio();
            } finally {
                cinematicLook.endFrame();
                if (rosterPortrait && !introCinematic?.active) frameGameplayCamera();
                hiddenModels.forEach(model => { model.visible = true; });
            }
        }

        encirclement = createCupidEncirclement({
            THREE,
            world: rotatingWorld,
            groundLevel: GROUND_LEVEL,
            color: cupidColor,
            street,
            collectDuration: CUPID_ENCIRCLEMENT_COLLECT_SECONDS,
            onCupidCollect: handleCupidCollectBronze,
            onLock: ({ mode } = {}) => {
                const variant = idiaPlayer?.variant || selectedIdia;
                if (mode === 'item') {
                    behaviorCoach.onCupidGuardItem({ variant });
                } else {
                    behaviorCoach.onCupidEncircle({ variant });
                }
            },
            onEscape: ({ method, mode } = {}) => {
                if (method === 'jump' || method === 'ride') {
                    playRingEscapeCue();
                    if (mode === 'venus') cupidRingAudio.playScatter(encirclement.count);
                    else cupidRingAudio.stop();
                } else {
                    cupidRingAudio.stop();
                }
                behaviorCoach.onRingEscape({ method, mode });
            },
        });
        const contacts = createCharacterContacts(street, guards, GROUND_LEVEL, encirclement);
        const sharedCharacterAssets = createSharedCharacterAssetStore({
            loader,
            SkeletonUtils,
            modelUrls: { B: MODEL_URL, Q: Q_MODEL_URL },
        });
        function getVenusAmbientTargets(position, riddenVehicle) {
            const results = [];
            const announcement = auctionPanel?.dataset.announcing;
            const nearestVisible = (items, range, pointFor, prefer = () => 0) => {
                let best = null, score = Infinity;
                for (const item of items) {
                    const point = pointFor(item);
                    if (!point) continue;
                    const distance = Math.hypot(point.x - position.x, point.z - position.z);
                    const rank = distance - prefer(item);
                    if (distance <= range && rank < score && street.lineClear(position, point, .05)) {
                        best = point;
                        score = rank;
                    }
                }
                return best;
            };
            if (announcement && !streetBlackout) {
                const speaker = nearestVisible(restitutionPaSpeakers, street.scale * 13, point => point);
                if (speaker) results.push({ ...speaker, kind: 'radio', id: announcement });
            }
            const bronze = nearestVisible(updateFundPickups?.getNearbyCandidates?.(position, announcement) ?? [],
                11.5, point => point, point => point.announced ? 6 : 0);
            if (bronze) results.push({ ...bronze, y: bronze.worldY, kind: 'bronze' });
            const vehicle = nearestVisible(street.vehicles, street.scale * 4.5, car => {
                if (car === riddenVehicle || car.remove || Math.abs(car.v ?? 0) < .75) return null;
                return { id: car, x: car.x * street.scale, y: GROUND_LEVEL + 1.25 * street.scale,
                    z: (street.entranceZ - car.z) * street.scale };
            });
            if (vehicle) results.push({ ...vehicle, kind: 'vehicle' });
            return results;
        }

        const venusThreatContext = { guards, encircled: false, harassing: false, enabled: false };
        // At home she bumps into the walkers there, not the people of the street.
        let homeContacts = null;
        idiaPlayer = createIdiaPlayer({
            contacts: { ...contacts, movePlayer: (...step) => (homeWorld?.inside ? homeContacts : contacts).movePlayer(...step) },
            style: venusStyle,
            street, roofCargoHeight,
            jumpBoost: () => (encirclement.shouldBoostJump(idiaPlayer?.visibleModel?.position) ? 8.8 : 0),
            isEncircled: () => encirclement.isTrapped(),
            getAmbientTargets: getVenusAmbientTargets,
            getNotice: () => venusNotice && venusNotice.until > sceneTime ? venusNotice : null,
            getMirror: () => {
                const mirror = vanityMirror.current;
                return mirror && { id: `${mirror.vehicle.plateNumber}:${mirror.side}`, x: mirror.x, y: mirror.y, z: mirror.z };
            },
            getThreatContext: () => {
                venusThreatContext.guards = guards;
                venusThreatContext.encircled = encirclement.isTrapped();
                venusThreatContext.harassing = encirclement.isHarassing();
                venusThreatContext.enabled = Boolean(
                    !tutorial.suspended &&
                    !exploring &&
                    cupidEntranceComplete &&
                    !introCinematic?.active &&
                    !bblCinematic?.active &&
                    !sb2DevPreview?.active &&
                    !cameraFocusTransition &&
                    fundDialog.dataset.phase !== 'decision' &&
                    fundDialog.dataset.phase !== 'complete',
                );
                return venusThreatContext;
            },
            onRelocate: () => {
                cupidRingAudio.stop();
                encirclement.reset(guards);
            },
            THREE, loader,
            loadSharedAsset: (key, onProgress) => sharedCharacterAssets.acquireClone(key, onProgress),
            world: rotatingWorld, camera, controls, groundLevel: GROUND_LEVEL, silverEnvMap, createMetalEnvMap, applyRimGlow, applyCastFill, cupidColor,
            reducedMotion: () => settings.reduced,
            visuals: () => settings.visuals,
            allowed: () => sceneEntry.isConnected,
            ownsCamera: () => !cameraFocusTransition && !denialCinematic?.active && !introCinematic?.active && !bblCinematic?.active && !sb2DevPreview?.active,
            onHeelStrike: playHeelClick,
            onRoofKnock: playRoofKnock,
            onBodyFall: playBodyFall,
            onLegSwing: playLegSwing,
            onGumSound: playGum,
            onGameplayAction: action => {
                tutorial.observe(action);
            },
            onTutorialSkip: () => sceneRoot.querySelector('#skip-gameplay-tutorial')?.click(),
            onInputDevice: mode => { gameplayInputMode = mode; tutorial.setInputMode(mode); },
            onTravel: distance => { if (!tutorial.suspended && !exploring && !homeWorld?.inside) recordTravel(distance); },
            canMove: () => !extractionRecognition && !introCinematic?.active && !sb2DevPreview?.active && !bblCinematic?.active && !gameOver && episodeStartedAt !== null && !document.getElementById('players-dialog')?.open && !isPaused && !document.hidden && !isInfoModalOpen(),
            status: document.getElementById('idia-player-status'),
        });

        const homeVeil = document.createElement('div');
        homeVeil.id = 'home-veil';
        homeVeil.setAttribute('aria-hidden', 'true');
        sceneRoot.append(homeVeil);
        // Home has no landmarks, so there is always a way straight back.
        const homeExit = document.createElement('button');
        homeExit.id = 'home-exit';
        homeExit.type = 'button';
        homeExit.innerHTML = '<kbd aria-hidden="true">H</kbd><span>Back to the street</span>';
        homeExit.setAttribute('aria-keyshortcuts', 'H');
        sceneRoot.append(homeExit);
        // Within the dancers' ring she may dance with them.
        const homeDance = document.createElement('button');
        homeDance.id = 'home-dance';
        homeDance.type = 'button';
        homeDance.hidden = true;
        homeDance.innerHTML = '<kbd aria-hidden="true">E</kbd><span>Dance with them</span>';
        homeDance.setAttribute('aria-keyshortcuts', 'E');
        sceneRoot.append(homeDance);
        const atHomeFreely = () => !isPaused && !isInfoModalOpen() && !document.querySelector('dialog[open]') && homeWorld?.inside;
        const danceAtHome = () => {
            if (!atHomeFreely() || !homeWorld.canDance) return false;
            homeWorld.dance();
            return true;
        };
        homeDance.addEventListener('click', () => { danceAtHome(); homeDance.blur(); });
        const pickDanceStyle = style => Boolean(atHomeFreely() && homeWorld.danceStyle(style));
        let homeMoves = null;
        function updateHomeDance() {
            const shown = Boolean(homeWorld?.inside && homeWorld.canDance), says = homeWorld?.dancing ? 'Stop dancing' : 'Dance with them';
            if (homeDance.hidden === shown) homeDance.hidden = !shown;
            if (homeDance.lastElementChild.textContent !== says) homeDance.lastElementChild.textContent = says;
            if (!homeMoves && shown) {
                homeMoves = createDancePanel({
                    styles: homeWorld.styles, onPick: move => atHomeFreely() && homeWorld.pressMove(move),
                });
                sceneRoot.append(homeMoves.element);
            }
            homeMoves?.update({ shown, dancing: homeWorld?.dancing, move: homeWorld?.move });
        }
        const leaveHome = () => !isPaused && !isInfoModalOpen() && !document.querySelector('dialog[open]') && homeWorld?.leave();
        homeExit.addEventListener('click', () => { leaveHome(); homeExit.blur(); });
        window.addEventListener('keydown', event => {
            const style = /^(?:Digit|Numpad)([0-9])$/.exec(event.code)?.[1];
            if ((event.code !== 'KeyH' && event.code !== 'KeyE' && !style) || event.shiftKey && style || event.repeat || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
                event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
            if (style ? atHomeFreely() && homeWorld.pressMove(style === '0' ? null : style - 1) : event.code === 'KeyE' ? danceAtHome() : leaveHome()) event.preventDefault();
        });
        homeWorld = createHomeWorld({
            THREE, loader, cloneModel: SkeletonUtils.clone, scene, world: rotatingWorld, street, groundLevel: GROUND_LEVEL,
            envMap: silverEnvMap, veil: homeVeil, getPlayer: () => idiaPlayer, still: () => settings.reduced,
            getAudio: () => ({
                context: audioCtx, output: masterGainNode, level: settings.ambience / 100,
                enabled: globalVolume > 0 && !document.hidden && !isPaused && !isInfoModalOpen(),
            }),
            canEnter: () => cupidEntranceComplete && !tutorial.suspended && !gameOver && !idiaPlayer.ride && !idiaPlayer.presenting &&
                !fundDialog.open && !denialCinematic?.active && !cameraFocusTransition &&
                fundDialog.dataset.phase !== 'decision' && fundDialog.dataset.phase !== 'complete',
            // Nothing is shown over the white: what belongs on screen fades in once Venus can be seen.
            onVeil: veiled => {
                sceneRoot.toggleAttribute('data-crossing', veiled);
                if (!veiled) for (const item of sceneRoot.querySelectorAll(HOME_HIDES))
                    item.animate?.([{ opacity: 0 }, {}], { duration: 450, delay: 250, fill: 'backwards', easing: 'ease-out' });
            },
            // The clock, the traffic and the announcements all wait while she is home.
            onCross: atHome => {
                sceneRoot.toggleAttribute('data-at-home', atHome);
                interactionPrompts.hide();
                if (atHome) {
                    stopStreetAudio();
                    cupidRingAudio.stop(true);
                    syncRestitutionPaAudio(true);
                }
                window.dispatchEvent(new Event(atHome ? 'venus-pause' : 'venus-resume'));
            },
        });
        if (homeWorld) homeContacts = createCharacterContacts(street, homeWorld.walkers, GROUND_LEVEL);
        function ensureMovingHandover() {
            movingHandover ??= createRB2MovingHandover({
                THREE, world: rotatingWorld, bronzeHead, street, groundLevel: GROUND_LEVEL, extraction: highValueExtraction,
                player: idiaPlayer,
                getPassenger: () => extractionRidersReady && extractionRiders[1] && extractionMotorcycle
                    ? { root: extractionRiders[1].root,
                        position: extractionMotorcycle.root.localToWorld(new THREE.Vector3(0,
                            extractionMotorcycle.seats[1].seat[1] + .48,
                            extractionMotorcycle.seats[1].seat[2])) } : null,
                getMotorcycle: () => extractionMotorcycle && street.extractionMotorcyclePose()
                    ? { root: extractionMotorcycle.root, vehicle: street.extractionMotorcyclePose().vehicle } : null,
                getReceiver: () => extractionRiders[1],
                remountReceiver: () => {
                    if (!extractionMotorcycle || !extractionRiders[1]) return;
                    const fit = extractionMotorcycle.seats[1];
                    extractionRiders[1].setMotorcyclePose(poseMotorcycleRider, {
                        ...fit, lean: .14, grip: [.23, fit.seat[1] + .17, fit.seat[2] - .08],
                    }, extractionMotorcycle.unit);
                },
                onCatch: id => {
                    if (highValueExtraction.snapshot().id !== id) return;
                    departExtractionMotorcycle();
                },
            });
            return movingHandover;
        }
        ensureMovingHandover();
        const sb2GroundProbe = new THREE.Vector3();
        const sb2Ensemble = createSb2Ensemble({
            THREE,
            world: rotatingWorld,
            assetStore: sharedCharacterAssets,
            silverEnvMap,
            colorRegistry: sb2ColorPresets,
            onHeelStrike: () => {
                if (globalVolume > 0 && !document.hidden && !isPaused && !isInfoModalOpen()) {
                    const gain = introCinematic?.active ? introCinematic.heelEmphasis : 1;
                    playHeel(audioCtx, masterGainNode, trackSceneAudioNode, gain * 0.28);
                }
            },
            groundAt: ({ x, z }) => {
                sb2GroundProbe.set(x, GROUND_LEVEL, z);
                return GROUND_LEVEL + street.elevation(sb2GroundProbe);
            },
            lightAt: pos => street.lightAt?.(pos) ?? null,
            camera,
            isPointVisible: (from, point) => street.inspectionViewClear ? street.inspectionViewClear(from, point) : true,
            glintsEnabled: () => settings.visuals && !settings.reduced,
            reducedMotion: () => settings.reduced,
        });
        memberEnsembles.add(sb2Ensemble);
        const sb2PortraitCache = createSb2PortraitCache({
            THREE,
            scene,
            renderer,
            idiaPlayer,
            ensemble: sb2Ensemble,
            venusStyle,
            colorRegistry: sb2ColorPresets,
            renderMainFrame: renderEpisodeFrame,
        });
        if (typeof window !== 'undefined') {
            window.__sb2PortraitsBridge = {
                getSnapshot: () => sb2PortraitCache.getSnapshot(),
                subscribe: listener => sb2PortraitCache.subscribe(listener),
                ensureAll: options => sb2PortraitCache.ensureAll(options),
            };
        }
        let hiddenPreviewGuards = [];
        function ensureSb2DevPreview() {
            sb2DevPreview ??= createSb2DevPreview({
                THREE,
                root: sceneRoot,
                renderer,
                camera,
                controls,
                street,
                groundLevel: GROUND_LEVEL,
                idiaPlayer,
                ensemble: sb2Ensemble,
                viewport: () => ({
                    width: container.clientWidth || window.innerWidth,
                    height: container.clientHeight || window.innerHeight,
                }),
                renderFrame: renderEpisodeFrame,
                onEnter: () => {
                    interactionPrompts.hide();
                    missionGuidance.hide();
                    if (readPrompt) readPrompt.hidden = true;
                    hiddenPreviewGuards = [];
                    for (const guard of guards) {
                        if (guard.model?.visible) {
                            guard.model.visible = false;
                            hiddenPreviewGuards.push(guard);
                        }
                    }
                    sceneRoot.dataset.sb2Preview = 'true';
                },
                onExit: () => {
                    delete sceneRoot.dataset.sb2Preview;
                    for (const guard of hiddenPreviewGuards) {
                        if (guard.model) guard.model.visible = true;
                    }
                    hiddenPreviewGuards = [];
                },
            });
            return sb2DevPreview;
        }

        const readPrompt = document.getElementById('street-read-prompt');
        const interactionPrompts = createInteractionPromptController({
            THREE,
            element: document.getElementById('world-interaction-prompt'),
            camera,
            isViewClear: (from, point, subject) => street.inspectionViewClear(from, point, subject),
        });
        const extraInteractionProviders = [];
        const signProjection = new THREE.Vector3();
        let visibleSign = null;
        let visibleSignCandidates = [];
        let resumeReadingAudio = false;
        const extractionPassengerAnchor = new THREE.Vector3();

        function readingActor() {
            return !introCinematic?.active && !bblCinematic?.active && !gameOver && !idiaPlayer.presenting && episodeStartedAt !== null && !isPaused && !document.hidden &&
                !isInfoModalOpen() && !document.getElementById('players-dialog')?.open &&
                !fundDialog?.open && !document.getElementById('auction-game-over')?.open &&
                sceneEntry.getAttribute('aria-hidden') !== 'true' ? idiaPlayer.visibleModel : null;
        }

        function updateExtractionReadiness(actor) {
            const pose = street.extractionMotorcyclePose();
            if (!actor || !highValueExtraction.canThrow() || !extractionRidersReady || !pose || pose.departing || !extractionMotorcycle) {
                extractionReadiness.clear();
                return false;
            }
            const fit = extractionMotorcycle.seats[1];
            extractionPassengerAnchor.set(0, fit.seat[1] + .48, fit.seat[2]);
            extractionMotorcycle.root.localToWorld(extractionPassengerAnchor);
            return extractionReadiness.update({
                active: true, venus: actor.position, venusHeight: idiaPlayer.height,
                passenger: extractionPassengerAnchor,
                motorcycle: pose, vehicle: pose.vehicle,
            });
        }

        function projectSignAim(x, y, z) {
            signProjection.set(x, y, z).project(camera);
            if (Math.abs(signProjection.x) > 1 || Math.abs(signProjection.y) > 1 ||
                signProjection.z < -1 || signProjection.z > 1) return null;
            return Math.hypot(signProjection.x, signProjection.y);
        }

        function updateReadableSign() {
            const actor = readingActor();
            if (tutorial.suspended && tutorial.snapshot.stage !== 3) { interactionPrompts.hide(); return; }
            if (!actor) {
                visibleSign = null;
                visibleSignCandidates = [];
            } else {
                visibleSignCandidates = street.readableSignCandidates
                    ? street.readableSignCandidates(actor.position, camera.position, projectSignAim)
                    : [];
                visibleSign = street.readableSign(actor.position, camera.position, projectSignAim);
            }
            if (readPrompt) readPrompt.hidden = true;
        }

        function updateInteractionPrompts() {
            const actor = readingActor();
            const extractionReady = updateExtractionReadiness(actor);
            if (tutorial.suspended && tutorial.snapshot.stage !== 3) { interactionPrompts.hide(); return; }
            if (!actor) {
                interactionPrompts.hide();
                return;
            }
            const candidates = [];
            const actorPos = actor.position;

            if (extractionReady) {
                const passenger = extractionReadiness.snapshot().passengerPosition;
                candidates.push({
                    id: 'extraction-ready', kind: 'extraction', key: gameplayInputMode === 'gamepad' ? 'X' : 'E',
                    label: 'THROW RB²', position: passenger,
                    distance: Math.hypot(passenger.x - actorPos.x, passenger.z - actorPos.z),
                    range: extractionReadiness.config.horizontal,
                    subject: street.extractionMotorcyclePose()?.vehicle,
                    alreadyCleared: true,
                    allowOffscreen: true,
                    priority: 1.3,
                    onTrigger: () => Boolean(updateExtractionReadiness(readingActor()) && movingHandover?.startThrow()),
                });
            }

            const droppedBronze = movingHandover?.droppedPosition();
            if (droppedBronze) {
                candidates.push({
                    id: 'dropped-high-value-rb2', kind: 'bronze',
                    key: gameplayInputMode === 'gamepad' ? 'X' : 'E', label: 'Collect RB²',
                    position: droppedBronze, distance: actorPos.distanceTo(droppedBronze),
                    range: 11.5, alreadyCleared: false, priority: 1.4,
                    onTrigger: () => movingHandover.recollect(),
                });
            }

            // 1. Gate inscriptions (posters and vehicle rear decals are not R-readable).
            const signEntries = visibleSignCandidates.length
                ? visibleSignCandidates
                : (visibleSign ? [{ sign: visibleSign }] : []);
            for (const { sign } of signEntries) {
                if (!sign?.point || sign.vehicle || sign.image) continue;
                const [sx, sy, sz] = sign.point;
                const wx = sx * street.scale;
                const wy = GROUND_LEVEL + (sy + 0.72) * street.scale;
                const wz = (street.entranceZ - sz) * street.scale;
                candidates.push({
                    id: `sign-${sign.title}`,
                    kind: 'inscription',
                    key: 'R',
                    label: 'Read Inscription',
                    position: { x: wx, y: wy, z: wz },
                    distance: Math.hypot(wx - actorPos.x, wz - actorPos.z),
                    range: (sign.range || 16) * street.scale,
                    alreadyCleared: true,
                    priority: 0.45,
                    onTrigger: () => {
                        if (openReadableSign(sign)) {
                            behaviorCoach.record('readSign');
                            return true;
                        }
                        return false;
                    },
                });
            }

            // 2. Benin Bronzes within liquidation / discovery marking reach.
            if (!exploring && !highValueExtraction.isCarrying() && updateFundPickups && fundDialog.dataset.phase !== 'decision' && fundDialog.dataset.phase !== 'complete') {
                const nearbyBronzes = updateFundPickups.getNearbyCandidates?.(actorPos, tutorial.suspended ? tutorialBronze?.id : auctionPanel.dataset.announcing, 11.5) ?? [];
                // const secondaryKey = gameplayInputMode === 'gamepad' ? 'X' : 'F';
                for (const item of nearbyBronzes) {
                    // const isStarred = starredBronzes.isMarked(item.id);
                    candidates.push({
                        id: `bronze-${item.id}`,
                        kind: 'bronze',
                        key: tutorial.suspended && gameplayInputMode === 'gamepad' ? 'X' : 'E',
                        label: 'Liquidate',
                        name: item.lot.name,
                        nameLabel: item.nameLabel,
                        position: { x: item.x, y: item.y, z: item.z },
                        distance: item.distance,
                        range: 11.5,
                        priority: item.announced ? 0.58 : 0.34,
                        onTrigger: () => updateFundPickups.collectById(item.id),
                        // Contextual F / controller mark-location trigger is paused.
                        // secondary: tutorial.suspended ? null : {
                        //     key: secondaryKey,
                        //     label: isStarred ? 'Unmark Location' : 'Mark Location',
                        //     iconHtml: starIconSvg({ filled: isStarred, size: 15 }),
                        //     marked: isStarred,
                        //     onTrigger: () => toggleStarredBronze(item),
                        // },
                    });
                }
            }

            // 3. Nearby moving or parked buses and kekes that Venus can board.
            // The existing interaction prompt handles a rejected bus handoff without
            // consuming the carried Bronze or changing the fund.
            if (highValueExtraction.canThrow()) {
                let nearestBus = null, nearestDistance = Infinity;
                for (const vehicle of street.vehicles ?? []) {
                    if (vehicle.remove || vehicle.type !== 'bus') continue;
                    const distance = Math.hypot(vehicle.x * street.scale - actorPos.x,
                        (street.entranceZ - vehicle.z) * street.scale - actorPos.z);
                    if (distance < nearestDistance) { nearestBus = vehicle; nearestDistance = distance; }
                }
                if (nearestBus && nearestDistance <= 20) {
                    candidates.push({
                        id: 'high-value-bus-transfer', kind: 'vehicle', key: 'E',
                        label: 'Transfer RB²',
                        position: { x: nearestBus.x * street.scale,
                            y: GROUND_LEVEL + 2 * street.scale,
                            z: (street.entranceZ - nearestBus.z) * street.scale },
                        distance: nearestDistance, range: 20, priority: .64,
                        subject: nearestBus,
                        onTrigger: () => {
                            if (highValueExtraction.attemptRegularBusTransfer().kind !== 'rejected') return false;
                            notify('highValueBusDenied');
                            return true;
                        },
                    });
                }
            }
            if (!idiaPlayer.ride && street.vehicles) {
                for (const vehicle of street.vehicles) {
                    if (vehicle.remove) continue;
                    const vx = vehicle.x * street.scale;
                    const vz = (street.entranceZ - vehicle.z) * street.scale;
                    const distance = Math.hypot(vx - actorPos.x, vz - actorPos.z);
                    const isBus = vehicle.type === 'bus';
                    const maxBoardRange = isBus ? 38 : 28;
                    if (distance > maxBoardRange) continue;
                    candidates.push({
                        id: `vehicle-${vehicle.type}-${vehicle.index}`,
                        kind: 'vehicle',
                        key: 'Space',
                        label: isBus ? 'Board Bus' : 'Board Keke',
                        position: {
                            x: vx,
                            y: GROUND_LEVEL + (isBus ? 3.35 : 2.15) * street.scale,
                            z: vz,
                        },
                        distance,
                        range: maxBoardRange,
                        subject: vehicle,
                        priority: 0.14,
                        onTrigger: () => idiaPlayer.triggerJump?.(),
                    });
                }
            }

            // 4. Extensible providers for future interactive world objects (e.g., power-up pickups).
            for (const provide of extraInteractionProviders) {
                const items = provide(actorPos);
                if (Array.isArray(items)) candidates.push(...items);
            }

            interactionPrompts.update({
                active: true,
                actorPos,
                actorYaw: actor.rotation?.y,
                candidates: tutorial.suspended ? candidates.filter(candidate => candidate.kind === 'bronze') : candidates,
            });
        }

        function openReadableSign(sign) {
            if (!sign) {
                camera.updateMatrixWorld();
                updateReadableSign();
                sign = visibleSign;
            }
            if (!sign || sign.image) return false;
            const { title, transcript, aspectRatio } = sign;
            const image = sign.artworkURL?.() ?? sign.image;
            const artwork = readingDialog.querySelector('img');
            readingDialog.setAttribute('aria-label', title);
            const inscription = readingDialog.querySelector('p');
            inscription.hidden = Boolean(image);
            inscription.textContent = image ? '' : transcript;
            artwork.alt = image ? transcript : '';
            artwork.hidden = !image;
            artwork.toggleAttribute('data-vehicle-lettering', Boolean(image && aspectRatio));
            if (aspectRatio) artwork.style.setProperty('--lettering-aspect', String(aspectRatio));
            if (image) artwork.src = image;
            else artwork.removeAttribute('src');
            readingDialog.showModal();
            resumeReadingAudio = audioCtx?.state === 'running';
            if (resumeReadingAudio) audioCtx.suspend().catch(() => {});
            if (readPrompt) readPrompt.hidden = true;
            interactionPrompts.hide();
            visibleSign = null;
            notices.showStatsHint('Click or press Esc to exit');
            return true;
        }

        readPrompt?.addEventListener('click', () => openReadableSign());
        window.addEventListener('keydown', event => {
            if (readingDialog.open && event.key === 'Escape') {
                event.preventDefault();
                event.stopImmediatePropagation();
                readingDialog.close();
                return;
            }
            if (event.repeat || event.defaultPrevented ||
                event.altKey || event.ctrlKey || event.metaKey ||
                event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
            gameplayInputMode = 'keyboard';
            if (event.code === 'KeyE') {
                const activePrompt = interactionPrompts.getActive();
                if ((activePrompt?.key === 'E' || activePrompt?.kind === 'extraction' || activePrompt?.id === 'dropped-high-value-rb2' || (tutorial.suspended && activePrompt?.kind === 'bronze')) && interactionPrompts.triggerActive()) {
                    event.preventDefault();
                }
                return;
            }
            // Contextual F mark-location trigger is paused.
            // if (event.code === 'KeyF') {
            //     const activePrompt = interactionPrompts.getActive();
            //     if (activePrompt?.secondary && interactionPrompts.triggerSecondary()) {
            //         event.preventDefault();
            //     }
            //     return;
            // }
            if (event.code !== 'KeyR') return;
            if (readingDialog.open) {
                event.preventDefault();
                readingDialog.close();
            } else {
                const activePrompt = interactionPrompts.getActive();
                if (activePrompt?.key === 'R' && interactionPrompts.triggerActive()) {
                    event.preventDefault();
                } else if (openReadableSign()) {
                    behaviorCoach.record('readSign');
                    event.preventDefault();
                }
            }
        }, { capture: true });
        readingDialog.addEventListener('click', () => readingDialog.close());
        readingDialog.addEventListener('cancel', event => {
            event.preventDefault();
            readingDialog.close();
        });
        readingDialog.addEventListener('close', () => {
            notices.showStatsHint('');
            if (resumeReadingAudio) resumeAudioContext();
            resumeReadingAudio = false;
            updateReadableSign();
            restoreGameFocus();
        });

        // Profile modal records customization visits; HUD power-ups activate immediately without pausing.
        document.getElementById('players-btn')?.addEventListener('click', () => {
            behaviorCoach.record('openPlayerMenu');
        });
        document.getElementById('players-dialog')?.addEventListener('close', () => {
            if (pendingUpgrade) {
                behaviorCoach.record('equipUpgrade');
                notify('activated', pendingUpgrade);
            }
            pendingUpgrade = null;
        });
        let pendingUpgrade = null;
        const recordTravel = createPlayerMenu(idiaPlayer, (variant, name, meta) => {
            contacts.recover(idiaPlayer);
            selectedIdia = variant;
            alternatePlayer = name;
            if (idiaRosterItem) setIdiaLabel(idiaRosterItem.querySelector('.roster-name'), idiaName());
            if (meta?.source === 'hud') {
                if (name) {
                    behaviorCoach.record('equipUpgrade');
                    notify('activated', name);
                }
            } else {
                pendingUpgrade = name;
            }
        }, syncScenePause, venusStyle, name => behaviorCoach.onUpgradeUnlocked(name), {
            onExpiring: name => notify('expiring', name),
            onReplenished: name => notify('replenished', name),
            canActivate: () => (
                !introCinematic?.active &&
                !tutorial.suspended &&
                !bblCinematic?.active &&
                !gameOver &&
                episodeStartedAt !== null &&
                sceneEntry.getAttribute('aria-hidden') !== 'true' &&
                !isPaused &&
                !document.hidden &&
                !isInfoModalOpen() &&
                !document.getElementById('players-dialog')?.open &&
                !fundDialog?.open &&
                !document.getElementById('auction-game-over')?.open
            ),
        });

        async function startSelectedIdia() {
            const choice = sceneEntry.dataset.idia;
            if (selectedIdia || !['B', 'Q'].includes(choice)) return;
            selectedIdia = choice;
            if (idiaRosterItem) setIdiaLabel(idiaRosterItem.querySelector('.roster-name'), idiaName());
            const gate = sceneEntry.dataset.retry ? street.spawn('gate') : null;
            const destination = gate ? { ...gate, heading: Math.atan2(-gate.x, -gate.z) } : null;
            await idiaPlayer.start(choice, destination);
            if (!idiaPlayer.active) throw new Error('Venus could not load');
            loadingElement.style.opacity = '0';
            entranceState = 'waiting-for-idia';
            if (typeof introCinematic !== 'undefined' && introCinematic?.active) {
                introCinematic.update(0);
                renderEpisodeFrame();
            }
        }

        function beginCupidEntrance() {
            if (entranceState !== 'waiting-for-idia' || idiaPlayer.entranceCameraActive) return;
            entranceState = 'started';
            createCupidCast(cupidAsset);
        }

        function updateIdiaProgress() {
            if (!idiaPlayer.loading) return;
            const progress = idiaPlayer.loadPercent === null ? '…' : `${idiaPlayer.loadPercent}%`;
            if (loadingElement.textContent !== progress) loadingElement.textContent = progress;
        }

        const cupidPerformanceNotice = document.getElementById('cupid-performance-notice');
        const departureProjection = new THREE.Vector3();
        let performanceDeparture = null;
        let performanceRetiredCount = 0;
        let nextPerformanceCheckAt = 0;
        let hqFrameTime = 0;
        let hqFrameCount = 0;
        let slowHQSamples = 0;

        function finishPerformanceDeparture() {
            if (!performanceDeparture) return;
            const { guard } = performanceDeparture;
            guard.performanceRetired = true;
            guard.state = 'hidden';
            guard.model.visible = false;
            guard.model.removeFromParent();
            guard.haloGroup?.removeFromParent();
            guard.mixer?.stopAllAction();
            cupidMapMarkers.get(guard.id)?.remove();
            cupidMapMarkers.delete(guard.id);
            // Remove it from the shared cast so scene changes cannot bring it back.
            guards.splice(guards.indexOf(guard), 1);
            numGuards -= 1;
            performanceDeparture = null;
            performanceRetiredCount += 1;
            nextPerformanceCheckAt = sceneTime + 8;
        }

        function hidePerformanceNotice() {
            if (performanceNoticeTimeout === null) return;
            window.clearTimeout(performanceNoticeTimeout);
            performanceNoticeTimeout = null;
            cupidPerformanceNotice.hidden = true;
            stopSceneAudioNodes();
            window.dispatchEvent(new Event('venus-performance-notice-change'));
        }

        window.addEventListener('venus-scene-change', () => {
            finishPerformanceDeparture();
            hidePerformanceNotice();
            hqFrameTime = hqFrameCount = slowHQSamples = 0;
        });

        function updateHQPerformance(delta) {
            if (performanceDeparture) {
                const { guard, direction, startedAt } = performanceDeparture;
                guard.model.position.addScaledVector(direction, 18 * Math.min(delta, 0.1));
                guard.model.getWorldPosition(departureProjection).project(camera);
                if (sceneTime - startedAt >= 7 || Math.abs(departureProjection.x) > 1.3 || departureProjection.z > 1) {
                    finishPerformanceDeparture();
                }
                return;
            }
            if (!idiaPlayer.active || idiaPlayer.presenting ||
                delta <= 0 || guards.length <= 4 || performanceRetiredCount >= 2 || sceneTime < nextPerformanceCheckAt) {
                hqFrameTime = hqFrameCount = slowHQSamples = 0;
                return;
            }

            // Require sustained slowdown before reducing the cast.
            hqFrameTime += Math.min(delta, 0.1);
            hqFrameCount += 1;
            if (hqFrameTime < 2) return;
            slowHQSamples = hqFrameTime / hqFrameCount > 1 / 30 ? slowHQSamples + 1 : 0;
            hqFrameTime = hqFrameCount = 0;
            if (slowHQSamples < 3) return;

            const candidates = guards.filter(guard =>
                guard.model?.visible && guard.hasLanded && !guard.handoffMotion);
            const guard = candidates[0];
            if (!guard) return;

            const direction = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
            direction.y = 0;
            direction.normalize();
            guard.model.getWorldPosition(departureProjection).project(camera);
            if (departureProjection.x < 0) direction.negate();
            if (guard.navAgent) {
                navigationCrowd.removeAgent(guard.navAgent);
                guard.navAgent = null;
            }
            guard.state = 'leaving-scene';
            guard.handoffMotion = true;
            if (guard.walkAction) guard.walkAction.paused = false;
            guard.model.position.y = guard.groundY;
            guard.model.rotation.y = Math.atan2(direction.x, direction.z);
            guard.walkAction?.reset().setEffectiveTimeScale(2).fadeIn(0.3).play();
            if (guard.haloGroup) guard.haloGroup.visible = false;
            performanceDeparture = { guard, direction, startedAt: sceneTime };
            hqFrameTime = hqFrameCount = slowHQSamples = 0;
            cupidPerformanceNotice.textContent = `To improve performance, ${guard.guardName} is leaving the scene.`;
            cupidPerformanceNotice.hidden = false;
            performanceNoticeTimeout = window.setTimeout(() => {
                hidePerformanceNotice();
            }, 4000);
            stopSceneAudioNodes();
            window.dispatchEvent(new Event('venus-performance-notice-change'));
        }

        const sceneMap = document.getElementById('episode-scene-map');
        const minimapCartography = attachMinimapCartography(sceneMap, street.mapGeometry);
        // The map sits above the canvas and receives wheel input before OrbitControls.
        sceneMap.addEventListener('wheel', event => {
            event.preventDefault();
        }, { passive: false });
        const restoreGameFocus = () => {
            // A focused minimap button consumes Space and other game actions.
            document.activeElement?.blur?.();
            const canvas = document.querySelector('#canvas-container canvas');
            if (canvas) {
                canvas.tabIndex = -1;
                canvas.focus({ preventScroll: true });
            }
        };
        const clinicMarker = document.getElementById('episode-map-clinic');
        const clinicLocal = street.mapGeometry?.clinic
            ? { x: street.mapGeometry.clinic.x, z: street.mapGeometry.clinic.z }
            : null;
        if (clinicMarker && clinicLocal) {
            clinicMarker.dataset.side = (street.mapGeometry?.clinic?.side ?? 1) < 0 ? 'west' : 'east';
            clinicMarker.addEventListener('click', () => {
                if (document.querySelector('dialog[open]') || !readingActor()) return;
                const destination = street.spawn('clinic');
                if (destination) {
                    idiaPlayer.relocate(destination);
                    updateSceneMapPositions(0, { snap: true });
                    restoreGameFocus();
                }
            });
        }
        const radioMarker = document.getElementById('episode-map-radio');
        const radioLocal = street.mapGeometry?.restitutionFm
            ? { x: street.mapGeometry.restitutionFm.x, z: street.mapGeometry.restitutionFm.z }
            : null;
        if (radioMarker && radioLocal) {
            radioMarker.dataset.side = (street.mapGeometry?.restitutionFm?.side ?? 1) < 0 ? 'west' : 'east';
            radioMarker.addEventListener('click', () => {
                if (document.querySelector('dialog[open]') || !readingActor()) return;
                const destination = street.spawn('radio');
                if (destination) {
                    idiaPlayer.relocate(destination);
                    updateSceneMapPositions(0, { snap: true });
                    restoreGameFocus();
                }
            });
        }
        const vehicleMapTracker = document.getElementById('map-vehicle-tracker');
        const vehicleMarkers = new Map();
        const bronzeMapTracker = document.getElementById('map-bronze-tracker');
        const bronzeMapMarkers = new Map();
        const starredMapTracker = document.getElementById('map-starred-tracker');
        const starredMapMarkers = new Map();
        const cupidMapTracker = document.getElementById('map-cupid-tracker');
        const idiaPlayerMapMarker = document.getElementById('map-idia-player-marker');
        const waypointMapMarker = document.getElementById('map-waypoint-marker');
        const waypointEdgeMarker = document.getElementById('map-waypoint-edge');
        const cupidMapMarkers = new Map();
        let activeCustomWaypoint = null;

        function canOpenTacticalMap({ allowTutorial = false } = {}) {
            return Boolean(
                tacticalMapDialog &&
                (allowTutorial || !tutorial.suspended || tutorial.snapshot.revealedHud.includes('minimap')) &&
                !introCinematic?.active &&
                !bblCinematic?.active &&
                !denialCinematic?.active &&
                !homeWorld?.inside &&
                !gameOver &&
                episodeStartedAt !== null &&
                sceneEntry.getAttribute('aria-hidden') !== 'true' &&
                !document.hidden &&
                !document.querySelector('dialog[open]') &&
                activeCupidCardGuardId === null &&
                idiaIdCamera === null &&
                idiaPlayer.visibleModel
            );
        }

        function captureTacticalSnapshot() {
            const playerModel = idiaPlayer.visibleModel;
            const localPlayer = playerModel ? street.local(playerModel.position) : null;
            const venus = localPlayer
                ? {
                    x: localPlayer.x,
                    z: localPlayer.z,
                    heading: Math.PI - playerModel.rotation.y,
                }
                : null;
            const cupids = guards
                .filter(guard => guard.model?.visible)
                .map(guard => {
                    const localPos = street.local(guard.model.position);
                    return {
                        id: guard.id,
                        name: guard.guardName,
                        x: localPos.x,
                        z: localPos.z,
                    };
                });
            const vehicles = street.vehicles.filter(vehicle => !vehicle.extractionBike ||
                (highValueExtraction.isCarrying() && street.extractionMotorcyclePose()?.vehicle === vehicle)).map((vehicle, index) => ({
                id: `vehicle-${index}`,
                x: vehicle.x,
                z: vehicle.z,
                heading: vehicle.a - Math.PI,
                collector: Boolean(vehicle.collector),
                extractionBike: Boolean(vehicle.extractionBike),
            }));
            return { venus, cupids, vehicles, bronzes: currentBronzesForMap(), starredBronzes: starredBronzes.list() };
        }

        function currentBronzesForMap() {
            const targets = updateFundPickups?.getProximityTargets?.() ?? [];
            return targets.map(target => {
                const local = street.local(target);
                return {
                    id: target.id,
                    name: auctionLots.find(lot => lot.id === target.id)?.name || 'Benin Bronze',
                    x: local.x,
                    z: local.z,
                };
            });
        }

        const tacticalMap = createTacticalMap({
            dialog: tacticalMapDialog,
            embedded: true,
            onRequestOpen: () => settingsController?.openSection('MAP', { focus: false }),
            onRequestClose: () => settingsController?.back(),
            geometry: street.mapGeometry,
            getSnapshot: captureTacticalSnapshot,
            isAccessible: (x, z, r) => street.clear(x, z, r),
            isReducedMotion: () => settings.reduced,
            onOpenChange: () => {
                syncScenePause();
            },
            onWaypointChange: nextWaypoint => {
                activeCustomWaypoint = nextWaypoint;
                updateCustomWaypointMarker();
            },
            onUnmarkBronze: bronzeId => {
                const removed = starredBronzes.unmark(bronzeId);
                if (removed.changed && removed.entry) {
                    clearWaypointForBronze(bronzeId, { x: removed.entry.x, z: removed.entry.z });
                    updateStarredMapMarkers();
                    updateInteractionPrompts();
                }
            },
            onLayerVisibilityChange: nextVisibility => {
                if (typeof nextVisibility?.bronzes === 'boolean') {
                    bronzeLayerVisible = nextVisibility.bronzes;
                    updateBronzeMapMarkers();
                }
                if (typeof nextVisibility?.starred === 'boolean') {
                    starredLayerVisible = nextVisibility.starred;
                    updateStarredMapMarkers();
                }
            },
            onRestoreFocus: restoreGameFocus,
        });
        window.addEventListener('venus-unified-section', event => {
            if (event.detail?.section === 'MAP') {
                if (!tacticalMap.isOpen && idiaPlayer.visibleModel) tacticalMap.open({ source: 'keyboard' });
            } else if (tacticalMap.isOpen) tacticalMap.close({ switching: true });
        });
        window.addEventListener('venus-unified-close', () => {
            if (tacticalMap.isOpen) tacticalMap.close({ switching: true });
        });

        // Open expanded tactical map by clicking the compact minimap (excluding its interactive buttons).
        sceneMap.addEventListener('click', event => {
            if (event.target?.closest?.('button')) return;
            if (!canOpenTacticalMap()) return;
            event.preventDefault();
            tacticalMap.open({ source: 'keyboard' });
        });

        // Toggle expanded tactical map with M (Escape is handled directly inside the map dialog).
        window.addEventListener('keydown', event => {
            if (event.code !== 'KeyM' || event.repeat || event.defaultPrevented ||
                event.altKey || event.ctrlKey || event.metaKey ||
                event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
            if (tacticalMap.isOpen) {
                event.preventDefault();
                tacticalMap.close();
            } else if (canOpenTacticalMap()) {
                event.preventDefault();
                tacticalMap.open({ source: 'keyboard' });
            }
        });

        let prevTacticalMapPadPressed = false;
        let prevPausePadPressed = false;
        let lastPauseClosedAt = 0;
        let settingsController = null;

        function canOpenPauseMenu() {
            return Boolean(
                settingsController &&
                !settingsController.isPauseOpen() &&
                !denialCinematic?.active &&
                !isPaused &&
                !document.body.hasAttribute('data-episode-screenshot') &&
                canOpenTacticalMap({ allowTutorial: true })
            );
        }

        window.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || event.repeat || event.defaultPrevented ||
                event.altKey || event.ctrlKey || event.metaKey ||
                event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
            if (!canOpenPauseMenu()) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            settingsController.openPause();
        }, true);

        let prevDancePadPressed = false;
        let prevStylePadPressed = 0;
        function pollTacticalMapGamepadTrigger() {
            if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
            let mapPressed = false;
            let pausePressed = false;
            let markPressed = false;
            let dancePressed = false;
            let stylePressed = 0;
            let anyPadActivity = false;
            for (const pad of navigator.getGamepads()) {
                if (!pad?.connected) continue;
                if (pad.buttons?.some(b => b?.pressed) || pad.axes?.some(a => Math.abs(a) > 0.25)) {
                    anyPadActivity = true;
                }
                if (pad.buttons?.[2]?.pressed) markPressed = true;
                if (pad.buttons?.[0]?.pressed) dancePressed = true;
                if (pad.buttons?.[4]?.pressed) stylePressed = -1;
                if (pad.buttons?.[5]?.pressed) stylePressed = 1;
                if (pad.buttons?.[8]?.pressed) mapPressed = true;
                if (pad.buttons?.[9]?.pressed) pausePressed = true;
            }
            if (anyPadActivity) { gameplayInputMode = 'gamepad'; tutorial.setInputMode('gamepad'); }
            const mapJustPressed = mapPressed && !prevTacticalMapPadPressed;
            prevTacticalMapPadPressed = mapPressed;
            const pauseJustPressed = pausePressed && !prevPausePadPressed;
            prevPausePadPressed = pausePressed;
            const markJustPressed = markPressed && !prevMarkPadPressed;
            prevMarkPadPressed = markPressed;
            const danceJustPressed = dancePressed && !prevDancePadPressed;
            prevDancePadPressed = dancePressed;
            const styleJustPressed = stylePressed && !prevStylePadPressed ? stylePressed : 0;
            prevStylePadPressed = stylePressed;
            if (pauseJustPressed && canOpenPauseMenu() && performance.now() - lastPauseClosedAt > 320) {
                settingsController.openPause();
                return;
            }
            if (mapJustPressed && tutorial.suspended) { sceneRoot.querySelector('#skip-gameplay-tutorial')?.click(); return; }
            if (mapJustPressed && !tacticalMap.isOpen && canOpenTacticalMap()) {
                tacticalMap.open({ source: 'gamepad' });
                return;
            }
            if (homeWorld?.inside) {
                homeExit.firstElementChild.textContent = gameplayInputMode === 'gamepad' ? 'X' : 'H';
                homeDance.firstElementChild.textContent = gameplayInputMode === 'gamepad' ? 'A' : 'E';
                if (markJustPressed) leaveHome();
                if (danceJustPressed) danceAtHome();
                if (styleJustPressed) pickDanceStyle(((homeWorld.move ?? homeWorld.style) + styleJustPressed + homeWorld.styles.length) % homeWorld.styles.length);
                return;
            }
            if (markJustPressed && tutorial.suspended && tutorial.snapshot.stage === 2 && tutorial.snapshot.announcementError) { tutorialScenario?.retry(); return; }
            if (markJustPressed && tutorial.suspended && tutorial.snapshot.stage === 3) { interactionPrompts.triggerActive(); return; }
            if (markJustPressed && !tacticalMap.isOpen && readingActor()) {
                const activePrompt = interactionPrompts.getActive();
                if (activePrompt?.kind === 'extraction' || activePrompt?.id === 'dropped-high-value-rb2') {
                    interactionPrompts.triggerActive();
                    return;
                }
                if (activePrompt?.secondary) {
                    interactionPrompts.triggerSecondary();
                }
            }
        }

        function updateCustomWaypointMarker() {
            if (!waypointMapMarker || !waypointEdgeMarker) return;
            if (!activeCustomWaypoint) {
                waypointMapMarker.hidden = true;
                waypointEdgeMarker.hidden = true;
                return;
            }
            const { left, top } = minimapCartography.project(activeCustomWaypoint.x, activeCustomWaypoint.z, 0);
            const indicator = computeWaypointEdgeIndicator(left, top, 7);
            if (!indicator.offscreen) {
                waypointMapMarker.hidden = false;
                waypointMapMarker.style.left = `${indicator.left.toFixed(2)}%`;
                waypointMapMarker.style.top = `${indicator.top.toFixed(2)}%`;
                waypointEdgeMarker.hidden = true;
            } else {
                waypointMapMarker.hidden = true;
                waypointEdgeMarker.hidden = false;
                waypointEdgeMarker.style.left = `${indicator.left.toFixed(2)}%`;
                waypointEdgeMarker.style.top = `${indicator.top.toFixed(2)}%`;
                waypointEdgeMarker.style.rotate = `${indicator.angleRad}rad`;
            }
        }

        function placeSceneMapMarker(marker, model, marginPct = 8) {
            if (!marker) return;
            if (!model?.visible) {
                marker.hidden = true;
                return;
            }
            const localPos = street.local(model.position);
            const { left, top, visible } = minimapCartography.project(localPos.x, localPos.z, marginPct);
            marker.hidden = !visible;
            if (!visible) return;
            marker.style.left = left.toFixed(2) + '%';
            marker.style.top = top.toFixed(2) + '%';
        }

        function updateClinicMarker() {
            if (!clinicMarker || !clinicLocal) return;
            // Generous margin lets the Quadrupedal Clinic text label glide cleanly across the clipped edge.
            const { left, top, visible } = minimapCartography.project(clinicLocal.x, clinicLocal.z, 32);
            clinicMarker.hidden = !visible;
            if (!visible) return;
            clinicMarker.style.left = left.toFixed(2) + '%';
            clinicMarker.style.top = top.toFixed(2) + '%';
        }

        function updateRadioMarker() {
            if (!radioMarker || !radioLocal) return;
            // Generous margin lets the Restitution FM label glide cleanly across the clipped edge.
            const { left, top, visible } = minimapCartography.project(radioLocal.x, radioLocal.z, 36);
            radioMarker.hidden = !visible;
            if (!visible) return;
            radioMarker.style.left = left.toFixed(2) + '%';
            radioMarker.style.top = top.toFixed(2) + '%';
        }

        function updateVehicleMarkers() {
            const vehicles = street.vehicles.filter(vehicle => !vehicle.extractionBike ||
                (highValueExtraction.isCarrying() && street.extractionMotorcyclePose()?.vehicle === vehicle));
            for (const [vehicle, marker] of vehicleMarkers) {
                if (vehicles.includes(vehicle)) continue;
                marker.remove();
                vehicleMarkers.delete(vehicle);
            }
            for (const vehicle of vehicles) {
                let marker = vehicleMarkers.get(vehicle);
                if (!marker) {
                    marker = document.createElement('span');
                    marker.className = 'episode-map-vehicle';
                    marker.toggleAttribute('data-collection-vehicle', Boolean(vehicle.collector));
                    marker.toggleAttribute('data-extraction-bike', Boolean(vehicle.extractionBike));
                    if (vehicle.extractionBike) marker.setAttribute('aria-label', 'Extraction team');
                    vehicleMapTracker.append(marker);
                    vehicleMarkers.set(vehicle, marker);
                }
                const { left, top, visible } = minimapCartography.project(vehicle.x, vehicle.z, 8);
                marker.hidden = !visible && !vehicle.extractionBike;
                if (!visible && !vehicle.extractionBike) continue;
                const edge = vehicle.extractionBike ? computeWaypointEdgeIndicator(left, top, 8) : null;
                const heading = vehicle.a - Math.PI;
                marker.style.left = (edge ? Math.max(8, Math.min(92, edge.left)) : left).toFixed(2) + '%';
                marker.style.top = (edge ? Math.max(8, Math.min(92, edge.top)) : top).toFixed(2) + '%';
                marker.style.rotate = heading + 'rad';
            }
        }

        function updateStarredMapMarkers() {
            if (!starredMapTracker) return;
            const entries = starredBronzes.list();
            const activeIds = new Set(entries.map(entry => entry.id));
            for (const [id, marker] of starredMapMarkers) {
                if (activeIds.has(id)) continue;
                marker.remove();
                starredMapMarkers.delete(id);
            }
            if (!starredLayerVisible) {
                for (const marker of starredMapMarkers.values()) marker.hidden = true;
                return;
            }
            for (const entry of entries) {
                let marker = starredMapMarkers.get(entry.id);
                if (!marker) {
                    marker = document.createElement('span');
                    marker.className = 'episode-map-starred-bronze';
                    marker.dataset.starredId = entry.id;
                    marker.innerHTML = starIconSvg({ filled: true, size: 11 });
                    starredMapTracker.append(marker);
                    starredMapMarkers.set(entry.id, marker);
                }
                const { left, top, visible } = minimapCartography.project(entry.x, entry.z, 8);
                marker.hidden = !visible;
                if (!visible) continue;
                marker.style.left = left.toFixed(2) + '%';
                marker.style.top = top.toFixed(2) + '%';
            }
        }

        function updateBronzeMapMarkers() {
            if (!bronzeMapTracker) return;
            const entries = currentBronzesForMap();
            const activeIds = new Set(entries.map(entry => entry.id));
            for (const [id, marker] of bronzeMapMarkers) {
                if (activeIds.has(id)) continue;
                marker.remove();
                bronzeMapMarkers.delete(id);
            }
            if (!bronzeLayerVisible) {
                for (const marker of bronzeMapMarkers.values()) marker.hidden = true;
                return;
            }
            for (const entry of entries) {
                let marker = bronzeMapMarkers.get(entry.id);
                if (!marker) {
                    marker = document.createElement('span');
                    marker.className = 'episode-map-bronze';
                    marker.setAttribute('aria-label', entry.name);
                    bronzeMapTracker.append(marker);
                    bronzeMapMarkers.set(entry.id, marker);
                }
                const { left, top, visible } = minimapCartography.project(entry.x, entry.z, 8);
                marker.hidden = !visible;
                if (!visible) continue;
                marker.style.left = left.toFixed(2) + '%';
                marker.style.top = top.toFixed(2) + '%';
            }
        }

        function updateSceneMapPositions(delta = 0, options = {}) {
            const playerModel = idiaPlayer.visibleModel;
            if (playerModel) {
                const localPlayer = street.local(playerModel.position);
                minimapCartography.update(localPlayer.x, localPlayer.z, delta, {
                    reduced: settings.reduced,
                    ...options,
                });
            }
            updateClinicMarker();
            updateRadioMarker();
            updateVehicleMarkers();
            updateBronzeMapMarkers();
            updateStarredMapMarkers();
            guards.forEach(guard => {
                const marker = cupidMapMarkers.get(guard.id);
                placeSceneMapMarker(marker, guard.model, 8);
            });
            placeSceneMapMarker(idiaPlayerMapMarker, playerModel, 10);
            if (playerModel && idiaPlayerMapMarker) {
                idiaPlayerMapMarker.style.setProperty('--idia-map-heading', `${Math.PI - playerModel.rotation.y}rad`);
            }
            updateCustomWaypointMarker();
        }

        function closeRosterList() {
            const list = document.getElementById('roster-list');
            const button = document.getElementById('roster-toggle-btn');
            list?.classList.remove('roster-expanded');
            list?.setAttribute('aria-hidden', 'true');
            list?.setAttribute('inert', '');
            button?.setAttribute('aria-expanded', 'false');
            button?.setAttribute('aria-label', 'Show CUPID roster');
        }

        function loadCupidModels() {
            return loader.loadAsync(orangeCupidUrl).catch(error => {
                console.warn('Could not load the orange CUPID model, using Waka:', error);
                return loader.loadAsync(wakaUrl).catch(cause => {
                    throw new Error('CUPID models could not load', { cause });
                });
            });
        }

        const seatedCupidClip = asset => asset.animations?.find(clip => /sit[\s_-]*idle|idle[\s_-]*sit/i.test(clip.name));

        function scaleCupid(model, bounds = new THREE.Box3().setFromObject(model)) {
            const size = bounds.getSize(new THREE.Vector3());
            const maxDimension = Math.max(size.x, size.y, size.z) || 1;
            const scale = 9.5 / maxDimension;
            model.scale.setScalar(scale);
            return scale;
        }

        const CUPID_EARRING_GLINT_MAX_DIST_SQ = 135 * 135;
        const cupidGlintProbe = new THREE.Vector3();
        const cupidGlintTint = { r: 1, g: 0.94, b: 0.78 };
        let activeClinicCupid = null;

        function attachCupidEarringGlints(root, modelHeight = 7, rootScale = 1, getIgnoredVehicle = null) {
            const meshes = cupidEarringMeshes(root, cupidFinishes.ear);
            const slots = buildCupidEarringGlintSlots(meshes);
            if (!slots.length) return null;
            const petiteTextures = getSharedPetiteStarGlintTextures(THREE);
            // Cupids are smaller than Venus, so keep their earring star flares proportionally shorter
            // while preserving crisp razor-thin ray width across all variants.
            const worldSize = Math.min(7.2, Math.max(5.4, (modelHeight || 7) * 0.82));
            const localSize = worldSize / (rootScale > 1e-4 ? rootScale : 1);
            return createIdiaMetalGlints({
                THREE,
                root,
                meshes,
                slots,
                count: slots.length,
                renderOrder: 6,
                depthTest: true,
                cameraOffset: 0.22,
                isPointVisible: (from, point) => (
                    street.inspectionViewClear ? street.inspectionViewClear(from, point, getIgnoredVehicle?.()) : true
                ),
                selfOcclusion: true,
                preserveRayWidth: Boolean(petiteTextures),
                textures: petiteTextures,
                minSize: localSize,
                sizeVariation: localSize * 0.2,
                burstIntervalMin: 2.8,
                burstIntervalMax: 6.4,
                burstMin: 1,
                burstMax: 2,
                wakeCount: 2,
                wakeStagger: 0.16,
                cooldownMin: 1.15,
                cooldownMax: 3.4,
                durationMin: 0.62,
                durationMax: 1.24,
                spinRate: 0.14,
            });
        }

        function updateSingleCupidEarringGlints(glints, model, headOffsetY, step) {
            if (!glints || !model) return;
            if (!settings.visuals || settings.reduced || !model.visible) {
                glints.update(step, 0, null);
                return;
            }
            model.getWorldPosition(cupidGlintProbe);
            cupidGlintProbe.y += headOffsetY;
            const dx = cupidGlintProbe.x - camera.position.x;
            const dy = cupidGlintProbe.y - camera.position.y;
            const dz = cupidGlintProbe.z - camera.position.z;
            if (dx * dx + dy * dy + dz * dz > CUPID_EARRING_GLINT_MAX_DIST_SQ) {
                glints.update(step, 0, null);
                return;
            }
            const light = street.lightAt?.(cupidGlintProbe);
            const intensity = light ? Math.min(1.4, Math.max(0.24, light.intensity * 0.94)) : 0.85;
            if (light) {
                cupidGlintTint.r = light.r * 0.72 + 0.28;
                cupidGlintTint.g = light.g * 0.72 + 0.258;
                cupidGlintTint.b = light.b * 0.72 + 0.207;
            } else {
                cupidGlintTint.r = 1;
                cupidGlintTint.g = 0.94;
                cupidGlintTint.b = 0.78;
            }
            glints.update(step, intensity, cupidGlintTint, camera, light);
        }

        function updateCupidEarringGlints(step) {
            const clampedStep = Math.min(step, 0.1);
            for (const guard of guards) {
                if (guard.earringGlints) {
                    updateSingleCupidEarringGlints(guard.earringGlints, guard.model, (guard.bodyHeight || 7) * 0.78, clampedStep);
                }
            }
            for (const passenger of collectionPassengers) {
                if (passenger.earringGlints) {
                    updateSingleCupidEarringGlints(passenger.earringGlints, passenger.model, passenger.earringOffsetY ?? 4.8, clampedStep);
                }
            }
            if (activeClinicCupid?.earringGlints) {
                updateSingleCupidEarringGlints(activeClinicCupid.earringGlints, activeClinicCupid.model, activeClinicCupid.earringOffsetY ?? 5.4, clampedStep);
            }
        }

        function addCollectionPassenger(asset, forGoldBalls = false) {
            if (!sceneEntry.isConnected) return;

            const cupid = SkeletonUtils.clone(asset.scene);
            const bones = [];
            cupid.traverse(node => {
                if (node.isBone) bones.push(node);
                if (!node.isMesh) return;
                node.layers.enable(1);
                // The seated animation can extend beyond the model's default culling bounds.
                node.frustumCulled = false;
                finishCupidMesh(node, cupidFinishes, true);
            });
            applyCastFill(cupid);
            scaleCupid(cupid);
            const clip = seatedCupidClip(asset);
            const mixer = clip?.duration > 0 ? new THREE.AnimationMixer(cupid) : null;
            if (mixer) {
                const sitIdle = mixer.clipAction(clip);
                sitIdle.setLoop(THREE.LoopRepeat, Infinity).play();
                // Sample the seated pose before measuring the model for the doorway.
                mixer.setTime(clip.duration * 0.25);
            } else {
                // Some CUPID assets supply walking only. Bend the loaded rig into a seated pose.
                for (const [joint, direction] of [
                    [/upleg|thigh|upperleg/i, new THREE.Vector3(0, -0.18, 1)],
                    [/lowerleg|shin|calf|(?:left|right)leg$/i, new THREE.Vector3(0, -1, 0.12)],
                ]) {
                    for (const bone of bones.filter(b => joint.test(b.name) && !/twist|roll/i.test(b.name))) {
                        const next = bone.children.find(child => child.isBone && !/twist|roll/i.test(child.name));
                        if (!next || !bone.parent) continue;
                        const origin = bone.getWorldPosition(new THREE.Vector3());
                        const current = next.getWorldPosition(new THREE.Vector3()).sub(origin).normalize();
                        if (!current.lengthSq()) continue;
                        const inverseParent = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
                        const turn = new THREE.Quaternion().setFromUnitVectors(
                            current.applyQuaternion(inverseParent),
                            direction.clone().normalize().applyQuaternion(inverseParent),
                        );
                        bone.quaternion.premultiply(turn);
                    }
                }
            }
            // Keep the seating placement separate from the transforms driven by the GLB.
            const seatPose = new THREE.Group();
            seatPose.add(cupid);
            const meshes = [];
            cupid.traverse(node => {
                if (node.isMesh && node.visible && node.geometry.attributes.position) meshes.push(node);
            });
            const vertex = new THREE.Vector3();
            function measurePose() {
                // Update the rig before reading skinned vertices. The rest-pose bounds
                // do not describe where the seated legs touch the floor.
                seatPose.updateMatrixWorld(true);
                const bounds = new THREE.Box3();
                let contactZ = -Infinity;
                for (const mesh of meshes) {
                    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
                        mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
                        if (vertex.y < bounds.min.y) contactZ = vertex.z;
                        else if (vertex.y === bounds.min.y) contactZ = Math.max(contactZ, vertex.z);
                        bounds.expandByPoint(vertex);
                    }
                }
                return { bounds, contactZ };
            }

            const sampleCount = mixer ? 16 : 1;
            const headBone = bones.find(bone => /(?:^|[:_. -]|mixamorig)head$/i.test(bone.name));

            function measureMetrics(rotationX) {
                seatPose.scale.setScalar(1);
                seatPose.position.set(0, 0, 0);
                seatPose.rotation.x = rotationX;
                const floorOffsets = [];
                let outermostContact = -Infinity;
                let left = Infinity, right = -Infinity, back = Infinity, front = -Infinity, height = 0;
                for (let i = 0; i < sampleCount; i++) {
                    mixer?.setTime(clip.duration * i / sampleCount);
                    const { bounds, contactZ } = measurePose();
                    if (bounds.isEmpty()) return null;
                    floorOffsets.push(-bounds.min.y);
                    outermostContact = Math.max(outermostContact, contactZ);
                    left = Math.min(left, bounds.min.x);
                    right = Math.max(right, bounds.max.x);
                    back = Math.min(back, bounds.min.z);
                    front = Math.max(front, bounds.max.z);
                    height = Math.max(height, bounds.max.y - bounds.min.y);
                }
                const width = right - left;
                const depth = front - back;
                if (width <= 0 || height <= 0 || depth <= 0 || !Number.isFinite(width + height + depth)) return null;
                return { floorOffsets, outermostContact, left, right, back, front, width, height, depth };
            }

            const uprightMetrics = measureMetrics(0);
            if (!uprightMetrics) return;

            const busLayout = (({ floorOffsets, outermostContact, left, right, front }) => {
                // Keep the seated bus passenger upright and at the same scale as other CUPIDs.
                const passengerScale = 1;
                seatPose.scale.setScalar(passengerScale);
                mixer?.setTime(clip.duration * 0.25);
                seatPose.updateMatrixWorld(true);
                const head = headBone?.getWorldPosition(new THREE.Vector3());
                // Keep the seated contact inside the main floor edge while clearing the doorway plane.
                const outward = 0.28 * street.scale - (head?.z ?? front * passengerScale);
                return {
                    rotationX: 0,
                    scale: passengerScale,
                    floorOffsets,
                    x: -(left + right) * passengerScale / 2,
                    z: Math.min(outward, 0.03 * street.scale - outermostContact * passengerScale),
                };
            })(uprightMetrics);

            const kekeLayout = forGoldBalls ? null : (({ floorOffsets, left, right, back, front, width, height, depth }) => {
                // Seat above the keke deck (y=0.98) with head clear of the canopy ceiling (y=1.79).
                const passengerScale = Math.min(
                    0.9,
                    0.92 * street.scale / width,
                    0.78 * street.scale / height,
                    0.88 * street.scale / depth,
                );
                const backLimit = -0.12 * street.scale;
                const frontLimit = 0.78 * street.scale;
                const centeredZ = -(back + front) * passengerScale / 2;
                return {
                    rotationX: 0,
                    scale: passengerScale,
                    floorOffsets,
                    x: -(left + right) * passengerScale / 2,
                    z: Math.max(backLimit - back * passengerScale, Math.min(centeredZ, frontLimit - front * passengerScale)),
                };
            })(uprightMetrics);

            let activeLayout = null;
            function applyLayout(layout) {
                if (!layout || layout === activeLayout) return;
                activeLayout = layout;
                seatPose.rotation.x = layout.rotationX;
                seatPose.scale.setScalar(layout.scale);
                seatPose.position.x = layout.x;
                seatPose.position.z = layout.z;
                if (mixer) {
                    const frame = (mixer.time % clip.duration) * sampleCount / clip.duration;
                    const index = Math.floor(frame) % sampleCount;
                    seatPose.position.y = THREE.MathUtils.lerp(
                        layout.floorOffsets[index],
                        layout.floorOffsets[(index + 1) % sampleCount],
                        frame - Math.floor(frame),
                    ) * layout.scale;
                } else {
                    seatPose.position.y = layout.floorOffsets[0] * layout.scale;
                }
            }
            applyLayout(busLayout);

            let advance;
            if (mixer) {
                advance = delta => {
                    mixer.update(delta);
                    const frame = (mixer.time % clip.duration) * sampleCount / clip.duration;
                    const index = Math.floor(frame) % sampleCount;
                    seatPose.position.y = THREE.MathUtils.lerp(
                        activeLayout.floorOffsets[index],
                        activeLayout.floorOffsets[(index + 1) % sampleCount],
                        frame - Math.floor(frame),
                    ) * activeLayout.scale;
                };
            }
            const model = new THREE.Group();
            model.add(seatPose);
            const passengerRecord = {
                model,
                forGoldBalls,
                advance,
                bus: null,
                earringGlints: null,
                earringOffsetY: Math.max(3.5, uprightMetrics.height * 0.72),
                setVehicleType: type => applyLayout(type === 'keke' && kekeLayout ? kekeLayout : busLayout),
            };
            passengerRecord.earringGlints = attachCupidEarringGlints(model, uprightMetrics.height, 1, () => passengerRecord.bus);
            collectionPassengers.push(passengerRecord);
            scene.add(model);
            positionCollectionPassengers();
        }

        function createCupidCast(sourceGltf) {

            const finishes = cupidFinishes;
            numGuards = fullOrangeCupidCount;
            const insideSpawns = street.cupidSpawns ? street.cupidSpawns(numGuards) : null;
            for (let i = 0; i < numGuards; i++) {
                const clone = SkeletonUtils.clone(sourceGltf.scene);

                clone.traverse((node) => {
                    node.layers.enable(1);
                    if (node.isMesh) {
                        node.frustumCulled = false;
                        finishCupidMesh(node, finishes, true);
                        node.castShadow = true;
                        node.receiveShadow = true;
                    }
                });

                applyCastFill(clone);
                const box = new THREE.Box3().setFromObject(clone);
                const finalScale = scaleCupid(clone, box);

                box.setFromObject(clone, true);

                rotatingWorld.add(clone);

                let mixer = null;
                let action = null;

                const clips = sourceGltf.animations || [];
                const walkClip = clips.find((clip) => /walk/i.test(clip.name)) || clips[0] || null;
                if (walkClip) {
                    mixer = new THREE.AnimationMixer(clone);
                    action = mixer.clipAction(walkClip);
                }

                const insideSpawn = insideSpawns?.[i] ?? null;
                let startPos;
                let entryStart = null;
                let initialYaw = null;
                if (insideSpawn) {
                    startPos = new THREE.Vector3(insideSpawn.x, GROUND_LEVEL - box.min.y, insideSpawn.z);
                    entryStart = { x: insideSpawn.entryX, z: insideSpawn.entryZ };
                    initialYaw = insideSpawn.yaw;
                } else {
                    const patrolSectorPosition = (i + 0.2 + Math.random() * 0.6) / numGuards;
                    const patrolAngle = PATROL_PHASE + patrolSectorPosition * Math.PI * 2;
                    const patrolRadius = 15 + Math.random() * 3;
                    startPos = new THREE.Vector3(
                        Math.cos(patrolAngle) * patrolRadius,
                        GROUND_LEVEL - box.min.y,
                        Math.sin(patrolAngle) * patrolRadius
                    );
                }

                const speedVariation = 0.9 + Math.random() * 0.2;
                const speed = WALK_SPEED * 0.9 * speedVariation;

                const guard = new AutonomousGuard(clone, mixer, action, startPos, speed, i + 1, entryStart, initialYaw);
                const modelHeight = box.max.y - box.min.y;
                guard.bodyHeight = modelHeight;
                guard.reaction = createPowerReaction(THREE, clone, modelHeight);
                guard.bodyTopOffset = box.max.y;
                // Keep the crowd's social spacing separate from physical contact.
                guard.bodyRadius = Math.max(guard.radius, Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2);
                guard.focusTarget = box.getCenter(new THREE.Vector3()).divideScalar(finalScale);
                guard.cameraBounds = new THREE.Box3(
                    box.min.clone().divideScalar(finalScale),
                    box.max.clone().divideScalar(finalScale),
                );
                guard.portraitTarget = guard.focusTarget.clone();
                // Center the upper front of the model in the fixed roster oval.
                guard.portraitTarget.y = (box.min.y + modelHeight * 0.85) / finalScale;
                guard.portraitTarget.z = THREE.MathUtils.lerp(box.min.z, box.max.z, 0.84) / finalScale;
                const modelDepth = box.max.z - box.min.z;
                guard.focusDistance = Math.max(controls.minDistance, modelHeight * 1.85 + modelDepth / 2);
                guard.earringGlints = attachCupidEarringGlints(clone, modelHeight, finalScale);

                guards.push(guard);
                guardsById[guard.id] = guard;
                if (cupidMapTracker) {
                    const marker = document.createElement('button');
                    marker.type = 'button';
                    marker.setAttribute('aria-label', `View ${guard.guardName}`);
                    marker.className = 'episode-map-dot';
                    if (cupidColor === 0x00a86b) marker.style.color = '#00a86b';
                    marker.hidden = true;
                    marker.addEventListener('click', () => {
                        if (!guard.model.visible || isInfoModalOpen()) return;
                        selectCupidInScene(guard.id);
                    });
                    cupidMapTracker.append(marker);
                    cupidMapMarkers.set(guard.id, marker);
                }
            }

            loadingElement.style.opacity = '0';
            setTimeout(() => loadingElement.remove(), 500);
        }


        function updateOrangeGroupFormation(delta) {
            const venusPosition = idiaPlayer?.visibleModel?.position;
            const wrongItemAhead = !exploring && updateFundPickups?.wrongItemAhead(
                venusPosition, previousVenusFormationPosition);
            previousVenusFormationPosition = venusPosition?.clone() ?? null;
            const orangeGuards = guards
                .filter((guard) => guard.id > 0 && guard.model && guard.state === 'walking' &&
                    !guard.passiveYieldTarget)
                .sort((a, b) => a.id - b.id);

            for (const guard of guards) {
                if (guard.id > 0) guard.groupPatternTarget = false;
            }
            if (orangeGuards.length < 2) return;

            if (wrongItemAhead && orangeFormation.kind === 'circle') {
                orangeFormation.kind = 'wander';
                orangeFormation.nextStartAt = sceneTime + 28 + Math.random() * 28;
                for (const guard of orangeGuards) guard.pickNewTarget();
                return;
            }

            if (orangeFormation.kind !== 'wander' && sceneTime >= orangeFormation.endsAt) {
                orangeFormation.kind = 'wander';
                orangeFormation.nextStartAt = sceneTime + 28 + Math.random() * 28;
                for (const guard of orangeGuards) guard.pickNewTarget();
                return;
            }

            if (orangeFormation.kind === 'wander' && sceneTime >= orangeFormation.nextStartAt) {
                const centerX = orangeGuards.reduce((sum, guard) => sum + guard.model.position.x, 0) / orangeGuards.length;
                const centerZ = orangeGuards.reduce((sum, guard) => sum + guard.model.position.z, 0) / orangeGuards.length;
                if (venusPosition && Math.hypot(centerX - venusPosition.x, centerZ - venusPosition.z) < 30) {
                    orangeFormation.nextStartAt = sceneTime + 6;
                    return;
                }
                orangeFormation.kind = wrongItemAhead || Math.random() < 0.5 ? 'line' : 'circle';
                orangeFormation.endsAt = sceneTime + 9 + Math.random() * 4;
                orangeFormation.elapsed = 0;
                orangeFormation.progress = 0;
                orangeFormation.centerX = centerX;
                orangeFormation.centerZ = centerZ;
                const angle = Math.random() * Math.PI * 2;
                orangeFormation.directionX = Math.cos(angle);
                orangeFormation.directionZ = Math.sin(angle);
                orangeFormation.phase = angle;
            }

            if (orangeFormation.kind === 'wander') return;

            orangeFormation.elapsed += delta;
            for (let rank = 0; rank < orangeGuards.length; rank += 1) {
                const guard = orangeGuards[rank];
                guard.groupPatternTarget = true;
                if (orangeFormation.kind === 'line') {
                    orangeFormation.progress = Math.min(16, orangeFormation.progress + delta * 1.2);
                    const slot = 1 - rank;
                    const forward = orangeFormation.progress + slot * 11;
                    guard.targetPosition.set(
                        orangeFormation.centerX + orangeFormation.directionX * forward,
                        0,
                        orangeFormation.centerZ + orangeFormation.directionZ * forward
                    );
                } else {
                    const radius = 11;
                    const angle = orangeFormation.phase + rank * (Math.PI * 2 / orangeGuards.length) + orangeFormation.elapsed * 0.4;
                    guard.targetPosition.set(
                        orangeFormation.centerX + Math.cos(angle) * radius,
                        0,
                        orangeFormation.centerZ + Math.sin(angle) * radius
                    );
                }
            }
        }

        function updateCameraFocus(delta) {
            if (!cameraFocusTransition) return false;
            if (cameraFocusTransition.guard?.model.visible) frameCupid(cameraFocusTransition);
            cameraFocusTransition.elapsed += settings.reduced ? cameraFocusTransition.duration : delta;
            const progress = Math.min(1, cameraFocusTransition.elapsed / cameraFocusTransition.duration);
            const eased = 1 - Math.pow(1 - progress, 3);
            camera.position.lerpVectors(cameraFocusTransition.fromCamera, cameraFocusTransition.toCamera, eased);
            controls.target.lerpVectors(cameraFocusTransition.fromTarget, cameraFocusTransition.toTarget, eased);
            return progress >= 1;
        }

        const cameraInCupidSpace = new THREE.Vector3();

        function cameraOverlapsCupid() {
            return guards.some(guard => guard.model?.visible && guard.cameraBounds &&
                guard.cameraBounds.containsPoint(guard.model.worldToLocal(cameraInCupidSpace.copy(camera.position))));
        }

        const idiaFramingPoint = new THREE.Vector3();

        function isPlayableIdiaHeadClipped() {
            const model = idiaPlayer.visibleModel;
            if (!model || idiaPlayer.presenting) return false;

            model.localToWorld(idiaFramingPoint.set(0, idiaPlayer.height * 0.9, 0)).project(camera);
            if (idiaFramingPoint.y <= 1 || Math.abs(idiaFramingPoint.z) >= 1) return false;

            // Only suggest panning up when Idia is still in frame below her head.
            model.localToWorld(idiaFramingPoint.set(0, idiaPlayer.height * 0.45, 0)).project(camera);
            return Math.abs(idiaFramingPoint.x) < 1 && Math.abs(idiaFramingPoint.y) < 1 && Math.abs(idiaFramingPoint.z) < 1;
        }

        function resumeFromPauseNotice(event) {
            if (!sceneStatusNotice?.hasAttribute('data-resume') || !manuallyPaused ||
                activeCupidCardGuardId !== null || idiaIdCamera || isInfoModalOpen()) return;
            event.preventDefault();
            event.stopPropagation();
            manuallyPaused = false;
            syncScenePause();
            updateSceneStatusNotice();
        }

        sceneStatusNotice?.addEventListener('click', resumeFromPauseNotice);
        sceneStatusNotice?.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') resumeFromPauseNotice(event);
        });

        function updateSceneStatusNotice() {
            if (!sceneStatusNotice) return;
            // Object interaction prompts are anchored in 3D space; keep the bottom-left feed for modal exits and gameplay events only.
            notices.showStatsHint(inspectionDialog.open ? inspectionExitHint() : readingDialog.open ? 'Click or press Esc to exit' : '');

            let message = '';
            const zoomOut = 'Scroll down to zoom out ↓';
            const canResume = manuallyPaused && activeCupidCardGuardId === null && !idiaIdCamera && !isInfoModalOpen();
            if (canResume) {
                message = 'Episode one paused';
            } else if (!isPaused && !isInfoModalOpen() && highValueExtraction.canThrow()) {
                message = extractionReadiness?.snapshot().ready ? '' : 'AWAITING EXTRACTION';
            } else if (activeCupidCardGuardId === null && !idiaIdCamera && !isInfoModalOpen() &&
                controls.enabled && isPlayableIdiaHeadClipped()) {
                message = "Want to see Venus's head? Zoom out and pan up.";
            } else if (activeCupidCardGuardId === null && !idiaIdCamera && !isInfoModalOpen() &&
                controls.enabled && controls.enableZoom && cameraOverlapsCupid()) {
                message = zoomOut;
            } else if (activeCupidCardGuardId === null && !cameraFocusTransition &&
                !isInfoModalOpen() && controls.enabled && controls.enableZoom) {
                const distance = camera.position.distanceTo(controls.target);
                const zoomIn = 'Scroll up to zoom in ↑';
                // Keep the visible hint until the camera moves clearly back into range.
                if (distance <= (sceneStatusNotice.textContent === zoomOut ? 16 : 12)) message = zoomOut;
                else if (distance >= (sceneStatusNotice.textContent === zoomIn ? 66 : 72)) message = zoomIn;
            }
            if (sceneStatusNotice.hasAttribute('data-resume') !== canResume) {
                sceneStatusNotice.toggleAttribute('data-resume', canResume);
                sceneStatusNotice.setAttribute('role', canResume ? 'button' : 'status');
                if (canResume) {
                    sceneStatusNotice.tabIndex = 0;
                    sceneStatusNotice.setAttribute('aria-label', 'Episode one paused. Resume playback');
                } else {
                    sceneStatusNotice.removeAttribute('tabindex');
                    sceneStatusNotice.removeAttribute('aria-label');
                }
            }
            setIdiaLabel(sceneStatusNotice, message);
        }

        function playCinematicCue(cue, detail) {
            if (cue === 'cupid-sad') {
                cupidRingAudio.playSadHop(detail);
                return;
            }
            const ctx = audioCtx;
            if (ctx?.state !== 'running' || !masterGainNode || !globalVolume) return;
            if (playClinicDoorSound(ctx, masterGainNode, cue, trackSceneAudioNode)) return;
            if (cue === 'screech') {
                const duration = 0.65;
                const start = ctx.currentTime;
                const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
                const samples = buffer.getChannelData(0);
                for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
                const noise = trackSceneAudioNode(ctx.createBufferSource());
                noise.buffer = buffer;
                const squeal = ctx.createBiquadFilter();
                squeal.type = 'bandpass';
                squeal.Q.value = 11;
                squeal.frequency.setValueAtTime(920, start);
                squeal.frequency.exponentialRampToValueAtTime(2400, start + 0.16);
                squeal.frequency.exponentialRampToValueAtTime(1200, start + duration);
                const gain = ctx.createGain();
                gain.gain.setValueAtTime(0.001, start);
                gain.gain.exponentialRampToValueAtTime(0.65, start + 0.07);
                gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
                noise.connect(squeal).connect(gain).connect(masterGainNode);
                noise.onended = () => { noise.disconnect(); squeal.disconnect(); gain.disconnect(); };
                noise.start(start);
                noise.stop(start + duration);
                return;
            }
            const notes = cue === 'tick' ? [2300] : cue === 'reveal'
                ? [196, 261.63, 329.63, 392, 523.25] : [392, 493.88, 587.33, 783.99];
            const start = ctx.currentTime;
            notes.forEach((pitch, index) => {
                const tick = cue === 'tick';
                const attack = start + index * (cue === 'reveal' ? 0.15 : 0.11);
                const length = tick ? .035 : .42;
                const tone = trackSceneAudioNode(ctx.createOscillator());
                const gain = ctx.createGain();
                tone.type = tick ? 'triangle' : cue === 'reveal' ? 'sawtooth' : 'triangle';
                tone.frequency.setValueAtTime(pitch, attack);
                if (tick) tone.frequency.exponentialRampToValueAtTime(560, attack + length);
                gain.gain.setValueAtTime(0, attack);
                gain.gain.linearRampToValueAtTime(tick ? 0.32 : 0.14, attack + (tick ? 0.002 : 0.027));
                gain.gain.exponentialRampToValueAtTime(0.001, attack + length);
                tone.connect(gain).connect(masterGainNode);
                tone.onended = () => { tone.disconnect(); gain.disconnect(); };
                tone.start(attack);
                tone.stop(attack + length);
            });
        }

        function revealChapterHud() {
            sceneRoot.dataset.chapterHudReveal = 'true';
            sceneTimeout(() => {
                delete sceneRoot.dataset.chapterHudReveal;
                if (!gameOver) window.dispatchEvent(new Event('venus-mission-start'));
            }, 2000);
        }

        function resumeChapterTwoGameplay() {
            if (!chapterTwoPending || chapterTwoStarted || gameOver) return false;
            chapterTwoPending = false;
            chapterTwoStarted = true;
            if (chapterTwoTitle) {
                sceneRoot.dataset.chapterTwoIntro = 'true';
                window.dispatchEvent(new Event('venus-chapter-intro'));
                chapterTwoTitle.hidden = false;
                chapterTwoTitle.style.animationPlayState = isPaused ? 'paused' : 'running';
                cinematicTextAudio.play('mission', 'chapter-two');
                sceneTimeout(() => {
                    chapterTwoTitle.hidden = true;
                    delete sceneRoot.dataset.chapterTwoIntro;
                    revealChapterHud();
                }, 3200);
            } else revealChapterHud();
            if (!isPaused && !isInfoModalOpen()) {
                resumeAudioContext();
                window.dispatchEvent(new Event('venus-resume'));
            }
            return true;
        }

        function updateExtractionRecognition(delta) {
            const beat = extractionRecognition;
            if (!beat) return;
            if (gameOver) {
                camera.position.copy(beat.position); camera.quaternion.copy(beat.quaternion); controls.target.copy(beat.target);
                extractionRecognition = null; return;
            }
            beat.elapsed += Math.min(delta, .1);
            if (beat.stage === 'follow') {
                const root = beat.departure.bike.root;
                const focus = root.position.clone().add(new THREE.Vector3(0, street.scale * .85, 0));
                const offset = new THREE.Vector3(street.scale * 2.5, street.scale * 1.6, -street.scale * 4).applyQuaternion(root.quaternion);
                camera.position.lerp(focus.clone().add(offset), 1 - Math.exp(-3 * delta));
                camera.lookAt(focus); controls.target.copy(focus);
                if (beat.elapsed >= 5) {
                    camera.position.copy(beat.position); camera.quaternion.copy(beat.quaternion); controls.target.copy(beat.target);
                    beat.stage = 'departing';
                }
            } else if (beat.stage === 'beat' && beat.elapsed >= 3) {
                const event = beat.event;
                extractionRecognition = null;
                startBblCinematic(event);
            }
        }
        function startBblCinematic(event) {
            if (gameOver) return;
            if (extractionRecognition) {
                if (extractionRecognition.stage !== 'beat') {
                    extractionRecognition.stage = 'beat'; extractionRecognition.elapsed = 0; extractionRecognition.event = event;
                    chapterTimer.complete();
                }
                return;
            }
            chapterTimer.complete();
            if (episodeTimecode) episodeTimecode.dataset.running = 'false';
            if (bblCinematic?.active) return;
            chapterOneElapsedSeconds = Math.floor(chapterTimer.elapsed);
            if (episodeTimecode) episodeTimecode.dataset.elapsedSeconds = String(chapterOneElapsedSeconds);
            devBalanceStats.completedAtSeconds = chapterOneElapsedSeconds;
            devBalanceStats.completedWithinAllocatedTime = chapterOneElapsedSeconds <= ALLOCATED_MISSION_SECONDS;
            const completionDetail = event?.detail;
            if (typeof completionDetail?.totalProceedsUSD === 'number') {
                devBalanceStats.totalProceedsUSD = completionDetail.totalProceedsUSD;
            }
            if (Array.isArray(completionDetail?.fundedBeneficiaries)) {
                devBalanceStats.beneficiaryProgress = completionDetail.fundedBeneficiaries;
            }
            logDevBalanceTelemetry('chapter-one-complete');
            const dispatchCompletionReady = () => fundDialog.dispatchEvent(new CustomEvent('bbl-completion-ready', {
                detail: {
                    elapsedSeconds: chapterOneElapsedSeconds,
                    incorrectSelections: chapterOneIncorrectSelections,
                    fundedBeneficiaries: completionDetail?.fundedBeneficiaries ?? [],
                },
            }));
            encirclement?.reset(guards);
            let visibleCupids = 0;
            for (const guard of guards) {
                if (guard.model?.visible) {
                    visibleCupids++;
                    guard.holdingPosition = true;
                }
            }
            if (pickupAmountTimer) clearTimeout(pickupAmountTimer);
            pickupAmount.textContent = '';
            pickupAmount.removeAttribute('data-funding-outcome');
            notices.clear();
            interactionPrompts.hide();
            window.dispatchEvent(new Event('venus-pause'));
            resumeAudioContext();
            cupidRingAudio.playSad(Math.max(1, visibleCupids));
            function createClinicCupid() {
                if (!cupidAsset?.scene) return null;
                const clone = SkeletonUtils.clone(cupidAsset.scene);
                clone.traverse(node => {
                    node.layers.enable(1);
                    if (node.isMesh) {
                        node.frustumCulled = false;
                        finishCupidMesh(node, cupidFinishes, true);
                        node.castShadow = true;
                        node.receiveShadow = true;
                    }
                });
                applyCastFill(clone);
                const box = new THREE.Box3().setFromObject(clone);
                const finalScale = scaleCupid(clone, box);
                box.setFromObject(clone, true);
                rotatingWorld.add(clone);
                const clips = cupidAsset.animations || [];
                const walkClip = clips.find(clip => /walk/i.test(clip.name)) || clips[0] || null;
                const mixer = walkClip ? new THREE.AnimationMixer(clone) : null;
                const walk = mixer && walkClip ? mixer.clipAction(walkClip) : null;
                const modelHeight = box.max.y - box.min.y;
                activeClinicCupid?.earringGlints?.dispose();
                const earringGlints = attachCupidEarringGlints(clone, modelHeight, finalScale);
                activeClinicCupid = { model: clone, earringGlints, earringOffsetY: modelHeight * 0.78 };
                return { model: clone, mixer, walk, soleOffset: -box.min.y };
            }
            bblCinematic = createBblCinematic({
                THREE, root: sceneRoot, world: rotatingWorld, camera, controls, street, player: idiaPlayer, ground: GROUND_LEVEL,
                cashArrival: () => {
                    const active = street.cashCarrier();
                    const loaded = francCargo.has(active) ? active : [...francCargo.keys()].findLast(
                        vehicle => !vehicle.remove && vehicle.state !== 'clinic-parked');
                    return street.clinicCashSequence(loaded, playCinematicCue);
                },
                companion: createClinicCupid, sound: playCinematicCue, reduced: () => settings.reduced,
                interactionPrompt: interactionPrompts,
                clinicDoor: permanentClinicDoor,
                lighting: { get: () => streetBlackout, set: applyStreetPower },
                onReady: dispatchCompletionReady,
                onRestore: () => {
                    selectedIdia = 'Q';
                    alternatePlayer = null;
                    if (idiaRosterItem) setIdiaLabel(idiaRosterItem.querySelector('.roster-name'), idiaName());
                },
            });
            bblCinematic.start();
            // If the clinic is unavailable, use the same automatic chapter handoff.
            if (!bblCinematic.active) dispatchCompletionReady();
        }
        fundDialog.addEventListener('bbl-completion-start', startBblCinematic);
        fundDialog.addEventListener('bbl-completion-exit', ({ detail }) => {
            if (detail.choice !== 'INVEST' || chapterTwoPending || chapterTwoStarted) return;
            chapterTwoPending = true;
            if (auctionChances) {
                renderChances(auctionChances.resetChances());
                window.clearTimeout(wrongItemTimer);
                selectionWarning.hidden = true;
            }
            bblCinematic?.exit();
            if (!bblCinematic?.active) resumeChapterTwoGameplay();
        });
        window.addEventListener('keydown', event => {
            if (!bblCinematic?.active || fundDialog.open || event.key === 'Tab') return;
            if (event.target?.id === 'bbl-skip' && ['Enter', ' '].includes(event.key)) return;
            if (bblCinematic.awaitingEntrance && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey) {
                if (event.code === 'KeyE' ||
                    (event.target?.id === 'world-interaction-prompt' && ['Enter', ' '].includes(event.key))) {
                    event.stopImmediatePropagation();
                    event.preventDefault();
                    bblCinematic.confirmEntrance();
                    return;
                }
            }
            event.stopImmediatePropagation();
            event.preventDefault();
        }, { capture: true });
        sceneCanvas.addEventListener('pointerdown', event => {
            if (bblCinematic?.active || introCinematic?.active) {
                event.stopImmediatePropagation();
                return;
            }
            if (!document.querySelector('dialog[open]') && document.activeElement &&
                document.activeElement !== sceneCanvas &&
                !document.activeElement.closest?.('input, textarea, select, [contenteditable]')) {
                restoreGameFocus();
            }
        }, { capture: true });

        // Keep accidental Tab presses during active 3D gameplay from jumping focus onto HUD buttons
        // (while preserving full Tab navigation inside open dialogs, menus, title screen, and text inputs).
        window.addEventListener('keydown', event => {
            if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
            if (!readingActor() || isPaused || isInfoModalOpen() ||
                introCinematic?.active || bblCinematic?.active ||
                document.querySelector('dialog[open]') ||
                event.target?.closest?.('dialog, input, textarea, select, [contenteditable]')) return;
            event.preventDefault();
            restoreGameFocus();
        }, { capture: true });

        let announcing, boarded;
        let nearbyBronzeId = null;
        let previousNoticePosition;
        const approaching = new WeakSet();
        function updateNotices(position, delta = 0) {
            const coach = typeof behaviorCoach !== 'undefined' ? behaviorCoach : null;
            const lot = auctionPanel.dataset.announcing;
            const announcedLotObj = lot && typeof auctionLots !== 'undefined'
                ? auctionLots.find(item => item.id === lot) : null;
            if (lot && announcing !== lot) {
                if (coach) coach.onAnnouncement(announcedLotObj);
                else notify('announcement');
            }
            announcing = lot;
            const ride = idiaPlayer.ride;
            if (ride !== boarded) {
                boarded = ride;
                if (coach && ride) coach.onBoardVehicle(ride);
                else if (ride?.type === 'bus' && ride.v > 0) notify('bus');
            }
            const moved = Boolean(previousNoticePosition && Math.hypot(
                position.x - previousNoticePosition.x, position.z - previousNoticePosition.z) > 0.01);
            previousNoticePosition = { x: position.x, z: position.z };

            const nearVehicle = Boolean(typeof street !== 'undefined' && street.vehicles?.some(v => {
                if (v.remove) return false;
                const vx = v.x * street.scale;
                const vz = (street.entranceZ - v.z) * street.scale;
                return Math.hypot(vx - position.x, vz - position.z) < 22;
            }));
            const hasUnlock = Boolean(typeof document !== 'undefined' &&
                document.getElementById('powerups-hud')?.hasAttribute('data-has-unlock'));
            const upgradeActive = Boolean(typeof alternatePlayer !== 'undefined' && alternatePlayer);
            const variant = idiaPlayer.variant || (typeof selectedIdia !== 'undefined' ? selectedIdia : 'B');

            if (coach && delta > 0) {
                const distanceFromGate = Math.hypot(position.x, position.z);
                const nearReadableSign = Boolean(interactionPrompts.getActive()?.key === 'R');
                coach.update({
                    dt: delta,
                    active: Boolean(idiaPlayer.active && !idiaPlayer.presenting),
                    moved,
                    riding: Boolean(ride),
                    nearVehicle,
                    nearReadableSign,
                    announcing: Boolean(lot),
                    hasUnlock,
                    upgradeActive,
                    variant,
                    distanceFromGate,
                });
            }

            if (!cupidEntranceComplete || variant === 'mother') return;
            // Only count motion by CUPIDs themselves, not movement by Venus.

            for (const g of guards) {
                if (!g.model?.visible || g.state !== 'walking') {
                    approaching.delete(g);
                    continue;
                }
                const p = g.model.position, old = g.previousPosition;
                const distance = Math.hypot(p.x - position.x, p.z - position.z);
                if (distance > 24) approaching.delete(g);
                if (distance < 18 && old && !approaching.has(g) &&
                    Math.hypot(old.x - position.x, old.z - position.z) > distance + .01) {
                    approaching.add(g);
                    if (coach) {
                        coach.onCupidApproach({
                            riding: Boolean(ride),
                            idle: !moved,
                            hasUnlock,
                            upgradeActive,
                            nearVehicle,
                            variant,
                        });
                    } else {
                        notify('approaching');
                    }
                }
            }
        }

        function animate() {
            requestAnimationFrame(animate);
            // Paused and finished scenes return early below, so silence the station's static here.
            if (restitutionPaActive && !restitutionPaAudible()) syncRestitutionPaAudio(true);
            if (gameOver) {
                denialCinematic?.finish();
                clock.getDelta();
                return;
            }
            if (typeof sceneEntry !== 'undefined' && !sceneEntry.isConnected) {
                denialCinematic?.dispose();
                tutorialScenario?.dispose();
                if (streetAudio) stopStreetAudio();
                return;
            }
            if (streetAudio && (sceneEntry.getAttribute('aria-hidden') === 'true' && !briefingAudio() && !(typeof introCinematic !== 'undefined' && introCinematic?.active))) stopStreetAudio();
            if (denialCinematic?.active) {
                const delta = clock.getDelta();
                if (document.hidden) return;
                const cinematicTime = denialCinematic.update(delta);
                const missionDelta = tutorial.missionDelta(cinematicTime);
                sceneTime += missionDelta;
                if (chapterTimer.advance(missionDelta, playClockTick)) denialTimeExpired = true;
                updateEpisodeTimecode();
                if (!denialCinematic.active && denialTimeExpired) {
                    denialTimeExpired = false;
                    endGameplay('time');
                    return;
                }
                if (!denialCinematic.active) maybeAdvanceAuctionRound();
                renderEpisodeFrame();
                return;
            }
            if (typeof sb2DevPreview !== 'undefined' && sb2DevPreview?.active) {
                const delta = Math.min(clock.getDelta(), 0.1);
                if (document.hidden) return;
                sb2DevPreview.update(delta);
                renderEpisodeFrame();
                return;
            }
            // React can commit the funded state before the one-shot completion event is observed.
            if (fundDialog.dataset.phase === 'decision' && !bblCinematic?.active && !fundDialog.open) {
                startBblCinematic();
            }
            if (bblCinematic?.active) {
                missionGuidance.hide();
                const delta = Math.min(clock.getDelta(), 0.1);
                if (document.hidden) return;
                if (bblCinematic.restoring) {
                    bblCinematic.restore(delta);
                    if (!bblCinematic.active) resumeChapterTwoGameplay();
                } else if (!fundDialog.open) {
                    bblCinematic.update(delta);
                    street.advanceTraffic(delta * bblCinematic.speed, idiaPlayer.visibleModel?.position,
                        [], false, settings.reduced, true);
                    if (typeof guards !== 'undefined') {
                        for (const guard of guards) {
                            if (guard.model?.visible && guard.holdingPosition) guard.mixer?.update(delta);
                        }
                        updateCupidEarringGlints(delta);
                    }
                }
                renderEpisodeFrame();
                return;
            }
            if (typeof introCinematic !== 'undefined' && introCinematic?.active) {
                missionGuidance.hide();
                const delta = Math.min(clock.getDelta(), 0.1);
                if (document.hidden) return;
                introCinematic.update(delta);
                const trafficScale = introCinematic.phase === 'venus' ? 0.25 : 1;
                street.advanceTraffic(delta * trafficScale, idiaPlayer.visibleModel?.position, [], false, settings.reduced, true);
                renderEpisodeFrame();
                return;
            }
            // Keep this visitor online without advancing the local clock or CUPIDs.
            if (introReplay.open) {
                clock.getDelta();
                if (!document.hidden && episodeStartedAt !== null) updatePopulation(guards);
                return;
            }
            // Render the real scene during the briefing without advancing its simulation.
            if (sceneEntry.getAttribute('aria-hidden') === 'true') {
                clock.getDelta();
                // The default camera points at the floor from a different angle until Venus loads.
                if (entranceState !== 'idle' && !document.hidden) renderEpisodeFrame();
                else if (briefingAudio()) syncStreetAudio();
                return;
            }
            if (!document.hidden) {
                updateSceneStatusNotice();
            }
            
            if (isPaused || document.hidden || isInfoModalOpen()) {
                if (readPrompt) readPrompt.hidden = true;
                interactionPrompts.hide();
                if ((readingDialog.open || inspectionDialog.open) && !document.hidden) updatePopulation(guards);
                idiaPlayer.update(0);
                updateIdiaProgress();

                if (!performanceDeparture) updateHQPerformance(0);
                const delta = clock.getDelta();
                if (!document.hidden && !tacticalMapDialog?.open) {
                    if (cameraFocusTransition && (inspectionDialog.open ||
                        ((activeCupidCardGuardId !== null || idiaIdCamera) && cameraFocusTransition.guard))) {
                        if (updateCameraFocus(delta)) {
                            cameraFocusTransition = null;
                            if (inspection?.returning) {
                                inspection = null;
                                inspectionDialog.close();
                            }
                        }
                        if (inspectionDialog.open) camera.lookAt(controls.target);
                        else controls.update();
                    }
                    renderEpisodeFrame();
                }
                return;
            }
            pollTacticalMapGamepadTrigger();

            const delta = clock.getDelta();
            if (homeWorld?.inside) {
                controls.enableRotate = controls.enableZoom = true;
                updateCameraFocus(delta);
                idiaPlayer.update(delta);
                homeWorld.update(delta);
                updateHomeDance();
                renderEpisodeFrame();
                return;
            }
            tutorial.update(delta);
            if (!settings.reduced) {
                for (const passenger of collectionPassengers) {
                    if (passenger.model.visible) passenger.advance?.(Math.min(delta, 0.1));
                }
            }
            if (!tutorial.suspended) advancePower(delta);
            const missionDelta = tutorial.missionDelta(delta);
            sceneTime += missionDelta;
            if (missionDelta > 0 && sceneRoot.dataset.gameplayReady === 'true') powerHistory.start(!streetBlackout);
            powerHistory.advance(missionDelta);
            const timeExpired = chapterTimer.advance(missionDelta, playClockTick);
            updateEpisodeTimecode();
            if (timeExpired) {
                renderChapterTimer(episodeTimecode, chapterTimer);
                endGameplay('time');
                return;
            }
            if (!tutorial.suspended) {
                const dueTimers = sceneTimers.filter(timer => timer.at <= sceneTime);
                sceneTimers = sceneTimers.filter(timer => timer.at > sceneTime);
                dueTimers.forEach(timer => timer.callback());
            }

            controls.enableRotate = !idiaPlayer.entranceCameraActive;
            controls.enableZoom = true;

            const allowJams = cupidEntranceComplete && idiaPlayer.hasWalked && !tutorial.suspended;
            updateExtractionMotorcycleTarget();
            street.advanceTraffic(Math.min(delta, 0.1), idiaPlayer.visibleModel?.position, guards, allowJams, settings.reduced);
            // Include performance departures in the movement checked below.
            for (const guard of guards) {
                const p = guard.model?.position;
                if (p) guard.previousPosition = { x: p.x, z: p.z };
            }
            if (!tutorial.suspended) updateHQPerformance(delta);
            if (!tutorial.suspended) recordTravel.tick?.(Math.min(delta, 0.1));
            const viewerIdle = episodeStartedAt !== null &&
                sceneTime - Math.max(episodeStartedAt, lastViewerInputAt) >= 60;
            encirclement.update({
                delta: Math.min(delta, 0.1),
                active: !tutorial.suspended && !exploring && cupidEntranceComplete && Boolean(idiaPlayer.visibleModel) && !idiaPlayer.presenting &&
                    fundDialog.dataset.phase !== 'decision' && fundDialog.dataset.phase !== 'complete',
                guards,
                venusPos: idiaPlayer.visibleModel?.position ?? null,
                venusFootHeight: idiaPlayer.footHeight,
                venusLevitation: idiaPlayer.levitationHeight,
                venusVariant: idiaPlayer.variant,
                venusRiding: Boolean(idiaPlayer.ride),
                venusHasWalked: idiaPlayer.hasWalked,
                viewerIdle,
                balls: (updateFundPickups?.getTargets?.(auctionPanel.dataset.announcing) ?? [])
                    .map(target => ({
                        ...target,
                        valid: auctionChances ? auctionChances.isValid(target.id) : true,
                    })),
                reducedMotion: settings.reduced,
                showVisuals: settings.visuals,
            });
            if (denialCinematic?.active) {
                renderEpisodeFrame();
                return;
            }
            cupidRingAudio.update({
                active: !tutorial.suspended && encirclement.isTrapped() && !exploring && !isPaused && !isInfoModalOpen() &&
                    fundDialog.dataset.phase !== 'decision' && fundDialog.dataset.phase !== 'complete',
                dt: Math.min(delta, 0.1),
                guardCount: encirclement.count,
                reducedMotion: settings.reduced,
            });
            cupidRingAudio.updateSolo({
                active: encirclement.isSoloBlocking() && !isPaused && !isInfoModalOpen(),
                dt: Math.min(delta, 0.1),
            });
            if (!tutorial.suspended && !encirclement.isActive() && !encirclement.isHarassing()) updateOrangeGroupFormation(delta);
            if (navigationCrowd) navigationCrowd.update(Math.min(delta, 0.1));
            if (typeof introCinematic !== 'undefined') introCinematic?.advanceBriefingDepartures?.(delta);
            if (sb2Ensemble.hasActiveMembers) sb2Ensemble.update(Math.min(delta, 0.1));
            syncRestitutionPaAudio();

            const cupidsPaused = tutorial.suspended || viewerIdle || exploring || fundDialog.dataset.phase === 'complete';
            for (const guard of guards) {
                const position = guard.model?.position;
                const x = guard.encirclementManaged && guard.previousPosition ? guard.previousPosition.x : position?.x;
                const z = guard.encirclementManaged && guard.previousPosition ? guard.previousPosition.z : position?.z;
                const phase = guard.walkAction?.time;
                guard.update(Math.min(delta, 0.1), guards, cupidsPaused && !guard.tutorialHostile);
                if (guard.model?.visible && guard.walkAction && !guard.handoffMotion &&
                    (guard.state === 'walking' || guard.state === 'entering') &&
                    Math.hypot(position.x - x, position.z - z) > delta * 0.1) {
                    const duration = guard.walkAction.getClip().duration;
                    const beat = time => Math.floor(2 * time / duration + 0.5) % 2;
                    if (duration > 0 && beat(phase) !== beat(guard.walkAction.time)) playPawStep(guard.model);
                }
            }
            separateCupids(guards, null, delta, street.canWalk);
            for (const guard of guards) {
                if (!guard.model?.visible || !guard.hasLanded || guard.handoffMotion) continue;
                const p = guard.model.position, old = guard.previousPosition;
                const stepDelta = Math.min(delta, 0.1);
                // Encircling CUPIDs hold their places in the ring; only the walkers weigh up when to cross.
                const trafficResponse = street.steerCupid(old, p, stepDelta, guard.encirclementManaged ? null : guard);
                guard.sidestepping = Boolean(trafficResponse) && Math.hypot(p.x - old.x, p.z - old.z) > stepDelta * .1;
                if (trafficResponse) {
                    // Long enough to let the vehicle by, short enough not to be left standing in its way.
                    if (trafficResponse === 'horn') guard.trafficYieldSeconds = 1.4;
                    else if (trafficResponse === 'traffic') guard.trafficYieldSeconds = .4;
                    guard.detour = null;
                    if (guard.navAgent) {
                        guard.navAgent.teleport(p);
                        guard.navRequestedTarget = null;
                    }
                } else if (!street.canWalk(p, old)) {
                    if (guard.encircling) {
                        p.x = old.x;
                        p.z = old.z;
                        if (guard.navAgent) {
                            guard.navAgent.teleport(p);
                            guard.navRequestedTarget = null;
                        }
                    } else {
                        const waypoint = street.waypoint(old, guard.targetPosition);
                        const dx = waypoint.x - old.x, dz = waypoint.z - old.z;
                        const step = Math.min(1, guard.currentWalkSpeed * stepDelta / (Math.hypot(dx, dz) || 1));
                        p.x = old.x + dx * step;
                        p.z = old.z + dz * step;
                        if (!street.canWalk(p, old)) { p.x = old.x; p.z = old.z; }
                        if (guard.navAgent) {
                            guard.detour = waypoint === guard.targetPosition ? null : waypoint;
                            guard.navAgent.teleport(p);
                            guard.navRequestedTarget = null;
                        }
                    }
                }
                p.y = guard.groundY + street.elevation(p) + (guard.encircleHop || 0);
            }
            // Traffic steering and crowd separation can both change the proposed step.
            for (const guard of guards) {
                contacts.moveCupid(guard, idiaPlayer, Math.min(delta, 0.1));
            }
            updateCupidEarringGlints(delta);
            updateCupidRoster();
            if (episodeStartedAt !== null) updatePopulation(guards);

            const guardsReadyForHud = guards.length === numGuards && guards.every(g => g.state === 'walking');
            if (!hudShown && guardsReadyForHud) {
                const rosterList = document.getElementById('roster-list');
                sceneTimeout(() => {
                    rosterList?.classList.add('visible');
                }, 700);
                hudShown = true;
            }

            if (episodeStartedAt !== null && !cupidEntranceComplete && !cupidEntranceSettling &&
                guards.length === numGuards && guards.every(guard => guard.hasLanded)) {
                closeCupidIdCard();
                finishCupidEntrance();
            }

            if (tutorial.suspended) updateTutorialWorld(delta);
            const focusFinished = updateCameraFocus(delta);
            movingHandover?.restorePose();
            for (const departure of departingExtractions) departure.handover?.restorePose();
            syncExtractionMotorcyclePose(Math.min(delta, 0.1));
            idiaPlayer.update(delta);
            movingHandover?.update(delta);
            for (const departure of departingExtractions) departure.handover?.update(delta);
            if (idiaPlayer.visibleModel && !idiaPlayer.presenting) {
                const announcedId = sceneEntry.dataset.restitutionFm === 'on'
                    ? latestAnnouncedBronzeId : auctionPanel?.dataset.currentId;
                rb2Proximity.update(idiaPlayer.visibleModel.position, idiaPlayer.footHeight,
                    announcedBronzeTarget(updateFundPickups?.getProximityTargets?.() ?? [], announcedId,
                        highValueExtraction.snapshot().id));
            }
            contacts.recover(idiaPlayer);
            if (!tutorial.suspended && !exploring && (cupidEntranceSettling || cupidEntranceComplete) && idiaPlayer.visibleModel && !idiaPlayer.presenting) {
                updateNotices(idiaPlayer.visibleModel.position, Math.min(delta, 0.1));
                updateFundPickups ??= createFundPickups(THREE, rotatingWorld, GROUND_LEVEL, sceneRoot,
                    camera, auctionLots,
                    (usedInitialPickupLayout && street.createPickupPositions ? street.createPickupPositions(auctionLots.length) : ((usedInitialPickupLayout = true), street.pickupPositions)),
                    attemptAuctionPickup, undefined,
                    null,
                    (sceneEntry.dataset.restitutionFm === 'on' ? auctionChances.unlockedIds() : auctionChances.valid.map(lot => lot.id)), { bronzeHead });
                if (fundDialog.dataset.phase !== 'decision' && fundDialog.dataset.phase !== 'complete') {
                    updateFundPickups(idiaPlayer.visibleModel.position, idiaPlayer.footHeight, auctionPanel.dataset.announcing, settings.reduced, pickupPointer, Math.min(delta, 0.1));
                    if (gameOver) return;
                    if (!highValueExtraction.isCarrying()) {
                        const nearby = updateFundPickups.getNearbyCandidates(idiaPlayer.visibleModel.position, '', 11.5)
                            .reduce((closest, item) => !closest || item.distance < closest.distance ? item : closest, null);
                        if (!nearby || (nearbyBronzeId && !updateFundPickups.getNearbyCandidates(idiaPlayer.visibleModel.position, '', 13.5)
                            .some(item => item.id === nearbyBronzeId))) nearbyBronzeId = null;
                        if (nearby && !nearbyBronzeId) {
                            nearbyBronzeId = nearby.id;
                            notify('nearby', { riding: Boolean(idiaPlayer.ride) });
                        }
                    } else nearbyBronzeId = null;
                }
            }
            beginCupidEntrance();
            if (!tutorial.suspended && !identifiedHintShown && !goalActive && idiaPlayer.active && !idiaPlayer.presenting) {
                identifiedHintShown = true;
                showGoal('identify');
            }
            updateIdiaProgress();
            if (controls.enabled && !idiaPlayer.active && !cameraFocusTransition) controls.update();
            if (focusFinished) {
                cameraFocusTransition = null;
            }

            updateSceneMapPositions(delta);
            updateExtractionRecognition(delta);
            homeWorld?.update(delta);
            renderEpisodeFrame();
            updateReadableSign();
            updateInteractionPrompts();
            syncMissionGuidance();
        }

        function frameGameplayCamera(width = container.clientWidth || window.innerWidth,
            height = container.clientHeight || window.innerHeight) {
            // Lower the street in the viewport while keeping camera movement and world coordinates intact.
            camera.setViewOffset(width, height, 0, -height * 0.1, width, height);
        }

        function resizeSceneRenderer() {
            const width = container.clientWidth || window.innerWidth;
            const height = container.clientHeight || window.innerHeight;
            if (introCinematic?.active) {
                if (introCinematic.phase === 'briefing' || introCinematic.phase === 'handoff') {
                    introCinematic.update(0);
                } else {
                    camera.clearViewOffset();
                }
            } else {
                frameGameplayCamera(width, height);
            }
            renderer.setSize(width, height, false);
        }

        new ResizeObserver(resizeSceneRenderer).observe(container);

        function selectCupidInScene(guardId) {
            openCupidIdCard(guardId, true);
            playSelectionSound();
        }

        const cupidRaycaster = new THREE.Raycaster();
        const cupidPointer = new THREE.Vector2();
        let pickupPointer = null;
        let cupidPress = null;
        let nextCupidHoverCheck = 0;

        function setHoveredCharacter(character) {
            hoveredCharacter = character;
            sceneCanvas.style.cursor = character?.isGroup ? 'pointer' : '';
        }

        sceneCanvas.addEventListener('pointerdown', (event) => {
            pickupPointer = null;
            setHoveredCharacter(null);
            cupidPress = event.isPrimary && event.button === 0
                ? { id: event.pointerId, x: event.clientX, y: event.clientY }
                : null;
        });

        function movedFromCupidPress(event, press) {
            return Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6;
        }

        sceneCanvas.addEventListener('pointermove', (event) => {
            if (cupidPress?.id === event.pointerId && movedFromCupidPress(event, cupidPress)) cupidPress = null;
            if (event.pointerType !== 'mouse' || event.buttons) {
                pickupPointer = null;
                return;
            }
            const bounds = sceneCanvas.getBoundingClientRect();
            if (bounds.width && bounds.height) {
                pickupPointer = {
                    x: 2 * (event.clientX - bounds.left) / bounds.width - 1,
                    y: 1 - 2 * (event.clientY - bounds.top) / bounds.height,
                };
            }
            if (performance.now() < nextCupidHoverCheck) return;
            nextCupidHoverCheck = performance.now() + 100;
            const owner = cupidAtPointer(event);
            setHoveredCharacter(owner ?? null);
        });
        sceneCanvas.addEventListener('pointerleave', () => { pickupPointer = null; setHoveredCharacter(null); });
        sceneCanvas.addEventListener('pointercancel', () => { pickupPointer = null; cupidPress = null; setHoveredCharacter(null); });

        function cupidAtPointer(event) {
            if (bblCinematic?.active || sceneEntry?.getAttribute('aria-hidden') === 'true' || isInfoModalOpen()) return null;

            const bounds = sceneCanvas.getBoundingClientRect();
            const x = (event.clientX - bounds.left) / bounds.width;
            const y = (event.clientY - bounds.top) / bounds.height;
            if (!bounds.width || !bounds.height || x < 0 || x > 1 || y < 0 || y > 1) return null;

            const meshOwners = new Map();
            guards.forEach(guard => {
                guard.model?.traverseVisible(mesh => {
                    if (mesh.isMesh) meshOwners.set(mesh, guard.id);
                });
            });
            if (!idiaPlayer.entranceCameraActive) {
                idiaPlayer.visibleModel?.traverseVisible(mesh => {
                    if (mesh.isMesh) meshOwners.set(mesh, idiaCharacter);
                });
            }
            if (readingActor() && !document.querySelector('dialog[open]')) {
                for (const cargo of francCargo.values()) {
                    for (const bundle of cargo.children) meshOwners.set(bundle, cargo);
                }
                for (const { model } of collectionPassengers) {
                    model.traverseVisible(mesh => {
                        if (mesh.isMesh) meshOwners.set(mesh, model);
                    });
                }
            }
            cupidPointer.set(x * 2 - 1, 1 - y * 2);
            cupidRaycaster.layers.mask = camera.layers.mask;
            cupidRaycaster.setFromCamera(cupidPointer, camera);
            for (const hit of cupidRaycaster.intersectObjects([...meshOwners.keys()], false)) {
                const owner = meshOwners.get(hit.object);
                // Clicking or hovering directly on Venus or a Cupid triggers nothing (and blocks click-through to signs behind them).
                if (owner === idiaCharacter || typeof owner === 'number') return null;
                const passenger = collectionPassengers.find(({ model }) => model === owner);
                if (passenger) {
                    const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(owner.quaternion);
                    if (facing.dot(camera.position.clone().sub(owner.position)) <= 0) continue;
                }
                if (!owner?.isGroup || street.inspectionViewClear(camera.position, hit.point, passenger?.bus)) {
                    return owner;
                }
            }
            return undefined;
        }

        function beginInspection(id, target, normal, width, height, depth = 0, subject = id) {
            const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
            const distance = Math.max(width / camera.aspect, height) * 0.68 / Math.tan(halfFov) + depth / 2;
            const destination = target.clone().addScaledVector(normal, distance);
            if (id?.isGroup && subject === id) destination.y += Math.max(height * 0.24, 1.5);
            const fromCamera = camera.position.clone();
            const fromTarget = controls.target.clone();
            const clear = street.inspectionViewClear(destination, target.clone().addScaledVector(normal, 0.3), subject);
            // Keep a bus close-up square to its rear. A blocked view stays in gameplay.
            if (!clear && id.type === 'bus') return;
            const toCamera = clear ? destination : fromCamera.clone().lerp(target, 0.30);
            inspection = { id, position: fromCamera, target: fromTarget, returning: false };
            cameraFocusTransition = { fromCamera, fromTarget, toCamera, toTarget: target, elapsed: 0, duration: 0.55 };
            inspectionDialog.showModal();
            notices.showStatsHint(inspectionExitHint());
            setHoveredCharacter(null);
            playSelectionSound();
        }

        function inspectCashStack(cargo) {
            const bounds = new THREE.Box3().setFromObject(cargo);
            const target = bounds.getCenter(new THREE.Vector3());
            const size = bounds.getSize(new THREE.Vector3());
            const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(cargo.quaternion);
            if (facing.dot(camera.position.clone().sub(target)) < 0) facing.negate();
            beginInspection(cargo, target, facing, Math.hypot(size.x, size.z), size.y, Math.min(size.x, size.z));
        }

        function inspectBusPassenger({ model, bus }) {
            const bounds = new THREE.Box3().setFromObject(model, true);
            if (bounds.isEmpty()) return;
            const target = bounds.getCenter(new THREE.Vector3());
            const size = bounds.getSize(new THREE.Vector3());
            const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(model.quaternion);
            beginInspection(model, target, facing, Math.hypot(size.x, size.z), size.y,
                Math.min(size.x, size.z), bus);
        }

        function inspectionExitHint() {
            return inspection?.id?.isGroup ? 'Click outside or press Esc to zoom out' : 'Click or press Esc to exit';
        }

        function returnFromInspection() {
            if (!inspection || inspection.returning) return;
            inspection.returning = true;
            cameraFocusTransition = {
                fromCamera: camera.position.clone(), fromTarget: controls.target.clone(),
                toCamera: inspection.position, toTarget: inspection.target, elapsed: 0, duration: 0.45,
            };
        }

        inspectionDialog.addEventListener('close', () => notices.showStatsHint(''));
        inspectionDialog.addEventListener('cancel', event => {
            event.preventDefault();
            returnFromInspection();
        });
        inspectionDialog.addEventListener('click', event => {
            if (!inspection || inspection.returning) return;
            if (!inspection.id?.isGroup) {
                returnFromInspection();
                return;
            }
            const bounds = sceneCanvas.getBoundingClientRect();
            if (!bounds.width || !bounds.height) return;
            cupidPointer.set(2 * (event.clientX - bounds.left) / bounds.width - 1,
                1 - 2 * (event.clientY - bounds.top) / bounds.height);
            cupidRaycaster.setFromCamera(cupidPointer, camera);
            const meshes = [];
            if (inspection.id?.isGroup) {
                inspection.id.traverseVisible(mesh => {
                    if (mesh.isMesh) meshes.push(mesh);
                });
            }
            const hit = cupidRaycaster.intersectObjects(meshes, false).length > 0;
            if (!hit) returnFromInspection();
        });

        sceneCanvas.addEventListener('pointerup', (event) => {
            const press = cupidPress;
            cupidPress = null;
            if (!press || press.id !== event.pointerId || movedFromCupidPress(event, press)) return;
            const owner = cupidAtPointer(event);
            const passenger = collectionPassengers.find(({ model }) => model === owner);
            if (passenger) {
                inspectBusPassenger(passenger);
            } else if (owner?.isGroup) {
                inspectCashStack(owner);
            } else if (owner === undefined) {
                const actor = readingActor();
                const sign = actor && street.inspectableSignAtRay(actor.position, cupidRaycaster.ray);
                if (sign) beginInspection(sign.id, new THREE.Vector3(...sign.point),
                    new THREE.Vector3(...sign.normal), sign.width, sign.height);
            }
        });

        const rosterToggleButton = document.getElementById('roster-toggle-btn');
        const rosterList = document.getElementById('roster-list');
        rosterToggleButton?.addEventListener('pointerdown', (event) => {
            event.stopPropagation();
        });
        rosterToggleButton?.addEventListener('click', (event) => {
            event.stopPropagation();
            if (!hudShown || !rosterList) return;
            updateCupidRoster();
            rosterList.classList.add('visible');
            const isExpanded = rosterList.classList.toggle('roster-expanded');
            rosterList.toggleAttribute('inert', !isExpanded);
            rosterToggleButton.setAttribute('aria-expanded', String(isExpanded));
            rosterToggleButton.setAttribute('aria-label', isExpanded ? 'Hide CUPID roster' : 'Show CUPID roster');
            rosterList.setAttribute('aria-hidden', String(!isExpanded));
            if (event.detail > 0) rosterToggleButton.blur?.();
        });

        document.addEventListener('pointerdown', (event) => {
            if (!rosterList?.classList.contains('roster-expanded') ||
                rosterList.contains(event.target) || rosterToggleButton?.contains(event.target)) return;
            closeRosterList();
        }, true);

        idiaRosterItem?.addEventListener('click', () => {
            if (idiaRosterItem.disabled) return;
            closeRosterList();
            openIdiaIdCard();
            playSelectionSound();
        });

        rosterItems.forEach((item, index) => {
            item.addEventListener('click', () => {
                if (guardsById[index] && hudShown && !cupidEntranceSettling) {
                    closeRosterList();
                    openCupidIdCard(index);
                    playSelectionSound();
                }
            });
        });

        const infoBtn = document.getElementById('info-btn');
        const infoModal = document.getElementById('info-modal');
        const howToPlayModal = document.getElementById('how-to-play-modal');
        function applySettings(changed) {
            // Leave a wheel or pinch zoom alone unless this setting itself changed.
            if (changed === 'init' || changed === 'cameraDistance' || changed === 'reset') {
                idiaPlayer.setCameraDistance(settings.cameraDistance);
                if (changed === 'cameraDistance') return;
            }
            street.configureStreet(settings);
            applyEffectsVolume();
            if (streetAudio) {
                if (!globalVolume || !settings.streetSound || (!settings.horns && !settings.ambience)) stopStreetAudio();
                else streetAudio.setLevels(settings.ambience / 100, settings.horns / 100);
            }
            controls.rotateSpeed = settings.sensitivity / 100;
            const scale = { Low: 0.6, Medium: 0.8, High: 1 }[settings.quality];
            const ratio = window.devicePixelRatio * scale;
            if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
            // Low quality keeps only the smudge under each character.
            const shadowSize = settings.shadows ? { Low: 0, Medium: 1024, High: 2048 }[settings.quality] : 0;
            contactShadowGroup.visible = settings.shadows;
            renderer.shadowMap.enabled = keyLight.castShadow = shadowPlane.visible = shadowSize > 0;
            if (shadowSize && keyLight.shadow.mapSize.width !== shadowSize) {
                keyLight.shadow.mapSize.set(shadowSize, shadowSize);
                keyLight.shadow.map?.dispose();
                keyLight.shadow.map = null;
            }
            rimStrength.value = settings.visuals ? 1 : 0;
            const root = document.documentElement;
            root.toggleAttribute('data-no-visuals', !settings.visuals);
            root.toggleAttribute('data-no-hints', !settings.hints);
            root.toggleAttribute('data-no-map', !settings.minimap);
            root.toggleAttribute('data-reduced-motion', settings.reduced);
            for (const track of document.querySelectorAll('audio[data-music]')) {
                track.volume = volume(settings, 'music');
            }
            window.dispatchEvent(new Event('venus-audio-settings'));
        }

        const openGameplayModal = modal => {
            if (!modal || modal.open) return;
            modal.showModal();
            document.body.classList.add('episode-info-modal-open');
            window.dispatchEvent(new Event('venus-info-modal-open'));
            syncScenePause();
            modal.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
        };

        const handleGameplayModalClose = returnFocusEl => {
            if (!isInfoModalOpen() && document.body.classList.contains('episode-info-modal-open')) {
                document.body.classList.remove('episode-info-modal-open');
                window.dispatchEvent(new Event('venus-info-modal-close'));
            }
            syncScenePause();
            if (!isPaused && !isInfoModalOpen()) {
                restoreGameFocus();
            } else if (returnFocusEl) {
                returnFocusEl.focus({ preventScroll: true });
            }
        };

        settingsController = setupSettings(settings, applySettings, paused => {
            manuallyPaused = paused;
            syncScenePause();
        }, {
            onPauseClosed: () => {
                lastPauseClosedAt = performance.now();
                // Keep Start button edge state latched until released after resuming.
                prevPausePadPressed = true;
            },
            isInterventionActive: () => Boolean(denialCinematic?.active),
            onRestartChapter: () => {
                highValueExtraction.reset();
                const url = new URL(window.location.href);
                if (auctionLots.length) {
                    url.hash = buildChapterRetryHash();
                }
                window.history.replaceState(window.history.state, '', url);
                window.location.reload();
            },
            onOpenAbout: () => settingsController?.openSection('ABOUT'),
            onReturnToTitle: () => {
                highValueExtraction.reset();
                try {
                    window.sessionStorage.removeItem('sb2-active-mission-v1');
                } catch {}
                const url = new URL(window.location.href);
                url.hash = '';
                window.history.replaceState(window.history.state, '', url);
                window.location.reload();
            },
        });

        if (infoBtn) {
            infoBtn.addEventListener('click', event => {
                event.stopPropagation();
                settingsController?.openSection('GUIDE');
            });
        }
        infoModal?.addEventListener('close', () => handleGameplayModalClose(null));
        introReplay?.addEventListener('close', () => handleGameplayModalClose(null));

        const introStateListeners = new Set();
        let hiddenReplayGuards = [];
        let introPowerState = null;
        let animateLoopStarted = false;

        function ensureAnimateLoop() {
            if (animateLoopStarted) return;
            animateLoopStarted = true;
            clock.getDelta();
            animate();
        }

        function createBriefingBikeAudio() {
            const ctx = audioCtx;
            if (ctx?.state !== 'running' || !masterGainNode) return null;
            const exhaust = trackSceneAudioNode(ctx.createOscillator());
            const vibration = trackSceneAudioNode(ctx.createOscillator());
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const pan = ctx.createStereoPanner();
            exhaust.type = 'sawtooth';
            vibration.type = 'triangle';
            filter.type = 'lowpass';
            gain.gain.value = 0;
            exhaust.connect(filter);
            vibration.connect(filter);
            filter.connect(gain).connect(pan).connect(masterGainNode);
            exhaust.start();
            vibration.start();

            return {
                update(x, y, z, throttle) {
                    const now = ctx.currentTime;
                    const dx = x - camera.position.x, dy = y - camera.position.y, dz = z - camera.position.z;
                    const distance = Math.hypot(dx, dy, dz);
                    const view = camera.matrixWorld.elements;
                    const side = dx * view[0] + dy * view[1] + dz * view[2];
                    const frequency = 36 + throttle * 52;
                    exhaust.frequency.setTargetAtTime(frequency, now, .08);
                    vibration.frequency.setTargetAtTime(frequency * 2.01, now, .08);
                    filter.frequency.setTargetAtTime(165 + throttle * 410, now, .09);
                    pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, side / 57)), now, .10);
                    const proximity = 1 / (1 + (distance / 48) ** 3);
                    gain.gain.setTargetAtTime(document.hidden || (isPaused && !introCinematicAudio())
                        ? 0 : (.16 + throttle * .18) * proximity, now, .11);
                },
                stop() {
                    const now = ctx.currentTime;
                    gain.gain.setTargetAtTime(0, now, .06);
                    exhaust.addEventListener('ended', () => {
                        exhaust.disconnect();
                        vibration.disconnect();
                        filter.disconnect();
                        gain.disconnect();
                        pan.disconnect();
                    }, { once: true });
                    exhaust.stop(now + .25);
                    vibration.stop(now + .25);
                },
            };
        }

        function ensureIntroCinematic() {
            introCinematic ??= createIntroCinematic({
                THREE,
                world: rotatingWorld,
                camera,
                controls,
                street,
                player: idiaPlayer,
                bronzeHead,
                sisterhoodEnsemble: sb2Ensemble,
                createBriefingBikeAudio,
                briefingMotorcycle: { create: (...order) => { const bike = createBriefingMotorcycle(...order); bike.setRunning(true); return bike; }, pose: poseMotorcycleRider, capacity: MOTORCYCLE_CAPACITY },
                ground: GROUND_LEVEL,
                reduced: () => settings.reduced,
                viewport: () => ({
                    width: container.clientWidth || window.innerWidth,
                    height: container.clientHeight || window.innerHeight,
                }),
                onEnter: () => {
                    introPowerState = streetBlackout;
                    applyStreetPower(false);
                    controls.enabled = false;
                    interactionPrompts.hide();
                    notices.clear();
                    if (readPrompt) readPrompt.hidden = true;
                    hiddenReplayGuards = [];
                    for (const guard of guards) {
                        if (guard.model?.visible) {
                            guard.model.visible = false;
                            hiddenReplayGuards.push(guard);
                        }
                    }
                    resumeAudioContext();
                },
                onExit: ({ restoreGameplay } = {}) => {
                    cinematicTextAudio.stop();
                    if (introPowerState !== null) applyStreetPower(introPowerState);
                    introPowerState = null;
                    for (const guard of hiddenReplayGuards) {
                        if (guard.model) guard.model.visible = true;
                    }
                    hiddenReplayGuards = [];
                    frameGameplayCamera();
                    if (restoreGameplay) controls.enabled = true;
                },
                onState: state => {
                    for (const listener of introStateListeners) listener(state);
                },
            });
            return introCinematic;
        }

        export function subscribeIntroCinematic(listener) {
            introStateListeners.add(listener);
            if (introCinematic) {
                listener({ ...introCinematic.snapshot, active: introCinematic.active, replay: introCinematic.replay });
            }
            return () => introStateListeners.delete(listener);
        }

        function frameOpeningVista() {
            const s = street.scale / 6.5;
            camera.fov = 48;
            camera.updateProjectionMatrix();
            camera.position.set(-2.2 * s, GROUND_LEVEL + 11.2 * s, 8 * s);
            controls.target.set(0, GROUND_LEVEL + 6.5 * s, -145 * s);
            camera.lookAt(controls.target);
            camera.updateMatrixWorld();
        }

        export function startIntroCinematic(options = {}) {
            ensureCollectionPassengers();
            const cinema = ensureIntroCinematic();
            cinema.start(options);
            renderEpisodeFrame();
            ensureAnimateLoop();
            return cinema.snapshot;
        }

        export function startMissionBriefing(options = {}) {
            ensureCollectionPassengers();
            void ensureNavigationReady();
            const cinema = ensureIntroCinematic();
            const snap = cinema.beginBriefing(options);
            renderEpisodeFrame();
            ensureAnimateLoop();
            return snap;
        }

        export function setMissionBriefingReveal(count) {
            introCinematic?.setBriefingReveal(count);
        }

        function clearTutorialMarker() {
            tutorialMapMarker?.remove(); tutorialMapMarker = null;
            sceneRoot.removeAttribute('data-tutorial-bronze');
        }
        function endTutorialThreat() {
            if (!tutorialGuard || !savedTutorialGuard) return;
            const guard = tutorialGuard, saved = savedTutorialGuard;
            if (!saved.navAgent && guard.navAgent) { navigationCrowd?.removeAgent(guard.navAgent); guard.navAgent = null; }
            guard.model.position.copy(saved.position); guard.model.rotation.y = saved.yaw;
            guard.targetPosition.copy(saved.target);
            for (const key of ['state', 'hasLanded', 'entryDelay', 'groupPatternTarget', 'holdingPosition', 'observingVenus', 'passiveYieldTarget', 'walkSpeed']) guard[key] = saved[key];
            guard.model.visible = saved.visible; guard.tutorialHostile = false;
            guard.navAgent?.teleport(saved.position); guard.navRequestedTarget = null;
            if (guard.state === 'walking') { if (guard.walkAction) guard.walkAction.paused = false; guard.walkAction?.play(); }
            requestGuardNavigationTarget(guard, saved.target);
            tutorialGuard = savedTutorialGuard = null;
        }
        function beginTutorialThreat() {
            if (tutorialGuard) return;
            const player = idiaPlayer.visibleModel?.position;
            const guard = guards.find(g => g.model && !g.performanceRetired);
            if (!player || !guard) return;
            let spawn = null;
            for (let i = 0; i < 48; i++) {
                const radius = 20 + Math.floor(i / 16) * 20;
                const point = new THREE.Vector3(player.x + Math.sin(i * Math.PI / 8) * radius, guard.groundY, player.z + Math.cos(i * Math.PI / 8) * radius);
                if (street.canWalk(point, point)) { spawn = point; break; }
            }
            if (!spawn) return;
            savedTutorialGuard = { position: guard.model.position.clone(), yaw: guard.model.rotation.y, target: guard.targetPosition.clone(), visible: guard.model.visible, navAgent: guard.navAgent };
            for (const key of ['state', 'hasLanded', 'entryDelay', 'groupPatternTarget', 'holdingPosition', 'observingVenus', 'passiveYieldTarget', 'walkSpeed']) savedTutorialGuard[key] = guard[key];
            tutorialGuard = guard;
            guard.model.position.copy(spawn); guard.model.visible = true;
            guard.state = 'walking'; guard.hasLanded = true; guard.tutorialHostile = true;
            guard.groupPatternTarget = true; guard.holdingPosition = false; guard.observingVenus = false; guard.passiveYieldTarget = null;
            guard.walkSpeed = Math.min(guard.walkSpeed, idiaPlayer.walkSpeed * .65);
            if (guard.walkAction) guard.walkAction.paused = false;
            guard.walkAction?.play();
            registerGuardWithNavigation(guard); guard.navAgent?.teleport(spawn); guard.navRequestedTarget = null;
            tutorial.startThreat(Math.hypot(spawn.x - player.x, spawn.z - player.z));
        }
        function ensureTutorialScenario() {
            if (tutorialScenario) return;
            tutorialScenario = createTutorialScenario({
                tutorial,
                ensurePickups: () => {
                    updateFundPickups ??= createFundPickups(THREE, rotatingWorld, GROUND_LEVEL, sceneRoot, camera, auctionLots, street.pickupPositions,
                        attemptAuctionPickup, undefined, null, (sceneEntry.dataset.restitutionFm === 'on' ? auctionChances.unlockedIds() : auctionChances.valid.map(lot => lot.id)), { automaticCollection: false, highlightTutorialTarget: true, bronzeHead });
                },
                chooseTarget: () => {
                    const player = idiaPlayer.visibleModel.position;
                    const allTargets = updateFundPickups.getTargets();
                    const safeTargets = allTargets.filter(item => item.tutorialSafe !== false);
                    const targets = (safeTargets.length ? safeTargets : allTargets)
                        .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
                    const position = targets[0];
                    tutorialBronze = position ? { ...auctionLots.find(lot => lot.id === position.id), ...position } : null;
                    return tutorialBronze;
                },
                announce: (id, token) => {
                    sceneRoot.dataset.tutorialBronze = id;
                    window.dispatchEvent(new CustomEvent('venus-tutorial-announcement', { detail: { id, token } }));
                },
                stopAnnouncement: () => window.dispatchEvent(new Event('venus-tutorial-announcement-stop')),
                showMarker: () => {
                    sceneRoot.dataset.tutorialBronze = tutorialBronze.id;
                    tutorialMapMarker = document.createElement('span');
                    tutorialMapMarker.className = 'episode-map-starred-bronze tutorial-bronze-marker';
                    tutorialMapMarker.textContent = '◇'; tutorialMapMarker.setAttribute('aria-label', 'Tutorial Bronze');
                    document.getElementById('map-starred-tracker')?.append(tutorialMapMarker);
                },
                clearMarker: clearTutorialMarker,
                showPractice: lot => {
                    updateFundPickups.sparkleById(lot.id, { reduced: settings.reduced });
                    window.dispatchEvent(new CustomEvent('venus-tutorial-practice', { detail: lot }));
                    fundDialog.dispatchEvent(new CustomEvent('bronze-sold', { detail: { practice: true, amount: lot.price, amountUSD: lot.amount } }));
                },
                clearPractice: () => {
                    window.dispatchEvent(new CustomEvent('venus-tutorial-practice', { detail: null }));
                    clearTimeout(pickupAmountTimer); pickupAmount.textContent = '';
                    for (const tone of practiceChimeNodes) { try { tone.stop(); tone.disconnect(); } catch {} }
                    practiceChimeNodes = [];
                },
                clearPickups: () => { updateFundPickups?.clear(); updateFundPickups = null; interactionPrompts.hide(); },
                beginThreat: beginTutorialThreat,
                tickThreat: delta => {
                    beginTutorialThreat();
                    const player = idiaPlayer.visibleModel?.position;
                    if (!tutorialGuard || !player) return;
                    tutorialGuard.targetPosition.copy(player); tutorialGuard.targetPosition.y = tutorialGuard.groundY;
                    requestGuardNavigationTarget(tutorialGuard, tutorialGuard.targetPosition);
                    const p = tutorialGuard.model.position;
                    tutorial.observeThreat(Math.hypot(p.x - player.x, p.z - player.z), delta);
                },
                endThreat: endTutorialThreat,
                powerOn: () => { tutorialPowerState = advancePower.capture(); applyStreetPower(false); },
                restorePower: () => {
                    playPowerAudio?.stop?.();
                    if (tutorialPowerState !== null) advancePower.restore(tutorialPowerState);
                    tutorialPowerState = null;
                },
            });
        }
        function updateTutorialWorld(delta) {
            const stage = tutorial.snapshot.stage;
            if ((stage === 2 || stage === 3) && updateFundPickups && idiaPlayer.visibleModel) {
                const player = idiaPlayer.visibleModel.position;
                const target = tutorialBronze;
                updateFundPickups(player, idiaPlayer.footHeight, stage === 3 ? target?.id : '', settings.reduced, pickupPointer, Math.min(delta, .1));
                if (stage === 3 && target) {
                    tutorial.nearBronze(Math.hypot(player.x - target.x, player.z - target.z) <= 11.5);
                    if (tutorialMapMarker) {
                        const local = street.local(target), projection = minimapCartography.project(local.x, local.z, 8);
                        tutorialMapMarker.style.left = projection.left + '%'; tutorialMapMarker.style.top = projection.top + '%';
                        tutorialMapMarker.hidden = !projection.visible;
                    }
                }
            }
            tutorialScenario?.update(delta);
        }

        export function replayGameplayTutorial() {
            if (tutorial.suspended || !auctionPanel || episodeStartedAt === null || gameOver || exploring ||
                roundAdvancePending || auctionChances?.remainingCount() === 0 ||
                introCinematic?.active || bblCinematic?.active || activeCupidCardGuardId !== null || idiaIdCamera ||
                sceneEntry.getAttribute('aria-hidden') === 'true' || fundDialog?.open ||
                fundDialog?.dataset?.phase === 'decision' || fundDialog?.dataset?.phase === 'complete') return false;
            // Retain the live pickup instance, including removed lots and local animations.
            replayPickups = updateFundPickups;
            replayPickups?.setVisible(false);
            updateFundPickups = null;
            tutorialScenario = null;
            ensureTutorialScenario();
            document.getElementById('how-to-play-modal')?.close();
            settingsController?.resume({ sound: false, immediate: true });
            manuallyPaused = false;
            syncScenePause();
            idiaPlayer.clearInput();
            interactionPrompts.hide();
            tutorial.replay();
            clock.getDelta();
            return true;
        }

        export function getGameplayTutorial() { return tutorial; }

        export function beginGameplayHandoff() {
            const cinema = ensureIntroCinematic();
            ensureAnimateLoop();
            return new Promise(resolve => {
                cinema.beginHandoff(resolve);
                renderEpisodeFrame();
            });
        }

        export function skipIntroCinematic() {
            const cinema = ensureIntroCinematic();
            ensureAnimateLoop();
            return cinema.skipToDecision();
        }

        export function stopIntroCinematic(options = {}) {
            introCinematic?.stop(options);
        }

        export async function openSb2Preview() {
            await ready;
            ensureAnimateLoop();
            return ensureSb2DevPreview().open();
        }

        export function closeSb2Preview() {
            return sb2DevPreview ? sb2DevPreview.close() : false;
        }

        export async function runSb2Benchmark(options = {}) {
            await ready;
            ensureAnimateLoop();
            return ensureSb2DevPreview().runBenchmark(options);
        }

        export function getSb2Ensemble() {
            return sb2Ensemble;
        }

        export function getSb2ColorPresets() {
            return sb2ColorPresets;
        }

        export async function ensureSisterhoodPortraits(options = {}) {
            await ready;
            return sb2PortraitCache.ensureAll(options);
        }

        export function getSisterhoodPortraits() {
            return sb2PortraitCache.getSnapshot();
        }

        window.addEventListener('keydown', event => {
            if (!event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey || event.repeat) return;
            if (event.code !== 'Digit7') return;
            const host = window.location?.hostname || '';
            const isDevHost = host === 'localhost' || host === '127.0.0.1' || host.includes('ais-dev') || Boolean(window.__sb2Dev);
            if (!isDevHost) return;
            event.preventDefault();
            if (sb2DevPreview?.active) {
                closeSb2Preview();
            } else {
                void openSb2Preview();
            }
        });

        // Position the opening camera without forcing a heavy synchronous shader compile
        // while the title-screen walking-leg animation is still running during loading.
        frameOpeningVista();

        let cupidAsset;
        let collectionPassengersPrepared = false;
        let secondaryVariantPreloadScheduled = false;

        function isLoadingScreenCovering() {
            return (
                sceneEntry.hasAttribute('data-preloading') &&
                !sceneEntry.hasAttribute('data-intro-cinematic') &&
                !sceneEntry.dataset.retry &&
                !sceneEntry.hasAttribute('data-briefing') &&
                !introCinematic?.active
            );
        }

        function ensureCollectionPassengers() {
            if (collectionPassengersPrepared || !cupidAsset) return;
            collectionPassengersPrepared = true;
            try {
                addCollectionPassenger(cupidAsset);
                if (street.collectionVehicleType === 'bus') addCollectionPassenger(cupidAsset, true);
            } catch (error) {
                console.warn('Could not prepare the collection bus passenger:', error);
            }
        }

        function scheduleSecondaryVariantPreload() {
            if (secondaryVariantPreloadScheduled) return;
            secondaryVariantPreloadScheduled = true;
            window.setTimeout(() => {
                for (const key of ['B', 'Q']) {
                    if (key !== idiaPlayer.variant) void idiaPlayer.preparePlayer(key).catch(() => {});
                }
            }, 1500);
        }

        const initialStartupTasks = isLoadingScreenCovering()
            ? [loadCupidModels(), startSelectedIdia()]
            : [loadCupidModels(), startSelectedIdia(), ensureNavigationReady()];

        export const ready = Promise.all(initialStartupTasks)
            .then(async ([asset]) => {
                cupidAsset = asset;
                applyRimGlow(cupidFinishes.body, cupidColor);
                await yieldToFrame();
                if (isLoadingScreenCovering()) {
                    frameOpeningVista();
                    return;
                }
                ensureCollectionPassengers();
                if (introCinematic?.active) {
                    introCinematic.update(0);
                } else if (sceneEntry.getAttribute('aria-hidden') === 'true' && !sceneEntry.dataset.retry && !sceneEntry.hasAttribute('data-briefing')) {
                    frameOpeningVista();
                }
                await yieldToFrame();
                renderEpisodeFrame();
                episodeStats.hidden = false;
                minimapCartography.redraw();
                updateSceneMapPositions(0, { snap: true });
                scheduleSecondaryVariantPreload();
            });
        // The funding decision or an explicit retry supplies the auction and starts the simulation loop.
        export function beginEpisode() {
            if (auctionPanel) return;
            highValueExtraction.reset();
            ensureCollectionPassengers();
            void ensureNavigationReady();
            chapterTimer.reset();
            powerHistory.reset();
            delete sceneRoot.dataset.gameOver;
            const preservePose = Boolean(introCinematic?.active && (introCinematic.phase === 'handoff' || introCinematic.phase === 'briefing'));
            introCinematic?.stop({ restoreGameplay: false, preservePose });
            if (preservePose) {
                idiaPlayer.completeEntranceCamera?.();
                idiaPlayer.followCamera(0);
            }
            auctionPanel = sceneRoot.querySelector('.auction-item');
            if (!auctionPanel) throw new Error('Auction panel unavailable');
            starredBronzes.clear();
            updateStarredMapMarkers();
            auctionLots = JSON.parse(auctionPanel.dataset.pickups);
            showAuctionTargets();
            ensureTutorialScenario();
            sceneRoot.dataset.gameplayReady = 'true';
            window.dispatchEvent(new Event('venus-gameplay-ready'));
            tutorial.enter({
                funded: Boolean(sceneEntry.dataset.missionBeneficiaries),
                retry: sceneEntry.hasAttribute('data-retry'),
                exploring,
            });
            syncMissionGuidance();
            episodeStats.hidden = false;
            minimapCartography.redraw();
            updateSceneMapPositions(0, { snap: true });
            ensureAnimateLoop();
            scheduleSecondaryVariantPreload();
        }

    
