import { createCameraFeedScheduler, createSecondView } from '/episode-one/second-view.js?v=fixed-feed-angles';
import { addCupidLighting, applySceneToneMapping, createCheckerboardMaterial, DESKTOP_GROUND_LEVEL } from '/episode-one/scene-look.js?v=shared-checkerboard';
import { createIdiaShadowFollow } from '/episode-one/idia-shadow-follow.js?v=20261018';
import { createActionNarration, desireLaughText } from '/episode-one/action-narration.js?v=photo-finale-long-laughs-20261009';
import { palettes } from '/episode-one/reaction-ribbons.js?v=shared-ribbons-20261009';
import { createPaparazzi } from '/episode-one/paparazzi.js?v=playable-idia-photos';
import { createPaparazziPhotos } from '/episode-one/paparazzi-photos.js?v=wide-and-close-ups';
import { laughWaveSettings } from '/episode-one/laugh-wave.js?v=20261009';
const sharedWalkerTint = Math.random() < 0.35 ? 0x50c878 : 0x1d8ee5;
const sharedWalkerUrl = Math.random() < .25
    ? 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/walker.glb'
    : 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/walkerwithcowrieanklet.glb';
import { createProximityGrowls } from '/episode-one/proximity-growls.js?v=20261009';
import { createMuseumWalkerPass } from '/episode-one/museum-walker-pass.js?v=leopard-museum-walker';
import { createSymbolReactions } from '/episode-one/symbol-reactions.js?v=escort-dialogue-filter';
import { createMuseumReturn } from '/episode-one/museum-return.js?v=photoshoot-museum-20261011';
import { chooseOrangeCupidCount, adaptDialogueToCast } from '/episode-one/cast.js?v=distinct-question-speaker';
import { createMuseumGrwm } from '/episode-one/museum-grwm.js?v=allow-returning-cupid-selection';
import { createGrwmTitleAudio } from '/episode-one/grwm-title-audio.js?v=20261009';
import { createDaySkyTransition } from '/episode-one/day-sky-transition.js?v=hide-moon-20261009';
import { loadRecommendationFeed, markDialogueListingHeard, addToVenusCart, announceVenusCartItemAdded } from '/episode-one/data-sources.js?v=shared-dialogue-history-20261005';
import { createDialogueSelector } from '/episode-one/dialogue-templates.js?v=worldwide-market-rotation';
import { formatMarketPrice, formatCartStarburstPrice } from '/episode-one/formatters.js?v=native-price-threshold-20261006';
import { createStarburstController, anxietyStarburstLabel } from '/episode-one/starbursts.js?v=larger-boom-text-20261015';
import { createIdiaPlayer, PLAYER_HEIGHT, PLAYER_WALK_LIMIT, IDIA_WALKING_INSTRUCTIONS } from '/episode-one/idia-player.js?v=playable-idia-photos';
import { createIdiaSequence } from '/episode-one/idia-sequence.js?v=idia-q-versions';
import { walkerFramingScale, setWalkerCameraLimits } from '/episode-one/walker-framing.js?v=smaller-walker-20261007';

        import * as THREE from 'https://unpkg.com/three@0.158.0/build/three.module.js';
        import { GLTFLoader } from 'https://unpkg.com/three@0.158.0/examples/jsm/loaders/GLTFLoader.js';
        import { DRACOLoader } from 'https://unpkg.com/three@0.158.0/examples/jsm/loaders/DRACOLoader.js';
        import { OrbitControls } from 'https://unpkg.com/three@0.158.0/examples/jsm/controls/OrbitControls.js';
        import * as SkeletonUtils from 'https://unpkg.com/three@0.158.0/examples/jsm/utils/SkeletonUtils.js';

        let cartLaughTakeoverActive = false;

        function isLaughterEffectsTakeoverActive() {
            return cartLaughTakeoverActive;
        }

        function isInfoModalOpen() {
            return document.getElementById('info-modal')?.classList.contains('visible') === true;
        }

        // Content and guard assignments are authored in the reusable React scene config.
        const episodeConfig = JSON.parse(document.getElementById('episode-config').textContent);
        const CUPID_ASSIGNMENTS = episodeConfig.sources.map((source, id) => ({
            ...source, id, name: source.code
        }));
        let beninArchivePollingTimer = null;
        let beninArchiveRefreshInFlight = false;
        let latestBeninObservation = null;
        let latestRecommendationFeed = null;
        let activeCupidCardGuardId = null;
        let viewingIdiaGallery = false;
        let idiaIdCamera = null;
        const idiaGallery = Symbol('Idia(Q) gallery');
        const idiaPlayerGallery = Symbol('Idia(B) gallery');
        const sessionFindsByGallery = new Map();
        let sceneGeneration = 0;
        let sceneNarrationTimeout = null;
        let actionNarration = null;
        let sceneNarrationReady = false;
        let narrationFeedItemIds = null;
        let beninExhaustionNarrated = false;

        function sentenceCaseNarration(value) {
            return String(value)
                .trim()
                .toLocaleLowerCase()
                .replace(/(^|[.!?…]\s+)([a-z])/g, (_, lead, letter) => lead + letter.toLocaleUpperCase())
                .replace(/\bhq\b/gi, 'HQ')
                .replace(/\bgrwm\b/gi, 'GRWM')
                .replace(/\blv\b/gi, 'LV')
                .replace(/\blvmh\b/gi, 'LVMH')
                .replace(/\bcupids\b/gi, 'CUPIDs')
                .replace(/\bcupid[- ](iv|i{1,3})\b/gi, (_, roman) => `CUPID-${roman.toUpperCase()}`)
                .replace(/\bgucci\b/gi, 'Gucci')
                .replace(/\bhermès?\b/gi, 'Hermès')
                .replace(/\bbenin\b/gi, 'Benin')
                .replace(/\bvenus\b/gi, 'Venus')
                .replace(/\bidia\b(?:\s*\((b|q(?:-[12])?)\))?/gi, (_, variant) => variant ? `Idia(${variant.toUpperCase()})` : 'Idia')
                .replace(/\bq:quadruped\b/gi, 'Q:Quadruped')
                .replace(/\bmothership\b/gi, 'Mothership')
                .replace(/\bebay\b/gi, 'eBay')
                .replace(/\bbritish museum\b/gi, 'British Museum')
                .replace(/\bmuseum\b/gi, 'Museum')
                .replace(/\blondon\b/gi, 'London')
                .replace(/\blmao+\b/gi, word => word.toUpperCase())
                .replace(/404 benin bronzes @ venus’ desire/gi, '404 Benin Bronzes @ Venus’ Desire')
                .replace(/(\badds\s+)(.+?)(\s+to the wishlist\b)/gi, (_, lead, listingTitle, tail) =>
                    lead + listingTitle.replace(/(^|[\s-])(\p{L})/gu, (_, boundary, letter) => boundary + letter.toLocaleUpperCase()) + tail);
        }

        function setIdiaLabel(node, text) {
            if (node.textContent === text) return;
            const parts = text.split(/(?<=\bIdia)(\((?:B|Q(?:-[12])?)\))/);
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

        function showSceneNarration(kicker, body, duration = 4600, tone = null, actionRender = false) {
            if (!sceneNarrationReady) return;
            const panel = document.getElementById('scene-narration-panel');
            if (panel?.classList.contains('idia-walking-instructions')) return;
            if (!actionRender && actionNarration) {
                actionNarration.show(kicker, body, duration, tone);
                return;
            }
            const kickerNode = document.getElementById('scene-narration-kicker');
            const bodyNode = document.getElementById('scene-narration-body');
            if (!panel || !kickerNode || !bodyNode || !kicker || !body) return;
            if (sceneNarrationTimeout) window.clearTimeout(sceneNarrationTimeout);
            const title = sentenceCaseNarration(kicker)
                .replace(/(?:…|\.{3})+$/g, '')
                .replace(/(^|[\s—–-])([a-z])/g, (_, lead, letter) => lead + letter.toLocaleUpperCase());
            const preservedTitle = ['Where is Venus?', 'VN from Venus', 'At the Museum'].includes(kicker)
                ? kicker : title === 'Mask Of Iyoba Idia' ? 'Mask of Iyoba Idia' : title;
            setIdiaLabel(kickerNode, preservedTitle);
            setIdiaLabel(bodyNode, sentenceCaseNarration(body));
            panel.classList.toggle('has-unread-message', /i[’']ll be right there/i.test(body));
            panel.classList.toggle('exhausted-listings', tone === 'pink');
            panel.classList.add('visible');
            panel.setAttribute('aria-hidden', 'false');
            sceneNarrationTimeout = window.setTimeout(() => {
                sceneNarrationTimeout = null;
                panel.classList.remove('has-unread-message');
                panel.classList.remove('visible');
                panel.setAttribute('aria-hidden', 'true');
                sceneNarrationTimeout = null;
            }, duration);
        }

        function narrateExcitedAction(guard, verb, duration) {
            actionNarration?.showAction(`excited:${guard.id}:${verb}`, 'Excitedly',
                `${guard.guardName || `CUPID-${ROMAN_NUMERALS[guard.id]}`} ${verb}!`, Math.max(1200, duration));
        }

        function shortNarrationListingTitle(value) {
            const words = String(value || 'This object').trim().split(/\s+/);
            const symbols = words.length > 6 ? Array.from({ length: 2 + Math.floor(Math.random() * 3) },
                () => palettes.curious.centers[Math.floor(Math.random() * palettes.curious.centers.length)]).join(' ') : '';
            return words.slice(0, 6).join(' ') + (symbols ? ' ' + symbols : '');
        }

        function formatNarrationListingPrice(item) {
            const amount = Number(item?.priceValue);
            if (!Number.isFinite(amount)) return null;
            const currency = String(item?.priceCurrency || 'USD').toUpperCase();
            const symbols = { USD: '$', GBP: '£', EUR: '€' };
            const prefix = symbols[currency] || `${currency} `;
            return `${prefix}${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(amount)}`;
        }

        function updateHighValueListingNarration(feed) {
            const itemsById = new Map();
            for (const category of feed?.categories || []) {
                for (const item of category?.dialogueItems || []) if (item?.id) itemsById.set(String(item.id), item);
                for (const recommendation of category?.recommendations || []) {
                    if (recommendation?.item?.id) itemsById.set(String(recommendation.item.id), recommendation.item);
                }
            }
            const currentIds = new Set(itemsById.keys());
            if (narrationFeedItemIds === null) {
                narrationFeedItemIds = currentIds;
                return;
            }
            const newItems = [...itemsById.entries()]
                .filter(([id]) => !narrationFeedItemIds.has(id))
                .map(([, item]) => item);
            narrationFeedItemIds = currentIds;
            const highValueItem = newItems.find((item) => {
                const usdEquivalent = Number(item?.priceUsdEquivalent);
                const amount = Number(item?.priceValue);
                const currency = String(item?.priceCurrency || '').toUpperCase();
                return (Number.isFinite(usdEquivalent) && usdEquivalent >= 1000) ||
                    (currency === 'USD' && Number.isFinite(amount) && amount >= 1000);
            });
            const price = highValueItem ? formatNarrationListingPrice(highValueItem) : null;
            if (price) showSceneNarration('SUDDENLY…', `A ${price} OBJECT ENTERS THE MARKET.`);
        }
        const CUPID_STEP_IDS = ['CUPID-I', 'CUPID-II', 'CUPID-III', 'CUPID-IV'];
        const CUPID_HEADSHOTS = [
            'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/mothership.png',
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
        const CUPID_STOCK_ASSIGNMENTS = episodeConfig.marketStocks;
        let latestMarketQuotes = window.__VENUS_MARKET_QUOTES__ || {};

        window.addEventListener('venus-market-quotes-updated', (event) => {
            const quotes = event.detail;
            if (!quotes || typeof quotes !== 'object') return;
            latestMarketQuotes = quotes;
            if (activeCupidCardGuardId !== null) updateCupidIdCard(activeCupidCardGuardId);
        });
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
            if (activeCupidCardGuardId != null) updateCupidIdCard(activeCupidCardGuardId);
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
            if (activeCupidCardGuardId != null) updateCupidIdCard(activeCupidCardGuardId);
        }

        const selectDialogue = createDialogueSelector();
        let nextDialogueAt = Infinity;
        let idiaCrossingDialogueResumeAt = 0;
        let dialogueActive = false;
        let dialogueSequenceHasCompleted = false;
        let dialogueSelectionInFlight = false;
        let dialogueRunId = 0;
        let cupidNameSequenceActive = false;
        let cupidNamesHaveAppeared = false;

        function getCupidStockAssignment(guardIndex) {
            const cupidId = CUPID_STEP_IDS[guardIndex];
            return CUPID_STOCK_ASSIGNMENTS.find((assignment) => assignment.cupidId === cupidId) || null;
        }

        function getCupidStockTrend(guardIndex) {
            const assignment = getCupidStockAssignment(guardIndex);
            const rawChange = assignment ? latestMarketQuotes?.[assignment.symbol]?.changePercent : null;
            if (rawChange == null || rawChange === '') return 'unavailable';
            const change = Number(rawChange);
            if (!Number.isFinite(change)) return 'unavailable';
            if (change === 0) return 'flat';
            return change > 0 ? 'up' : 'down';
        }

        const {
            renderDialogueStarburst,
            processStarburstQueue,
            showDialogueStarburst,
            clearStarburstQueue,
        } = createStarburstController({
            isInfoModalOpen,
            isLaughterTakeoverActive: isLaughterEffectsTakeoverActive,
            sceneTimeout,
            playPriceStarburstSound,
            onShown: label => {
                if (label.toUpperCase() !== 'OMG') return;
                if (!excitedJumpSequenceActive) triggerExcitedModeForRecommendation(61, true, 'OMG');
                beginOmgRepeats();
            },
        });

        // 2. Scene Setup
        const container = document.getElementById('canvas-container');
        const sceneRoot = container.closest('.episode-one');
        const sceneEntry = container.closest('.episode-entry-scene');
        const loadingElement = document.getElementById('loading');
        const sceneStatusNotice = document.getElementById('scene-status-notice');
        const cupidIdPortrait = document.getElementById('cupid-id-portrait');
        const idiaJoinDialog = document.getElementById('idia-join-comic');
        const idiaDnaOverlay = document.getElementById('idia-dna-overlay');
        let idiaDnaFocus = null;
        const venusSearchDialog = document.getElementById('venus-search-game');
        const venusSearchTitle = document.getElementById('venus-search-title');
        const venusSearchTip = document.getElementById('venus-search-tip');
        const venusSearchResponse = document.getElementById('venus-search-response');
        const venusSearchStars = document.getElementById('venus-search-stars');
        const venusSearchStarBackground = document.getElementById('venus-search-star-background');
        const venusSearchCount = document.getElementById('venus-search-count');
        let idiaBoundaryNotice = null;
        let hoveredCharacter = null;
        const episodeStats = document.getElementById('episode-stats');
        const episodeTimecode = document.getElementById('episode-timecode');
        let episodeStartedAt = null;
        let displayedEpisodeSeconds = 0;
        const listingReadoutValue = document.getElementById('cupid-listing-id');
        const confirmedListingValue = document.getElementById('cupid-confirmed-listing-id');
        const reducedListingMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let lastReadListingId = '';
        let displayedListingId = '';
        let nextListingTickAt = 0;
        let listingTickFeed = null;
        let listingTickIds = [];
        let listingTickIndex = 0;
        
        const scene = new THREE.Scene();
        const rotatingWorld = new THREE.Group();
        scene.add(rotatingWorld);
        scene.background = null; // Let the shared Starfield show through the WebGL canvas.
        // Exponential falloff carries the horizon's black atmosphere into the foreground.
        scene.fog = new THREE.Fog(0x000000, 10, 75);

        // Camera Setup
        const dollarParticleLayer = 2;
        const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
        camera.layers.enable(1);
        camera.layers.enable(dollarParticleLayer);
        camera.position.set(28, 20, 40);

        // Renderer Setup
        let renderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        } catch (error) {
            loadingElement.textContent = 'This scene needs WebGL. Enable hardware acceleration in your browser and reload.';
            loadingElement.setAttribute('role', 'alert');
            throw error;
        }
        renderer.setPixelRatio(window.devicePixelRatio);
        resizeSceneRenderer();
        applySceneToneMapping(THREE, renderer);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        container.appendChild(renderer.domElement);

        const keyLight = addCupidLighting(THREE, scene);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 2048;
        keyLight.shadow.mapSize.height = 2048;
        keyLight.shadow.camera.near = 0.5;
        keyLight.shadow.camera.far = 110;
        keyLight.shadow.camera.left = -35;
        keyLight.shadow.camera.right = 35;
        keyLight.shadow.camera.top = 35;
        keyLight.shadow.camera.bottom = -35;
        keyLight.shadow.bias = -0.0002;
        keyLight.shadow.radius = 2.0;
        const idiaShadowFollow = createIdiaShadowFollow(keyLight);
        let renderModeApplied = false;
        const optimizedRenderScales = [1, 0.85, 0.75];
        let optimizedScaleIndex = null;
        let renderSampleSeconds = 0;
        let renderSampleFrames = 0;
        let fastRenderSamples = 0;

        function updateOptimizedResolution(delta) {
            if (optimizedScaleIndex === null) return;
            if (delta <= 0) {
                renderSampleSeconds = renderSampleFrames = fastRenderSamples = 0;
                return;
            }

            // Limit the influence of a single long stall on the sample.
            renderSampleSeconds += Math.min(delta, 0.1);
            renderSampleFrames++;
            if (renderSampleSeconds < 2) return;

            const averageFrameSeconds = renderSampleSeconds / renderSampleFrames;
            renderSampleSeconds = renderSampleFrames = 0;
            fastRenderSamples = averageFrameSeconds < 1 / 55 ? fastRenderSamples + 1 : 0;

            let nextIndex = optimizedScaleIndex;
            if (averageFrameSeconds > 1 / 45) {
                nextIndex = Math.min(nextIndex + 1, optimizedRenderScales.length - 1);
            } else if (fastRenderSamples >= 3) {
                nextIndex = Math.max(nextIndex - 1, 0);
            }
            if (nextIndex === optimizedScaleIndex) return;

            optimizedScaleIndex = nextIndex;
            fastRenderSamples = 0;
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * optimizedRenderScales[nextIndex]);
        }

        function applyRenderMode() {
            const mode = sceneEntry?.dataset.renderMode;
            if (renderModeApplied || !mode) return;
            renderModeApplied = true;
            resolveRenderMode(mode);
            if (mode !== 'optimized') return;

            optimizedScaleIndex = 0;
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
            renderer.shadowMap.enabled = false;
            shadowPlane.visible = false;
            const shadow = keyLight.shadow;
            // A shadow target may already exist from rendering behind the intro.
            shadow.map?.dispose();
            shadow.map = null;
        }
        const idiaShadowCenter = new THREE.Vector3();

        // Environment
        const GROUND_LEVEL = DESKTOP_GROUND_LEVEL;
        const MUSEUM_FLOOR_DROP = 6;
        const groundSize = 240;
        const planeGeometry = new THREE.PlaneGeometry(groundSize, groundSize);
        const plane = new THREE.Mesh(planeGeometry, createCheckerboardMaterial(THREE, groundSize));
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = GROUND_LEVEL;
        const floorGroup = new THREE.Group();
        rotatingWorld.add(floorGroup);
        floorGroup.add(plane);
        let floorRotationSpeed = 0;

        // A transparent overlay preserves directional shadows without lighting the checker.
        const shadowPlane = new THREE.Mesh(
            planeGeometry,
            new THREE.ShadowMaterial({
                color: 0x000000,
                opacity: 0.32,
                transparent: true,
                depthWrite: false
            })
        );
        shadowPlane.rotation.x = -Math.PI / 2;
        shadowPlane.position.y = GROUND_LEVEL + 0.012;
        shadowPlane.receiveShadow = true;
        shadowPlane.renderOrder = 1;
        floorGroup.add(shadowPlane);

        // Controls
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.enableZoom = true;
        controls.minDistance = 5;
        controls.maxDistance = 80;
        controls.maxPolarAngle = Math.PI / 2;
        controls.target.set(0, 2, 0);
        const defaultCameraPosition = camera.position.clone();
        const defaultCameraTarget = controls.target.clone();
        let walkerCameraLimits = null;
        let walkerExitCameraLocked = false;
        let museumHandoffPending = false;
        let museumCameraLocked = false;
        let museumEyeLevelTransition = false;
        const defaultControlsDamping = controls.enableDamping;
        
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
                (!rosterPortrait && (museumCameraLocked || walkerExitCameraLocked))) return;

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

        const PORTAL_HEIGHT = 20;

        function createSkyHoleTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 1024;
            canvas.height = 1024;
            const ctx = canvas.getContext('2d');

            const cx = 512;
            const cy = 512;
            const rx = 490;
            const ry = 300;

            ctx.clearRect(0, 0, 1024, 1024);

            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(1, ry / rx);

            const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
            grad.addColorStop(0.00, '#ffffff');                   
            grad.addColorStop(0.10, '#88e1ff');                   
            grad.addColorStop(0.32, '#1a75ff');                   
            grad.addColorStop(0.60, '#0c2299');                   
            grad.addColorStop(0.85, '#050a48');                   
            grad.addColorStop(0.95, 'rgba(2, 5, 45, 0.85)');      
            grad.addColorStop(1.00, 'rgba(0, 0, 0, 0)');          

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, rx, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();

            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
        }

        const portalTexture = createSkyHoleTexture();
        const portalGeo = new THREE.PlaneGeometry(105, 38);
        const portalMat = new THREE.MeshBasicMaterial({
            map: portalTexture,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const skyPortal = new THREE.Mesh(portalGeo, portalMat);
        skyPortal.position.set(0, PORTAL_HEIGHT, -2);
        skyPortal.rotation.x = Math.PI / 2.6; 
        skyPortal.scale.set(0, 0, 0);
        rotatingWorld.add(skyPortal);

        let portalState = 'opening';
        let portalScale = 0;

                // Configuration
        const fullOrangeCupidCount = chooseOrangeCupidCount();
        // A quarter of new scenes use an orange-only cast.
        const includeMothership = Math.random() >= 0.25;
        let numGuards = null;
        const idiaRosterItem = document.getElementById('idia-roster-item');
        const rosterItems = [...document.querySelectorAll('.roster-item:not(#idia-roster-item)')];
        function updateCupidRoster() {
            if (idiaRosterItem) {
                const idiaVisible = idiaSequence.active && Boolean(idiaSequence.visibleModel) && !idiaPlayer.presenting;
                idiaRosterItem.disabled = !idiaVisible;
                idiaRosterItem.dataset.visible = String(idiaVisible);
            }
            rosterItems.forEach((item, index) => {
                const guard = guardsById[index];
                const visible = Boolean(guard?.model?.visible);
                const status = guard?.performanceRetired ? 'resting' : visible ? 'visible' : guard ? 'offscreen' : 'absent';
                if (item.dataset.presence === status) return;
                item.dataset.presence = status;
                item.dataset.visible = String(visible);
                item.disabled = !guard || guard.performanceRetired === true;
                item.setAttribute('aria-label', `CUPID-${ROMAN_NUMERALS[index]}: ${status === 'resting' ? 'resting offscreen' : visible ? 'visible in this scene' : guard ? 'not visible in this scene' : 'not in the current cast'}`);
            });
        }
        const WALK_SPEED = 2.4;
        const TURN_SPEED = 1.8;
        const ARRIVAL_DISTANCE = 1.2;
        const BOUND_LIMIT = 42;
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

        let tickerShown = false;
        const walkerOpensEpisode = Math.random() < 0.25;
        const openingSearchDuration = 30;
        const openingAnxietyDuration = 15;
        let openingAnxietyDueAt = null;
        let openingWalkerDueAt = null;

        function applyDimensionalShadow(element) {
            const angle = Math.random() * Math.PI * 2;
            const stepX = Math.cos(angle) * 1.35;
            const stepY = Math.sin(angle) * 1.35;
            const layers = Array.from({ length: 40 }, (_, index) => {
                const depth = index + 1;
                return `${(depth * stepX).toFixed(1)}px ${(depth * stepY).toFixed(1)}px 0 #ff2a8d`;
            });
            layers.push(`${(50 * stepX).toFixed(1)}px ${(50 * stepY).toFixed(1)}px 60px rgba(0, 0, 0, 0.8)`);
            element.style.textShadow = layers.join(', ');
        }

        function beginCupidNameSequence() {
            // Warm the existing cache before ID cards are used.
            CUPID_HEADSHOTS.forEach(source => {
                getCupidHeadshot(source).decode().catch(() => {});
            });
            const nameTags = guards.map((guard) => guard.nameTag).filter(Boolean);
            cupidNameSequenceActive = true;

            const moveCameraThenResumeDialogue = () => {
                transitionCameraToEyeLevel();
                sceneTimeout(() => {
                    cupidNamesHaveAppeared = true;
                    sceneNarrationReady = true;
                    cupidNameSequenceActive = false;
                    if (!walkerOpensEpisode) {
                        openingAnxietyDueAt = sceneTime + openingSearchDuration;
                    }
                    nextDialogueAt = Math.max(nextDialogueAt, sceneTime + 0.8);
                    scheduleAmbientLaughter();
                }, 2_300);
            };

            if (!nameTags.length) {
                moveCameraThenResumeDialogue();
                return;
            }

            // Reveal the current cast labels in a stagger; keep the full set up for a
            // six-second beat, including the shared fade-out.
            const totalNameBeat = 6_000;
            const fadeDuration = 650;
            const revealStagger = 650;

            nameTags.forEach((nameTag, index) => {
                sceneTimeout(() => {
                    applyDimensionalShadow(nameTag);
                    nameTag.classList.add('visible');
                }, index * revealStagger);
            });

            sceneTimeout(() => {
                nameTags.forEach((nameTag) => nameTag.classList.remove('visible'));
                sceneTimeout(moveCameraThenResumeDialogue, fadeDuration);
            }, totalNameBeat - fadeDuration);
        }

        const comicTextElement = document.getElementById('comic-text');
        let comicCooldown = 0;
        let comicTextToken = 0;

        const ripples = [];
        // Thicker ring geometry with 35% radial width for high visual impact
        const thickRingGeo = new THREE.RingGeometry(0.65, 1.0, 64);
        thickRingGeo.rotateX(-Math.PI / 2);
        
        // Solid disc geometry for central impact energy flash
        const discGeo = new THREE.CircleGeometry(1.0, 64);
        discGeo.rotateX(-Math.PI / 2);

        function createRipple(x, z, colorHex = 0xffffff) {
            // 1. Central high-intensity energy flash disc
            const flashMat = new THREE.MeshBasicMaterial({
                color: colorHex,
                transparent: true,
                opacity: 0.95,
                side: THREE.DoubleSide,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            });
            const flashMesh = new THREE.Mesh(discGeo, flashMat);
            flashMesh.position.set(x, GROUND_LEVEL + 0.05, z);
            flashMesh.scale.set(0.1, 1, 0.1);
            rotatingWorld.add(flashMesh);
            
            ripples.push({
                mesh: flashMesh,
                mat: flashMat,
                scale: 0.1,
                maxScale: 20,
                speed: 40,
                age: 0,
                isFlash: true
            });

            // 2. Multiple radiating shockwave rings expanding across the floor
            for (let i = 0; i < 5; i++) {
                const ringMat = new THREE.MeshBasicMaterial({
                    color: colorHex,
                    transparent: true,
                    opacity: 0.98,
                    side: THREE.DoubleSide,
                    depthWrite: false,
                    blending: THREE.AdditiveBlending
                });
                
                const ringMesh = new THREE.Mesh(thickRingGeo, ringMat);
                ringMesh.position.set(x, GROUND_LEVEL + 0.06 + i * 0.01, z);
                ringMesh.scale.set(0.1, 1, 0.1);
                
                rotatingWorld.add(ringMesh);
                
                ripples.push({
                    mesh: ringMesh,
                    mat: ringMat,
                    scale: 0.1,
                    maxScale: 26 + (i * 9),
                    speed: 22 + (i * 7),
                    delay: i * 0.07,
                    age: -i * 0.07
                });
            }
        }

        function updateRipples(delta) {
            for (let i = ripples.length - 1; i >= 0; i--) {
                const r = ripples[i];
                r.age += delta;
                if (r.age < 0) continue; 
                
                r.scale += r.speed * delta;
                r.mesh.scale.set(r.scale, 1, r.scale);
                
                const progress = r.scale / r.maxScale;
                
                if (r.isFlash) {
                    r.mat.opacity = Math.max(0, 0.95 * (1 - progress));
                } else {
                    r.mat.opacity = Math.max(0, 0.98 * Math.pow(1 - progress, 1.2));
                }
                
                if (progress >= 1 || r.mat.opacity <= 0) {
                    rotatingWorld.remove(r.mesh);
                    r.mat.dispose();
                    ripples.splice(i, 1);
                }
            }
        }

        const fartClouds = [];
        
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
        
        function createDollarSignTexture(colorHex) {
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 256;
            const ctx = canvas.getContext('2d');
            const texture = new THREE.CanvasTexture(canvas);
            
            texture.colorSpace = THREE.SRGBColorSpace;
            
            const drawTexture = () => {
                ctx.clearRect(0, 0, 256, 256);
                
                ctx.fillStyle = colorHex; 
                ctx.font = '800 200px "MuseoModerno", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                
                ctx.fillText('$', 128, 128);
                
                ctx.strokeStyle = '#000000';
                ctx.lineWidth = 5; 
                ctx.strokeText('$', 128, 128);
                
                texture.needsUpdate = true; 
            };

            drawTexture();
            if (document.fonts) {
                document.fonts.ready.then(drawTexture);
            }
            
            return texture;
        }
        
        const dollarTextureGreen = createDollarSignTexture('#11b981');
        const dollarTexturePink = createDollarSignTexture('#ff2a8d');
        const dollarTextureSkyBlue = createDollarSignTexture('#87ceeb');

        function createLVTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#4A3018';
            ctx.fillRect(0, 0, 512, 512);
            ctx.fillStyle = '#654321';
            const size = 64;
            for (let x = 0; x < 512 / size; x++) {
                for (let y = 0; y < 512 / size; y++) {
                    if ((x + y) % 2 === 0) ctx.fillRect(x * size, y * size, size, size);
                }
            }
            const texture = new THREE.CanvasTexture(canvas);
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            texture.repeat.set(6, 6);
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
        }

        const lvMaterial = new THREE.MeshStandardMaterial({
            map: createLVTexture(), roughness: 0.9, metalness: 0.1,
        });

        function createFartCloud(position, trend) {
            if (trend === 'unavailable') return;
            const numParticles = 5 + Math.floor(Math.random() * 5);
            const selectedTexture = trend === 'up'
                ? dollarTextureGreen
                : trend === 'down'
                    ? dollarTexturePink
                    : dollarTextureSkyBlue;

            for (let i = 0; i < numParticles; i++) {
                const spriteMat = new THREE.SpriteMaterial({
                    map: selectedTexture,
                    transparent: true,
                    opacity: 1.0,
                    depthWrite: false,
                    depthTest: false,
                    fog: false,
                    toneMapped: false
                });
                const sprite = new THREE.Sprite(spriteMat);
                sprite.layers.set(dollarParticleLayer);

                sprite.position.copy(position);
                sprite.position.x += (Math.random() - 0.5) * 3.5;
                sprite.position.y += (Math.random() - 0.5) * 2.0;
                sprite.position.z += (Math.random() - 0.5) * 3.5;

                const initialScale = 0.2;
                const targetScale = 2.0 + Math.random() * 4.0;
                sprite.scale.set(initialScale, initialScale, initialScale);

                rotatingWorld.add(sprite);

                const angleH = Math.random() * Math.PI * 2;
                const angleV = (Math.random() * 0.5 + 0.2) * Math.PI;
                const speed = 5.0 + Math.random() * 6.0;
                const vx = Math.cos(angleH) * Math.sin(angleV) * speed;
                const vy = Math.cos(angleV) * speed + (2.0 + Math.random() * 2.0);
                const vz = Math.sin(angleH) * Math.sin(angleV) * speed;

                fartClouds.push({
                    mesh: sprite,
                    mat: spriteMat,
                    age: 0,
                    maxAge: 1.5 + Math.random() * 1.5,
                    scale: initialScale,
                    targetScale,
                    velocity: new THREE.Vector3(vx, vy, vz),
                    rotationSpeed: (Math.random() - 0.5) * 4.0
                });
            }
        }

        function updateFartClouds(delta) {
            for (let i = fartClouds.length - 1; i >= 0; i--) {
                const cloud = fartClouds[i];
                cloud.age += delta;
                
                if (cloud.age >= cloud.maxAge) {
                    rotatingWorld.remove(cloud.mesh);
                    cloud.mat.dispose();
                    fartClouds.splice(i, 1);
                } else {
                    const progress = cloud.age / cloud.maxAge;
                    
                    cloud.mesh.position.addScaledVector(cloud.velocity, delta);
                    cloud.velocity.y += delta * 1.5;
                    cloud.mat.rotation += cloud.rotationSpeed * delta;
                    cloud.scale += (cloud.targetScale - cloud.scale) * delta * 8.0; 
                    cloud.targetScale += delta * 1.5; 
                    cloud.mesh.scale.set(cloud.scale, cloud.scale, cloud.scale);
                    cloud.mat.opacity = progress > 0.85 ? (1.0 - progress) * (1 / 0.15) : 1.0;
                }
            }
        }

        // Audio API SFX
        let audioCtx = null;
        let masterGainNode = null;
        let globalVolume = 1.0;
        let isMuted = false;
        let performanceNoticeTimeout = null;
        const activeSceneAudioNodes = new Set();
        function trackSceneAudioNode(node) {
            activeSceneAudioNodes.add(node);
            node.addEventListener?.('ended', () => activeSceneAudioNodes.delete(node), { once: true });
            return node;
        }
        function stopSceneAudioNodes() {
            for (const node of activeSceneAudioNodes) {
                try { node.stop(); } catch {}
                node.disconnect();
            }
            activeSceneAudioNodes.clear();
            // Disconnect delay/reverb tails too; destination effects get a fresh output gain.
            if (masterGainNode && audioCtx) {
                masterGainNode.disconnect();
                masterGainNode = audioCtx.createGain();
                masterGainNode.gain.value = performanceNoticeTimeout === null ? globalVolume : 0;
                masterGainNode.connect(audioCtx.destination);
            }
        }
        const SOUNDTRACK_FADE_SECONDS = 2.5;
        let soundtrackDepartureFade = 1;
        let soundtrackStoppedAfterWalkerLeaves = false;
        let soundtrackFadeFrame = 0;

        function updateEpisodeSoundtrackVolume() {
            const soundtrack = document.getElementById('episode-soundtrack');
            if (!soundtrack) return;

            const fadeIn = Math.min(1, soundtrack.currentTime / SOUNDTRACK_FADE_SECONDS);
            const fadeOut = Number.isFinite(soundtrack.duration)
                ? Math.min(1, Math.max(0, soundtrack.duration - soundtrack.currentTime) / SOUNDTRACK_FADE_SECONDS)
                : 1;
            soundtrack.volume = globalVolume * Math.min(fadeIn, fadeOut, soundtrackDepartureFade);
            soundtrack.muted = isMuted;
        }

        function fadeOutEpisodeSoundtrack(durationMs = 2500) {
            const soundtrack = document.getElementById('episode-soundtrack');
            if (!soundtrack || soundtrackStoppedAfterWalkerLeaves) return;
            if (soundtrackFadeFrame) cancelAnimationFrame(soundtrackFadeFrame);

            const startedAt = performance.now();
            const initialGain = soundtrackDepartureFade;
            const duration = Math.max(1, durationMs);
            const fadeFrame = (now) => {
                const progress = Math.min(1, (now - startedAt) / duration);
                soundtrackDepartureFade = initialGain * (1 - progress);
                updateEpisodeSoundtrackVolume();
                if (progress < 1) {
                    soundtrackFadeFrame = requestAnimationFrame(fadeFrame);
                    return;
                }

                soundtrackFadeFrame = 0;
                soundtrackStoppedAfterWalkerLeaves = true;
                soundtrack.pause();
                soundtrack.currentTime = 0;
                soundtrack.volume = 0;
            };
            soundtrackFadeFrame = requestAnimationFrame(fadeFrame);
        }

        function setMuted(muted) {
            isMuted = muted;
            globalVolume = muted ? 0 : 1;
            if (masterGainNode) masterGainNode.gain.value = performanceNoticeTimeout === null ? globalVolume : 0;
            ambientLaughAudio.muted = muted;
            cartLaughAudio.muted = muted;
            cartLaughAudio.volume = globalVolume;
            updateEpisodeSoundtrackVolume();
            const button = document.getElementById('mute-btn');
            button.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
            button.title = muted ? 'Unmute sound' : 'Mute sound';
            button.setAttribute('aria-pressed', String(muted));
            document.getElementById('sound-on-icon').style.display = muted ? 'none' : '';
            document.getElementById('sound-off-icon').style.display = muted ? '' : 'none';
        }

        function getAudioContext() {
            if (!audioCtx) {
                const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
                if (AudioCtxClass) {
                    try {
                        audioCtx = new AudioCtxClass();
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
        
        let idiaBoomBufferPromise = null;
        function loadIdiaBoomSound() {
            if (!idiaBoomBufferPromise) {
                const ctx = getAudioContext();
                if (!ctx) return Promise.resolve(null);
                idiaBoomBufferPromise = fetch('/boom.mp3')
                    .then(response => {
                        if (!response.ok) throw new Error(`Boom audio failed (${response.status})`);
                        return response.arrayBuffer();
                    })
                    .then(bytes => ctx.decodeAudioData(bytes))
                    .catch(error => {
                        console.warn('Could not load Idia boom sound:', error);
                        return null;
                    });
            }
            return idiaBoomBufferPromise;
        }

        async function playIdiaBoomSound() {
            const generation = sceneGeneration;
            if (isMuted || isPaused || isInfoModalOpen()) return;
            const buffer = await loadIdiaBoomSound();
            const ctx = getAudioContext();
            if (generation !== sceneGeneration || !buffer || !ctx || ctx.state !== 'running' || isMuted || isPaused || isInfoModalOpen()) return;
            const source = trackSceneAudioNode(ctx.createBufferSource());
            source.buffer = buffer;
            source.connect(masterGainNode);
            source.start();
        }

        let attentionSoundBuffer = null;
        async function playAttentionSound() {
            if (isMuted || isPaused || isInfoModalOpen()) return;
            const generation = sceneGeneration;
            const ctx = getAudioContext();
            if (!ctx) return;
            attentionSoundBuffer ??= fetch('/attention.mp3')
                .then(response => {
                    if (!response.ok) throw new Error(`Attention audio failed (${response.status})`);
                    return response.arrayBuffer();
                })
                .then(bytes => ctx.decodeAudioData(bytes))
                .catch(error => {
                    attentionSoundBuffer = null;
                    console.warn('Could not load the attention sound:', error);
                    return null;
                });
            const buffer = await attentionSoundBuffer;
            if (generation !== sceneGeneration || !buffer || ctx.state !== 'running' ||
                isMuted || isPaused || isInfoModalOpen()) return;
            const source = trackSceneAudioNode(ctx.createBufferSource());
            source.buffer = buffer;
            const fade = ctx.createGain();
            const now = ctx.currentTime;
            fade.gain.setValueAtTime(0, now);
            fade.gain.linearRampToValueAtTime(1, now + Math.min(0.4, buffer.duration / 2));
            source.connect(fade);
            fade.connect(masterGainNode);
            source.addEventListener('ended', () => fade.disconnect(), { once: true });
            source.start(now);
            if (idiaPlayer.active) showIdiaAttentionResponse();
        }

        let idiaUsesBell = true;
        let idiaBellBufferPromise = null;
        function playIdiaFootstep(x, z) {
            if (idiaUsesBell) playIdiaBellSound();
            else playHighHeelSound(x, z);
        }
        function loadIdiaBellSound() {
            if (!idiaBellBufferPromise) {
                const ctx = getAudioContext();
                if (!ctx) return Promise.resolve(null);
                idiaBellBufferPromise = fetch('/bell.wav')
                    .then(response => {
                        if (!response.ok) throw new Error(`Idia bell failed (${response.status})`);
                        return response.arrayBuffer();
                    })
                    .then(bytes => ctx.decodeAudioData(bytes))
                    .catch(error => { console.warn('Could not load Idia bell:', error); return null; });
            }
            return idiaBellBufferPromise;
        }

        async function playIdiaBellSound() {
            const generation = sceneGeneration;
            if (isMuted || isPaused || isInfoModalOpen() || !idiaSequence.active) return;
            const buffer = await loadIdiaBellSound();
            const ctx = getAudioContext();
            if (generation !== sceneGeneration || !buffer || !ctx || ctx.state !== 'running' ||
                isMuted || isPaused || isInfoModalOpen() || !idiaSequence.active ||
                !['entering', 'roaming', 'roaming-after', 'centering', 'exiting', 'viewer-approach', 'paparazzi-pose', 'ending-approach'].includes(idiaSequence.phase)) return;
            const source = trackSceneAudioNode(ctx.createBufferSource());
            source.buffer = buffer;
            const gain = ctx.createGain();
            gain.gain.value = 0.65;
            source.connect(gain); gain.connect(masterGainNode);
            source.onended = () => { source.disconnect(); gain.disconnect(); };
            source.start();
        }

        let paparazziClickBuffer = null;
        const activePaparazziClicks = new Set();
        function loadPaparazziClick() {
            const ctx = getAudioContext();
            if (!ctx) return Promise.resolve(null);
            if (!paparazziClickBuffer) paparazziClickBuffer = fetch('/click.mp3')
                .then(response => { if (!response.ok) throw new Error('Camera click unavailable'); return response.arrayBuffer(); })
                .then(bytes => ctx.decodeAudioData(bytes))
                .catch(error => { console.warn('Could not load camera click:', error); return null; });
            return paparazziClickBuffer;
        }
        async function playPaparazziClick(allowed = () => idiaSequence.active) {
            const generation = sceneGeneration;
            if (!allowed() || isMuted || isPaused || isInfoModalOpen()) return;
            const buffer = await loadPaparazziClick();
            const ctx = getAudioContext();
            if (generation !== sceneGeneration || !buffer || !ctx || ctx.state !== 'running' ||
                !allowed() || isMuted || isPaused || isInfoModalOpen()) return;
            const source = trackSceneAudioNode(ctx.createBufferSource());
            activePaparazziClicks.add(source);
            source.addEventListener('ended', () => {
                activePaparazziClicks.delete(source);
                source.disconnect();
            }, { once: true });
            source.buffer = buffer; source.connect(masterGainNode); source.start();
        }

        const venusLateBuffers = new Map();
        async function playVenusLateSound() {
            const generation = sceneGeneration;
            if (isMuted || isPaused || isInfoModalOpen()) return;
            const ctx = getAudioContext();
            if (!ctx) return;
            const url = Math.random() < 0.5 ? '/lateone.mp3' : '/latetwo.mp3';
            if (!venusLateBuffers.has(url)) {
                venusLateBuffers.set(url, fetch(url)
                    .then(response => {
                        if (!response.ok) throw new Error(`Venus late audio failed (${response.status})`);
                        return response.arrayBuffer();
                    })
                    .then(bytes => ctx.decodeAudioData(bytes))
                    .catch(error => {
                        venusLateBuffers.delete(url);
                        console.warn('Could not load Venus late sound:', error);
                        return null;
                    }));
            }
            const buffer = await venusLateBuffers.get(url);
            if (generation !== sceneGeneration || !buffer || ctx.state !== 'running' || isMuted || isPaused || isInfoModalOpen()) return;
            const source = trackSceneAudioNode(ctx.createBufferSource());
            source.buffer = buffer;
            source.connect(masterGainNode);
            source.start();
        }

        function playPriceStarburstSound() {
            if (isMuted || isPaused || isInfoModalOpen() || isLaughterEffectsTakeoverActive()) return;

            try {
                const ctx = getAudioContext();
                if (!ctx || ctx.state !== 'running' || !masterGainNode) return;

                const now = ctx.currentTime;
                [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
                    const start = now + index * 0.03;
                    const oscillator = trackSceneAudioNode(ctx.createOscillator());
                    const gain = ctx.createGain();
                    oscillator.type = 'triangle';
                    oscillator.frequency.setValueAtTime(frequency * 0.8, start);
                    oscillator.frequency.exponentialRampToValueAtTime(frequency, start + 0.1);

                    gain.gain.setValueAtTime(0, start);
                    gain.gain.linearRampToValueAtTime(0.2, start + 0.02);
                    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);

                    oscillator.connect(gain);
                    gain.connect(masterGainNode);
                    oscillator.start(start);
                    oscillator.stop(start + 0.45);
                });
            } catch (error) {
                console.error('Price starburst sound error:', error);
            }
        }

        function resumeAudioContext() {
            const ctx = getAudioContext();
            if (ctx && ctx.state === 'suspended' && !isPaused) {
                ctx.resume().catch(e => console.warn("Audio resume blocked", e));
            }
        }

        function playBoingSound() {
            if (isInfoModalOpen() || isLaughterEffectsTakeoverActive()) return;
            try {
                const ctx = getAudioContext();
                if (!ctx || ctx.state === 'suspended') return; 
                
                const now = ctx.currentTime;
                const osc = trackSceneAudioNode(ctx.createOscillator());
                const gain = ctx.createGain();
                
                osc.type = 'sine';
                osc.frequency.setValueAtTime(150, now);
                osc.frequency.exponentialRampToValueAtTime(550, now + 0.12);
                osc.frequency.exponentialRampToValueAtTime(220, now + 0.35);
                
                gain.gain.setValueAtTime(0.35, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
                
                osc.connect(gain);
                gain.connect(masterGainNode);
                osc.start(now);
                osc.stop(now + 0.35);
            } catch (e) {
                console.error("Boing sound error:", e);
            }
        }

        function playMaskSuctionSound() {
            if (isMuted || isPaused || isInfoModalOpen() || isLaughterEffectsTakeoverActive()) return;
            const ctx = getAudioContext();
            if (!ctx || ctx.state !== 'running' || !masterGainNode) return;
            const now = ctx.currentTime;
            const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.95), ctx.sampleRate);
            const samples = buffer.getChannelData(0);
            for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
            const source = trackSceneAudioNode(ctx.createBufferSource()); source.buffer = buffer;
            const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 0.8;
            filter.frequency.setValueAtTime(180, now);
            filter.frequency.exponentialRampToValueAtTime(2400, now + 0.8);
            const gain = ctx.createGain(); gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(0.38, now + 0.75);
            gain.gain.linearRampToValueAtTime(0, now + 0.95);
            source.connect(filter); filter.connect(gain); gain.connect(masterGainNode);
            source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
            source.start(now); source.stop(now + 0.95);
        }

        function playIdiaPushUpSound(direction) {
            if (isMuted || isPaused || isInfoModalOpen() || isLaughterEffectsTakeoverActive()) return;
            try {
                const ctx = getAudioContext();
                if (!ctx || ctx.state !== 'running' || !masterGainNode) return;
                const now = ctx.currentTime;
                const rising = direction === 'up';
                const duration = rising ? 0.46 : 0.32;
                const pitch = 0.94 + Math.random() * 0.12;
                const oscillator = trackSceneAudioNode(ctx.createOscillator());
                const gain = ctx.createGain();
                oscillator.type = 'triangle';
                oscillator.frequency.setValueAtTime((rising ? 125 : 260) * pitch, now);
                oscillator.frequency.exponentialRampToValueAtTime((rising ? 620 : 65) * pitch, now + (rising ? 0.13 : 0.24));
                if (rising) {
                    oscillator.frequency.exponentialRampToValueAtTime(230 * pitch, now + 0.23);
                    oscillator.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.32);
                    oscillator.frequency.exponentialRampToValueAtTime(175 * pitch, now + duration);
                }
                gain.gain.setValueAtTime(0, now);
                gain.gain.linearRampToValueAtTime(rising ? 0.30 : 0.24, now + 0.012);
                gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
                oscillator.connect(gain);
                gain.connect(masterGainNode);
                oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
                // A low falling thump adds weight underneath the elastic pitch sweep.
                const impact = trackSceneAudioNode(ctx.createOscillator());
                const impactGain = ctx.createGain();
                impact.type = 'sine';
                impact.frequency.setValueAtTime(rising ? 105 : 130, now);
                impact.frequency.exponentialRampToValueAtTime(rising ? 48 : 38, now + 0.24);
                impactGain.gain.setValueAtTime(0, now);
                impactGain.gain.linearRampToValueAtTime(rising ? 0.18 : 0.28, now + 0.008);
                impactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
                impact.connect(impactGain);
                impactGain.connect(masterGainNode);
                impact.onended = () => { impact.disconnect(); impactGain.disconnect(); };
                impact.start(now);
                impact.stop(now + 0.3);
                oscillator.start(now);
                oscillator.stop(now + duration);
            } catch (error) {
                console.warn('Idia push-up sound error:', error);
            }
        }

        function playGrowlSound() {
            if (isMuted || isPaused || isInfoModalOpen() || isLaughterEffectsTakeoverActive()) return;
            const ctx = getAudioContext();
            if (!ctx || ctx.state !== 'running') return;
            const now = ctx.currentTime, duration = .85;
            const voice = trackSceneAudioNode(ctx.createOscillator());
            const rumble = trackSceneAudioNode(ctx.createOscillator());
            const modulation = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            voice.type = 'sawtooth';
            voice.frequency.setValueAtTime(95, now);
            voice.frequency.exponentialRampToValueAtTime(55, now + duration);
            rumble.type = 'sine'; rumble.frequency.value = 28;
            modulation.gain.value = 18;
            rumble.connect(modulation); modulation.connect(voice.frequency);
            filter.type = 'lowpass'; filter.frequency.value = 650; filter.Q.value = 3;
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(.32, now + .08);
            gain.gain.exponentialRampToValueAtTime(.001, now + duration);
            voice.connect(filter); filter.connect(gain); gain.connect(masterGainNode);
            voice.onended = () => { voice.disconnect(); rumble.disconnect(); modulation.disconnect(); filter.disconnect(); gain.disconnect(); };
            rumble.start(now); voice.start(now);
            rumble.stop(now + duration); voice.stop(now + duration);
        }

        function playFartSound() {
            if (isLaughterEffectsTakeoverActive()) return;
            try {
                const ctx = getAudioContext();
                if (!ctx || ctx.state === 'suspended') return;
                
                const now = ctx.currentTime;
                const dur = 0.3 + Math.random() * 0.15; 

                const osc = trackSceneAudioNode(ctx.createOscillator());
                osc.type = 'sawtooth';
                
                osc.frequency.setValueAtTime(400 + Math.random() * 100, now); 
                osc.frequency.exponentialRampToValueAtTime(80, now + dur * 0.6);
                osc.frequency.linearRampToValueAtTime(30, now + dur);

                const lfo = trackSceneAudioNode(ctx.createOscillator());
                lfo.type = 'square';
                lfo.frequency.setValueAtTime(150, now);
                lfo.frequency.exponentialRampToValueAtTime(30, now + dur);

                const lfoGain = ctx.createGain();
                lfoGain.gain.setValueAtTime(200, now); 
                lfoGain.gain.exponentialRampToValueAtTime(20, now + dur);

                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.Q.value = 10 + Math.random() * 5; 
                filter.frequency.setValueAtTime(1200, now); 
                filter.frequency.exponentialRampToValueAtTime(200, now + dur);

                const gain = ctx.createGain();
                gain.gain.setValueAtTime(0, now);
                gain.gain.linearRampToValueAtTime(0.9, now + 0.03); 
                gain.gain.exponentialRampToValueAtTime(0.01, now + dur * 0.9);
                gain.gain.linearRampToValueAtTime(0, now + dur);

                lfo.connect(lfoGain);
                lfoGain.connect(osc.frequency);
                
                osc.connect(filter);
                filter.connect(gain);
                gain.connect(masterGainNode);

                lfo.start(now);
                osc.start(now);
                
                lfo.stop(now + dur);
                osc.stop(now + dur);
            } catch (e) {
                console.error("Fart sound error:", e);
            }
        }

        function playSpeechBubbleSound() {
            if (isLaughterEffectsTakeoverActive()) return;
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

        function playHighHeelSound(x = 0, z = 0) {
            if (isLaughterEffectsTakeoverActive()) return;
            try {
                const ctx = getAudioContext();
                if (!ctx || ctx.state === 'suspended') return;

                const now = ctx.currentTime;

                // 3D Spatial volume attenuation based on camera distance to Mother Guard
                const dist = Math.hypot(x - camera.position.x, z - camera.position.z);
                const spatialGain = Math.max(0.05, Math.min(1.0, 1.0 - (dist / 70)));

                // 1. Resonant Heel Clack (triangle pitch burst)
                const osc = trackSceneAudioNode(ctx.createOscillator());
                const oscGain = ctx.createGain();

                const baseFreq = 1850 + (Math.random() - 0.5) * 250; 
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(baseFreq, now);
                osc.frequency.exponentialRampToValueAtTime(280, now + 0.035);

                oscGain.gain.setValueAtTime(0.65 * spatialGain, now);
                oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

                // 2. Crisp Tile/Marble Footfall Transient (high-pass noise spike)
                const bufferSize = Math.floor(ctx.sampleRate * 0.02);
                const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) {
                    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.5);
                }

                const noise = trackSceneAudioNode(ctx.createBufferSource());
                noise.buffer = buffer;

                const noiseFilter = ctx.createBiquadFilter();
                noiseFilter.type = 'highpass';
                noiseFilter.frequency.setValueAtTime(3200 + Math.random() * 400, now);

                const noiseGain = ctx.createGain();
                noiseGain.gain.setValueAtTime(0.5 * spatialGain, now);
                noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

                noise.connect(noiseFilter);
                noiseFilter.connect(noiseGain);
                noiseGain.connect(masterGainNode);

                osc.connect(oscGain);
                oscGain.connect(masterGainNode);

                osc.start(now);
                osc.stop(now + 0.04);
                noise.start(now);
            } catch (e) {
                console.error("High heel sound error:", e);
            }
        }

        window.addEventListener('pointerdown', resumeAudioContext);
        window.addEventListener('keydown', resumeAudioContext);
        window.addEventListener('click', resumeAudioContext);

        function showComicText(text = "Grrrrrrrrr!", overrideCooldown = false) {
            if (isInfoModalOpen() || isLaughterEffectsTakeoverActive() || (!overrideCooldown && comicCooldown > 0)) return false;
            
            const token = ++comicTextToken;
            comicTextElement.innerText = text;
            comicTextElement.classList.toggle(
                'comic-text-small',
                text.includes("Pffffft") || text.includes("Grrrrrrrrr!") || text === "Boingggg!"
            );

            if (text.includes("Grrrrrrrrr!")) {
                playGrowlSound();
            } else if (text === "Boingggg!") {
                playBoingSound();
            } else if (text.includes("Pffffft")) {
                playFartSound();
            }

            const rotation = -10 + (Math.random() * 20); 
            comicTextElement.style.transform = `translateX(-50%) scale(1) rotate(${rotation}deg)`;
            comicTextElement.classList.add('show');
            
            if (!overrideCooldown) {
                comicCooldown = 1.4; 
            }
            
            sceneTimeout(() => {
                if (token !== comicTextToken) return;
                comicTextElement.classList.remove('show');
                comicTextElement.style.transform = `translateX(-50%) scale(0.1) rotate(${rotation}deg)`;
            }, text.includes("Grrrrrrrrr!") ? 1300 : 700);
            return true;
        }

        const clock = new THREE.Clock();
        const guards = [];
        const guardsById = [];

        // All characters use one Recast crowd on the scene floor. Character models stay
        // responsible for their own animation; the crowd owns their ground-plane positions.
        let navigationCrowd = null;
        let navigationQuery = null;
        const NAV_CROWD_MAX_RADIUS = 8;
        const navigationReady = Promise.all([
            import('@recast-navigation/core'),
            import('@recast-navigation/generators'),
        ]).then(async ([recastCore, recastGenerators]) => {
            await recastCore.init();
            const floorPositions = [
                -50, GROUND_LEVEL, -50,
                -50, GROUND_LEVEL,  50,
                 50, GROUND_LEVEL,  50,
                 50, GROUND_LEVEL, -50,
            ];
            // Counter-clockwise when viewed from above, so the navmesh faces +Y.
            const floorIndices = [0, 1, 2, 0, 2, 3];
            const { success, navMesh } = recastGenerators.generateSoloNavMesh(floorPositions, floorIndices, {
                borderSize: 0,
                cs: 0.5,
                ch: 0.2,
                walkableSlopeAngle: 45,
                walkableHeight: 1,
                walkableClimb: 1,
                walkableRadius: 1,
                maxEdgeLen: 12,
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
                maxAgents: CUPID_ASSIGNMENTS.length + 1,
                maxAgentRadius: NAV_CROWD_MAX_RADIUS,
            });
            window.__VENUS_RECAST_NAV_READY__ = true;
            console.info('Recast crowd navigation is active for the Cupids and Walker.');
            guards.forEach(registerGuardWithNavigation);
            if (postNameWalker?.started) registerWalkerWithNavigation();
            return true;
        }).catch((error) => {
            window.__VENUS_RECAST_NAV_READY__ = false;
            console.warn('Recast navigation could not initialize; using the scene movement fallback.', error);
            return false;
        });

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
                radius: Math.min(NAV_CROWD_MAX_RADIUS, guard.radius || 3.5),
                height: 12,
                maxAcceleration: guard.isMother ? 24 : 16,
                maxSpeed: Math.max(0.1, guard.currentWalkSpeed || guard.walkSpeed || WALK_SPEED),
                collisionQueryRange: Math.max(14, (guard.radius || 3.5) * 4),
                pathOptimizationRange: Math.max(12, (guard.radius || 3.5) * 5),
                // The mother keeps moving through the crowd instead of being over-steered by it.
                separationWeight: guard.isMother ? 1.6 : 3.5,
            });
            guard.navRequestedTarget = null;
            guard.navStuckElapsed = 0;
            requestGuardNavigationTarget(guard, guard.targetPosition);
        }

        function requestGuardNavigationTarget(guard, target) {
            if (!navigationQuery || !guard?.navAgent || !target) return;
            const point = closestNavigationPoint(target);
            if (!point) return;
            const requested = guard.navRequestedTarget;
            if (requested && requested.distanceToSquared(point) < 1.5) return;
            guard.navRequestedTarget = new THREE.Vector3(point.x, point.y, point.z);
            guard.navAgent.requestMoveTarget({ x: point.x, y: point.y, z: point.z });
        }

        let manuallyPaused = false;
        let isPaused = false;
        const pausePlayBtn = document.getElementById('pause-play-btn');
        const pauseIcon = document.getElementById('pause-icon');
        const playIcon = document.getElementById('play-icon');
        let sceneTime = 0;
        let sceneTimers = [];
        let videosPlayingBeforePause = [];
        let soundtrackWasPlayingBeforePause = false;

        function sceneTimeout(callback, delay) {
            const generation = sceneGeneration;
            sceneTimers.push({ at: sceneTime + delay / 1000, callback: () => {
                if (generation === sceneGeneration) callback();
            } });
        }

        const CART_LAUGH_URL = 'https://www.dropbox.com/scl/fi/x7tj8yw2gtrx27vbikncs/laugh.mp3?rlkey=k8vh8yilu9hjvq3lolt2dwo67&raw=1';
        const cartLaughAudio = new Audio(CART_LAUGH_URL);
        const ambientLaughAudio = new Audio(CART_LAUGH_URL);
        ambientLaughAudio.preload = 'none';
        let cartLaughPlaybackGeneration = -1;
        cartLaughAudio.preload = 'auto';
        let cartLaughAudioContextWasRunning = false;
        let cartLaughWaveElement = null;

        function createCartLaughWave() {
            cartLaughWaveElement?.remove();
            const wave = document.createElement('div');
            wave.id = 'cart-laugh-wave';
            wave.setAttribute('aria-hidden', 'true');
            const audioDuration = Number.isFinite(cartLaughAudio.duration) && cartLaughAudio.duration > 0 ? cartLaughAudio.duration : 3.2;
            const settings = laughWaveSettings(window.innerWidth, window.innerHeight, audioDuration);
            const lane = document.createElement('div');
            lane.id = 'cart-laugh-wave-lane';
            lane.style.width = `${settings.laneWidth}px`;
            lane.style.top = `${settings.top}%`;
            lane.style.setProperty('--laugh-wave-angle', `${settings.angle}deg`);
            const track = document.createElement('div');
            track.id = 'cart-laugh-wave-track';
            const phraseCount = settings.phraseCount;
            const laughText = 'hahahaha'.repeat(phraseCount);
            const stream = document.createElement('div');
            stream.className = 'cart-laugh-wave-copy';
            [...laughText].forEach((character, characterIndex) => {
                const letter = document.createElement('span');
                letter.className = 'cart-laugh-wave-letter';
                letter.textContent = character;
                letter.style.animationDelay = `${-characterIndex * 65}ms`;
                stream.appendChild(letter);
            });
            stream.style.minWidth = `${settings.laneWidth}px`;
            track.appendChild(stream);
            track.appendChild(stream.cloneNode(true));
            lane.appendChild(track);
            wave.appendChild(lane);
            wave.style.setProperty('--laugh-wave-duration', `${settings.duration}s`);
            document.body.appendChild(wave);
            cartLaughWaveElement = wave;
            requestAnimationFrame(() => { if (cartLaughTakeoverActive && wave.isConnected) wave.classList.add('visible'); });
        }

        function beginCartLaughTakeover() {
            if (cartLaughPlaybackGeneration !== sceneGeneration || idiaSequence.active || museumGrwm.active) {
                cartLaughAudio.pause();
                return;
            }
            const isNewClip = !cartLaughTakeoverActive;
            if (isNewClip) {
                cartLaughTakeoverActive = true;
                document.body.classList.add('cart-laugh-takeover-active');
                cartLaughAudioContextWasRunning = audioCtx?.state === 'running';
                if (cartLaughAudioContextWasRunning) audioCtx.suspend().catch(() => {});
                clearSceneReactionsForLaughter();
            }
            document.body.classList.remove('cart-laugh-wave-paused');
            if (isNewClip || !cartLaughWaveElement) createCartLaughWave();
            else cartLaughWaveElement.style.animationPlayState = 'running';
        }

        function pauseCartLaughWave() {
            if (!cartLaughTakeoverActive) return;
            document.body.classList.add('cart-laugh-wave-paused');
        }

        function finishCartLaughTakeover(immediate = false) {
            if (!cartLaughTakeoverActive) return;
            cartLaughTakeoverActive = false;
            actionNarration?.end('cart-laugh');
            document.body.classList.remove('cart-laugh-takeover-active', 'cart-laugh-wave-paused');
            const wave = cartLaughWaveElement;
            wave?.classList.remove('visible');
            if (immediate) wave?.remove();
            else if (wave) sceneTimeout(() => wave.remove(), 1250);
            cartLaughWaveElement = null;
            if (masterGainNode) masterGainNode.gain.value = globalVolume;
            if (cartLaughAudioContextWasRunning && !isPaused && !isInfoModalOpen()) {
                resumeAudioContext();
            }
            cartLaughAudioContextWasRunning = false;
            processStarburstQueue();
        }

        cartLaughAudio.addEventListener('timeupdate', () => {
            if (cartLaughTakeoverActive && Number.isFinite(cartLaughAudio.duration) && cartLaughAudio.duration - cartLaughAudio.currentTime <= 1.2) {
                cartLaughWaveElement?.classList.remove('visible');
            }
        });
        cartLaughAudio.addEventListener('play', beginCartLaughTakeover);
        cartLaughAudio.addEventListener('playing', () => {
            if (cartLaughPlaybackGeneration !== sceneGeneration || !cartLaughTakeoverActive) return;
            const remaining = Number.isFinite(cartLaughAudio.duration) ? cartLaughAudio.duration - cartLaughAudio.currentTime : 3.2;
            actionNarration?.showAction('cart-laugh', 'VN from Venus', desireLaughText(), Math.max(1200, remaining * 1000));
        });
        cartLaughAudio.addEventListener('pause', pauseCartLaughWave);

        let cartLaughWasPlayingBeforePause = false;
        let cartLaughWasPlayingBeforeInfo = false;
        let initialLaughingScheduled = false;
        let initialLaughingPlayed = false;
        let queuedCartLaughs = 0;
        let completedKachingSounds = 0;

        function scheduleAmbientLaughter(minDelay = 8_000, maxDelay = 15_000) {
            if (initialLaughingScheduled || initialLaughingPlayed) return;
            initialLaughingScheduled = true;
            const delay = minDelay + Math.random() * Math.max(0, maxDelay - minDelay);
            const showTimedFirstLaugh = () => {
                if (idiaSequence.active || museumGrwm.active) {
                    initialLaughingScheduled = false;
                    return;
                }
                if (
                    isPaused || isInfoModalOpen() || performanceNoticeTimeout !== null ||
                    dialogueActive || dialogueSelectionInFlight || !dialogueSequenceHasCompleted ||
                    document.querySelector('.cart-kaching-overlay') ||
                    queuedCartLaughs > 0 || completedKachingSounds > 0 || !cartLaughAudio.paused
                ) {
                    sceneTimeout(showTimedFirstLaugh, 1_000);
                    return;
                }
                initialLaughingScheduled = false;
                initialLaughingPlayed = true;
                if (isMuted) return;
                ambientLaughAudio.currentTime = 0;
                ambientLaughAudio.muted = false;
                ambientLaughAudio.volume = globalVolume;
                ambientLaughAudio.play().catch(error => console.warn('Could not play ambient laughter:', error));
            };
            sceneTimeout(showTimedFirstLaugh, delay);
        }

        function queueCartLaughter() {
            if (idiaSequence.active || museumGrwm.active) return;
            queuedCartLaughs += 1;
            playQueuedCartLaughter();
        }

        function playQueuedCartLaughter() {
            if (
                idiaSequence.active || museumGrwm.active || performanceNoticeTimeout !== null ||
                queuedCartLaughs < 1 ||
                completedKachingSounds < 1 ||
                isPaused ||
                isInfoModalOpen()
            ) return false;
            if (!cartLaughAudio.paused) return false;
            queuedCartLaughs -= 1;
            completedKachingSounds -= 1;
            ambientLaughAudio.pause();
            cartLaughPlaybackGeneration = sceneGeneration;
            if (!cartLaughAudio.getAttribute('src')) cartLaughAudio.src = CART_LAUGH_URL;
            cartLaughAudio.currentTime = 0;
            cartLaughAudio.muted = isMuted;
            cartLaughAudio.volume = globalVolume;
            // Clear the comic visuals and suspend their sounds before the laugh starts.
            beginCartLaughTakeover();
            const generation = sceneGeneration;
            cartLaughAudio.play().catch((error) => {
                if (generation !== sceneGeneration) return;
                console.warn('Could not play cart laughter audio:', error);
                finishCartLaughTakeover();
            });
            return true;
        }

        function clearSceneReactionsForLaughter() {
            // Cancel active dialogue and remove its visual/audio effects before laughter.
            dialogueRunId += 1;
            dialogueActive = false;
            guards.forEach((guard) => {
                guard.bubbleToken = (guard.bubbleToken || 0) + 1;
                guard.speechBubble?.classList.remove('visible', 'dialogue-line', 'thought-text-bubble');
            });
            document.querySelectorAll('.roster-item.speaking-listing').forEach((item) => {
                item.classList.remove('speaking-listing');
            });

            clearStarburstQueue();
            document.querySelectorAll('.price-star-callout').forEach((callout) => callout.remove());
            if (comicTextElement) {
                comicTextElement.classList.remove('show');
                comicTextElement.textContent = '';
            }
            for (const particle of fartClouds) {
                rotatingWorld.remove(particle.mesh);
                particle.mat?.dispose();
            }
            fartClouds.length = 0;
            for (const ripple of ripples) {
                rotatingWorld.remove(ripple.mesh);
                ripple.mat?.dispose();
            }
            ripples.length = 0;
            if (masterGainNode) masterGainNode.gain.value = 0;
        }

        window.addEventListener('venus-kaching-finished', event => {
            if (event.detail?.generation !== sceneGeneration || idiaSequence.active || museumGrwm.active) return;
            completedKachingSounds += 1;
            playQueuedCartLaughter();
        });
        cartLaughAudio.addEventListener('ended', () => {
            if (cartLaughPlaybackGeneration !== sceneGeneration || idiaSequence.active) return;
            if (playQueuedCartLaughter()) return;
            finishCartLaughTakeover();
        });
        window.addEventListener('venus-info-modal-open', () => {
            ambientLaughAudio.pause();
            cartLaughWasPlayingBeforeInfo = !cartLaughAudio.paused;
            if (cartLaughWasPlayingBeforeInfo) cartLaughAudio.pause();
        });
        window.addEventListener('venus-info-modal-close', () => {
            if (cartLaughWasPlayingBeforeInfo && !isPaused && !isMuted) {
                cartLaughAudio.play().catch(() => {});
            } else {
                if (cartLaughWasPlayingBeforeInfo) finishCartLaughTakeover();
                playQueuedCartLaughter();
            }
            cartLaughWasPlayingBeforeInfo = false;
        });
        function syncScenePause() {
            const viewingCupidId = activeCupidCardGuardId !== null || idiaIdCamera !== null;
            pausePlayBtn.disabled = viewingCupidId;
            const shouldPause = manuallyPaused || viewingCupidId || Boolean(venusSearchDialog?.open);
            if (isPaused === shouldPause) return;
            isPaused = shouldPause;
            controls.autoRotate = false;
            pauseIcon.style.display = isPaused ? 'none' : '';
            playIcon.style.display = isPaused ? '' : 'none';
            pausePlayBtn.setAttribute('aria-label', isPaused ? 'Play scene' : 'Pause scene');
            pausePlayBtn.title = isPaused ? 'Play scene' : 'Pause scene';

            if (isPaused) {
                videosPlayingBeforePause = [...document.querySelectorAll('video')].filter(video => !video.paused);
                videosPlayingBeforePause.forEach(video => video.pause());
                ambientLaughAudio.pause();
                cartLaughWasPlayingBeforePause = !cartLaughAudio.paused;
                if (cartLaughWasPlayingBeforePause) cartLaughAudio.pause();
                const soundtrack = document.getElementById('episode-soundtrack');
                soundtrackWasPlayingBeforePause = Boolean(soundtrack && !soundtrack.paused);
                soundtrack?.pause();
                if (audioCtx?.state === 'running') audioCtx.suspend();
            } else {
                videosPlayingBeforePause.forEach(video => video.play().catch(() => {}));
                videosPlayingBeforePause = [];
                if (cartLaughWasPlayingBeforePause && !isMuted) cartLaughAudio.play().catch(() => {});
                else if (cartLaughWasPlayingBeforePause) finishCartLaughTakeover();
                cartLaughWasPlayingBeforePause = false;
                if (soundtrackWasPlayingBeforePause) {
                    const soundtrack = document.getElementById('episode-soundtrack');
                    soundtrack?.play().catch(() => {});
                }
                soundtrackWasPlayingBeforePause = false;
                resumeAudioContext();
                refreshBeninArchive();
                playQueuedCartLaughter();
            }
        }

        pausePlayBtn.addEventListener('click', (event) => {
            event.stopPropagation();
            manuallyPaused = !manuallyPaused;
            syncScenePause();
        });

        const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV'];

        let lastViewerInputAt = 0;
        for (const event of ['pointerdown', 'pointermove', 'wheel', 'keydown']) {
            window.addEventListener(event, () => { lastViewerInputAt = sceneTime; }, { capture: true, passive: true });
        }

        let anxiousCupids = false;
        let anxiousGrowlTimer = 0;
        let anxiousBurstTimer = 0;

        class AutonomousGuard {
            constructor(model, mixer, walkAction, sitIdleAction, startPosition, brandInfo, walkSpeed = WALK_SPEED, id = 0) {
                this.model = model;
                this.isSecondMama = Boolean(model.userData.isSecondMama);
                this.mixer = mixer;
                this.walkAction = walkAction;
                this.sitIdleAction = sitIdleAction;
                this.motherWalkTimer = 18 + Math.random() * 72;
                this.motherRestTimer = 0;
                this.motherTransitionDuration = 2.2;
                this.motherTransitionRemaining = 0;
                this.motherTransitionDirection = null;
                this.brandInfo = brandInfo;
                
                this.isMother = brandInfo.isMother;
                this.isLVActive = false;
                this.lvTimer = 0;
                this.lvBlend = { value: 0 };
                this.lvBlendProgress = 0;
                this.lvTransitionMaterials = new Map();
                this.originalMaterials = new Map();
                this.lvShoeMeshes = new Set();
                if (this.isMother) {
                    const shoeLabels = ['shoeone', 'shoetwo', 'shoethree', 'shoefour'];
                    this.model.traverse((node) => {
                        const name = String(node.name || '').toLowerCase();
                        if (shoeLabels.some((label) => name.includes(label))) {
                            node.traverse((child) => {
                                if (child.isMesh) this.lvShoeMeshes.add(child);
                            });
                        }
                    });
                    this.model.traverse((node) => {
                        const isLvShoe = this.lvShoeMeshes.has(node);
                        if (
                            node.isMesh &&
                            (!node.userData.isGoldTarget || isLvShoe) &&
                            !node.userData.isEarring
                        ) {
                            this.originalMaterials.set(node.uuid, node.material);
                        }
                    });
                }
                this.id = id;
                this.groupPatternTarget = false;
                this.excitementJumpElapsed = 0;
                this.excitementJumpDuration = 0;
                this.excitementJumpHeight = 0;
                this.excitementJumpOffset = 0;
                this.excitementSpinElapsed = 0;
                this.excitementSpinDuration = 0;
                this.excitementSpinStartRotation = 0;
                this.excitementSpinTurns = 0;
                this.guardName = `CUPID-${ROMAN_NUMERALS[this.id] || (this.id + 1)}`;

                const uniqueSpeedMultiplier = this.isMother
                    ? (this.isSecondMama ? 1.6 : 2.2)
                    : (0.8 + Math.random() * 0.3);
                this.baseWalkSpeed = walkSpeed * uniqueSpeedMultiplier;
                this.walkSpeed = this.baseWalkSpeed;
                this.currentWalkSpeed = this.baseWalkSpeed;
                this.gaitCadence = 0.8 + Math.random() * 0.3; 

                this.groundY = startPosition.y;
                this.landingTarget = startPosition.clone();
                
                const entryAngle = Math.random() * Math.PI * 2;
                const portalRadiusX = 14 + Math.random() * 12;
                const portalRadiusZ = 5 + Math.random() * 4;

                const spawnX = Math.sin(entryAngle) * portalRadiusX;
                const spawnZ = -2 + Math.cos(entryAngle) * portalRadiusZ;

                const portalTiltAngle = Math.PI / 2.6;
                const planeY = PORTAL_HEIGHT + spawnZ * Math.sin(portalTiltAngle - Math.PI / 2);
                
                this.model.position.set(spawnX, planeY - 1.8, spawnZ);

                const dropDir = new THREE.Vector3().subVectors(this.landingTarget, this.model.position);
                if (dropDir.lengthSq() > 0.001) {
                    this.model.rotation.y = Math.atan2(dropDir.x, dropDir.z);
                } else {
                    this.model.rotation.y = entryAngle;
                }

                this.state = 'waiting'; 
                this.hasLanded = false; 
                
                this.dropDelay = this.isMother ? 0.3 : 1.6 + (this.id * 1.8) + (Math.random() * 0.3);
                this.waitTimer = 0;
                
                this.model.visible = false; 

                this.vy = 0; 
                this.gravity = -180; 
                this.restitution = 0.35;

                this.radius = this.isMother ? 6.2 : 3.4;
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
                    this.walkAction.timeScale = this.gaitCadence * (this.isMother ? 0.8 : 1.0);
                }

                
                this.currentHaloScale = 0; 

                this.haloGroup = new THREE.Group();
                const haloSize = this.isMother ? 16.0 : 9.0;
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
                this.nameTag = document.createElement('div');
                this.nameTag.className = 'cupid-name-tag cupid-scene-label';
                this.nameTag.textContent = this.guardName;
                // Share the scene's stacking context so its modal covers these labels.
                sceneRoot.appendChild(this.nameTag);

                this.speechBubble = document.createElement('div');
                this.speechBubble.className = 'speech-bubble cupid-scene-label';
                sceneRoot.appendChild(this.speechBubble);
                this.bubbleTimeout = null;
            }

            triggerExcitedJump(showExcitedStarburst = true) {
                if (this.isMother || this.id < 1 || !this.hasLanded || !this.model || this.excitementJumpDuration > 0) return;
                this.excitementJumpElapsed = 0;
                this.excitementJumpDuration = 0.78;
                this.excitementJumpHeight = 8.5;
                playBoingSound();
                if (showExcitedStarburst) {
                    narrateExcitedAction(this, 'jumps', this.excitementJumpDuration * 1000);
                    const label = Math.random() < 0.5 ? 'OMG' : 'EXCITED';
                    renderDialogueStarburst(label, 780, false, true, false);
                }
            }

            triggerAnxiousHop() {
                if (!this.hasLanded || !this.model?.visible || this.handoffMotion || this.state !== 'walking' || this.excitementJumpDuration > 0) return false;
                this.excitementJumpElapsed = 0;
                this.excitementJumpDuration = 0.5 + Math.random() * 0.15;
                this.excitementJumpHeight = 1.3 + Math.random();
                return true;
            }

            triggerExcitedSpin(duration = 3, narrateExcitement = true) {
                if (this.isMother || this.id < 1 || !this.hasLanded || !this.model || this.excitementSpinDuration > 0) return false;
                this.excitementSpinElapsed = 0;
                this.excitementSpinDuration = duration;
                this.excitementSpinStartRotation = this.model.rotation.y;
                this.excitementSpinTurns = 3 + Math.floor(Math.random() * 2);
                if (narrateExcitement) narrateExcitedAction(this, 'spins', duration * 1000);
                renderWeeeeTrail(duration * 1000);
                return true;
            }

            triggerFart() {
                if (isInfoModalOpen() || isLaughterEffectsTakeoverActive() || this.state !== 'walking' || !this.model) return;
                
                const rearOffset = new THREE.Vector3(0, 0, -2.8).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.model.rotation.y);
                const fartPos = this.model.position.clone().add(rearOffset);
                fartPos.y += 2.0; 

                createFartCloud(fartPos, getCupidStockTrend(this.id));
                showComicText("Pffffft!!!", true);
            }

            triggerLVPattern(duration = 20) {
                if (!this.isMother || !this.model) return;
                this.lvTimer = Math.max(0, Number(duration) || 20);
                this.isLVActive = true;
                this.model.traverse((node) => {
                    if (
                        !node.isMesh ||
                        (node.userData.isGoldTarget && !this.lvShoeMeshes.has(node)) ||
                        node.userData.isEarring
                    ) return;
                    const original = this.originalMaterials.get(node.uuid);
                    if (!original) return;
                    // Blend the two skins on the same surface to avoid overlapping meshes or opacity flicker.
                    if (!this.lvTransitionMaterials.has(node.uuid)) {
                        const createBlend = material => {
                            const blended = material.clone();
                            const hasOriginalMap = Boolean(material.map);
                            blended.map = material.map || lvMaterial.map;
                            blended.onBeforeCompile = shader => {
                                shader.uniforms.lvBlend = this.lvBlend;
                                shader.uniforms.lvMap = { value: lvMaterial.map };
                                shader.fragmentShader = 'uniform float lvBlend;\nuniform sampler2D lvMap;\n' + shader.fragmentShader;
                                shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
                                    ${hasOriginalMap ? '#include <map_fragment>' : ''}
                                    vec4 lvTexel = texture2D(lvMap, vMapUv);
                                    diffuseColor.rgb = mix(diffuseColor.rgb, lvTexel.rgb, lvBlend);
                                `);
                            };
                            blended.customProgramCacheKey = () => 'lv-skin-blend-' + hasOriginalMap;
                            return blended;
                        };
                        this.lvTransitionMaterials.set(node.uuid,
                            Array.isArray(original) ? original.map(createBlend) : createBlend(original));
                    }
                    node.material = this.lvTransitionMaterials.get(node.uuid);
                });
            }

            speak(text, duration = 2000, dialogue = false, thoughtBubble = false, effectLeadMs = 0) {
                if (!this.model || !this.hasLanded || isLaughterEffectsTakeoverActive()) return;

                symbolReactions.clear();
                const bubbleToken = this.bubbleToken = (this.bubbleToken || 0) + 1;
                this.speechBubble.replaceChildren();
                this.speechBubble.classList.remove('thought-text-bubble');

                if (thoughtBubble) {
                    document.querySelectorAll('.price-star-callout').forEach((callout) => callout.remove());
                    this.speechBubble.classList.add('thought-text-bubble');
                }

                this.speechBubble.textContent = text;

                let bubbleDelayMs = Math.max(0, Number(effectLeadMs) || 0);
                this.speechBubble.classList.toggle('dialogue-line', dialogue);
                sceneTimeout(() => {
                    if (this.bubbleToken !== bubbleToken) return;
                    if (dialogue) playSpeechBubbleSound();
                    this.speechBubble.classList.add('visible');
                }, bubbleDelayMs);

                sceneTimeout(() => {
                    if (this.bubbleToken === bubbleToken) {
                        this.speechBubble.classList.remove('visible');
                    }
                }, bubbleDelayMs + duration);
            }

            pickNewTarget() {
                // Choose a different movement style on each arrival. Recast still
                // finds a walkable route and its crowd separation still spaces the guards.
                const sampled = Math.random();
                let mode = anxiousCupids && !this.isMother ? 'anxious' : sampled < 0.55 ? 'wander' : sampled < 0.8 ? 'crossing' : 'nearby';
                if (mode !== 'anxious' && mode === this.lastPatrolMode) {
                    mode = mode === 'wander' ? 'crossing' : mode === 'crossing' ? 'nearby' : 'wander';
                }
                this.lastPatrolMode = mode;

                const safeBoundary = BOUND_LIMIT - 7;
                const currentX = this.model?.position.x || 0;
                const currentZ = this.model?.position.z || 0;
                let targetX;
                let targetZ;

                if (mode === 'anxious') {
                    // Short, staggered pacing routes keep the waiting cast restless.
                    const angle = this.model.rotation.y + Math.PI / 2 + (Math.random() - 0.5) * 2.4;
                    const distance = 7 + Math.random() * 7;
                    targetX = currentX + Math.cos(angle) * distance;
                    targetZ = currentZ + Math.sin(angle) * distance;
                } else if (mode === 'nearby') {
                    // Short local detours break up repeated long, straight crossings.
                    const angle = Math.random() * Math.PI * 2;
                    const distance = 10 + Math.random() * 9;
                    targetX = currentX + Math.cos(angle) * distance;
                    targetZ = currentZ + Math.sin(angle) * distance;
                } else {
                    let angle;
                    let radius;
                    if (mode === 'crossing') {
                        // Occasionally send a guard toward the far side of the floor.
                        const currentSide = Math.atan2(currentZ, currentX);
                        angle = currentSide + Math.PI + (Math.random() - 0.5) * 0.9;
                        radius = 12 + Math.random() * (safeBoundary - 12);
                    } else {
                        // Uniformly sample the whole floor, rather than a Cupid-specific wedge.
                        angle = Math.random() * Math.PI * 2;
                        const minRadius = 7;
                        radius = Math.sqrt(
                            minRadius * minRadius +
                            Math.random() * (safeBoundary * safeBoundary - minRadius * minRadius)
                        );
                    }
                    targetX = Math.cos(angle) * radius;
                    targetZ = Math.sin(angle) * radius;
                }

                this.targetPosition.set(
                    Math.max(-safeBoundary, Math.min(safeBoundary, targetX)),
                    0,
                    Math.max(-safeBoundary, Math.min(safeBoundary, targetZ))
                );
                requestGuardNavigationTarget(this, this.targetPosition);
                this.targetProgressTimer = 0;
                this.targetProgressDistance = Infinity;
            }

            pickTargetAwayFromDropSite() {
                this.pickNewTarget();
            }

            update(delta, allGuards = [], idiaLeader = null, viewerIdle = false) {
                const followingIdia = Boolean(idiaLeader);
                if (!this.model) return;
                
                if (this.state === 'hidden') return;
                if (this.handoffMotion) {
                    this.mixer?.update(delta);
                    this.updateSpeechBubblePosition();
                    return;
                }

                if (this.state === 'waiting') {
                    this.waitTimer += delta;
                    if (this.waitTimer >= this.dropDelay) {
                        this.state = 'dropping';
                        this.model.visible = true; 
                    }
                    return; 
                }

                if (this.state === 'dropping') {
                    this.vy += this.gravity * delta;
                    this.model.position.y += this.vy * delta;

                    this.model.position.x += (this.landingTarget.x - this.model.position.x) * 2.5 * delta;
                    this.model.position.z += (this.landingTarget.z - this.model.position.z) * 2.5 * delta;

                    if (this.model.position.y <= this.groundY) {
                        if (!this.hasLanded) {
                            showComicText("Boingggg!", true);
                            this.hasLanded = true;
                            createRipple(this.landingTarget.x, this.landingTarget.z, this.isMother ? 0xff2a8d : 0xff7700);
                        }

                        this.model.position.y = this.groundY;
                        this.model.position.x = this.landingTarget.x;
                        this.model.position.z = this.landingTarget.z;
                        this.vy *= -this.restitution;

                        if (Math.abs(this.vy) < 6.0) {
                            this.state = 'walking';
                            this.model.position.y = this.groundY;
                            registerGuardWithNavigation(this);
                            this.pickTargetAwayFromDropSite();
                            if (this.walkAction) {
                                const clipDuration = this.walkAction.getClip().duration;
                                this.walkAction.time = Math.random() * clipDuration;
                                this.walkAction.play();
                            }
                        }
                    }
                    return;
                }

                if (this.mixer) {
                    this.mixer.update(delta);
                }

                if (this.isMother && this.isLVActive) {
                    this.lvTimer = Math.max(0, this.lvTimer - delta);
                    const target = this.lvTimer > 1.5 ? 1 : 0;
                    this.lvBlendProgress = THREE.MathUtils.clamp(
                        this.lvBlendProgress + (target ? 1 : -1) * delta / 1.5, 0, 1);
                    const blend = this.lvBlendProgress;
                    this.lvBlend.value = blend * blend * (3 - 2 * blend);
                    if (this.lvTimer <= 0 && blend === 0) {
                        this.isLVActive = false;
                        this.model.traverse((node) => {
                            if (!node.isMesh || !this.originalMaterials.has(node.uuid)) return;
                            node.material = this.originalMaterials.get(node.uuid);
                        });
                    }
                }

                if (!this.isMother && this.sitIdleAction) {
                    if (viewerIdle && !followingIdia && this.state === 'walking' && this.excitementJumpDuration <= 0 && this.excitementSpinDuration <= 0) {
                        this.state = 'resting';
                        this.lastStepPhase = null;
                        this.walkAction.fadeOut(0.5);
                        this.sitIdleAction.reset().fadeIn(0.5).play();
                    } else if ((!viewerIdle || followingIdia) && this.state === 'resting') {
                        this.state = 'walking';
                        this.sitIdleAction.fadeOut(0.5);
                        this.walkAction.reset().fadeIn(0.5).play();
                        this.pickNewTarget();
                    }
                }

                if (this.isMother && this.sitIdleAction && !followingIdia) {
                    if (this.motherTransitionDirection) {
                        this.motherTransitionRemaining -= delta;
                        if (this.motherTransitionRemaining <= 0) {
                            if (this.motherTransitionDirection === 'toIdle') {
                                this.state = 'resting';
                                showSceneNarration('Undisturbed', 'Mothership resting.');
                            }
                            this.motherTransitionDirection = null;
                            this.motherTransitionRemaining = 0;
                        }
                    } else if (this.state === 'walking' && sceneNarrationReady && !museumCameraLocked && !anxiousCupids) {
                        this.motherWalkTimer -= delta;
                        if (!viewerIdle && this.motherWalkTimer <= 0 && Math.random() < 0.35) {
                            // Sometimes she keeps exploring instead of taking the expected rest.
                            this.motherWalkTimer = 18 + Math.random() * 72;
                        } else if (viewerIdle || this.motherWalkTimer <= 0) {
                            this.motherRestTimer = viewerIdle ? 0
                                : Math.random() < 0.45 ? 5 + Math.random() * 7 : 20 + Math.random() * 25;
                            this.motherTransitionDuration = 1.6 + Math.random() * 1.4;
                            this.motherTransitionDirection = 'toIdle';
                            this.motherTransitionRemaining = this.motherTransitionDuration;
                            this.lastStepPhase = null;
                            this.walkAction?.fadeOut(this.motherTransitionDuration);
                            this.sitIdleAction.reset().setLoop(THREE.LoopRepeat, Infinity)
                                .fadeIn(this.motherTransitionDuration).play();
                        }
                    } else if (this.state === 'resting' && !viewerIdle) {
                        this.motherRestTimer -= delta;
                        if (this.motherRestTimer <= 0) {
                            this.state = 'walking';
                            showSceneNarration('Now Disturbed', 'MOTHERSHIP WAKES.');
                            this.motherWalkTimer = 18 + Math.random() * 72;
                            this.motherTransitionDirection = 'toWalk';
                            this.motherTransitionRemaining = this.motherTransitionDuration;
                            this.sitIdleAction.fadeOut(this.motherTransitionDuration);
                            this.walkAction?.reset().fadeIn(this.motherTransitionDuration).play();
                            this.pickNewTarget();
                        }
                    }
                }

                if (this.state === 'walking' && this.walkAction) {
                    const clipDuration = this.walkAction.getClip().duration;
                    if (clipDuration > 0) {
                        const currentPhase = (this.walkAction.time % clipDuration) / clipDuration;
                        const previousPhase = this.lastStepPhase;
                        let crossedStep = false;
                        for (const targetPhase of [0.25, 0.75]) {
                            const crossed = previousPhase != null && (
                                (previousPhase < targetPhase && currentPhase >= targetPhase) ||
                                (previousPhase > currentPhase && (previousPhase < targetPhase || currentPhase >= targetPhase))
                            );
                            if (crossed) {
                                this.stepsTaken += 1;
                                recordCupidStep(this.id);
                                crossedStep = true;
                            }
                        }
                        if (crossedStep && this.isSecondMama && this.walkAction.isRunning() && this.walkAction.timeScale > 0) {
                            const footPosition = this.model.getWorldPosition(new THREE.Vector3());
                            playHighHeelSound(footPosition.x, footPosition.z);
                        }
                        this.lastStepPhase = currentPhase;
                    }
                }

                if (followingIdia) {
                    const position = this.model.position;
                    const leader = idiaLeader.position;
                    const clearance = 12 + this.radius;
                    const offsetX = position.x - leader.x;
                    const offsetZ = position.z - leader.z;
                    const separation = Math.hypot(offsetX, offsetZ);
                    let dx = this.targetPosition.x - position.x;
                    let dz = this.targetPosition.z - position.z;
                    const step = Math.min(delta, 0.05);
                    if (separation < clearance) {
                        // Step away when Idia doubles back through the file.
                        const retreat = clearance - separation;
                        dx = retreat * (separation > 0 ? offsetX / separation : -Math.sin(idiaLeader.rotation.y));
                        dz = retreat * (separation > 0 ? offsetZ / separation : -Math.cos(idiaLeader.rotation.y));
                    }
                    const neighbors = allGuards.filter(guard => guard !== this && guard.model?.visible);
                    if (separation >= clearance) {
                        for (const other of neighbors) {
                            const awayX = position.x - other.model.position.x;
                            const awayZ = position.z - other.model.position.z;
                            const gap = Math.hypot(awayX, awayZ);
                            const minimum = this.radius + other.radius + 5;
                            if (gap >= minimum) continue;
                            const retreat = minimum - gap;
                            dx += gap > 0 ? awayX / gap * retreat : (this.id < other.id ? -retreat : retreat);
                            dz += gap > 0 ? awayZ / gap * retreat : 0;
                        }
                    }
                    const distance = Math.hypot(dx, dz);
                    let travel = Math.min(distance, 14 * step);
                    if (travel > 0) {
                        const nextX = THREE.MathUtils.clamp(position.x + dx * travel / distance, -PLAYER_WALK_LIMIT, PLAYER_WALK_LIMIT);
                        const nextZ = THREE.MathUtils.clamp(position.z + dz * travel / distance, -PLAYER_WALK_LIMIT, PLAYER_WALK_LIMIT);
                        const nextSeparation = Math.hypot(nextX - leader.x, nextZ - leader.z);
                        const roomForStep = neighbors.every(other => {
                            const { x, z } = other.model.position;
                            const currentGap = Math.hypot(position.x - x, position.z - z);
                            const nextGap = Math.hypot(nextX - x, nextZ - z);
                            return nextGap + 1e-6 >= Math.min(currentGap, this.radius + other.radius + 3);
                        });
                        if (roomForStep && nextSeparation + 1e-6 >= Math.min(separation, clearance)) {
                            travel = Math.hypot(nextX - position.x, nextZ - position.z);
                            position.x = nextX;
                            position.z = nextZ;
                            const turn = Math.atan2(dx, dz) - this.model.rotation.y;
                            this.model.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-8 * step));
                        } else {
                            travel = 0;
                        }
                    }
                    this.walkAction?.setEffectiveTimeScale(step > 0 ? Math.min(2.8, travel / (step * WALK_SPEED)) : 0);
                }

                if (this.navAgent) {
                    if (this.state === 'walking') {
                        this.navAgent.updateParameters({
                            maxSpeed: Math.max(0.1, this.currentWalkSpeed),
                            radius: Math.min(NAV_CROWD_MAX_RADIUS, this.radius || 3.5),
                        });
                        requestGuardNavigationTarget(this, this.targetPosition);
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

                if (!followingIdia && this.state === 'walking' && this.excitementSpinDuration <= 0) {
                const direction = new THREE.Vector3().subVectors(this.targetPosition, this.model.position);
                direction.y = 0;
                let distance = direction.length();

                if (this.groupPatternTarget) {
                    this.targetProgressTimer = 0;
                    this.targetProgressDistance = distance;
                } else {
                    this.targetProgressTimer += delta;
                    const targetCheckInterval = this.isMother ? 6 : 3;
                    const minimumProgress = this.isMother ? 0.5 : 1.5;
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

                const anxious = anxiousCupids && !this.isMother;
                this.anxiousSpeedBlend = (this.anxiousSpeedBlend || 0) +
                    ((anxious ? 1 : 0) - (this.anxiousSpeedBlend || 0)) * (1 - Math.exp(-4 * delta));
                this.currentWalkSpeed = this.walkSpeed * (1 + this.anxiousSpeedBlend * (0.45 + this.id * 0.07));
                if (anxious) {
                    this.anxiousPaceTimer = (this.anxiousPaceTimer || 0) - delta;
                    if (this.anxiousPaceTimer <= 0) {
                        this.groupPatternTarget = false;
                        this.pickNewTarget();
                        this.anxiousPaceTimer = 1.8 + Math.random() * 1.8;
                    }
                } else this.anxiousPaceTimer = 0;
                if (this.isMother && this.motherTransitionDirection) {
                    const progress = 1 - this.motherTransitionRemaining / this.motherTransitionDuration;
                    const speedBlend = this.motherTransitionDirection === 'toIdle' ? 1 - progress : progress;
                    this.currentWalkSpeed *= Math.max(0, Math.min(1, speedBlend));
                }

                const walkingAnimationTimeScale = Math.max(
                    0.8,
                    (this.currentWalkSpeed / WALK_SPEED) * this.gaitCadence * (this.isMother ? 0.95 : 1.0)
                );
                if (this.walkAction && (!this.isMother || !this.navAgent)) this.walkAction.timeScale = walkingAnimationTimeScale;

                if (this.navAgent) {
                    const agentPosition = this.navAgent.position();
                    const agentVelocity = this.navAgent.velocity();
                    this.model.position.x = agentPosition.x;
                    this.model.position.z = agentPosition.z;
                    this.model.position.y = this.groundY;

                    const velocity = new THREE.Vector3(agentVelocity.x, 0, agentVelocity.z);
                    const speed = velocity.length();
                    this.lastNavVelocity.copy(velocity);
                    distance = this.model.position.distanceTo(this.targetPosition);
                    // Choose Mother's next destination before arrival braking brings her to a halt.
                    const arrivalLookahead = this.isMother ? Math.max(ARRIVAL_DISTANCE, this.currentWalkSpeed * 1.2) : ARRIVAL_DISTANCE;
                    if (distance <= arrivalLookahead && !this.groupPatternTarget) {
                        this.pickNewTarget();
                        direction.subVectors(this.targetPosition, this.model.position);
                        direction.y = 0;
                        distance = direction.length();
                    }
                    const movementThreshold = 0.08;
                    if (speed > movementThreshold) {
                        const targetRotation = Math.atan2(velocity.x, velocity.z);
                        const rotationDiff = Math.atan2(Math.sin(targetRotation - this.model.rotation.y), Math.cos(targetRotation - this.model.rotation.y));
                        const turnResponse = TURN_SPEED * (this.isMother ? 1.05 : 1.0);
                        this.model.rotation.y += rotationDiff * (1 - Math.exp(-turnResponse * delta));
                        if (this.walkAction) {
                            const speedRatio = Math.min(1, speed / Math.max(0.1, this.currentWalkSpeed));
                            const cadence = this.isMother ? Math.max(0.35, walkingAnimationTimeScale * speedRatio) : walkingAnimationTimeScale;
                            this.walkAction.timeScale = this.isMother
                                ? this.walkAction.timeScale + (cadence - this.walkAction.timeScale) * (1 - Math.exp(-6 * delta))
                                : cadence;
                        }
                        this.navStuckElapsed = 0;
                    } else {
                        this.navStuckElapsed += delta;
                        const retargetAfter = this.isMother ? 0.45 : 2.8;
                        if (distance > ARRIVAL_DISTANCE && this.navStuckElapsed >= retargetAfter && !this.groupPatternTarget) {
                            this.pickNewTarget();
                            direction.subVectors(this.targetPosition, this.model.position);
                            direction.y = 0;
                            this.navStuckElapsed = 0;
                        }
                        if (this.isMother && direction.lengthSq() > 0.001) {
                            // Keep steering into the next turn even while the crowd briefly stops.
                            const targetRotation = Math.atan2(direction.x, direction.z);
                            const turn = Math.atan2(Math.sin(targetRotation - this.model.rotation.y), Math.cos(targetRotation - this.model.rotation.y));
                            this.model.rotation.y += turn * (1 - Math.exp(-TURN_SPEED * delta));
                        }
                        if (this.walkAction) {
                            this.walkAction.timeScale = this.isMother
                                ? this.walkAction.timeScale + (0.25 - this.walkAction.timeScale) * (1 - Math.exp(-6 * delta))
                                : 0;
                        }
                    }
                } else if (distance > ARRIVAL_DISTANCE) {
                    direction.normalize();

                    const separation = new THREE.Vector3(0, 0, 0);
                    for (const other of allGuards) {
                        if (other === this || !other.model || (other.state !== 'walking' && other.state !== 'resting') ||
                            (this.groupPatternTarget && other.groupPatternTarget)) continue;

                        const diff = new THREE.Vector3().subVectors(this.model.position, other.model.position);
                        diff.y = 0;
                        const dist = diff.length();
                        const minDist = this.radius + other.radius + 3.0;
                        const avoidDist = minDist + (this.isMother ? 20.0 : 12.0);

                        if (dist < avoidDist) {
                            if (dist > 0.001) {
                                diff.divideScalar(dist);
                            } else {
                                diff.set(this.id < other.id ? -1 : 1, 0, 0);
                            }

                            const proximity = Math.max(0, Math.min(1, (avoidDist - dist) / (avoidDist - minDist)));
                            separation.addScaledVector(diff, proximity * (this.isMother ? 1.6 : 4.0));

                            if (dist < minDist && !this.isMother) {
                                this.model.position.addScaledVector(diff, (minDist - dist) * 0.55);
                            }


                        }
                    }

                    const boundaryForce = new THREE.Vector3(0, 0, 0);
                    const pushMargin = BOUND_LIMIT - 6;
                    if (Math.abs(this.model.position.x) > pushMargin) {
                        boundaryForce.x = -Math.sign(this.model.position.x) * (Math.abs(this.model.position.x) - pushMargin) * 2;
                    }
                    if (Math.abs(this.model.position.z) > pushMargin) {
                        boundaryForce.z = -Math.sign(this.model.position.z) * (Math.abs(this.model.position.z) - pushMargin) * 2;
                    }

                    const moveDirection = new THREE.Vector3().addVectors(direction, separation).add(boundaryForce);
                    moveDirection.y = 0;
                    if (moveDirection.lengthSq() < 0.04) moveDirection.copy(direction);

                    if (moveDirection.lengthSq() > 0.001) {
                        moveDirection.normalize();

                        const targetRotation = Math.atan2(moveDirection.x, moveDirection.z);
                        let rotationDiff = targetRotation - this.model.rotation.y;

                        while (rotationDiff < -Math.PI) rotationDiff += Math.PI * 2;
                        while (rotationDiff > Math.PI) rotationDiff -= Math.PI * 2;

                        const turnResponse = TURN_SPEED * (this.isMother ? 1.05 : 1.0);
                        this.model.rotation.y += rotationDiff * Math.min(1, turnResponse * delta);

                        // Continue along the steering vector while the model turns; do not
                        // throttle her translation by the angle between old and new headings.
                        this.model.position.addScaledVector(moveDirection, this.currentWalkSpeed * delta);

                        this.model.position.x = Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, this.model.position.x));
                        this.model.position.z = Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, this.model.position.z));
                    }
                } else if (!this.groupPatternTarget) {
                    this.pickNewTarget();
                }
                }

                // Recast owns character separation when active. The old correction is only
                // used by the fallback movement path so the rendered model never desynchronizes
                // from its crowd agent.
                if (!followingIdia && !this.navAgent) for (const other of allGuards) {
                    if (other === this || !other.model || (other.state !== 'walking' && other.state !== 'resting')) continue;

                    const diff = new THREE.Vector3().subVectors(this.model.position, other.model.position);
                    diff.y = 0;
                    const dist = diff.length();
                    const minDist = this.radius + other.radius + 3.0;

                    if (dist < minDist) {
                        if (dist > 0.001) {
                            diff.divideScalar(dist);
                        } else {
                            diff.set(this.id < other.id ? -1 : 1, 0, 0);
                        }
                        this.model.position.addScaledVector(diff, (minDist - dist) * (this.isMother ? 0.4 : 0.55));
                        this.model.position.x = Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, this.model.position.x));
                        this.model.position.z = Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, this.model.position.z));
                    }
                }

                if (this.haloGroup) {
                    const isActive = (this.state === 'dropping' || this.state === 'walking');
                    const targetHaloScale = isActive ? 1.0 : 0.0;
                    
                    this.currentHaloScale += (targetHaloScale - this.currentHaloScale) * delta * 5.0;
                    
                    if (this.currentHaloScale > 0.01) {
                        this.haloGroup.visible = true;
                        this.haloGroup.scale.set(this.currentHaloScale, this.currentHaloScale, this.currentHaloScale);
                    } else {
                        this.haloGroup.visible = false;
                    }
                    
                    this.haloGroup.position.copy(this.model.position);
                    
                    const forwardDist = this.isMother ? 8.2 : 4.5;
                    const forwardOffset = new THREE.Vector3(0, 0, forwardDist).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.model.rotation.y);
                    this.haloGroup.position.add(forwardOffset);

                    this.haloGroup.position.y += this.isMother ? 31.0 : 17.0; 
                    this.haloGroup.position.y += Math.sin(clock.getElapsedTime() * 3 + this.id) * 0.3; 
                    this.haloGroup.rotation.y += delta * 2.0; 
                }

                if (this.excitementJumpDuration > 0 && this.state !== 'dropping' && this.state !== 'waiting') {
                    this.excitementJumpElapsed += delta;
                    const jumpProgress = Math.min(1, this.excitementJumpElapsed / this.excitementJumpDuration);
                    this.excitementJumpOffset = Math.sin(Math.PI * jumpProgress) * this.excitementJumpHeight;
                    if (jumpProgress >= 1) {
                        this.excitementJumpElapsed = 0;
                        this.excitementJumpDuration = 0;
                        this.excitementJumpHeight = 0;
                        this.excitementJumpOffset = 0;
                    }
                }
                if (followingIdia) this.excitementSpinDuration = 0;
                if (this.excitementSpinDuration > 0 && this.state !== 'dropping' && this.state !== 'waiting') {
                    this.excitementSpinElapsed += delta;
                    const spinProgress = Math.min(1, this.excitementSpinElapsed / this.excitementSpinDuration);
                    this.model.rotation.y = this.excitementSpinStartRotation +
                        Math.PI * 2 * this.excitementSpinTurns * smoothCupidSpinProgress(spinProgress);
                    if (spinProgress >= 1) {
                        // Keep the completed orientation; walking resumes with its normal smooth turn.
                        this.excitementSpinElapsed = 0;
                        this.excitementSpinDuration = 0;
                        this.excitementSpinTurns = 0;
                    }
                }
                if (this.model && this.state !== 'dropping' && this.state !== 'waiting') {
                    this.model.position.y = this.groundY + this.excitementJumpOffset;
                }

                this.updateSpeechBubblePosition();
                if (this.nameTag?.classList.contains('visible')) this.updateNameTagPosition();
            }

            updateSpeechBubblePosition() {
                if (this.speechBubble && (this.speechBubble.classList.contains('visible') || symbolReactions.has(this))) {
                    this.model.updateWorldMatrix(true, false);
                    const vector = new THREE.Vector3();
                    vector.setFromMatrixPosition(this.model.matrixWorld);
                    vector.y += (this.isMother ? 22.0 : 12.0); 
                    
                    vector.project(camera);
                    
                    const x = (vector.x * .5 + .5) * window.innerWidth;
                    const y = (-(vector.y * .5) + .5) * window.innerHeight;
                    
                    this.speechBubble.style.left = `${x}px`;
                    this.speechBubble.style.top = `${y}px`;
                    symbolReactions.position(this, x, y);
                }
            }

            updateNameTagPosition() {
                this.model.updateWorldMatrix(true, false);
                const namePosition = new THREE.Vector3().setFromMatrixPosition(this.model.matrixWorld);
                namePosition.y += this.isMother ? (portalScale > 0 ? 32 : 22) : 12;
                namePosition.project(camera);

                const nameX = (namePosition.x * 0.5 + 0.5) * window.innerWidth;
                const nameY = (0.5 - namePosition.y * 0.5) * window.innerHeight;
                this.nameTag.style.left = `${nameX}px`;
                this.nameTag.style.top = `${nameY}px`;
            }
        }

        function isAffirmativeCartLine(text) {
            const phrase = String(text || '').trim();
            if (!phrase) return false;

            const sentences = phrase.match(/[^.!?]+[.!?]?/g) || [phrase];
            return sentences.some((sentence) => {
                const part = sentence.trim();
                if (!part || part.includes('?')) return false;
                if (/^(?:no|nah|never|don['’]t|do not|shouldn['’]t|should not)\b/i.test(part)) return false;

                const beginsWithCartAction = /^(?:(?:okay+|good|yes|right|fine|see|exactly|obviously|then|oh+)[,!\s]+)*(?:(?:let['’]s|we can|we should|(?:i|we)(?:['’](?:m|re|ll)|\s+will))\s+)?(?:send(?:ing)?|add(?:ing)?|sav(?:e|ing))\b/i.test(part);
                return beginsWithCartAction ||
                    /^cart[.!…]*$/i.test(part) ||
                    /\bwhen i (?:send|add|save) (?:it|this|that)\b/i.test(part);
            });
        }

        function isCartCommitment(lines, index) {
            const current = String(lines[index]?.text || '').trim();
            if (isAffirmativeCartLine(current)) return true;

            const previous = String(lines[index - 1]?.text || '').trim();
            const asksToAdd = /\b(?:should|shall|can|could|worth)\b.*\b(?:add(?:ing)?|send(?:ing)?|sav(?:e|ing)|cart|wishlist)\b.*\?$/i.test(previous);
            const clearApproval = /^(?:yes|yeah|yep|mhm|absolutely|obviously|of course|sure|do it|go ahead|why not|exactly)[.!…]*$/i.test(current);
            return asksToAdd && clearApproval;
        }

        const DIALOGUE_GAP_MIN_MS = 4000;
        const DIALOGUE_GAP_MAX_MS = 5000;
        const DIALOGUE_END_HOLD_MS = 950;
        const DIALOGUE_EFFECT_LEAD_MS = 900;

        function smoothCupidSpinProgress(progress) {
            const t = Math.max(0, Math.min(1, progress));
            // Zero angular velocity and acceleration at both ends of the spin.
            return t * t * t * (10 + t * (-15 + 6 * t));
        }

        function dialogueTurnGapMs(bronzesExhausted = false) {
            return DIALOGUE_GAP_MIN_MS + Math.random() * (DIALOGUE_GAP_MAX_MS - DIALOGUE_GAP_MIN_MS);
        }

        function dialogueExchangeGapSeconds(bronzesExhausted = false) {
            return 8 + Math.random() * 4;
        }

        function dialogueLineDuration(text) {
            const value = String(text || '').trim();
            const words = value ? value.split(/\s+/).length : 0;
            const hasData = /\$\d|Benin|[“”"]/.test(value);
            const readingTime = 1500 + words * 250 + (hasData ? 450 : 0);
            return Math.max(3000, Math.min(5000, readingTime));
        }

        function isBeninBronzeAboveNativeThreshold(exchange) {
            if (exchange?.category !== 'benin') return false;
            const item = exchange.item || {};
            const title = String(item.title || '')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase();
            if (!title.includes('benin') || !/\b(?:bronzes?|bronz[oi]|bronces?)\b/.test(title)) return false;

            const isAuction = (item.buyingOptions || []).some(
                (option) => String(option).toUpperCase() === 'AUCTION'
            );
            const bid = Number(item.currentBidPriceValue);
            const useCurrentBid = isAuction && Number.isFinite(bid) && bid > 0;
            const amount = useCurrentBid ? bid : Number(item.priceValue);
            return Number.isFinite(amount) && amount >= 1000;
        }

        let galleryMarketplace = null;
        let galleryListings = null;
        let galleryPhotoKey = null;

        function isIdiaFind(item) {
            return /\bidia\b/i.test(item.title ?? '');
        }

        function recordSessionFind(gallery, item) {
            if (gallery == null || !item?.id) return;
            const finds = sessionFindsByGallery.get(gallery) ?? [];
            if (finds.some(find => find.id === item.id)) return;
            sessionFindsByGallery.set(gallery, [item, ...finds]);
            if (viewingIdiaGallery === gallery) updateCupidFindGallery(gallery);
        }

        const emptySessionFinds = [];
        const CUBE_CAPTION_MAX_CHARACTERS = 25;

        function updateCupidFindGallery(marketplace, cupidName) {
            const isPlayerGallery = marketplace === idiaPlayerGallery;
            const isIdiaGallery = marketplace === idiaGallery;
            const listings = sessionFindsByGallery.get(marketplace) ?? emptySessionFinds;
            const sameGallery = marketplace === galleryMarketplace;
            if (sameGallery && listings === galleryListings) return;
            const gallery = document.getElementById('cupid-id-gallery');
            const status = document.getElementById('cupid-id-gallery-status');
            const count = document.getElementById('cupid-id-gallery-count');
            if (!gallery || !status || !count) return;
            galleryMarketplace = marketplace;
            galleryListings = listings;

            const title = document.getElementById('cupid-id-photos-title');
            if (title) {
                const emptyTitle = isIdiaGallery || isPlayerGallery
                    ? "Yet to identify Iyoba Idia's in this session"
                    : 'Yet to identify Benin Bronzes during your session';
                setIdiaLabel(title, !listings.length ? emptyTitle
                    : isPlayerGallery ? 'Idia(B)’s Recent Finds'
                    : isIdiaGallery ? 'My recently identified Idias' : `${cupidName}’s finds during your session`);
            }

            count.textContent = listings.length.toLocaleString('en-US');
            const seen = new Set();
            const recentPhotos = [];
            for (const item of listings) {
                if (!/^https:\/\//i.test(item.imageUrl ?? '') || seen.has(item.imageUrl)) continue;
                seen.add(item.imageUrl);
                recentPhotos.push(item);
                if (recentPhotos.length === 4) break;
            }
            status.hidden = !listings.length || recentPhotos.length > 0;
            status.textContent = 'No listing photos available.';
            gallery.classList.toggle('idia-gallery', isIdiaGallery);
            const photoKey = JSON.stringify(recentPhotos.map(({ id, title, imageUrl }) => [id, title, imageUrl]));
            if (sameGallery && galleryPhotoKey === photoKey) return;
            galleryPhotoKey = photoKey;
            const expanded = new Set(sameGallery
                ? Array.from(gallery.querySelectorAll('button[aria-expanded="true"]'), button => button.dataset.listingId)
                : []);
            const focused = sameGallery && gallery.contains(document.activeElement)
                ? document.activeElement.dataset.listingId : null;
            const photos = document.createDocumentFragment();
            let nextFocus;
            recentPhotos.forEach((item, index) => {
                const listingId = String(item.id);
                const listingTitle = item.title?.trim() || 'Benin Bronze listing';
                const words = listingTitle.split(/\s+/);
                const characters = Array.from(words.slice(0, 6).join(' ').toUpperCase());
                const truncateCaption = words.length > 6 || characters.length > CUBE_CAPTION_MAX_CHARACTERS;
                const preview = characters.slice(0, CUBE_CAPTION_MAX_CHARACTERS - 1).join('');
                const endsMidWord = characters.length > CUBE_CAPTION_MAX_CHARACTERS - 1 &&
                    characters[CUBE_CAPTION_MAX_CHARACTERS - 1] !== ' ';
                const captionPreview = endsMidWord ? preview.replace(/ \S*$/, '') : preview;
                const caption = document.createElement('span');
                const captionLabel = truncateCaption ? `${(captionPreview || preview).trimEnd()}…` : characters.join('');
                caption.id = `cupid-gallery-caption-${index}`;
                caption.className = 'cupid-gallery-caption';
                for (let side = 0; side < 4; side++) {
                    const face = document.createElement('span');
                    const captionText = document.createElement('span');
                    face.className = 'cupid-gallery-caption-face';
                    captionText.textContent = captionLabel;
                    if (side !== 0) face.setAttribute('aria-hidden', 'true');
                    face.append(captionText);
                    caption.append(face);
                }
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'cupid-gallery-trigger';
                button.dataset.listingId = listingId;
                button.setAttribute('aria-label', listingTitle);
                button.setAttribute('aria-controls', caption.id);
                let captionExpanded = expanded.has(listingId);
                const updateCaption = () => {
                    caption.setAttribute('aria-hidden', String(!captionExpanded));
                    button.setAttribute('aria-expanded', String(captionExpanded));
                };
                updateCaption();
                button.addEventListener('click', () => {
                    captionExpanded = !captionExpanded;
                    updateCaption();
                });
                if (listingId === focused) nextFocus = button;
                const image = document.createElement('img');
                image.className = 'bronze-listing-thumbnail';
                image.src = item.imageUrl;
                image.alt = '';
                image.loading = 'lazy';
                image.decoding = 'async';
                const tile = document.createElement('li');
                const cube = document.createElement('span');
                cube.className = 'cupid-gallery-cube';
                cube.append(image);
                for (let face = 1; face < 6; face++) {
                    const copy = image.cloneNode();
                    copy.alt = '';
                    copy.setAttribute('aria-hidden', 'true');
                    cube.append(copy);
                }
                cube.append(caption);
                button.append(cube);
                tile.append(button);
                photos.append(tile);
            });
            gallery.replaceChildren(photos);
            if (focused) (nextFocus ?? gallery.closest('#cupid-id-overlay'))?.focus({ preventScroll: true });
        }

        function updateCupidIdCard(guardIndex) {
            const guard = guardsById[guardIndex];
            const overlay = document.getElementById('cupid-id-overlay');
            if (!guard || !overlay) return;
            const rawFindCount = latestRecommendationFeed?.lifetimeFindsByCupid?.[CUPID_STEP_IDS[guardIndex]];
            const recommendationCount = typeof rawFindCount === 'number' && Number.isFinite(rawFindCount)
                ? rawFindCount
                : null;
            document.getElementById('cupid-id-name').textContent = guard.guardName;
            const headshot = document.getElementById('cupid-id-headshot');
            if (headshot) {
                const headshotSource = CUPID_HEADSHOTS[guardIndex] || CUPID_HEADSHOTS[0];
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
            const goalRegion = guard.brandInfo?.goal || 'Worldwide';
            const regionLabel = ['UK', 'US'].includes(goalRegion) ? `the ${goalRegion}` : goalRegion;
            const goalLabel = goalRegion === 'Worldwide'
                ? 'Benin Bronzes Worldwide'
                : `Benin Bronzes in ${regionLabel}`;
            document.getElementById('cupid-id-goal').textContent = goalLabel;
            updateCupidFindGallery(guard.brandInfo?.symbol, guard.guardName);
            document.getElementById('cupid-id-recommendations').textContent = recommendationCount == null ? '—' : String(recommendationCount);
            const cupidId = CUPID_STEP_IDS[guardIndex];
            const pendingSteps = cupidId
                ? Math.max(0, cupidStepDeviceCounts[cupidId] - persistedCupidDeviceCounts[cupidId])
                : 0;
            document.getElementById('cupid-id-steps').textContent = cupidId
                ? String(Math.floor(persistedCupidStepTotals[cupidId] + pendingSteps))
                : '0';
            const venusRating = latestRecommendationFeed?.venusApprovalRatings?.[CUPID_STEP_IDS[guardIndex]];
            const ratingsElement = document.getElementById('cupid-id-star-ratings');
            if (ratingsElement) {
                const hasRating = Boolean(venusRating?.decided);
                const starCount = hasRating
                    ? Math.max(0, Math.min(5, Math.round(venusRating.rate / 20)))
                    : 0;
                ratingsElement.classList.toggle('has-rating', hasRating);
                ratingsElement.classList.toggle('zero-rating', hasRating && starCount === 0 && venusRating.rejected > 0);
                ratingsElement.textContent = '★'.repeat(starCount) + '☆'.repeat(5 - starCount);
                ratingsElement.setAttribute(
                    'aria-label',
                    hasRating
                        ? `${starCount} out of 5 stars; ${venusRating.approved} approved and ${venusRating.rejected} rejected${venusRating.provisional ? ', provisional' : ''}`
                        : 'No Venus rating yet'
                );
                ratingsElement.title = hasRating
                    ? `${venusRating.rate}% approval · ${venusRating.approved} approved, ${venusRating.rejected} rejected`
                    : 'No Venus rating yet';
            }

        }

        function openCupidIdCard(guardIndex, photosOnly = false, rosterPortrait = false) {
            const guard = guardsById[guardIndex];
            guardsById[activeCupidCardGuardId]?.nameTag?.classList.remove('gallery-selected');
            viewingIdiaGallery = false;
            activeCupidCardGuardId = guardIndex;
            if (rosterPortrait && !guard.model?.visible) {
                const headshot = CUPID_HEADSHOTS[guardIndex] || CUPID_HEADSHOTS[0];
                sceneRoot.style.setProperty('--cupid-portrait-image', `url("${headshot}")`);
            } else {
                sceneRoot.style.removeProperty('--cupid-portrait-image');
            }
            focusOnGuard(guard, rosterPortrait);
            if (photosOnly && guard.nameTag) {
                applyDimensionalShadow(guard.nameTag);
                guard.updateNameTagPosition();
                guard.nameTag.classList.add('gallery-selected');
            }
            syncScenePause();
            updateCupidIdCard(guardIndex);
            showCupidIdOverlay(photosOnly, guard.guardName, rosterPortrait);
            void refreshBeninArchive();
        }

        function openIdiaGallery(gallery) {
            updateCupidFindGallery(gallery);
            if (activeCupidCardGuardId !== null || idiaIdCamera) closeCupidIdCard();
            viewingIdiaGallery = gallery;
            showCupidIdOverlay(true, gallery === idiaPlayerGallery ? 'Idia(B)' : idiaSequence.displayName);
            if (gallery === idiaGallery) void refreshBeninArchive();
        }

        function updateIdiaIdCard() {
            const category = latestRecommendationFeed?.categories?.find(category => category.code === 'benin');
            const listings = category?.galleryItems ?? category?.dialogueItems;
            document.getElementById('idia-id-find-count').textContent = listings
                ? new Set(listings.filter(isIdiaFind).map(item => item.id)).size.toLocaleString('en-US')
                : '—';
        }

        function openIdiaIdCard() {
            const model = idiaPlayer.presenting ? null : idiaSequence.visibleModel;
            if (!model) return;
            closeCupidIdCard();
            viewingIdiaGallery = idiaGallery;
            idiaIdCamera = { position: camera.position.clone(), target: controls.target.clone() };
            const bounds = new THREE.Box3().setFromObject(model);
            const height = bounds.max.y - bounds.min.y;
            const target = bounds.getCenter(new THREE.Vector3());
            target.y = bounds.min.y + height * 0.72;
            const portraitTarget = model.worldToLocal(target);
            focusOnGuard({ model, focusTarget: portraitTarget, portraitTarget, focusDistance: Math.max(controls.minDistance, height * 1.5) }, true);
            sceneRoot.style.removeProperty('--cupid-portrait-image');
            setIdiaLabel(document.getElementById('cupid-id-name'), idiaSequence.displayName);
            updateIdiaIdCard();
            syncScenePause();
            showCupidIdOverlay(false, 'Idia', true);
            void refreshBeninArchive();
        }

        function showCupidIdOverlay(photosOnly, characterName, rosterPortrait = false) {
            const overlay = document.getElementById('cupid-id-overlay');
            const card = document.getElementById('cupid-id-card');
            const photos = overlay?.querySelector('.cupid-id-photos');
            const galleryInfo = document.getElementById('cupid-gallery-info');
            if (galleryInfo) galleryInfo.hidden = !photosOnly || Boolean(viewingIdiaGallery);
            if (card) {
                card.hidden = photosOnly;
                card.toggleAttribute('data-idia', Boolean(idiaIdCamera));
                document.getElementById('idia-id-stats').hidden = !idiaIdCamera;
            }
            if (photos) photos.hidden = !photosOnly;
            sceneRoot.classList.toggle('cupid-gallery-focused', photosOnly);
            sceneRoot.classList.toggle('cupid-roster-portrait', rosterPortrait);
            if (photosOnly) {
                overlay?.removeAttribute('aria-labelledby');
                overlay?.setAttribute('aria-label', `${characterName} listing photos`);
            } else {
                overlay?.removeAttribute('aria-label');
                overlay?.setAttribute('aria-labelledby', 'cupid-id-name');
            }
            overlay?.classList.add('visible');
            overlay?.setAttribute('aria-hidden', 'false');
            overlay?.removeAttribute('inert');
            (photosOnly ? overlay : card)?.focus({ preventScroll: true });
        }

        document.getElementById('cupid-gallery-info')?.addEventListener('click', () => {
            if (activeCupidCardGuardId !== null && !viewingIdiaGallery) {
                openCupidIdCard(activeCupidCardGuardId, false, true);
            }
        });

        window.addEventListener('venus-open-cupid-id', (event) => {
            const guardIndex = CUPID_STEP_IDS.indexOf(event.detail?.cupidId);
            if (guardsById[guardIndex]) openCupidIdCard(guardIndex);
        });

        function closeCupidIdCard() {
            const overlay = document.getElementById('cupid-id-overlay');
            overlay?.classList.remove('visible');
            overlay?.setAttribute('aria-hidden', 'true');
            overlay?.setAttribute('inert', '');
            sceneRoot.classList.remove('cupid-gallery-focused', 'cupid-roster-portrait');
            guardsById[activeCupidCardGuardId]?.nameTag?.classList.remove('gallery-selected');
            viewingIdiaGallery = false;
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
            if (event.key !== 'Escape' || (activeCupidCardGuardId === null && !viewingIdiaGallery)) return;
            event.preventDefault();
            event.stopPropagation();
            closeCupidIdCard();
        });
        setInterval(() => {
            if (activeCupidCardGuardId != null) updateCupidIdCard(activeCupidCardGuardId);
        }, 500);

        void refreshCupidStepCounts();
        window.setInterval(() => void syncCupidStepCounts(), 15_000);
        window.setInterval(() => void refreshCupidStepCounts(), 30_000);
        window.addEventListener('pagehide', flushCupidStepCounts);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) void syncCupidStepCounts();
        });

        let excitedJumpSequenceId = 0;
        let excitedJumpSequenceActive = false;
        let omgRepeatingSequenceId = -1;

        function beginOmgRepeats() {
            const sequenceId = excitedJumpSequenceId;
            if (!excitedJumpSequenceActive || omgRepeatingSequenceId === sequenceId) return;
            omgRepeatingSequenceId = sequenceId;
            const repeat = () => {
                if (sequenceId !== excitedJumpSequenceId || !excitedJumpSequenceActive ||
                    idiaSequence.active || isInfoModalOpen() || isLaughterEffectsTakeoverActive()) return;
                renderDialogueStarburst('OMG', 620, false, true, false, true);
                sceneTimeout(repeat, 700);
            };
            sceneTimeout(repeat, 700);
        }

        function triggerExcitedModeForRecommendation(score, recommendationLineWasSpoken, label = null) {
            const numericScore = Number(score);
            if (!recommendationLineWasSpoken || !Number.isFinite(numericScore) || numericScore <= 60 || excitedJumpSequenceActive || isInfoModalOpen() || idiaSequence.active || isLaughterEffectsTakeoverActive()) return;
            const orangeGuards = guards
                .filter((guard) => guard && guard !== idiaEscortCupid && !guard.isMother && guard.id > 0 && guard.hasLanded && guard.model?.visible)
                .sort((a, b) => a.id - b.id);
            if (!orangeGuards.length) return;

            excitedJumpSequenceActive = true;
            const sequenceId = ++excitedJumpSequenceId;
            if (Math.random() < 0.35) {
                const spinner = orangeGuards[Math.floor(Math.random() * orangeGuards.length)];
                const spinDuration = 2 + Math.random() * 2;
                sceneTimeout(() => {
                    if (sequenceId !== excitedJumpSequenceId) return;
                    if (!spinner.triggerExcitedSpin(spinDuration)) excitedJumpSequenceActive = false;
                }, 0);
                sceneTimeout(() => {
                    if (sequenceId === excitedJumpSequenceId) excitedJumpSequenceActive = false;
                }, spinDuration * 1000 + 120);
                return;
            }

            const jumpingPair = orangeGuards.slice(0, 2);
            const jumpCount = 3 + Math.floor(Math.random() * 5);
            const jumpSpacingMs = 850;
            for (let jumpIndex = 0; jumpIndex < jumpCount; jumpIndex += 1) {
                sceneTimeout(() => {
                    if (sequenceId !== excitedJumpSequenceId) return;
                    jumpingPair[jumpIndex % jumpingPair.length]?.triggerExcitedJump(label !== 'OMG');
                }, jumpIndex * jumpSpacingMs);
            }
            sceneTimeout(() => {
                if (sequenceId === excitedJumpSequenceId) excitedJumpSequenceActive = false;
            }, (jumpCount - 1) * jumpSpacingMs + 900);
        }

        function isHermesRoyalTreasureListing(item) {
            const title = String(item?.title || '')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, ' ')
                .trim();
            return title.includes('hermes tresor royal du benin') ||
                title.includes('hermes royal treasure of benin');
        }


        const symbolReactions = createSymbolReactions({
            schedule: sceneTimeout,
            canReact: guard => guard !== idiaEscortCupid,
            onShow: () => { if (!isMuted && !isPaused) playSpeechBubbleSound(); },
            allowed: () => !museumGrwm.blocksDialogue && !idiaSequence.active &&
                cupidNamesHaveAppeared && !cupidNameSequenceActive && !isLaughterEffectsTakeoverActive() &&
                !isInfoModalOpen() && !document.getElementById('cupid-id-overlay')?.classList.contains('visible'),
        });
        const proximityGrowls = createProximityGrowls({
            allowed: () => cupidNamesHaveAppeared && !cupidNameSequenceActive &&
                !idiaSequence.active && !museumGrwm.blocksDialogue && !dialogueActive &&
                !isInfoModalOpen() && !isLaughterEffectsTakeoverActive(),
            react: () => showComicText('Grrrrrrrrr!'),
        });

        function listingNumber(id) {
            const number = String(id ?? '')
                .replace(/^(UK|US|DE|WORLDWIDE|UNKNOWN):/i, '')
                .replace(/^v\d+\|(\d+)\|\d+$/i, '$1');
            return /^\d+$/.test(number) ? number : '';
        }

        function tickListingReadout() {
            if (!listingReadoutValue || !lastReadListingId) return;
            if (reducedListingMotion.matches) {
                if (displayedListingId !== lastReadListingId) {
                    displayedListingId = lastReadListingId;
                    listingReadoutValue.textContent = displayedListingId.padStart(12, '0');
                }
                return;
            }
            if (sceneTime < nextListingTickAt) return;
            nextListingTickAt = sceneTime + 0.2;
            if (listingTickFeed !== latestRecommendationFeed) {
                listingTickFeed = latestRecommendationFeed;
                listingTickIds = [...new Set((listingTickFeed?.categories ?? [])
                    .flatMap(category => (category.dialogueItems ?? []).slice(0, 24))
                    .map(item => listingNumber(item.id)).filter(Boolean))];
                listingTickIndex = 0;
            }
            if (!listingTickIds.length) return;
            const id = listingTickIds[listingTickIndex];
            listingTickIndex = (listingTickIndex + 1) % listingTickIds.length;
            if (id !== displayedListingId) {
                displayedListingId = id;
                listingReadoutValue.textContent = id.padStart(12, '0');
            }
        }

        function recordListingRead(exchange) {
            const listingId = listingNumber(exchange.item?.id);
            if (!listingReadoutValue || !listingId) return;
            const previousId = displayedListingId;
            lastReadListingId = listingId;
            displayedListingId = listingId;
            nextListingTickAt = sceneTime + 1.5;
            if (confirmedListingValue) confirmedListingValue.textContent = listingId;
            const paddedId = listingId.padStart(12, '0');
            if (!previousId || previousId.padStart(12, '0') === paddedId || reducedListingMotion.matches) {
                listingReadoutValue.textContent = paddedId;
                return;
            }

            const outgoing = document.createElement('span');
            outgoing.textContent = previousId.padStart(12, '0');
            outgoing.setAttribute('aria-hidden', 'true');
            const incoming = document.createElement('span');
            incoming.textContent = paddedId;
            listingReadoutValue.replaceChildren(outgoing, incoming);
            const options = { duration: 500, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
            outgoing.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }], options)
                .addEventListener('finish', () => outgoing.remove(), { once: true });
            incoming.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], options);
        }

        function updateEpisodeTimecode() {
            if (!episodeTimecode || sceneEntry?.getAttribute('aria-hidden') === 'true') return;
            if (episodeStartedAt === null) {
                episodeStartedAt = sceneTime;
                episodeStats.hidden = false;
            }

            const elapsedSeconds = Math.floor(sceneTime - episodeStartedAt);
            if (elapsedSeconds === displayedEpisodeSeconds) return;
            displayedEpisodeSeconds = elapsedSeconds;
            const hours = Math.floor(elapsedSeconds / 3600);
            const minutes = Math.floor(elapsedSeconds / 60) % 60;
            const seconds = elapsedSeconds % 60;
            episodeTimecode.textContent = [hours, minutes, seconds].map(value => String(value).padStart(2, '0')).join(':');
        }

        async function updateDialogue() {
            const generation = sceneGeneration;
            const selectionRun = dialogueRunId;
            const guardsReady =
                guards.length === numGuards &&
                guards.every((guard) => guard?.hasLanded && guard?.speechBubble);

            if (museumGrwm.blocksDialogue || idiaSequence.active || !cupidNamesHaveAppeared || !tickerShown || !guardsReady || cupidNameSequenceActive || isLaughterEffectsTakeoverActive() || infoModal?.classList.contains('visible') || document.getElementById('cupid-id-overlay')?.classList.contains('visible') || dialogueActive || dialogueSelectionInFlight ||
                sceneTime < Math.max(nextDialogueAt, idiaCrossingDialogueResumeAt) || !latestRecommendationFeed || document.hidden) return;

            const searchingGuards = guards.filter(guard => guard.model?.visible && guard.state !== 'leaving-for-rest' && guard !== idiaEscortCupid);
            if (!searchingGuards.length) return;

            const availability = selectDialogue(latestRecommendationFeed, { statusOnly: true });
            if (availability?.beninListingsExhausted) {
                if (!beninExhaustionNarrated) {
                    showSceneNarration('Distracted…', 'The CUPIDs have exhausted today’s Benin Bronze e-commerce listings. They are now focused on shopping for unrequested items.', 16000, 'pink');
                    beninExhaustionNarrated = true;
                }
            } else if (availability && !availability.beninListingsExhausted) {
                beninExhaustionNarrated = false;
            }
            const exchange = adaptDialogueToCast(selectDialogue(latestRecommendationFeed), searchingGuards.map(guard => guard.id));
            if (exchange?.exhausted) {
                nextDialogueAt = Infinity;
                return;
            }
            if (!exchange) {
                // No new listing event: CUPID stays quiet until the archive refreshes again.
                nextDialogueAt = Infinity;
                return;
            }

            const itemId = String(exchange.item?.id || '');
            if (itemId && !exchange.isRecommendation) {
                dialogueSelectionInFlight = true;
                try {
                    const claim = await markDialogueListingHeard(itemId);
                    if (generation !== sceneGeneration || selectionRun !== dialogueRunId || idiaSequence.active) return;
                    const sharedSeen = latestRecommendationFeed.sharedSeenItemIds || [];
                    if (!sharedSeen.includes(itemId)) sharedSeen.push(itemId);
                    latestRecommendationFeed.sharedSeenItemIds = sharedSeen;
                    if (claim?.claimed === false) {
                        // Another visitor claimed it first; skip it and select again.
                        nextDialogueAt = sceneTime + 0.15;
                        return;
                    }
                } catch (error) {
                    // Keep the scene running if the shared-history service is briefly unavailable.
                    console.error('Could not claim the dialogue listing in shared history.', error);
                } finally {
                    if (generation === sceneGeneration && selectionRun === dialogueRunId) dialogueSelectionInFlight = false;
                }
            }
            if (generation !== sceneGeneration || selectionRun !== dialogueRunId || idiaSequence.active) return;

            dialogueActive = true;
            nextDialogueAt = Infinity;
            if (exchange.category === 'lvmh' && exchange.assignedCupid === 0) {
                guardsById[0]?.triggerLVPattern(20);
            }
            const currentDialogueRun = ++dialogueRunId;
            if (exchange.category === 'benin') {
                recordSessionFind(guardsById[exchange.assignedCupid]?.brandInfo?.symbol, exchange.item);
            }
            recordListingRead(exchange);
            let savedThisExchange = false;
            let pendingCartSaves = 0;
            let elapsedMs = 0;
            const isHermesRoyalTreasure = isHermesRoyalTreasureListing(exchange.item);
            const isTrackedBrandListing = ['lvmh', 'gucci', 'hermes'].includes(exchange.category);
            const isDesignerExchange = exchange.kind === 'brandWatch';
            const itemPrice = formatCartStarburstPrice(exchange.item);
            const recommendationScore = Number(exchange.recommendationScore);
            const autoAddRecommendation = Boolean(exchange.isRecommendation);
            if (isBeninBronzeAboveNativeThreshold(exchange)) {
                showDialogueStarburst('OMG', 2300, true, false);
            }
            if ((isHermesRoyalTreasure || isTrackedBrandListing) && !isDesignerExchange) {
                showDialogueStarburst('DISTRACTED', 2700, true, false);
            }

            let recommendationLineWasSpoken = false;
            const distractedBurstDurationMs = 2700;
            const starburstQueueAdvanceMs = 320;
            exchange.lines.forEach(({ speaker, text }, index) => {
                if (isDesignerExchange && index === 1) {
                    // Give the designer thought bubble a full beat first. Only
                    // then show DISTRACTED and spin, before the price exchange.
                    sceneTimeout(() => {
                        if (currentDialogueRun === dialogueRunId) {
                            showDialogueStarburst('DISTRACTED', distractedBurstDurationMs, true, false);
                            if (exchange.distractionReason === 'low-price-bronze-streak') {
                                showSceneNarration('CUPIDs Are Distracted', '404 Benin Bronzes @ Venus’ Desire', 10000);
                            } else if (exchange.category === 'lvmh' && exchange.assignedCupid === 0) {
                                showSceneNarration('MOTHERSHIP DISTRACTED…', 'LV FIT TEST');
                            } else if (exchange.category === 'gucci' && exchange.assignedCupid === 1) {
                                showSceneNarration('CUPID-II DISTRACTED…', 'GUCCI FIT TEST');
                            }
                            const distractedCupid = guardsById[exchange.assignedCupid];
                            if (Math.random() < 0.35) {
                                const jumpers = guards.filter(guard => guard !== idiaEscortCupid && !guard.isMother && guard.hasLanded && guard.model?.visible);
                                const jumper = distractedCupid && !distractedCupid.isMother
                                    ? distractedCupid : jumpers[Math.floor(Math.random() * jumpers.length)];
                                jumper?.triggerExcitedJump(false);
                            } else distractedCupid?.triggerExcitedSpin(3, false);
                        }
                    }, elapsedMs);
                    elapsedMs += distractedBurstDurationMs + starburstQueueAdvanceMs;
                }
                const lineDuration = isDesignerExchange && exchange.lines[index].designerDiscovery
                    ? Math.max(dialogueLineDuration(text), 3800)
                    : dialogueLineDuration(text);
                const hasVintageStarburst = Boolean(exchange.lines[index].asksVintageDate && exchange.vintageYear);
                const hasLineStarburst = hasVintageStarburst || /\bvenus\b/i.test(text);
                const bubbleLeadMs = hasLineStarburst ? DIALOGUE_EFFECT_LEAD_MS : 0;
                const startsAt = elapsedMs;

                sceneTimeout(() => {
                    if (currentDialogueRun !== dialogueRunId || guardsById[speaker] === idiaEscortCupid) return;
                    symbolReactions.clear();
                    const lineData = exchange.lines[index];
                    if (lineData.detailAnswer === 'price' && lineData.priceStarburstText) {
                        showDialogueStarburst(
                            lineData.priceStarburstText,
                            Math.max(lineDuration, 2600),
                            true,
                            false,
                            true
                        );
                        guards.forEach((guard) => {
                            if (guard === idiaEscortCupid) return;
                            guard.speechBubble.classList.remove('visible', 'dialogue-line');
                        });
                        document.querySelectorAll('.roster-item.speaking-listing').forEach((item) => {
                            item.classList.remove('speaking-listing');
                        });
                        document.querySelectorAll('.roster-item')[speaker]?.classList.add('speaking-listing');
                        return;
                    }

                    if (lineData.asksVintageDate && exchange.vintageYear) {
                        showDialogueStarburst(exchange.vintageYear, Math.max(lineDuration, 2600));
                    }

                    const isYearStarburstAnswer =
                        exchange.lines[index].asksVintageDate === true && Boolean(exchange.vintageYear);
                    if (isYearStarburstAnswer) {
                        guards.forEach((guard) => {
                            if (guard === idiaEscortCupid) return;
                            guard.speechBubble.classList.remove('visible', 'dialogue-line');
                        });
                        document.querySelectorAll('.roster-item.speaking-listing').forEach((item) => {
                            item.classList.remove('speaking-listing');
                        });
                        document.querySelectorAll('.roster-item')[speaker]?.classList.add('speaking-listing');
                        return;
                    }

                    const isRecommendationLine = exchange.lines[index].isRecommendationLine === true;
                    const cartIntent =
                        (autoAddRecommendation && isRecommendationLine) ||
                        isCartCommitment(exchange.lines, index);
                    const speakLine = (spokenText, recommendationConfirmed = false) => {
                        if (generation !== sceneGeneration || currentDialogueRun !== dialogueRunId || guardsById[speaker] === idiaEscortCupid) return;
                        guards.forEach(guard => {
                            if (guard === idiaEscortCupid) return;
                            guard.speechBubble.classList.remove('visible');
                            guard.speechBubble.classList.remove('dialogue-line');
                        });
                        document.querySelectorAll('.roster-item.speaking-listing').forEach((item) => {
                            item.classList.remove('speaking-listing');
                        });
                        document.querySelectorAll('.roster-item')[speaker]?.classList.add('speaking-listing');
                        guardsById[speaker]?.speak(
                            spokenText,
                            lineDuration,
                            true,
                            exchange.lines[index].thought === true,
                            bubbleLeadMs
                        );
                        const reactionMood = isDesignerExchange || exchange.beninListingsExhausted ? 'distracted'
                            : cartIntent ? 'love' : /\?|consider|wonder/i.test(spokenText) ? 'curious'
                            : /love|beautiful|want|gorgeous/i.test(spokenText) ? 'love' : 'excited';
                        const reactionValid = () => generation === sceneGeneration && currentDialogueRun === dialogueRunId;
                        const reactionDelay = lineDuration + bubbleLeadMs;
                        const sellerReaction = index === 0 &&
                            symbolReactions.reactToSeller(guardsById[speaker], exchange.item, reactionDelay, reactionValid);
                        const secondCupidReply = !sellerReaction && spokenText.includes('?') && exchange.lines[index].thought !== true &&
                            symbolReactions.replyToQuestion(guards, guardsById[speaker], reactionMood, reactionDelay, reactionValid);
                        if (!sellerReaction && !secondCupidReply) symbolReactions.afterSpoken(guardsById[speaker], reactionMood, reactionDelay,
                            reactionValid, reactionMood !== 'distracted' && Number(exchange.recommendationScore) > 80);
                        if (recommendationConfirmed && guardsById[speaker]) {
                            recommendationLineWasSpoken = true;
                        }

                        const speaksForOwnIndex = speaker === exchange.assignedCupid;
                        if (guardsById[speaker] && speaksForOwnIndex) {
                            const fartCount = 2 + Math.floor(Math.random() * 2);
                            const fartSpacing = 1100;
                            for (let burst = 0; burst < fartCount; burst++) {
                                sceneTimeout(() => {
                                    if (currentDialogueRun === dialogueRunId) {
                                        guardsById[speaker]?.triggerFart();
                                    }
                                }, burst * fartSpacing + bubbleLeadMs + 200);
                            }
                        }
                    };

                    if (cartIntent && !savedThisExchange) {
                        savedThisExchange = true;
                        if (!exchange.item?.id || !itemPrice) return;

                        pendingCartSaves += 1;
                        const assignedCupidIndex = Number.isInteger(exchange.assignedCupid) ? exchange.assignedCupid : speaker;
                        const assignedCupidName = `CUPID-${ROMAN_NUMERALS[assignedCupidIndex] || (assignedCupidIndex + 1)}`;
                        addToVenusCart(
                            exchange.item,
                            assignedCupidName,
                            exchange.recommendationScore,
                            { deferEvent: true }
                        )
                            .then((addedItem) => {
                                if (generation !== sceneGeneration || currentDialogueRun !== dialogueRunId) return;
                                if (addedItem) {
                                    const itemTitle = shortNarrationListingTitle(addedItem.title || exchange.item?.title);
                                    showSceneNarration('LOVE AT FIRST SIGHT…', `${assignedCupidName} ADDS ${itemTitle} TO THE WISHLIST.`);
                                    speakLine(text, isRecommendationLine);
                                    sceneTimeout(() => {
                                        if (generation !== sceneGeneration || currentDialogueRun !== dialogueRunId || idiaSequence.active) return;
                                        announceVenusCartItemAdded(addedItem);
                                        queueCartLaughter();
                                        pendingCartSaves = Math.max(0, pendingCartSaves - 1);
                                    }, lineDuration + bubbleLeadMs + 150);
                                    return;
                                }

                                speakLine('Already saved for Venus.');
                                sceneTimeout(() => {
                                    pendingCartSaves = Math.max(0, pendingCartSaves - 1);
                                }, lineDuration + bubbleLeadMs + 100);
                            })
                            .catch((error) => {
                                if (generation !== sceneGeneration || currentDialogueRun !== dialogueRunId) return;
                                console.error('Could not save this listing to Venus’s cart.', error);
                                window.dispatchEvent(new CustomEvent('venus-cart-save-error'));
                                speakLine('Could not add this one.');
                                sceneTimeout(() => {
                                    pendingCartSaves = Math.max(0, pendingCartSaves - 1);
                                }, lineDuration + bubbleLeadMs + 100);
                            });
                        return;
                    }

                    speakLine(text);
                }, startsAt);

                elapsedMs += lineDuration + dialogueTurnGapMs(exchange.beninListingsExhausted) + bubbleLeadMs;
            });

            const finishDialogue = () => {
                if (currentDialogueRun !== dialogueRunId) return;
                if (pendingCartSaves > 0) {
                    sceneTimeout(finishDialogue, 250);
                    return;
                }
                guards.forEach(guard => {
                    if (guard === idiaEscortCupid) return;
                    guard.speechBubble.classList.remove('visible');
                    guard.speechBubble.classList.remove('dialogue-line');
                });
                document.querySelectorAll('.roster-item.speaking-listing').forEach((item) => {
                    item.classList.remove('speaking-listing');
                });
                dialogueActive = false;
                dialogueSequenceHasCompleted = true;
                triggerExcitedModeForRecommendation(
                    isHermesRoyalTreasure
                        ? Math.max(Number(exchange.recommendationScore) || 0, 61)
                        : exchange.recommendationScore,
                    recommendationLineWasSpoken || isHermesRoyalTreasure
                );
                museumGrwm.dialogueFinished();
                // Keep the comic active between archive refreshes. The selector rotates
                // through unseen snapshot items, so this does not repeat a listing early.
                nextDialogueAt = sceneTime + dialogueExchangeGapSeconds(exchange.beninListingsExhausted);
                sceneTimeout(() => {
                    if (generation === sceneGeneration && currentDialogueRun === dialogueRunId && !dialogueActive && !museumGrwm.blocksDialogue && !exchange.beninListingsExhausted) symbolReactions.idle(guards);
                }, 500);
            };
            sceneTimeout(finishDialogue, elapsedMs + DIALOGUE_END_HOLD_MS);
        }

        async function refreshBeninArchive() {
            const generation = sceneGeneration;
            const viewingGallery = activeCupidCardGuardId !== null || viewingIdiaGallery;
            if (document.hidden || (isPaused && !viewingGallery) || beninArchiveRefreshInFlight) return;
            beninArchiveRefreshInFlight = true;
            try {
                const feed = await loadRecommendationFeed();
                if (!isPaused && generation === sceneGeneration && !museumGrwm.blocksDialogue && !idiaSequence.active) updateHighValueListingNarration(feed);
                latestRecommendationFeed = feed;
                const availability = selectDialogue(feed, { statusOnly: true });
                if (availability && !availability.beninListingsExhausted) {
                    beninExhaustionNarrated = false;
                }
                const observation = feed.categories?.find(category => category.code === 'benin') ?? null;
                if (idiaIdCamera) updateIdiaIdCard();
                else if (viewingIdiaGallery) updateCupidFindGallery(viewingIdiaGallery);
                else if (activeCupidCardGuardId != null) updateCupidIdCard(activeCupidCardGuardId);
                const tickerNodes = document.querySelectorAll('.change-BENIN');
                const observedNodes = document.querySelectorAll('.observed-BENIN');
                if (!observation?.observedAt) {
                    tickerNodes.forEach((node) => { node.textContent = 'AWAITING ARCHIVE'; });
                    observedNodes.forEach((node) => { node.textContent = ''; });
                    return;
                }
                latestBeninObservation = observation;
                const observedTime = new Date(observation.observedAt).toLocaleString([], {
                    year: 'numeric', month: 'short', day: 'numeric',
                    hour: 'numeric', minute: '2-digit'
                });
                const label = observation.changes.length
                    ? `${observation.changes.length} CHANGES · Data as Of ·`
                    : 'Data as Of ·';
                tickerNodes.forEach((node) => { node.textContent = label; });
                observedNodes.forEach((node) => { node.textContent = observedTime; });
                const guard = guards[guards.length - 1];
                if (guard) {
                    guard.walkSpeed = guard.baseWalkSpeed * (1 + Math.min(observation.changes.length, 6) * 0.03);
                }
                if (tickerShown && !dialogueActive && nextDialogueAt === Infinity) {
                    nextDialogueAt = sceneTime + 0.8;
                }
            } catch (error) {
                console.warn('Keeping the last Benin observation:', error);
            } finally {
                beninArchiveRefreshInFlight = false;
            }
        }

        function resumeBeninArchivePolling() {
            if (beninArchivePollingTimer !== null || document.hidden) return;
            refreshBeninArchive();
            beninArchivePollingTimer = window.setInterval(refreshBeninArchive, 5 * 60 * 1000);
        }

        function pauseBeninArchivePolling() {
            if (beninArchivePollingTimer === null) return;
            window.clearInterval(beninArchivePollingTimer);
            beninArchivePollingTimer = null;
        }

        function startBeninArchivePolling() {
            document.addEventListener('visibilitychange', () => {
                if (document.hidden) pauseBeninArchivePolling();
                else resumeBeninArchivePolling();
            });
            resumeBeninArchivePolling();
        }

        const loader = new GLTFLoader();
        
        const dracoLoader = new DRACOLoader();
        dracoLoader.setDecoderPath('https://unpkg.com/three@0.158.0/examples/jsm/libs/draco/');
        loader.setDRACOLoader(dracoLoader);

        const restingMothershipUrl = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/mothershipwithrest.glb';
        const fallbackMothershipUrl = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/mothership.glb';
        const motherUrls = [
            restingMothershipUrl,
            'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/heeler.glb',
        ];
        const motherUrl = motherUrls[Math.floor(Math.random() * motherUrls.length)];
        const orangeCupidUrl = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/orangewithrest.glb';
        const wakaUrl = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/waka.glb';
        const CUPID_II_MODEL_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/gucciwithrest.glb';
        const modelProgress = [0, 0, 0];

        function updateLoadingUI() {
            const averageProgress = Math.min(100, Math.round(modelProgress.reduce((sum, progress) => sum + progress, 0) / modelProgress.length));
            if (loadingElement) {
                loadingElement.innerText = `${averageProgress}%`;
            }
        }

        function createMetalEnvMap(colors = ['#332200', '#ffcc55', '#664400', '#110a00']) {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');

            const gradient = ctx.createLinearGradient(0, 0, 0, 512);
            gradient.addColorStop(0, colors[0]);
            gradient.addColorStop(0.35, colors[1]);
            gradient.addColorStop(0.5, colors[2]);
            gradient.addColorStop(1, colors[3]);
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, 512, 512);

            const texture = new THREE.CanvasTexture(canvas);
            texture.mapping = THREE.EquirectangularReflectionMapping;
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
        }
        const bronzeEnvMap = createMetalEnvMap(['#21160f', '#ffe2b5', '#a56836', '#160e09']);
        const goldEnvMap = createMetalEnvMap();
        const silverEnvMap = createMetalEnvMap(['#020305', '#ffffff', '#11151b', '#eeeeff']);

        const loadModel = (url, index) => new Promise((resolve, reject) => {
            loader.load(
                url, 
                (gltf) => {
                    modelProgress[index] = 100;
                    updateLoadingUI();
                    resolve(gltf);
                }, 
                (xhr) => {
                    if (xhr.lengthComputable && xhr.total > 0) {
                        modelProgress[index] = (xhr.loaded / xhr.total) * 100;
                    } else {
                        modelProgress[index] = Math.min(99, modelProgress[index] + 10);
                    }
                    updateLoadingUI();
                }, 
                reject
            );
        });

        function applyRimGlow(material, colorHex) {
            material.onBeforeCompile = (shader) => {
                shader.uniforms.rimColor = { value: new THREE.Color(colorHex) };
                
                shader.vertexShader = shader.vertexShader.replace(
                    '#include <common>',
                    `#include <common>
                     varying vec3 vRimNormal;
                     varying vec3 vRimViewPosition;`
                );
                
                shader.vertexShader = shader.vertexShader.replace(
                    '#include <fog_vertex>',
                    `#include <fog_vertex>
                     vRimNormal = normalize(normalMatrix * normal);
                     vec4 rimWorldPosition = modelMatrix * vec4(position, 1.0);
                     vRimViewPosition = normalize(cameraPosition - rimWorldPosition.xyz);`
                );
                
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <common>',
                    `#include <common>
                     uniform vec3 rimColor;
                     varying vec3 vRimNormal;
                     varying vec3 vRimViewPosition;`
                );
                
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <dithering_fragment>',
                    `#include <dithering_fragment>
                     float rimDot = 1.0 - max(dot(vRimViewPosition, vRimNormal), 0.0);
                     float rimAmount = smoothstep(0.2, 1.0, rimDot);
                     rimAmount = pow(rimAmount, 2.0) * 1.2; 
                     gl_FragColor.rgb += rimColor * rimAmount;`
                );
            };
        }

        const goldMat = new THREE.MeshStandardMaterial({
            color: 0xffaa00,
            metalness: 1.0,
            roughness: 0.25,
            envMap: goldEnvMap,
            envMapIntensity: 1.2
        });
        goldMat.userData.isGolden = true;
        applyRimGlow(goldMat, 0xcc7700);

        const museumForegroundScene = new THREE.Scene();
        museumForegroundScene.environment = scene.environment;
        scene.traverse(node => {
            if (!node.isLight) return;
            const light = node.clone();
            light.castShadow = false;
            museumForegroundScene.add(light);
        });

        const museumWalkerPass = createMuseumWalkerPass({ THREE, loader, scene: museumForegroundScene, camera, narrate: showSceneNarration, tint: sharedWalkerTint, modelUrl: sharedWalkerUrl, goldMaterial: goldMat, getLeopardMap: () => idiaSequence.leopardMap, playHeelSound: playHighHeelSound });
        const daySkyTransition = createDaySkyTransition({
            element: document.getElementById('post-museum-day-sky'),
            moon: document.getElementById('scene-crescent'),
            onBegin: () => document.getElementById('walker-exit-background')?.classList.remove('visible'),
        });
        const idiaPhotoCamera = new THREE.PerspectiveCamera(37, 1, camera.near, camera.far);
        const idiaPhotoTarget = new THREE.Vector3();

        function renderIdiaCloseUp() {
            const subject = idiaPlayer.active ? idiaPlayer : idiaSequence;
            if (!subject.getPaparazziCloseUp(idiaPhotoTarget, idiaPhotoCamera.position)) return false;
            idiaPhotoCamera.aspect = camera.aspect;
            idiaPhotoCamera.layers.mask = camera.layers.mask;
            idiaPhotoCamera.lookAt(idiaPhotoTarget);
            idiaPhotoCamera.updateProjectionMatrix();
            const shadowAutoUpdate = renderer.shadowMap.autoUpdate;
            renderer.shadowMap.autoUpdate = false;
            try {
                renderer.render(scene, idiaPhotoCamera);
            } finally {
                renderer.shadowMap.autoUpdate = shadowAutoUpdate;
            }
            return true;
        }

        function renderEpisodeFrame(delta) {
            if (idiaDnaFocus) centerIdiaDnaSubject();
            const subject = idiaDnaOverlay.dataset.subject;
            const hiddenIdia = subject === 'Q' ? idiaPlayer.visibleModel
                : subject === 'B' || idiaPlayer.presenting ? idiaSequence.visibleModel : null;
            const hiddenModels = subject && sceneRoot.classList.contains('idia-scene-active')
                ? guards.flatMap(({ model, haloGroup }) => [model, haloGroup]).filter(model => model?.visible)
                : [];
            if (hiddenIdia) hiddenModels.push(hiddenIdia);
            hiddenModels.forEach(model => { model.visible = false; });
            try {
                renderEpisodeLayers();
                if (delta !== undefined && sceneEntry?.dataset.renderMode === 'full' && !idiaPlayer.presenting && !museumGrwm.active) {
                    updateCameraFeeds(performance.now(), delta);
                }
            } finally {
                hiddenModels.forEach(model => { model.visible = true; });
            }
        }

        function renderEpisodeLayers() {
            idiaShadowFollow.update(idiaSequence.getShadowCenter(idiaShadowCenter) ? idiaShadowCenter : null);
            const rosterPortrait = sceneRoot.classList.contains('cupid-roster-portrait');
            const galleryFocused = activeCupidCardGuardId !== null && sceneRoot.classList.contains('cupid-gallery-focused');
            const focused = rosterPortrait || sceneRoot.classList.contains('cupid-gallery-focused');
            const hiddenModels = focused
                ? guards.filter(guard => guard.id !== activeCupidCardGuardId && guard.model?.visible).map(guard => guard.model)
                : [];
            if (galleryFocused) {
                if (postNameWalker?.model.visible) hiddenModels.push(postNameWalker.model);
                for (const { mesh } of fartClouds) {
                    if (mesh.visible) hiddenModels.push(mesh);
                }
            }
            if (idiaIdCamera && idiaPlayer.visibleModel) hiddenModels.push(idiaPlayer.visibleModel);
            hiddenModels.forEach(model => { model.visible = false; });
            try {
                idiaPaparazziPhotos.captureCloseUps(renderIdiaCloseUp);
                if (rosterPortrait) {
                    const width = container.clientWidth;
                    const height = container.clientHeight;
                    // The oval's left anchor is its center after the CSS translation.
                    if (width && height && cupidIdPortrait) {
                        camera.setViewOffset(width, height, width / 2 - cupidIdPortrait.offsetLeft, 0, width, height);
                    }
                }
                renderer.render(scene, camera);
            } finally {
                if (rosterPortrait) camera.clearViewOffset();
                hiddenModels.forEach(model => { model.visible = true; });
            }
            idiaPaparazziPhotos.captureFrame();
            if (galleryFocused || !museumWalkerPass.active) return;
            const autoClear = renderer.autoClear;
            renderer.autoClear = false;
            try {
                renderer.clearDepth();
                renderer.render(museumForegroundScene, camera);
            } finally { renderer.autoClear = autoClear; }
        }

        function stopCupidDialogueForIdia() {
            dialogueRunId += 1;
            dialogueActive = false;
            dialogueSelectionInFlight = false;
            excitedJumpSequenceId += 1;
            excitedJumpSequenceActive = false;
            symbolReactions.clear();
            guards.forEach(guard => {
                guard.bubbleToken = (guard.bubbleToken || 0) + 1;
                guard.speechBubble?.classList.remove('visible', 'dialogue-line', 'thought-text-bubble');
            });
            document.querySelectorAll('.roster-item.speaking-listing').forEach(item => item.classList.remove('speaking-listing'));
            clearStarburstQueue();
            document.querySelectorAll('.price-star-callout').forEach(callout => callout.remove());
            stopSceneAudioNodes();
        }

        let idiaPaparazziCue = null;
        let playerPaparazziQueued = false;
        let idiaPaparazziSuppressedGeneration = null;
        let idiaJoinPending = false;
        let idiaJoinAnswered = false;
        let idiaJoinDismissed = false;

        function isIdiaPaparazziSuppressed() {
            return idiaPlayer.active || idiaPlayer.loading || idiaPaparazziSuppressedGeneration === sceneGeneration;
        }
        const idiaPaparazziCenter = new THREE.Vector3();

        function isIdiaCenteredForPaparazzi() {
            if (!idiaSequence.getShadowCenter(idiaPaparazziCenter)) return false;
            const { x, y, z } = idiaPaparazziCenter.project(camera);
            return Math.abs(x) <= 0.45 && Math.abs(y) <= 0.5 && Math.abs(z) < 1;
        }

        function updateIdiaJoinCue() {
            if (!idiaJoinPending) return;
            if (!idiaSequence.visibleModel) {
                idiaJoinPending = false;
                return;
            }
            camera.updateMatrixWorld();
            if (!isIdiaCenteredForPaparazzi()) return;

            idiaJoinPending = false;
            idiaJoinDialog.returnValue = '';
            idiaJoinDialog.showModal();
        }

        function queueIdiaPaparazzi(workout = false) {
            const afterDna = idiaDnaOverlay.ariaHidden === 'false';
            idiaPaparazziCue = { generation: sceneGeneration, startAt: null, workout, afterDna };
        }

        function interruptIdiaPaparazziForDna() {
            const pendingWorkout = idiaPaparazzi.interrupt();
            if (pendingWorkout !== null) queueIdiaPaparazzi(pendingWorkout);
            if (idiaPaparazziCue?.generation === sceneGeneration) {
                idiaPaparazziCue.afterDna = true;
                idiaPaparazziCue.startAt = null;
            }
            for (const source of activePaparazziClicks) source.stop();
            document.querySelectorAll('.price-star-callout[data-starburst-label="CLICK"]').forEach(callout => callout.remove());
        }

        function updateIdiaPaparazziCue() {
            if (!idiaPaparazziCue) return;
            if (idiaPaparazziCue.generation !== sceneGeneration || !idiaSequence.active || isIdiaPaparazziSuppressed()) {
                idiaPaparazziCue = null;
                return;
            }
            if (idiaJoinDialog?.open || idiaPlayer.presenting || idiaDnaOverlay.ariaHidden === 'false') {
                idiaPaparazziCue.startAt = null;
                return;
            }
            idiaPaparazziCue.startAt ??= sceneTime + (idiaPaparazziCue.afterDna ? 2 : 3);
            if (sceneTime >= idiaPaparazziCue.startAt && isIdiaCenteredForPaparazzi()) {
                const { workout, afterDna } = idiaPaparazziCue;
                idiaPaparazziCue = null;
                idiaPaparazzi.begin(workout, afterDna);
            }
        }

        function updatePlayerPaparazziCue() {
            if (!idiaPlayer.active || idiaPlayer.atHQ || idiaPlayer.presenting || idiaPlayer.hasWalked ||
                playerPaparazziQueued || idiaDnaOverlay.ariaHidden === 'false') return;
            playerPaparazziQueued = true;
            idiaPaparazzi.begin(false, false, 'B');
        }

        const idiaPaparazziPhotos = createPaparazziPhotos({
            canvas: renderer.domElement,
            prompt: document.getElementById('idia-photos-prompt'),
            download: document.getElementById('idia-photos-download'),
            status: document.getElementById('idia-photos-count'),
        });
        window.addEventListener('venus-scene-change', idiaPaparazziPhotos.clear);

        const idiaPaparazzi = createPaparazzi({
            schedule: sceneTimeout,
            overlay: document.getElementById('idia-paparazzi-flash'),
            narrate: showSceneNarration,
            burst: renderDialogueStarburst,
            playClick: playPaparazziClick,
            onShot: idiaPaparazziPhotos.queueShot,
            onComplete: idiaPaparazziPhotos.finish,
            allowed: (workout, afterDna, subject, hasShot) => {
                if (idiaDnaOverlay.ariaHidden === 'false' || idiaJoinDialog?.open || idiaPlayer.presenting || isInfoModalOpen() || isPaused) return false;
                if (subject === 'B') return idiaPlayer.active && !idiaPlayer.atHQ && (hasShot || !idiaPlayer.hasWalked);
                if (isIdiaPaparazziSuppressed() || !isIdiaCenteredForPaparazzi()) return false;
                if (afterDna) return idiaSequence.active;
                const phase = idiaSequence.phase;
                if (workout) return phase === 'pressing';
                return ['entering', 'paparazzi-pose', 'roaming'].includes(phase);
            },
        });

        let museumWithoutIdia = false;

        function setMuseumBackdrop(visible) {
            // Move the floor and grounded models together so their local heights stay aligned.
            rotatingWorld.position.y = visible ? -MUSEUM_FLOOR_DROP : 0;
            document.getElementById('walker-exit-background')?.classList.toggle('visible', visible);
        }

        function openIdiaMuseum(escortCupid = null) {
            secondView.close();
            if (idiaPlayer.active) {
                museumWithoutIdia = true;
                setMuseumBackdrop(true);
            } else {
                idiaSequence.begin({ escortCupid });
            }
        }

        const idiaSequence = createIdiaSequence({
            THREE, loader, world: rotatingWorld, camera, controls, guards,
            groundLevel: GROUND_LEVEL, narrate: showSceneNarration,
            goldMaterial: goldMat, silverEnvMap, bronzeEnvMap,
            onArrival: () => {
                setIdiaLabel(document.getElementById('idia-entrance-name'), idiaSequence.displayName);
                museumWalkerPass.preload();
                if (!idiaUsesBell) idiaSceneAudio.begin();
            },
            onGuardFlightStart: () => playMaskSuctionSound(),
            onEnter: () => {
                hideMuseumWaitNotice();
                if (!idiaJoinDismissed && sceneEntry?.dataset.renderMode === 'full' && episodeStartedAt !== null &&
                    !idiaPlayer.active && idiaJoinDialog && !idiaJoinDialog.open) {
                    idiaJoinPending = true;
                } else {
                    queueIdiaPaparazzi();
                }
            },
            onWorkout: () => {
                if (idiaPaparazziCue?.afterDna || isIdiaPaparazziSuppressed()) return;
                if (idiaDnaOverlay.ariaHidden === 'false') queueIdiaPaparazzi(true);
                else idiaPaparazzi.begin(true);
            },
            onExit: () => {
                if (!idiaPlayer.active) idiaPaparazziPhotos.clear();
            },
            playHeelSound: playIdiaFootstep,
            playPushUpSound: playIdiaPushUpSound,
            beginOutsidePass: () => museumWalkerPass.begin(),
            outsidePassActive: () => museumWalkerPass.blocksReturn || daySkyTransition.active,
            onFlightStart: label => {
                idiaSceneAudio.fadeOut();
                playMaskSuctionSound();
                sceneTimeout(() => {
                    renderDialogueStarburst(label, 3000, false);
                    playIdiaBoomSound();
                }, 1050);
            },
            onMuseumChange: (visible) => {
                secondView.close();
                setMuseumBackdrop(visible);
                if (!visible) idiaPaparazziPhotos.clear();
                if (visible) {
                    idiaUsesBell = Math.random() < 0.5;
                    if (idiaUsesBell) loadIdiaBellSound();
                    stopCupidDialogueForIdia();
                    loadPaparazziClick();
                    museumCameraLocked = true;
                    walkerExitCameraLocked = false;
                    controls.autoRotate = false;
                    controls.enablePan = idiaPlayer.active;
                    controls.enableRotate = false;
                    if (!idiaPlayer.active) {
                        controls.enableDamping = false;
                        controls.update();
                        transitionCameraToEyeLevel();
                        museumEyeLevelTransition = true;
                    }
                }
                else {
                    sceneTimeout(() => { museumCameraLocked = false; }, 1400);
                }
            },
            onGuardDeparture: (guard, saysGoodbye) => {
                if (saysGoodbye) guard.speak('g2g', 1800, true);
                if (guard.navAgent && navigationCrowd) {
                    navigationCrowd.removeAgent(guard.navAgent);
                    guard.navAgent = null;
                }
            },
            onGuardReturn: (guard) => {
                guard.pickNewTarget();
                registerGuardWithNavigation(guard);
                nextDialogueAt = sceneTime + 2;
            },
        });

        function revealGrwmMuseum(showImage = true) {
            const background = document.getElementById('walker-exit-background');
            if (showImage) {
                background?.classList.add('museum-returning', 'visible');
                sceneTimeout(() => background?.classList.remove('museum-returning'), 3000);
            }
            if (museumCameraLocked && !walkerExitCameraLocked) return;
            museumCameraLocked = true;
            walkerExitCameraLocked = false;
            controls.autoRotate = false;
            controls.enablePan = false;
            controls.enableRotate = false;
            controls.enableDamping = false;
            controls.update();
            transitionCameraToEyeLevel();
            museumEyeLevelTransition = true;
        }

        const museumReturn = createMuseumReturn({
            THREE, guards, camera, controls, world: rotatingWorld,
            onDetach: guard => {
                if (guard.navAgent && navigationCrowd) {
                    navigationCrowd.removeAgent(guard.navAgent);
                    guard.navAgent = null;
                }
            },
            onArrive: guard => {
                guard.handoffMotion = false;
                guard.state = 'walking';
                guard.motherTransitionDirection = null;
                guard.motherTransitionRemaining = 0;
                guard.sitIdleAction?.fadeOut(0.4);
                guard.walkAction?.reset().fadeIn(0.4).play();
                if (museumGrwm.phase === 're-entering') guard.triggerAnxiousHop();
                guard.pickNewTarget();
                registerGuardWithNavigation(guard);
            },
            onMuseumAppear: () => revealGrwmMuseum(),
        });

        function showGrwmTitleIcons() {
            const overlay = document.getElementById('museum-grwm-overlay');
            if (!overlay) return;
            const symbols = ['♡', '✧', '✦'];
            for (let index = 0; index < 9; index++) {
                sceneTimeout(() => {
                    if (!overlay.classList.contains('title-exiting')) return;
                    const icon = document.createElement('span');
                    icon.className = 'grwm-pop-icon';
                    icon.setAttribute('aria-hidden', 'true');
                    icon.textContent = symbols[Math.floor(Math.random() * symbols.length)];
                    icon.style.left = `${8 + Math.random() * 84}%`;
                    icon.style.top = `${10 + Math.random() * 78}%`;
                    icon.style.setProperty('--icon-turn', `${(Math.random() - 0.5) * 40}deg`);
                    overlay.appendChild(icon);
                    playBoingSound();
                    sceneTimeout(() => icon.remove(), 850);
                }, 100 + index * 260 + Math.random() * 100);
            }
        }

        const grwmTitleAudio = createGrwmTitleAudio({ audio: new Audio('/grwm.mp3'), getAudio: () => ({ muted: isMuted, volume: globalVolume * 0.65 }) });
        const idiaSceneAudio = createGrwmTitleAudio({ audio: new Audio('/grwm.mp3'), getAudio: () => ({ muted: isMuted, volume: globalVolume * 0.55 }) });
        const museumGrwm = createMuseumGrwm({
            pool: episodeConfig.grwmVideos || [],
            intro: episodeConfig.grwmIntroVideos,
            captions: episodeConfig.grwmCaptions || {},
            overlay: document.getElementById('museum-grwm-overlay'),
            video: document.getElementById('museum-grwm-video'),
            nextVideo: document.getElementById('museum-grwm-next-video'),
            sceneTimeout, narrate: showSceneNarration,
            onMuseumReady: () => revealGrwmMuseum(),
            onTitleStart: () => grwmTitleAudio.begin(),
            onTitleExit: () => {
                showGrwmTitleIcons();
                // The title exits over 3.2s: fade audio during its last 1.5s.
                sceneTimeout(() => grwmTitleAudio.fadeOut(), 1700);
            },
            onTitlePart: () => { if (!isMuted && !isPaused) playBoingSound(); },
            onEndWord: () => { if (!isMuted && !isPaused) playBoingSound(); },
            getAudio: () => ({ muted: isMuted, volume: globalVolume }),
            onHideCupids: () => {
                secondView.close();
                closeCupidIdCard();
                guards.forEach(guard => {
                    if (!guard.model.visible) return;
                    guard.handoffMotion = true;
                    guard.navAgent?.requestMoveVelocity({ x: 0, y: 0, z: 0 });
                    guard.navRequestedTarget = null;
                    guard.model.visible = false;
                    if (guard.haloGroup) guard.haloGroup.visible = false;
                    guard.speechBubble?.classList.remove('visible');
                    guard.idLabel?.classList.remove('visible');
                });
            },
            onAwaitingComplete: () => {
                nextDialogueAt = sceneTime + 18;
                sceneTimeout(() => symbolReactions.respondToVenus(guards), 2000);
                playVenusLateSound();
            },
            onReturnCupids: (ready) => {
                secondView.close();
                const canvas = document.getElementById('canvas-container');
                canvas?.classList.add('grwm-scene-return');
                sceneTimeout(() => canvas?.classList.remove('grwm-scene-return'), 3000);
                revealGrwmMuseum(false);
                museumReturn.begin(() => {
                    ready();
                }, { showMuseum: true });
            },
            onIdia: () => {
                symbolReactions.clear();
                walkerExitCameraLocked = false;
                openIdiaMuseum();
            },
        });
        actionNarration = createActionNarration({
            render: (title, body, duration, tone) => showSceneNarration(title, body, duration, tone, true),
            hide: () => {
                if (sceneNarrationTimeout) window.clearTimeout(sceneNarrationTimeout);
                sceneNarrationTimeout = null;
                const panel = document.getElementById('scene-narration-panel');
                panel?.classList.remove('visible', 'has-unread-message');
                panel?.setAttribute('aria-hidden', 'true');
            },
            allowed: key => sceneNarrationReady && !idiaSequence.active && !museumGrwm.active &&
                !cupidNameSequenceActive && !isInfoModalOpen() &&
                !document.getElementById('cupid-id-overlay')?.classList.contains('visible') &&
                !isPaused && !museumCameraLocked && !walkerExitCameraLocked &&
                (key === 'cart-laugh' || !isLaughterEffectsTakeoverActive()),
            schedule: (callback, duration) => window.setTimeout(callback, duration),
            cancel: timer => window.clearTimeout(timer),
        });

        const idiaPlayer = createIdiaPlayer({
            THREE, loader, world: rotatingWorld, camera, controls, groundLevel: GROUND_LEVEL, silverEnvMap,
            getLeopardMap: () => idiaSequence.leopardMap,
            allowed: () => sceneEntry?.dataset.renderMode === 'full' && episodeStartedAt !== null &&
                (idiaPlayer.active || (idiaSequence.active &&
                    idiaSequence.phase !== 'flying' && Boolean(idiaSequence.visibleModel))),
            canMove: () => !isPaused && !document.hidden && !isInfoModalOpen(),
            status: document.getElementById('idia-player-status'),
            instructionSlides: document.getElementById('idia-instruction-slides'),
            crossingFade: document.getElementById('idia-crossing-fade'),
            onArriveAtHQ: jumped => {
                if (jumped) idiaCupidTrail.length = 0;
                navigateEpisodeScene('wander', true);
                updateIdiaCupidTrail();
                void playAttentionSound();
            },
            onArriveAtMuseum: jumped => {
                if (jumped) idiaCupidTrail.length = 0;
                navigateEpisodeScene('idia', true);
                if (!jumped) void playAttentionSound();
            },
            onBoundaryContact: () => {
                idiaBoundaryNotice = { generation: sceneGeneration, until: performance.now() + 2500 };
                void playAttentionSound();
            },
        });

        idiaJoinDialog?.addEventListener('submit', event => {
            event.preventDefault();
            idiaJoinAnswered = true;
            idiaJoinDialog.close();
            if (event.submitter?.value === 'yes') {
                playerPaparazziQueued = false;
                idiaPaparazziSuppressedGeneration = sceneGeneration;
                idiaPaparazziCue = null;
                idiaPaparazzi.reset();
                cameraFocusTransition = null;
                museumEyeLevelTransition = false;
                void idiaPlayer.start();
                return;
            }
            queueIdiaPaparazzi();
        });
        idiaJoinDialog?.addEventListener('cancel', () => queueIdiaPaparazzi());
        window.addEventListener('venus-scene-change', () => {
            idiaJoinPending = false;
            idiaJoinAnswered = false;
            if (idiaJoinDialog?.open) idiaJoinDialog.close();
        });

        function updateIdiaWalkingInstructions() {
            const panel = document.getElementById('scene-narration-panel');
            if (!panel) return;
            const mode = idiaPlayer.loading ? 'loading' : idiaPlayer.active && !idiaPlayer.presenting ? 'walking' : '';
            if (!mode) {
                if (panel.dataset.idiaNarration) {
                    delete panel.dataset.idiaNarration;
                    panel.classList.remove('idia-walking-instructions');
                    actionNarration.reset();
                }
                return;
            }
            const heading = document.getElementById('scene-narration-kicker');
            const body = document.getElementById('scene-narration-body');
            const title = mode === 'loading' ? 'Loading Idia(B)' : 'Playing as Idia(B)';
            const description = mode === 'loading'
                ? `B: Biped...${idiaPlayer.loadPercent === null ? '' : ` ${idiaPlayer.loadPercent}%`}`
                : IDIA_WALKING_INSTRUCTIONS;
            setIdiaLabel(heading, title);
            if (body.textContent !== description) body.textContent = description;
            if (panel.dataset.idiaNarration === mode && panel.classList.contains('visible')) return;

            actionNarration.reset();
            panel.dataset.idiaNarration = mode;
            panel.classList.remove('exhausted-listings');
            panel.classList.add('idia-walking-instructions', 'visible');
            panel.setAttribute('aria-hidden', 'false');
        }

        const idiaCupidTrail = [];
        const IDIA_CUPID_LEAD_GAP = 21;
        let idiaEscortCupid = null;
        let idiaEscortIdleAt = 0;

        function updateIdiaCupidTrail() {
            const leader = (idiaPlayer.atHQ || idiaEscortCupid) ? idiaPlayer.visibleModel : null;
            if (!leader) {
                if (idiaEscortCupid) {
                    idiaEscortCupid.walkAction?.setEffectiveTimeScale(1);
                    idiaEscortCupid.pickNewTarget();
                    registerGuardWithNavigation(idiaEscortCupid);
                    idiaEscortCupid = null;
                    idiaCupidTrail.length = 0;
                }
                return null;
            }
            if (!idiaEscortCupid) {
                const orangeCupids = guards.filter(guard => !guard.isMother && guard.model?.visible && guard.state !== 'leaving-for-rest');
                idiaEscortCupid = orangeCupids[Math.floor(Math.random() * orangeCupids.length)] ?? null;
                if (!idiaEscortCupid) return null;
                idiaEscortCupid.bubbleToken = (idiaEscortCupid.bubbleToken || 0) + 1;
                idiaEscortCupid.speechBubble?.classList.remove('visible');
            }

            const { x, z } = leader.position;
            if (!idiaCupidTrail.length) {
                idiaCupidTrail.push({
                    x: x - Math.sin(leader.rotation.y) * IDIA_CUPID_LEAD_GAP,
                    z: z - Math.cos(leader.rotation.y) * IDIA_CUPID_LEAD_GAP,
                    distance: 0,
                }, { x, z, distance: IDIA_CUPID_LEAD_GAP });
                idiaEscortIdleAt = sceneTime + 1.5;
            }

            const last = idiaCupidTrail.at(-1);
            const traveled = Math.hypot(x - last.x, z - last.z);
            if (traveled >= 0.25) {
                idiaCupidTrail.push({ x, z, distance: last.distance + traveled });
                idiaEscortIdleAt = sceneTime + 1.5;
            } else if (!idiaPlayer.presenting && sceneTime >= idiaEscortIdleAt && idiaEscortCupid.triggerAnxiousHop()) {
                idiaEscortIdleAt = sceneTime + 1.6 + Math.random() * 2.5;
            }

            const distance = idiaCupidTrail.at(-1).distance - IDIA_CUPID_LEAD_GAP;
            while (idiaCupidTrail.length > 2 && idiaCupidTrail[1].distance <= distance) idiaCupidTrail.shift();

            if (idiaEscortCupid.navAgent) {
                navigationCrowd.removeAgent(idiaEscortCupid.navAgent);
                idiaEscortCupid.navAgent = null;
            }
            const [before, after] = idiaCupidTrail;
            const blend = (distance - before.distance) / (after.distance - before.distance);
            idiaEscortCupid.targetPosition.set(
                THREE.MathUtils.clamp(THREE.MathUtils.lerp(before.x, after.x, blend), -PLAYER_WALK_LIMIT, PLAYER_WALK_LIMIT),
                GROUND_LEVEL,
                THREE.MathUtils.clamp(THREE.MathUtils.lerp(before.z, after.z, blend), -PLAYER_WALK_LIMIT, PLAYER_WALK_LIMIT),
            );
            return leader;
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
            if (!idiaPlayer.atHQ || !idiaEscortCupid?.model.visible || idiaPlayer.presenting ||
                delta <= 0 || performanceRetiredCount >= 2 || sceneTime < nextPerformanceCheckAt) {
                hqFrameTime = hqFrameCount = slowHQSamples = 0;
                return;
            }

            const fourCupidsAtHQ = guards.length === 4 && guards.every(guard =>
                guard.model?.visible && guard.hasLanded && !guard.handoffMotion);
            if (!fourCupidsAtHQ) {
                // Below four CUPIDs, require sustained slowdown before reducing the cast again.
                hqFrameTime += Math.min(delta, 0.1);
                hqFrameCount += 1;
                if (hqFrameTime < 2) return;
                slowHQSamples = hqFrameTime / hqFrameCount > 1 / 30 ? slowHQSamples + 1 : 0;
                hqFrameTime = hqFrameCount = 0;
                if (slowHQSamples < 3) return;
            }
            if (dialogueActive || dialogueSelectionInFlight || isLaughterEffectsTakeoverActive()) return;

            const candidates = guards.filter(guard =>
                guard !== idiaEscortCupid && guard.model?.visible && guard.hasLanded && !guard.handoffMotion);
            const guard = candidates.find(guard => guard.isMother) ?? candidates[0];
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
            guard.state = 'leaving-for-rest';
            guard.handoffMotion = true;
            guard.model.position.y = guard.groundY;
            guard.model.rotation.y = Math.atan2(direction.x, direction.z);
            guard.sitIdleAction?.fadeOut(0.3);
            guard.walkAction?.reset().setEffectiveTimeScale(2).fadeIn(0.3).play();
            if (guard.haloGroup) guard.haloGroup.visible = false;
            guard.bubbleToken = (guard.bubbleToken || 0) + 1;
            guard.speechBubble?.classList.remove('visible');
            performanceDeparture = { guard, direction, startedAt: sceneTime };
            hqFrameTime = hqFrameCount = slowHQSamples = 0;
            cupidPerformanceNotice.textContent = `To improve performance, ${guard.guardName} is going to rest.`;
            cupidPerformanceNotice.hidden = false;
            performanceNoticeTimeout = window.setTimeout(() => {
                hidePerformanceNotice();
                playQueuedCartLaughter();
            }, 4000);
            stopSceneAudioNodes();
            ambientLaughAudio.pause();
            controlClickAudio.pause();
            window.dispatchEvent(new Event('venus-performance-notice-change'));
        }

        function stopCurrentEpisodeScene(keepPlayer = false) {
            stopIdiaConversation();
            if (!keepPlayer) {
                idiaPlayer.stop();
                idiaEscortCupid = null;
                idiaCupidTrail.length = 0;
            }
            museumWithoutIdia = false;
            rotatingWorld.position.y = 0;
            daySkyTransition.reset();
            grwmTitleAudio.reset();
            idiaSceneAudio.reset();
            actionNarration.reset();
            anxiousCupids = false; anxiousGrowlTimer = 0; anxiousBurstTimer = 0;
            guards.forEach(guard => { guard.anxiousSpeedBlend = 0; guard.anxiousPaceTimer = 0; guard.anxiousHopTimer = null; });
            idiaPaparazzi.reset();
            idiaPaparazziCue = null;
            proximityGrowls.reset();
            symbolReactions.clear();
            sceneGeneration += 1;
            sceneTimers = [];
            dialogueRunId += 1; dialogueActive = false; dialogueSelectionInFlight = false;
            excitedJumpSequenceId += 1; excitedJumpSequenceActive = false;
            museumGrwm.reset(); museumReturn.reset(); idiaSequence.reset(); museumWalkerPass.reset();
            clearIdiaRestThought();
            clearStarburstQueue();
            stopSceneAudioNodes();
            // Finish the prior takeovers immediately; their fading cleanup must not enter the new scene.
            queuedCartLaughs = completedKachingSounds = 0;
            cartLaughWasPlayingBeforePause = cartLaughWasPlayingBeforeInfo = false;
            cartLaughPlaybackGeneration = -1;
            cartLaughAudio.pause(); cartLaughAudio.currentTime = 0; cartLaughAudio.removeAttribute('src'); cartLaughAudio.load();
            finishCartLaughTakeover(true);
            document.querySelectorAll('#cart-laugh-wave').forEach(wave => wave.remove());
            ambientLaughAudio.pause();
            initialLaughingScheduled = false; initialLaughingPlayed = true;
            if (masterGainNode) masterGainNode.gain.value = globalVolume;
            if (soundtrackFadeFrame) cancelAnimationFrame(soundtrackFadeFrame);
            soundtrackFadeFrame = 0;
            soundtrackStoppedAfterWalkerLeaves = true;
            soundtrackDepartureFade = 0;
            document.getElementById('episode-soundtrack')?.pause();
            soundtrackWasPlayingBeforePause = false;
            videosPlayingBeforePause = [];
            document.querySelectorAll('video').forEach(video => { video.pause(); video.autoplay = false; video.removeAttribute('src'); video.load(); });
            closeCupidIdCard();
            portalState = 'closed';
            if (sceneNarrationTimeout) window.clearTimeout(sceneNarrationTimeout);
            sceneNarrationTimeout = null;
            const narrationPanel = document.getElementById('scene-narration-panel');
            if (narrationPanel) {
                delete narrationPanel.dataset.idiaNarration;
                narrationPanel.classList.remove('visible', 'has-unread-message', 'idia-walking-instructions');
            }
            document.getElementById('scene-narration-panel')?.setAttribute('aria-hidden', 'true');
            clearSceneReactionsForLaughter();
            if (masterGainNode) masterGainNode.gain.value = globalVolume;
            window.dispatchEvent(new CustomEvent('venus-scene-change', { detail: { generation: sceneGeneration } }));
            document.getElementById('canvas-container')?.classList.remove('grwm-scene-return');
            cameraFocusTransition = null;
            museumHandoffPending = false;
            walkerExitCameraLocked = museumCameraLocked = museumEyeLevelTransition = false;
            controls.enableDamping = defaultControlsDamping;
            if (postNameWalker) {
                postNameWalker.model.visible = false;
                postNameWalker.started = postNameWalker.leaving = false;
                postNameWalker.departed = true;
                postNameWalker.lastStepPhase = null;
                postNameWalker.mixer?.stopAllAction();
                postNameWalker.activeAction = null;
            }
            guards.forEach(guard => guard.mixer?.stopAllAction());
            postNameWalkerRequested = false;
            openingAnxietyDueAt = null;
            openingWalkerDueAt = null;
            document.getElementById('venus-walker-name')?.classList.remove('visible');
            floorRotationSpeed = 0;
            cupidNameSequenceActive = false;
            cupidNamesHaveAppeared = true;
            document.getElementById('walker-exit-background')?.classList.remove('visible');
            document.querySelectorAll('.grwm-pop-icon').forEach(icon => icon.remove());
            // Reset callbacks can schedule effects: discard them before opening the destination.
            sceneTimers = [];
            stopSceneAudioNodes();
        }

        function navigateEpisodeScene(destination, keepPlayer = false) {
            if (!['wander', 'grwm', 'idia'].includes(destination)) return;
            stopCurrentEpisodeScene(keepPlayer);
            idiaCrossingDialogueResumeAt = keepPlayer ? sceneTime + 3 : 0;
            idiaListingResumeAt = 0;
            const escortCupid = keepPlayer ? idiaEscortCupid : null;
            // Navigation skips the opening callback that normally enables narration.
            sceneNarrationReady = true;
            guards.forEach(guard => {
                guard.model.visible = true; guard.handoffMotion = false; guard.state = 'walking';
                guard.bubbleToken = (guard.bubbleToken || 0) + 1;
                guard.speechBubble?.classList.remove('visible', 'dialogue-line', 'thought-text-bubble', 'thought-image-bubble');
                guard.idLabel?.classList.remove('visible');
                guard.nameTag?.classList.remove('visible');
                guard.motherTransitionDirection = null;
                guard.motherWalkTimer = 18 + Math.random() * 72;
                guard.motherRestTimer = 0;
                guard.isLVActive = false; guard.lvTimer = 0;
                guard.lvBlendProgress = 0;
                if (guard.lvBlend) guard.lvBlend.value = 0;
                guard.model.traverse(node => {
                    if (guard.originalMaterials?.has(node.uuid)) node.material = guard.originalMaterials.get(node.uuid);
                });
                guard.excitementJumpElapsed = guard.excitementJumpDuration = guard.excitementJumpOffset = 0;
                guard.excitementSpinElapsed = guard.excitementSpinDuration = 0;
                guard.lastStepPhase = null;
                guard.sitIdleAction?.stop();
                guard.walkAction?.reset().setEffectiveTimeScale(1).play();
                if (guard !== escortCupid) {
                    guard.pickNewTarget();
                    registerGuardWithNavigation(guard);
                }
            });
            nextDialogueAt = sceneTime + 2;
            if (destination === 'grwm') museumGrwm.begin();
            else if (destination === 'idia') openIdiaMuseum(escortCupid);
            else showSceneNarration('At Venus HQ…', 'The CUPIDs wander.');
        }
        const sceneMap = document.getElementById('episode-scene-map');
        const sceneMapButtons = sceneMap.querySelectorAll('[data-episode-scene]');
        const museumOpeningNotice = document.getElementById('museum-opening-notice');
        // The map sits above the canvas and receives wheel input before OrbitControls.
        sceneMap.addEventListener('wheel', event => {
            event.preventDefault();
        }, { passive: false });
        let currentMapDestination = 'wander';
        const cupidMapTracker = document.getElementById('map-cupid-tracker');
        const idiaMapMarker = document.getElementById('map-idia-marker');
        const idiaPlayerMapMarker = document.getElementById('map-idia-player-marker');
        const walkingMapTracker = document.getElementById('map-walking-tracker');
        const cupidMapMarkers = new Map();
        let nextMapPositionUpdateAt = 0;

        function placeSceneMapMarker(marker, model, limit = BOUND_LIMIT) {
            if (!marker) return;
            marker.hidden = !model?.visible;
            if (marker.hidden) return;
            const mapPercent = coordinate => 50 + 45 * THREE.MathUtils.clamp(coordinate / limit, -1, 1);
            marker.style.left = `${mapPercent(model.position.x).toFixed(1)}%`;
            marker.style.top = `${mapPercent(model.position.z).toFixed(1)}%`;
        }

        function updateSceneMapPositions() {
            if (sceneTime < nextMapPositionUpdateAt) return;
            nextMapPositionUpdateAt = sceneTime + 0.08;
            guards.forEach(guard => {
                const isEscort = idiaPlayer.active && guard === idiaEscortCupid;
                const cupidTracker = isEscort ? walkingMapTracker : cupidMapTracker;
                const marker = cupidMapMarkers.get(guard.id);
                if (marker && marker.parentElement !== cupidTracker) cupidTracker.append(marker);
                placeSceneMapMarker(marker, guard.model, isEscort ? PLAYER_WALK_LIMIT : BOUND_LIMIT);
            });
            const npcModel = idiaSequence.active && !idiaPlayer.presenting ? idiaSequence.visibleModel : null;
            placeSceneMapMarker(idiaMapMarker, npcModel);
            const playerModel = idiaPlayer.visibleModel;
            placeSceneMapMarker(idiaPlayerMapMarker, playerModel, PLAYER_WALK_LIMIT);
            if (playerModel && idiaPlayerMapMarker) {
                idiaPlayerMapMarker.style.setProperty('--idia-map-heading', `${Math.PI - playerModel.rotation.y}rad`);
            }
            if (npcModel && idiaMapMarker) {
                idiaMapMarker.style.setProperty('--idia-map-heading', `${Math.PI - npcModel.rotation.y}rad`);
            }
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
        let museumWaitTimer;

        function museumWaitMessage(phase) {
            if (phase === 'loading') return 'Please Wait. The Museum is about to Open';
            if (['preparing', 'entering', 'paparazzi-pose'].includes(phase)) {
                return `${idiaSequence.displayName} is arriving. Please wait.`;
            }
            return '';
        }

        function hideMuseumWaitNotice() {
            clearTimeout(museumWaitTimer);
            museumOpeningNotice.hidden = true;
        }

        function showMuseumWaitNotice(message) {
            clearTimeout(museumWaitTimer);
            setIdiaLabel(museumOpeningNotice, message);
            museumOpeningNotice.hidden = false;
            if (idiaSequence.phase !== 'loading') {
                museumWaitTimer = setTimeout(hideMuseumWaitNotice, 3000);
            }
        }

        function updateSceneMap() {
            if (sceneMapButtons[0]?.disabled && episodeStartedAt !== null &&
                numGuards > 0 && guards.length === numGuards && guards.every(guard => guard.hasLanded)) {
                sceneMapButtons.forEach(button => { button.disabled = false; });
            }
            if (!museumOpeningNotice.hidden) {
                const message = museumWaitMessage(idiaSequence.phase);
                if (!message) hideMuseumWaitNotice();
                else if (museumOpeningNotice.textContent !== message) showMuseumWaitNotice(message);
            }
            const destination = museumWithoutIdia || (idiaSequence.active && idiaSequence.phase !== 'returning')
                ? 'idia'
                : museumGrwm.active ? 'grwm' : 'wander';
            if (destination === currentMapDestination) return;
            currentMapDestination = destination;
            sceneMapButtons.forEach(button => {
                if (button.dataset.episodeScene === destination) {
                    button.setAttribute('aria-current', 'location');
                } else {
                    button.removeAttribute('aria-current');
                }
            });
        }

        sceneMapButtons.forEach(button => {
            button.addEventListener('click', () => {
                closeRosterList();
                const destination = button.dataset.episodeScene;
                if (destination === 'venus-search') {
                    venusSearchTitle.textContent = venusSearchTitles[Math.floor(Math.random() * venusSearchTitles.length)];
                    venusSearchTip.firstElementChild.textContent = venusSearchTips[Math.floor(Math.random() * venusSearchTips.length)];
                    setVenusSearchPortraits();
                    showVenusSearchResult();
                    venusSearchDialog.showModal();
                    syncScenePause();
                    playVenusSearchClips();
                    void syncVenusSearchCount();
                    return;
                }
                const waitMessage = destination === 'idia' ? museumWaitMessage(idiaSequence.phase) : '';
                if (waitMessage) {
                    showMuseumWaitNotice(waitMessage);
                    return;
                }
                navigateEpisodeScene(destination);
                updateSceneMap();
            });
        });
        const venusSearchTitles = ['So, U think U know Venus?', 'Can U spot Venus?', 'Looking for Venus?'];
        const venusSearchTips = ['Pick her out', 'Take a guess'];
        const venusSearchResponses = [
            "That's what U think.",
            'Are U sure?',
            'Venus could be anyone.',
            'Keep searching.',
            'maybe...',
        ];
        let venusSearchPortraitsReady = false;
        let venusSearchResult = '';
        let venusSearchSelection = null;
        let pendingVenusSearchResponseId = null;
        let displayedVenusSearchCount = -1;

        async function syncVenusSearchCount() {
            const responseId = pendingVenusSearchResponseId;
            try {
                const response = await fetch('/api/venus-search-responses', responseId ? {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ responseId }),
                    keepalive: true,
                } : { cache: 'no-store' });
                const count = response.ok ? (await response.json())?.count : null;
                if (!Number.isSafeInteger(count) || count < 0) throw new Error('Response count unavailable');

                if (responseId === pendingVenusSearchResponseId) pendingVenusSearchResponseId = null;
                if (count <= displayedVenusSearchCount) return;
                displayedVenusSearchCount = count;
                venusSearchCount.textContent = `${count.toLocaleString('en-US')} ${count === 1 ? 'response' : 'responses'}`;
            } catch {
                if (displayedVenusSearchCount < 0) venusSearchCount.textContent = 'Response count unavailable';
                // A later open can retry the same response without counting it twice.
            }
        }

        function setVenusSearchPortraits() {
            if (venusSearchPortraitsReady) return;
            const portraits = Object.entries(episodeConfig.venusPortraitBank).map(([character, group]) => ({
                ...group[Math.floor(Math.random() * group.length)],
                character,
            }));
            const clips = [...new Set(episodeConfig.venusSearchVideos ?? [])];
            if (clips.length && Math.random() < 1 / 3) {
                const clip = clips[Math.floor(Math.random() * clips.length)];
                const cupidPortraits = portraits.filter(portrait => portrait.character !== 'idia');
                const portrait = cupidPortraits[Math.floor(Math.random() * cupidPortraits.length)];
                portrait.clip = clip;
            }
            for (let index = portraits.length - 1; index > 0; index--) {
                const swapIndex = Math.floor(Math.random() * (index + 1));
                [portraits[index], portraits[swapIndex]] = [portraits[swapIndex], portraits[index]];
            }
            venusSearchDialog.querySelectorAll('.venus-search-portrait').forEach((button, index) => {
                const { image, label, clip } = portraits[index];
                const fallbackLabel = `Choose ${label}, oval ${button.dataset.portraitIndex}`;
                button.style.setProperty('--venus-portrait-image', `url("${image}")`);
                button.setAttribute('aria-label', fallbackLabel);
                if (clip) {
                    const video = button.querySelector('video');
                    video.dataset.venusClip = clip;
                    video.addEventListener('error', () => {
                        video.hidden = true;
                        button.setAttribute('aria-label', fallbackLabel);
                    });
                }
            });
            venusSearchPortraitsReady = true;
        }

        function playVenusSearchClips() {
            venusSearchDialog.querySelectorAll('video[data-venus-clip]').forEach(video => {
                const clip = video.dataset.venusClip;
                if (video.getAttribute('src') !== clip) video.src = clip;
                void video.play().then(() => {
                    if (!venusSearchDialog.open) return;
                    video.hidden = false;
                    const button = video.closest('button');
                    button.setAttribute('aria-label', `Choose the video clip, oval ${button.dataset.portraitIndex}`);
                }).catch(() => {});
            });
        }

        function showVenusSearchResult() {
            venusSearchResponse.textContent = venusSearchResult;
            venusSearchTip.setAttribute('aria-hidden', String(venusSearchSelection !== null));
            venusSearchDialog.querySelectorAll('.venus-search-portrait').forEach(portrait => {
                portrait.setAttribute('aria-disabled', String(venusSearchSelection !== null));
                portrait.setAttribute('aria-pressed', String(portrait === venusSearchSelection));
            });
        }

        function createVenusSearchStars() {
            const columns = 6;
            const rows = 4;
            return Array.from({ length: columns * rows }, (_, index) => {
                const star = document.createElement('span');
                star.className = 'venus-search-star';
                star.textContent = '★';
                const jitter = () => 0.18 + Math.random() * 0.64;
                star.style.left = `${(index % columns + jitter()) / columns * 100}%`;
                star.style.top = `${(Math.floor(index / columns) + jitter()) / rows * 100}%`;
                star.style.setProperty('--venus-star-size', `${0.65 + Math.random() * 0.85}rem`);
                return star;
            });
        }

        function showVenusSearchStars() {
            const stars = createVenusSearchStars();
            let confettiEnd = 0;
            for (const star of stars) {
                const delay = Math.random() * 360;
                const duration = 1500 + Math.random() * 850;
                confettiEnd = Math.max(confettiEnd, delay + duration);
                star.style.setProperty('--venus-star-delay', `${delay}ms`);
                star.style.setProperty('--venus-star-duration', `${duration}ms`);
                star.style.setProperty('--venus-star-drift', `${(Math.random() - 0.5) * 18}vw`);
                star.style.setProperty('--venus-star-spin', `${(Math.random() < 0.5 ? -1 : 1) * (270 + Math.random() * 450)}deg`);
            }
            const backgroundStars = createVenusSearchStars();
            backgroundStars.forEach((star, index) => {
                const delay = confettiEnd - 950 + 800 * index / (backgroundStars.length - 1);
                star.style.setProperty('--venus-star-delay', `${delay}ms`);
            });
            venusSearchStarBackground.replaceChildren(...backgroundStars);
            venusSearchStars.replaceChildren(...stars);
        }

        venusSearchDialog?.addEventListener('click', event => {
            if (venusSearchSelection) return;
            const portrait = event.target.closest('.venus-search-portrait');
            if (!portrait) return;
            venusSearchSelection = portrait;
            const feedback = venusSearchResponses[Math.floor(Math.random() * venusSearchResponses.length)];
            venusSearchResult = `${portrait.dataset.portraitIndex}: ${feedback}`;
            showVenusSearchResult();
            venusSearchResponse.classList.add('blinking');
            setTimeout(() => {
                venusSearchResponse.classList.remove('blinking');
                venusSearchResponse.classList.add('fading-out');
                setTimeout(() => {
                    venusSearchResult = 'Head back to confirm';
                    venusSearchResponse.textContent = venusSearchResult;
                    venusSearchResponse.classList.remove('fading-out');
                    venusSearchResponse.classList.add('confirmation');
                }, 240);
            }, 6000);
            showVenusSearchStars();
            pendingVenusSearchResponseId = globalThis.crypto?.randomUUID?.() ?? null;
            if (pendingVenusSearchResponseId) void syncVenusSearchCount();
        });
        venusSearchDialog?.addEventListener('close', () => {
            venusSearchStars.replaceChildren();
            venusSearchStarBackground.replaceChildren();
            venusSearchDialog.querySelectorAll('video[data-venus-clip]').forEach(video => video.pause());
            syncScenePause();
        });
        venusSearchDialog?.addEventListener('keydown', event => {
            if (event.key === 'Escape') event.stopPropagation();
        });

        document.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || event.defaultPrevented || event.repeat ||
                !museumGrwm.active || idiaJoinDialog?.open || isInfoModalOpen()) return;
            event.preventDefault();
            event.stopPropagation();
            navigateEpisodeScene('wander');
            updateSceneMap();
        });

        const WALKER_MODEL_URL = sharedWalkerUrl;
        let postNameWalker = null;
        let postNameWalkerRequested = false;
        let postNameWalkerLoading = false;
        let postNameWalkerFailed = false;
        const walkerNameTag = document.getElementById('venus-walker-name');
        const walkerNamePosition = new THREE.Vector3();
        let walkerNameSource = null;
        let walkerNameShownAt = null;

        function updateWalkerNameTag() {
            if (!walkerNameTag) return;
            const openingWalkerVisible = postNameWalker?.started && postNameWalker.model.visible;
            const anchor = openingWalkerVisible
                ? postNameWalker.visualScaleGroup.localToWorld(walkerNamePosition.set(
                    0, postNameWalker.baseBoundsMinY + postNameWalker.baseHeight * 0.68, 0))
                : museumWalkerPass.getNameAnchor(walkerNamePosition);
            const source = openingWalkerVisible ? postNameWalker : anchor && museumWalkerPass.crossing;
            if (source !== walkerNameSource) {
                walkerNameSource = source;
                walkerNameShownAt = null;
            }
            if (!anchor) {
                walkerNameTag.classList.remove('visible');
                return;
            }

            const { x, y, z } = anchor.project(camera);
            const inView = Math.abs(x) < 0.9 && y > -0.9 && Math.abs(z) < 1;
            if (inView && walkerNameShownAt === null) {
                applyDimensionalShadow(walkerNameTag);
                walkerNameShownAt = sceneTime;
            }
            walkerNameTag.classList.toggle('visible', inView && sceneTime - walkerNameShownAt < 6);
            if (inView) {
                walkerNameTag.style.left = `${(x + 1) * 50}%`;
                walkerNameTag.style.top = `${(1 - Math.min(y, 0.84)) * 50}%`;
            }
        }

        const idiaNameTags = [
            { character: idiaSequence, element: document.getElementById('idia-entrance-name'), height: 20, shownAt: null },
            { character: idiaPlayer, element: document.getElementById('idia-player-entrance-name'), height: PLAYER_HEIGHT + 1, shownAt: null },
        ];
        const idiaNamePosition = new THREE.Vector3();

        function updateIdiaNameTags() {
            for (const tag of idiaNameTags) {
                const model = tag.character === idiaSequence && idiaPlayer.presenting ? null : tag.character.visibleModel;
                if (!model) {
                    tag.shownAt = null;
                    tag.element.classList.remove('visible');
                    continue;
                }
                if (tag.shownAt !== null && sceneTime - tag.shownAt >= 5.35) {
                    tag.element.classList.remove('visible');
                    continue;
                }

                idiaNamePosition.set(model.position.x, GROUND_LEVEL + tag.height, model.position.z);
                const { x, y, z } = rotatingWorld.localToWorld(idiaNamePosition).project(camera);
                const inView = Math.abs(x) < 0.9 && y > -0.9 && Math.abs(z) < 1;
                if (inView && tag.shownAt === null) {
                    tag.shownAt = sceneTime;
                    applyDimensionalShadow(tag.element);
                }
                tag.element.classList.toggle('visible', inView);
                if (inView) {
                    tag.element.style.left = `${(x + 1) * 50}%`;
                    tag.element.style.top = `${(1 - Math.min(y, 0.84)) * 50}%`;
                }
            }
        }

        const idiaAttentionBubble = document.getElementById('idia-attention-response');
        let idiaAttentionResponse = null;

        function randomIdiaAttentionResponse() {
            const repeat = (letter, max) => letter.repeat(1 + Math.floor(Math.random() * max));
            const exclaim = prefix => {
                const style = Math.floor(Math.random() * 3);
                const h = repeat('h', 6);
                return prefix + (style === 0 ? 'h' : h) + (style === 1 ? '' : repeat('!', 6));
            };
            const responses = [
                () => 'n' + repeat('o', 4),
                () => 'n' + repeat('o', 4) + 'pe',
                () => 'n' + repeat('a', 6) + 'h',
                () => exclaim('Aaa'),
                () => exclaim('Ug'),
            ];
            return responses[Math.floor(Math.random() * responses.length)]();
        }

        function showIdiaAttentionResponse() {
            if (!idiaAttentionBubble) return;
            idiaAttentionBubble.textContent = randomIdiaAttentionResponse();
            const from = Math.max(sceneTime, idiaCrossingDialogueResumeAt);
            idiaAttentionResponse = { generation: sceneGeneration, from, until: from + 2.2 };
            // Give the response's fade-out time to finish before restoring the listing bubble.
            idiaListingResumeAt = idiaAttentionResponse.until + 0.2;
            idiaListingBubble.hidden = true;
        }

        function updateIdiaAttentionResponse() {
            if (!idiaAttentionResponse) return;
            const model = idiaPlayer.visibleModel;
            if (!model || idiaAttentionResponse.generation !== sceneGeneration || sceneTime >= idiaAttentionResponse.until) {
                idiaAttentionResponse = null;
                idiaAttentionBubble.classList.remove('visible');
                return;
            }

            idiaAttentionBubble.classList.toggle('visible', sceneTime >= idiaAttentionResponse.from);
        }

        const idiaMapTips = document.getElementById('idia-map-tips');
        let idiaMapTipsShown = false;
        idiaMapTips.addEventListener('animationend', event => {
            if (event.target === idiaMapTips.lastElementChild) idiaMapTips.hidden = true;
        });

        const idiaListingBubble = document.getElementById('idia-player-listing');
        const idiaTailTarget = new THREE.Vector3();
        let nextIdiaTailUpdateAt = 0;
        let idiaListingResumeAt = 0;
        let idiaConversation = null;
        let idiaSearchOffset = 0;
        const idiaReadListingIds = new Set();

        function updateIdiaBubbleTail() {
            const bubble = idiaAttentionBubble?.classList.contains('visible') ? idiaAttentionBubble : idiaListingBubble;
            const model = idiaPlayer.visibleModel;
            if (!model || !bubble || bubble.hidden || !bubble.classList.contains('visible') || sceneTime < nextIdiaTailUpdateAt) return;
            nextIdiaTailUpdateAt = sceneTime + 0.08;
            camera.updateMatrixWorld();
            const { x, y, z } = model.localToWorld(idiaTailTarget.set(0, PLAYER_HEIGHT * 0.78, 0)).project(camera);
            if (z < -1 || z > 1) return;
            const viewport = renderer.domElement.getBoundingClientRect();
            const bounds = bubble.getBoundingClientRect();
            const targetX = viewport.left + (x + 1) * viewport.width / 2;
            const targetY = viewport.top + (1 - y) * viewport.height / 2;
            const anchorX = bounds.left + bounds.width * 0.25 + 40;
            const anchorY = bounds.bottom + 5;
            const angle = Math.atan2(Math.max(24, targetY - anchorY), targetX - anchorX) - Math.atan2(55, -38);
            bubble.style.setProperty('--idia-tail-angle', `${angle.toFixed(3)}rad`);
        }

        function loadIdiaListingPage(exchange) {
            if (idiaSearchOffset === null) {
                exchange.stage = 'complete';
                return;
            }

            exchange.stage = 'searching';
            const offset = idiaSearchOffset;
            const params = new URLSearchParams({
                q: 'Queen Idia', subject: 'idia', marketplace: 'WORLDWIDE', limit: '24', offset: String(offset),
            });
            void fetch(`/api/ebay/search?${params}`, { cache: 'no-store', signal: exchange.search.signal })
                .then(response => {
                    if (!response.ok) throw new Error(`eBay search returned ${response.status}`);
                    return response.json();
                })
                .then(({ items, pagination }) => {
                    if (idiaConversation !== exchange) return;
                    exchange.listings = [...new Map((items ?? []).filter(item =>
                        item.id && isIdiaFind(item) && !idiaReadListingIds.has(String(item.id)))
                        .map(item => [String(item.id), item])).values()];
                    const nextOffset = pagination?.nextOffset;
                    exchange.nextOffset = Number.isInteger(nextOffset) && nextOffset > offset ? nextOffset : null;
                    exchange.stage = 'next';
                })
                .catch(error => {
                    if (!exchange.search.signal.aborted) console.warn('Unable to search eBay with playable Idia:', error);
                    if (idiaConversation === exchange) exchange.stage = 'complete';
                });
        }

        function stopIdiaConversation() {
            if (!idiaConversation) return;
            const { escort, search, escortBubbleToken } = idiaConversation;
            search.abort();
            if (escortBubbleToken != null && escort.bubbleToken === escortBubbleToken) {
                escort.bubbleToken += 1;
                escort.speechBubble.classList.remove('visible');
            }
            idiaListingBubble.classList.remove('visible');
            idiaConversation = null;
        }

        function updateIdiaConversation(delta = 0) {
            const model = idiaPlayer.visibleModel;
            const escort = idiaEscortCupid?.model.visible ? idiaEscortCupid : null;
            if (idiaConversation && (!model || escort !== idiaConversation.escort)) stopIdiaConversation();
            if (!model || !escort?.hasLanded || idiaPlayer.presenting || isPaused || document.hidden ||
                isInfoModalOpen() || isLaughterEffectsTakeoverActive() || sceneTime < idiaCrossingDialogueResumeAt) return;

            const attentionInterruptsListing = sceneTime < idiaListingResumeAt;
            idiaListingBubble.hidden = attentionInterruptsListing;
            if (attentionInterruptsListing) {
                if (['title', 'reaction'].includes(idiaConversation?.stage)) idiaConversation.nextAt += delta;
                return;
            }
            if (!idiaConversation) {
                // Finish the current reading before reserving this CUPID for Idia.
                if (dialogueActive || dialogueSelectionInFlight || !latestRecommendationFeed || !idiaPlayer.hasWalked) return;
                const search = new AbortController();
                const exchange = { escort, search, listings: [], stage: 'searching', nextAt: sceneTime };
                idiaConversation = exchange;
                loadIdiaListingPage(exchange);
            }

            const exchange = idiaConversation;
            if (exchange.stage === 'title' && sceneTime >= exchange.nextAt) {
                idiaListingBubble.classList.remove('visible');
                exchange.stage = 'rating';
                exchange.nextAt = sceneTime + 2.5;
                void rateIdiaListing(exchange);
            }
            if (exchange.stage === 'filler' && sceneTime >= exchange.nextAt) {
                escort.speak(exchange.filler, 1600, true);
                exchange.escortBubbleToken = escort.bubbleToken;
                exchange.stage = 'reply';
                exchange.nextAt = sceneTime + 2.5;
            }
            if (exchange.stage === 'reply' && sceneTime >= exchange.nextAt) {
                escort.speak(exchange.reply, 3500, true);
                exchange.escortBubbleToken = escort.bubbleToken;
                exchange.stage = exchange.reaction ? 'reaction-wait' : 'next';
                exchange.nextAt = sceneTime + (exchange.reaction ? 5 : 6.5);
            }
            if (exchange.stage === 'reaction-wait' && sceneTime >= exchange.nextAt) {
                idiaListingBubble.textContent = exchange.reaction;
                playSpeechBubbleSound();
                exchange.stage = 'reaction';
                exchange.nextAt = sceneTime + 2.5;
            }
            if (exchange.stage === 'reaction' && sceneTime >= exchange.nextAt) {
                exchange.stage = 'next';
                exchange.nextAt = sceneTime + 3;
            }
            if (exchange.stage === 'next' && sceneTime >= exchange.nextAt) {
                exchange.listing = exchange.listings.shift();
                if (!exchange.listing) {
                    idiaSearchOffset = exchange.nextOffset;
                    loadIdiaListingPage(exchange);
                    return;
                }
                const listing = exchange.listing;
                idiaReadListingIds.add(String(listing.id));
                recordSessionFind(idiaPlayerGallery, listing);
                const words = listing.title.trim().split(/\s+/);
                idiaListingBubble.textContent = words.slice(0, 5).join(' ') + (words.length > 5 ? '…' : '');
                recordListingRead({ item: exchange.listing });
                playSpeechBubbleSound();
                exchange.stage = 'title';
                exchange.nextAt = sceneTime + 5.5;
            }

            idiaListingBubble.classList.toggle('visible', exchange.stage === 'title' || exchange.stage === 'reaction');
        }

        async function rateIdiaListing(exchange) {
            const category = latestRecommendationFeed?.categories?.find(category => category.code === 'benin');
            const scores = category?.idiaListingScores ?? {};
            const item = category?.dialogueItems?.filter(item =>
                item.id.replace(/^(UK|US|DE|WORLDWIDE|UNKNOWN):/i, '') === String(exchange.listing.id))
                .sort((a, b) => (scores[b.id] ?? -1) - (scores[a.id] ?? -1))[0];
            const score = item ? scores[item.id] : undefined;
            const stars = Number.isFinite(score) ? '★'.repeat(Math.round(score / 20)) : '';
            const rejectReplies = ['Not for the cart.', 'Did you see another?', 'Try again?'];
            let reply = rejectReplies[Math.floor(Math.random() * rejectReplies.length)];

            const usdPrice = item?.priceUsdEquivalent ?? (item?.priceCurrency === 'USD' ? item.priceValue : null);
            const qualifiesForCart = score >= 60 && Number(usdPrice) >= 1000;
            if (qualifiesForCart) {
                const owner = ({ UK: 'CUPID-I', US: 'CUPID-II', DE: 'CUPID-III' })[item.marketplace] ?? 'CUPID-IV';
                try {
                    const saved = await addToVenusCart(item, owner, score);
                    reply = saved ? (Math.random() < 0.5 ? 'Just added to cart.' : 'Great find. Added to cart.')
                        : 'Already in the cart.';
                } catch (error) {
                    console.warn('Unable to save Idia’s find:', error);
                    reply = 'Couldn’t add this one.';
                }
            }
            if (idiaConversation !== exchange) return;
            exchange.filler = Math.random() < 0.4 ? randomIdiaCupidFiller() : '';
            exchange.reply = stars ? `${stars} ${reply}` : reply;
            exchange.reaction = !qualifiesForCart && Math.random() < 0.3
                ? '?'.repeat(4 + Math.floor(Math.random() * 5)) : '';
            exchange.stage = exchange.filler ? 'filler' : 'reply';
        }

        function randomIdiaCupidFiller() {
            const repeat = (character, min, max) => character.repeat(min + Math.floor(Math.random() * (max - min + 1)));
            const fillers = [
                () => 'A' + repeat('a', 2, 5) + repeat('!', 3, 6),
                () => 'H' + repeat('m', 3, 7) + '!',
                () => 'U' + repeat('h', 4, 7) + repeat('!', 4, 7),
            ];
            return fillers[Math.floor(Math.random() * fillers.length)]();
        }

        const idiaRestBubble = document.getElementById('idia-rest-thought');
        const idiaRestPosition = new THREE.Vector3();
        let idiaRestSearch = null;
        let idiaRestListings = [];

        function clearIdiaRestThought() {
            idiaRestBubble.classList.remove('visible');
            idiaRestSearch?.abort();
            idiaRestSearch = null;
            idiaRestListings = [];
        }

        function updateIdiaRestThought() {
            const progress = idiaSequence.restProgress;
            const model = idiaPlayer.presenting ? null : idiaSequence.visibleModel;
            if (progress === null || !model) {
                clearIdiaRestThought();
                return;
            }
            if (!idiaRestSearch && !isPaused && !document.hidden) {
                const search = new AbortController();
                idiaRestSearch = search;
                const params = new URLSearchParams({ q: 'Queen Idia', marketplace: 'WORLDWIDE', limit: '24' });
                void fetch(`/api/ebay/search?${params}`, { cache: 'no-store', signal: search.signal })
                    .then(response => {
                        if (!response.ok) throw new Error(`eBay search returned ${response.status}`);
                        return response.json();
                    })
                    .then(({ items }) => {
                        if (idiaRestSearch !== search || idiaSequence.restProgress === null) return;
                        const listings = (items ?? []).filter(isIdiaFind);
                        idiaRestListings = [...new Map(listings.map(item => [item.title.trim(), item])).values()].slice(0, 2);
                    })
                    .catch(error => {
                        if (!search.signal.aborted) console.warn('Unable to search eBay for Idia:', error);
                    });
            }
            const listing = progress >= 0.2 && progress < 0.7
                ? idiaRestListings[Number(progress >= 0.45)] ?? idiaRestListings[0]
                : null;
            const thought = listing?.title.trim() ?? (progress < 0.7 ? 'Hmmm…' : 'Ahhhh…');
            if (idiaRestBubble.textContent !== thought) idiaRestBubble.textContent = thought;
            const { x, y, z } = idiaSequence.getThoughtAnchor(idiaRestPosition).project(camera);
            const inView = Math.abs(x) < 0.95 && y > -0.95 && Math.abs(z) < 1;
            idiaRestBubble.classList.toggle('visible', inView);
            if (inView && listing) recordSessionFind(idiaGallery, listing);
            if (inView) {
                idiaRestBubble.style.left = `${(x + 1) * 50}%`;
                idiaRestBubble.style.top = `${(1 - Math.min(y, 0.85)) * 50}%`;
            }
        }

        function transitionWalkerAnimation(nextAction) {
            if (!postNameWalker || !nextAction) return;
            if (postNameWalker.activeAction === nextAction) {
                nextAction.paused = false;
                nextAction.play();
                return;
            }
            const previousAction = postNameWalker.activeAction;
            nextAction.reset();
            nextAction.setLoop(THREE.LoopRepeat, Infinity);
            nextAction.paused = false;
            nextAction.play();
            if (nextAction === postNameWalker.walkAction) postNameWalker.lastStepPhase = null;
            if (previousAction) {
                previousAction.crossFadeTo(nextAction, 0.55, false);
            } else {
                nextAction.fadeIn(0.55);
            }
            postNameWalker.activeAction = nextAction;
        }

        function startPostNameWalker() {
            postNameWalkerRequested = true;
            loadPostNameWalker();
            if (!postNameWalker || postNameWalker.started || postNameWalker.departed) return;

            postNameWalker.started = true;
            openingWalkerDueAt = null;
            const foregroundAxis = new THREE.Vector3(
                camera.position.x - controls.target.x,
                0,
                camera.position.z - controls.target.z
            );
            if (foregroundAxis.lengthSq() < 0.001) foregroundAxis.set(0, 0, 1);
            foregroundAxis.normalize();
            const screenRightAxis = new THREE.Vector3(foregroundAxis.z, 0, -foregroundAxis.x);
            const entrySide = Math.random() < 0.5 ? -1 : 1;
            const screenPoint = (horizontal, depth) => new THREE.Vector3(
                screenRightAxis.x * horizontal * entrySide + foregroundAxis.x * depth,
                postNameWalker.floorY,
                screenRightAxis.z * horizontal * entrySide + foregroundAxis.z * depth
            );

            // Randomize the foreground entrance side and make a wide,
            // easy-to-see crossing before she follows the rest of her route.
            postNameWalker.start.copy(screenPoint(-36, 38));
            postNameWalker.waypoints = [
                screenPoint(36, 38),
                screenPoint(30, -20),
                screenPoint(-30, -20),
                screenPoint(-30, 8),
                screenPoint(0, 30),
                screenPoint(-36, 20),
            ];
            postNameWalker.model.position.copy(postNameWalker.start);
            postNameWalker.targetIndex = 0;
            postNameWalker.target.copy(postNameWalker.waypoints[0]);
            postNameWalker.model.visible = true;
            const direction = postNameWalker.target.clone().sub(postNameWalker.start).normalize();
            postNameWalker.model.rotation.y = Math.atan2(direction.x, direction.z);
            transitionWalkerAnimation(postNameWalker.walkAction);
            if (!postNameWalker.departureScheduled) {
                postNameWalker.departureScheduled = true;
                sceneTimeout(beginPostNameWalkerDeparture, 90_000);
            }
        }


        function beginPostNameWalkerDeparture() {
            if (!postNameWalker?.started || postNameWalker.departed || postNameWalker.leaving) return;

            // The walker can start behind the intro. Count the opening minute from entry.
            const secondsBeforeHandoff = episodeStartedAt === null ? 1 : 60 - (sceneTime - episodeStartedAt);
            if (secondsBeforeHandoff > 0) {
                sceneTimeout(beginPostNameWalkerDeparture, secondsBeforeHandoff * 1000);
                return;
            }

            const foregroundAxis = new THREE.Vector3(
                camera.position.x - controls.target.x,
                0,
                camera.position.z - controls.target.z
            );
            if (foregroundAxis.lengthSq() < 0.001) foregroundAxis.set(0, 0, 1);
            foregroundAxis.normalize();
            const screenRightAxis = new THREE.Vector3(foregroundAxis.z, 0, -foregroundAxis.x);
            const relativePosition = postNameWalker.model.position.clone().sub(controls.target);
            const currentDepth = relativePosition.dot(foregroundAxis);
            const exitSide = Math.random() < 0.5 ? -1 : 1;
            const exitDistance = Math.max(110, camera.position.distanceTo(controls.target) * 2.5);

            postNameWalker.leaving = true;
            showSceneNarration('MEANWHILE…', 'Venus heads to a Museum in London.');
            postNameWalker.targetIndex = -1;
            postNameWalker.yieldedGuards.clear();
            postNameWalker.target.set(
                controls.target.x + screenRightAxis.x * exitSide * exitDistance + foregroundAxis.x * currentDepth,
                postNameWalker.floorY,
                controls.target.z + screenRightAxis.z * exitSide * exitDistance + foregroundAxis.z * currentDepth
            );
            transitionWalkerAnimation(postNameWalker.walkAction);
        }

        function finishPostNameWalkerDeparture() {
            if (!postNameWalker || !postNameWalker.leaving) return;
            postNameWalker.model.visible = false;
            postNameWalker.walkAction?.stop();
            postNameWalker.leaving = false;
            postNameWalker.departed = true;
            postNameWalker.started = false;
            // Return the camera to eye level after Venus leaves.
            museumHandoffPending = true;
            walkerExitCameraLocked = true;
            controls.enablePan = false;
            controls.enableDamping = false;
            transitionCameraToEyeLevel();
            fadeOutEpisodeSoundtrack(2500);
        }

        function advanceToMuseumAfterDeparture() {
            if (!museumHandoffPending || walkerExitCameraLocked ||
                sceneEntry?.getAttribute('aria-hidden') === 'true' ||
                activeCupidCardGuardId != null || isLaughterEffectsTakeoverActive()) return;
            museumHandoffPending = false;
            openIdiaMuseum();
        }

        function prepareCupidsForWalkerPose() {
            if (!postNameWalker?.started || postNameWalker.departed || postNameWalker.leaving) return;
            const walkerPosition = postNameWalker.model.position;
            const heading = postNameWalker.target.clone().sub(walkerPosition);
            heading.y = 0;
            if (heading.lengthSq() < 0.01) return;
            heading.normalize();
            const side = new THREE.Vector3(-heading.z, 0, heading.x);
            const isForegroundEntry = postNameWalker.targetIndex === 0;
            const maxOffset = BOUND_LIMIT - 8;

            for (const guard of guards) {
                if (!guard.model || !guard.hasLanded ||
                    (guard.state !== 'walking' && guard.state !== 'resting')) continue;

                const guardPosition = guard.model.position;
                const relative = guardPosition.clone().sub(walkerPosition);
                relative.y = 0;
                const along = relative.dot(heading);
                const lateral = relative.dot(side);
                const separation = relative.length();

                if (postNameWalker.yieldedGuards.has(guard)) {
                    // Keep the guard clear until the Walker has crossed their position,
                    // then return them to normal patrol so the scene never bunches up.
                    if (!isForegroundEntry && (along < -10 || separation > 34)) {
                        postNameWalker.yieldedGuards.delete(guard);
                        guard.walkerYieldTarget = null;
                        guard.pickNewTarget();
                        continue;
                    }
                    guard.targetPosition.copy(guard.walkerYieldTarget);
                    requestGuardNavigationTarget(guard, guard.targetPosition);
                    continue;
                }

                const lookAhead = isForegroundEntry
                    ? 76
                    : Math.min(34, Math.max(20, postNameWalker.speed * 7));
                const laneWidth = postNameWalker.radius + (guard.radius || 3.5) + (isForegroundEntry ? 14 : 7);
                if (along < -2 || along > lookAhead || Math.abs(lateral) > laneWidth) continue;

                // During her foreground entrance, clear all Cupids toward the
                // background side so they don't end up between her and the viewer.
                const sideSign = isForegroundEntry
                    ? -1
                    : Math.abs(lateral) < 0.1
                        ? (guard.id % 2 === 0 ? 1 : -1)
                        : Math.sign(lateral);
                const yieldDistance = laneWidth + 12;
                guard.walkerYieldTarget = new THREE.Vector3(
                    Math.max(-maxOffset, Math.min(maxOffset, guardPosition.x + side.x * sideSign * yieldDistance)),
                    0,
                    Math.max(-maxOffset, Math.min(maxOffset, guardPosition.z + side.z * sideSign * yieldDistance))
                );
                postNameWalker.yieldedGuards.add(guard);
                guard.targetPosition.copy(guard.walkerYieldTarget);
                requestGuardNavigationTarget(guard, guard.targetPosition);
                guard.targetProgressTimer = 0;
                guard.targetProgressDistance = Infinity;
                guard.groupPatternTarget = false;

                if (guard.state === 'resting') {
                    guard.state = 'walking';
                    guard.motherWalkTimer = 18 + Math.random() * 72;
                    if (guard.sitIdleAction && guard.walkAction) {
                        if (guard.isMother) {
                            guard.motherTransitionDirection = 'toWalk';
                            guard.motherTransitionRemaining = guard.motherTransitionDuration;
                        }
                        guard.sitIdleAction.fadeOut(guard.motherTransitionDuration);
                        guard.walkAction.reset().fadeIn(guard.motherTransitionDuration).play();
                    }
                }
            }
        }

        function updateWalkerPerspectiveScale() {
            if (!postNameWalker?.started || !postNameWalker.visualScaleGroup) return;

            camera.updateMatrixWorld();
            camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

            const walkerViewPosition = postNameWalker.model.getWorldPosition(new THREE.Vector3())
                .applyMatrix4(camera.matrixWorldInverse);
            const walkerDepth = -walkerViewPosition.z;
            if (walkerDepth <= camera.near) return;

            // Anchor the feet to the floor while keeping the cut ends above the frame.
            // Recompute after orbit, zoom and resize instead of using a fixed scale cap.
            const feet = postNameWalker.model.localToWorld(
                new THREE.Vector3(0, postNameWalker.baseBoundsMinY, 0)
            ).applyMatrix4(camera.matrixWorldInverse);
            const worldUp = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorldInverse);
            const scaleFactor = walkerFramingScale({
                feetY: feet.y,
                feetZ: feet.z,
                upY: worldUp.y,
                upZ: worldUp.z,
                height: postNameWalker.baseHeight,
                verticalFov: THREE.MathUtils.degToRad(camera.fov),
                depth: walkerDepth,
            });

            const scaleGroup = postNameWalker.visualScaleGroup;
            scaleGroup.scale.setScalar(scaleFactor);
            scaleGroup.position.y = postNameWalker.baseBoundsMinY * (1 - scaleFactor);
            postNameWalker.radius = postNameWalker.baseRadius * scaleFactor;
            postNameWalker.scaleFactor = scaleFactor;
        }

        function advanceWalkerNavigationRoute() {
            if (postNameWalker.leaving) {
                finishPostNameWalkerDeparture();
                return;
            }

            if (!postNameWalker.waypoints.length) return;
            postNameWalker.targetIndex = (postNameWalker.targetIndex + 1) % postNameWalker.waypoints.length;
            postNameWalker.target.copy(postNameWalker.waypoints[postNameWalker.targetIndex]);
        }

        function updatePostNameWalker(delta) {
            if (!postNameWalker) return;

            if (postNameWalker.started && !postNameWalker.departed) {
                // Follow the authored waypoints directly. The Walker has no crowd
                // agent or character avoidance, so passing through the CUPID GLBs
                // cannot stop or redirect her.
                const movementDelta = Math.min(Math.max(0, delta), 0.1);
                const direction = postNameWalker.target.clone().sub(postNameWalker.model.position);
                direction.y = 0;
                const distance = direction.length();
                const step = postNameWalker.speed * movementDelta;

                if (distance <= Math.max(step, 0.08)) {
                    postNameWalker.model.position.copy(postNameWalker.target);
                    if (postNameWalker.leaving) finishPostNameWalkerDeparture();
                    else advanceWalkerNavigationRoute();
                } else if (distance > 0.001) {
                    direction.multiplyScalar(1 / distance);
                    postNameWalker.model.position.addScaledVector(direction, step);

                    const targetYaw = Math.atan2(direction.x, direction.z);
                    const turn = Math.atan2(
                        Math.sin(targetYaw - postNameWalker.model.rotation.y),
                        Math.cos(targetYaw - postNameWalker.model.rotation.y)
                    );
                    postNameWalker.model.rotation.y += turn * Math.min(1, movementDelta * 4);
                }
            }

            postNameWalker.mixer?.update(delta);

            // Reuse the scene's spatial heel-clack sound and sync it to the walk cycle.
            if (postNameWalker.started && postNameWalker.walkAction?.isRunning()) {
                const clipDuration = postNameWalker.walkAction.getClip().duration;
                if (clipDuration > 0) {
                    const currentPhase = (postNameWalker.walkAction.time % clipDuration) / clipDuration;
                    const previousPhase = postNameWalker.lastStepPhase;
                    let crossedFootfall = false;
                    for (const phase of [0.25, 0.75]) {
                        const crossed = previousPhase != null && (
                            (previousPhase < phase && currentPhase >= phase) ||
                            (previousPhase > currentPhase && (previousPhase < phase || currentPhase >= phase))
                        );
                        if (crossed) crossedFootfall = true;
                    }
                    if (crossedFootfall) {
                        const footPosition = postNameWalker.model.getWorldPosition(new THREE.Vector3());
                        playHighHeelSound(footPosition.x, footPosition.z);
                    }
                    postNameWalker.lastStepPhase = currentPhase;
                }
            }
        }

        function loadPostNameWalker() {
            if (postNameWalker || postNameWalkerLoading || postNameWalkerFailed) return;
            postNameWalkerLoading = true;
            loader.load(
            WALKER_MODEL_URL,
            (gltf) => {
                const model = gltf.scene;
                const goldShoeMeshes = new Set();
                model.traverse((node) => {
                    if (/shoeone|shoetwo|^cowrie$/i.test(node.name || '')) {
                        node.traverse((child) => {
                            if (child.isMesh) goldShoeMeshes.add(child);
                        });
                    }
                });

                const walkerTint = sharedWalkerTint;
                model.traverse((node) => {
                    node.layers.enable(1);
                    if (!node.isMesh) return;
                    node.castShadow = true;
                    node.receiveShadow = true;

                    if (goldShoeMeshes.has(node)) {
                        node.material = goldMat;
                        return;
                    }

                    const tintWalker = (material) => {
                        if (!material) return material;
                        const tinted = material.clone();
                        tinted.color?.setHex(walkerTint);
                        return tinted;
                    };
                    node.material = Array.isArray(node.material)
                        ? node.material.map(tintWalker)
                        : tintWalker(node.material);
                });

                const bounds = new THREE.Box3().setFromObject(model);
                const size = bounds.getSize(new THREE.Vector3());
                const maxDimension = Math.max(size.x, size.y, size.z) || 1;
                model.scale.setScalar(9 / maxDimension);
                const scaledBounds = new THREE.Box3().setFromObject(model);
                const floorY = GROUND_LEVEL - scaledBounds.min.y;
                const visualScaleGroup = new THREE.Group();
                visualScaleGroup.add(model);
                const walkerRoot = new THREE.Group();
                walkerRoot.visible = false;
                walkerRoot.add(visualScaleGroup);

                const clips = gltf.animations || [];
                const walkClip = clips.find((clip) => /catwalk/i.test(clip.name)) || clips.find((clip) => /walk/i.test(clip.name)) || clips[0] || null;
                const mixer = clips.length ? new THREE.AnimationMixer(model) : null;
                const walkAction = walkClip && mixer ? mixer.clipAction(walkClip) : null;

                const start = new THREE.Vector3();
                rotatingWorld.add(walkerRoot);

                postNameWalker = {
                    model: walkerRoot,
                    visualScaleGroup,
                    baseBoundsMinY: scaledBounds.min.y,
                    baseHeight: scaledBounds.max.y - scaledBounds.min.y,
                    baseRadius: 4.5,
                    scaleFactor: 1,
                    departureScheduled: false,
                    leaving: false,
                    departed: false,
                    mixer,
                    walkAction,
                    activeAction: null,
                    lastStepPhase: null,
                    yieldedGuards: new Set(),
                    radius: 4.5,
                    start,
                    floorY,
                    waypoints: [],
                    target: new THREE.Vector3(),
                    targetIndex: 0,
                    speed: 3.8,
                    started: false,
                    baseModel: model,
                    walkClip,
                };

            },
            undefined,
            (error) => {
                postNameWalkerLoading = false;
                postNameWalkerFailed = true;
                console.warn('Could not load the scene walker:', error);
            }
            );
        }

        // Preload shared assets behind the intro, then create the cast for the chosen mode.
        let resolveRenderMode;
        const renderModeReady = new Promise(resolve => { resolveRenderMode = resolve; });
        if (!includeMothership) modelProgress[0] = 100;
        Promise.all([
            includeMothership ? loadModel(motherUrl, 0).catch(error => {
                if (motherUrl !== restingMothershipUrl) throw error;
                console.warn('Could not load the resting Mothership, using the previous model:', error);
                return loadModel(fallbackMothershipUrl, 0);
            }) : null,
            loadModel(orangeCupidUrl, 1).catch((error) => {
                console.warn('Could not load the orange CUPID model, using Waka:', error);
                return loadModel(wakaUrl, 1);
            }),
            loadModel(CUPID_II_MODEL_URL, 2).catch((error) => {
                modelProgress[2] = 100;
                updateLoadingUI();
                console.warn('Could not load the Cupid-II model:', error);
                return null;
            }),
            renderModeReady,
        ]).then(([motherGltf, orangeGltf, cupidIIGltf, mode]) => {
            const firstAssignment = includeMothership ? 0 : 1;
            const castSize = mode === 'optimized'
                ? (Math.random() < 0.8 ? 2 : 3)
                : fullOrangeCupidCount + (includeMothership ? 1 : 0);
            const castAssignments = CUPID_ASSIGNMENTS.slice(firstAssignment, firstAssignment + castSize);
            numGuards = castAssignments.length;
            for (let i = 0; i < numGuards; i++) {
                const cupidAssignment = castAssignments[i];
                const isMother = cupidAssignment.isMother;
                const isSecondMama = isMother && motherUrl.endsWith('/heeler.glb');

                const isCupidII = cupidAssignment.code === 'CUPID-II';
                const wearsGucciAccessories = isCupidII && Math.random() < 0.5;
                const sourceGltf = isMother ? motherGltf : (isCupidII && cupidIIGltf?.scene ? cupidIIGltf : orangeGltf);
                const clone = SkeletonUtils.clone(sourceGltf.scene);
                clone.userData.isSecondMama = isSecondMama;

                clone.traverse((node) => {
                    node.layers.enable(1);
                    if (isCupidII && /guccihead|guccii?waist/i.test(node.name || '')) {
                        node.traverse((child) => {
                            child.userData.preserveOriginalCupidColor = true;
                            if (child.isMesh) child.visible = wearsGucciAccessories;
                        });
                    }
                    if (node.isMesh) {
                        node.castShadow = true;
                        node.receiveShadow = true;
                    }
                });

                const box = new THREE.Box3().setFromObject(clone);
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z) || 1.0;
                const baseScale = 10.0 / maxDim;
                
                const scaleFactor = isMother ? (isSecondMama ? 1.5 : 1.7) : 0.95;
                const finalScale = baseScale * scaleFactor;
                clone.scale.set(finalScale, finalScale, finalScale);

                box.setFromObject(clone);
                clone.position.y = -box.min.y;

                const guardColor = isMother ? 0xff2a8d : 0xff7700;

                if (isMother) {
                    clone.traverse((node) => {
                        const name = node.name.toLowerCase();
                        const shoeLabels = ['shoeone', 'shoetwo', 'shoethree', 'shoefour'];
                        const requestedGoldMesh = [...shoeLabels, 'neckone', 'necktwo', 'earring']
                            .some((label) => name.includes(label));
                        if (requestedGoldMesh || name.includes('vain') || name.includes('cowrie') || name.includes('neck') || name.includes('model.001')) {
                            node.traverse((child) => {
                                child.userData.isGoldTarget = true;
                            });
                        } else if (name.includes('earring')) {
                            node.traverse((child) => {
                                child.userData.isEarring = true;
                            });
                        }
                    });
                }

                clone.traverse((node) => {
                    if (node.isMesh && node.material) {
                        if (node.userData.isGoldTarget) {
                            node.material = goldMat;
                        } else if (node.userData.preserveOriginalCupidColor) {
                            return;
                        } else {
                            if (node.userData.isEarring) {
                                node.userData.goldMat = goldMat;
                            }
                            
                            const tintMaterial = (mat) => {
                                const newMat = mat.clone();
                                newMat.color.setHex(guardColor);
                                newMat.metalness = 0.0;
                                newMat.roughness = 0.7;
                                
                                applyRimGlow(newMat, guardColor);
                                
                                return newMat;
                            };

                            if (Array.isArray(node.material)) {
                                node.material = node.material.map(tintMaterial);
                            } else {
                                node.material = tintMaterial(node.material);
                            }
                        }
                    }
                });

                rotatingWorld.add(clone);

                let mixer = null;
                let action = null;
                let sitIdleAction = null;

                const clips = sourceGltf.animations || [];
                const walkClip = clips.find((clip) => /walk/i.test(clip.name)) || clips[0] || null;
                const namedSitIdle = clips.find((clip) => /sit[\s_-]*idle|idle[\s_-]*sit/i.test(clip.name));
                const sitIdleClip = isSecondMama
                    ? namedSitIdle || clips.find((clip) => clip !== walkClip && /sit|idle/i.test(clip.name)) || clips[1]
                    : namedSitIdle;

                if (walkClip) {
                    mixer = new THREE.AnimationMixer(clone);
                    action = mixer.clipAction(walkClip);
                    if (sitIdleClip) sitIdleAction = mixer.clipAction(sitIdleClip);
                }

                const patrolSectorPosition = (i + 0.2 + Math.random() * 0.6) / numGuards;
                const patrolAngle = PATROL_PHASE + patrolSectorPosition * Math.PI * 2;
                const patrolRadius = 15 + Math.random() * 3;
                const startPos = new THREE.Vector3(
                    Math.cos(patrolAngle) * patrolRadius,
                    GROUND_LEVEL,
                    Math.sin(patrolAngle) * patrolRadius
                );

                const speedVariation = isMother ? 1.0 : 0.9 + Math.random() * 0.2;
                const speed = (isMother ? WALK_SPEED * (isSecondMama ? 1.2 : 1) : WALK_SPEED * 0.9) * speedVariation;

                const guard = new AutonomousGuard(clone, mixer, action, sitIdleAction, startPos, cupidAssignment, speed, cupidAssignment.id);
                const modelHeight = box.max.y - box.min.y;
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

                guards.push(guard);
                guardsById[guard.id] = guard;
                if (cupidMapTracker) {
                    const marker = document.createElement('button');
                    marker.type = 'button';
                    marker.setAttribute('aria-label', `View ${guard.guardName}`);
                    marker.className = guard.isMother ? 'episode-map-dot mothership' : 'episode-map-dot';
                    marker.hidden = true;
                    marker.addEventListener('click', () => {
                        if (!guard.model.visible || museumGrwm.blocksCharacterSelection || isInfoModalOpen() ||
                            isLaughterEffectsTakeoverActive()) return;
                        selectCupidInScene(guard.id);
                    });
                    cupidMapTracker.append(marker);
                    cupidMapMarkers.set(guard.id, marker);
                }
            }

            startBeninArchivePolling();
            loadPostNameWalker();

            loadingElement.style.opacity = '0';
            setTimeout(() => loadingElement.remove(), 500);
        }).catch((error) => {
            console.error('Unable to load guard models:', error);
            loadingElement.textContent = 'Unable to load guards. Check your connection and reload.';
            loadingElement.setAttribute('role', 'alert');
        });

        let moonRevealed = false;

        function updateOrangeGroupFormation(delta) {
            const orangeGuards = guards
                .filter((guard) => guard.id > 0 && guard.model && guard.state === 'walking')
                .sort((a, b) => a.id - b.id);

            for (const guard of guards) {
                if (guard.id > 0) guard.groupPatternTarget = false;
            }
            if (orangeGuards.length < 2) return;

            if (orangeFormation.kind !== 'wander' && sceneTime >= orangeFormation.endsAt) {
                orangeFormation.kind = 'wander';
                orangeFormation.nextStartAt = sceneTime + 28 + Math.random() * 28;
                for (const guard of orangeGuards) guard.pickNewTarget();
                return;
            }

            if (orangeFormation.kind === 'wander' && sceneTime >= orangeFormation.nextStartAt) {
                orangeFormation.kind = Math.random() < 0.5 ? 'line' : 'circle';
                orangeFormation.endsAt = sceneTime + 9 + Math.random() * 4;
                orangeFormation.elapsed = 0;
                orangeFormation.progress = 0;
                const centerX = orangeGuards.reduce((sum, guard) => sum + guard.model.position.x, 0) / orangeGuards.length;
                const centerZ = orangeGuards.reduce((sum, guard) => sum + guard.model.position.z, 0) / orangeGuards.length;
                const centerLimit = orangeFormation.kind === 'line' ? BOUND_LIMIT - 28 : BOUND_LIMIT - 14;
                orangeFormation.centerX = Math.max(-centerLimit, Math.min(centerLimit, centerX));
                orangeFormation.centerZ = Math.max(-centerLimit, Math.min(centerLimit, centerZ));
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
                        Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, orangeFormation.centerX + orangeFormation.directionX * forward)),
                        0,
                        Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, orangeFormation.centerZ + orangeFormation.directionZ * forward))
                    );
                } else {
                    const radius = 11;
                    const angle = orangeFormation.phase + rank * (Math.PI * 2 / orangeGuards.length) + orangeFormation.elapsed * 0.4;
                    guard.targetPosition.set(
                        Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, orangeFormation.centerX + Math.cos(angle) * radius)),
                        0,
                        Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, orangeFormation.centerZ + Math.sin(angle) * radius))
                    );
                }
            }
        }

        function updateCameraFocus(delta) {
            if (!cameraFocusTransition) return false;
            if (cameraFocusTransition.guard?.model.visible) frameCupid(cameraFocusTransition);
            cameraFocusTransition.elapsed += delta;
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

            model.localToWorld(idiaFramingPoint.set(0, PLAYER_HEIGHT * 0.9, 0)).project(camera);
            if (idiaFramingPoint.y <= 1 || Math.abs(idiaFramingPoint.z) >= 1) return false;

            // Only suggest panning up when Idia is still in frame below her head.
            model.localToWorld(idiaFramingPoint.set(0, PLAYER_HEIGHT * 0.45, 0)).project(camera);
            return Math.abs(idiaFramingPoint.x) < 1 && Math.abs(idiaFramingPoint.y) < 1 && Math.abs(idiaFramingPoint.z) < 1;
        }

        function resumeFromPauseNotice(event) {
            if (!sceneStatusNotice?.hasAttribute('data-resume') || !manuallyPaused ||
                activeCupidCardGuardId !== null || viewingIdiaGallery || isInfoModalOpen()) return;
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

            let message = '';
            const zoomOut = 'Scroll down to zoom out ↓';
            const canResume = manuallyPaused && activeCupidCardGuardId === null && !viewingIdiaGallery && !isInfoModalOpen();
            if (canResume) {
                message = 'Episode one paused';
            } else if (idiaPlayer.active && idiaBoundaryNotice?.generation === sceneGeneration &&
                performance.now() < idiaBoundaryNotice.until && activeCupidCardGuardId === null && !isInfoModalOpen()) {
                message = 'Boundary reached. Turn to keep walking.';
            } else if (activeCupidCardGuardId === null && !viewingIdiaGallery && !isInfoModalOpen() &&
                !idiaJoinDialog?.open && controls.enabled && isPlayableIdiaHeadClipped()) {
                message = "Want to see Idia's head? Zoom out and pan up.";
            } else if (activeCupidCardGuardId === null && !viewingIdiaGallery && !isInfoModalOpen() &&
                !idiaJoinDialog?.open && !museumGrwm.active && controls.enabled && controls.enableZoom && cameraOverlapsCupid()) {
                message = zoomOut;
            } else if (activeCupidCardGuardId === null && !viewingIdiaGallery && !isInfoModalOpen() &&
                !idiaJoinDialog?.open && !museumGrwm.active && !isLaughterEffectsTakeoverActive() &&
                (hoveredCharacter === idiaPlayerGallery ? idiaPlayer.visibleModel
                    : hoveredCharacter === idiaGallery ? idiaSequence.visibleModel : guardsById[hoveredCharacter]?.model?.visible)) {
                message = hoveredCharacter === idiaPlayerGallery
                    ? (idiaPlayer.atHQ ? 'Click Idia(B) to see recent finds' : 'Click Idia(B) to see her DNA')
                    : hoveredCharacter === idiaGallery ? `Click ${idiaSequence.displayName} to read stats` : 'Click cupid to read stats';
            } else if (activeCupidCardGuardId === null && !cameraFocusTransition && !museumCameraLocked &&
                !walkerExitCameraLocked && !isInfoModalOpen() && controls.enabled && controls.enableZoom) {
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

        const panelIdiaCenter = new THREE.Vector3(0, PLAYER_HEIGHT * 0.5, 0);
        function createEpisodeCameraPanel(position, name, options) {
            const id = `episode-${position}-view`;
            return createSecondView({
                THREE, renderer, scene, mainCamera: camera, name,
                excludedLayer: dollarParticleLayer,
                button: document.getElementById(`${id}-toggle`),
                panel: document.getElementById(`${id}-panel`),
                canvas: document.getElementById(id),
                focusControl: document.getElementById(`${id}-focus`),
                getCupids: () => guards.filter(guard => guard.model.visible && guard.hasLanded),
                getSubject: cupid => {
                    if (cupid) return { model: cupid.model, center: cupid.focusTarget, distance: cupid.focusDistance };
                    const idia = idiaPlayer.visibleModel ?? idiaSequence.visibleModel;
                    return idia ? { model: idia, center: panelIdiaCenter, distance: 20 } : null;
                },
                ...options,
            });
        }

        const thirdViewControl = document.getElementById('episode-third-view-control');
        const thirdView = createEpisodeCameraPanel('third', 'Panel III', {
            viewSide: -1,
            canOpen: () => !thirdViewControl.hidden,
        });
        const secondView = createEpisodeCameraPanel('second', 'Panel II', {
            onOpenChange(open) {
                if (!open) {
                    if (thirdViewControl.contains(document.activeElement)) {
                        document.getElementById('episode-second-view-toggle').focus({ preventScroll: true });
                    }
                    thirdView.close();
                }
                thirdViewControl.hidden = !open;
            },
        });
        window.addEventListener('venus-scene-change', secondView.close);
        const updateCameraFeeds = createCameraFeedScheduler(secondView, thirdView);

        function animate() {
            requestAnimationFrame(animate);
            applyRenderMode();
            if (!document.hidden) {
                updateSceneStatusNotice();
                updateSceneMap();
                const inIdiaScene = museumWithoutIdia || (idiaSequence.active && idiaSequence.phase !== 'returning');
                sceneRoot.classList.toggle('idia-scene-active', inIdiaScene);
                scene.fog.near = inIdiaScene ? 25 : 10;
                scene.fog.far = inIdiaScene ? 105 : 75;
            }
            
            if (isPaused || document.hidden || isInfoModalOpen()) {
                idiaPlayer.update(0);
                updateIdiaWalkingInstructions();
                updateIdiaNameTags();
                updateIdiaAttentionResponse();
                updateIdiaConversation();
                updateIdiaRestThought();
                if (!performanceDeparture) updateHQPerformance(0);
                updateOptimizedResolution(0);
                grwmTitleAudio.update(0, true);
                idiaSceneAudio.update(0, true);
                const delta = clock.getDelta();
                if (!document.hidden) {
                    if ((activeCupidCardGuardId !== null || idiaIdCamera) && cameraFocusTransition?.guard) {
                        if (updateCameraFocus(delta)) cameraFocusTransition = null;
                        controls.update();
                    }
                    const selectedGuard = guardsById[activeCupidCardGuardId];
                    if (selectedGuard?.nameTag?.classList.contains('gallery-selected')) {
                        selectedGuard.updateNameTagPosition();
                    }
                    renderEpisodeFrame();
                }
                return;
            }

            const delta = clock.getDelta();
            if (episodeStartedAt !== null) updateOptimizedResolution(delta);
            grwmTitleAudio.update(delta);
            idiaSceneAudio.update(delta);
            sceneTime += delta;
            updateEpisodeTimecode();
            tickListingReadout();
            if (cartLaughTakeoverActive) {
                // Freeze all scene-timed dialogue and visual effects while the laugh takes over.
                sceneTimers.forEach((timer) => { timer.at += delta; });
            } else {
                const dueTimers = sceneTimers.filter(timer => timer.at <= sceneTime);
                sceneTimers = sceneTimers.filter(timer => timer.at > sceneTime);
                dueTimers.forEach(timer => timer.callback());
            }

            if (comicCooldown > 0) comicCooldown -= delta;

            if (portalState === 'opening') {
                portalScale = Math.min(1, portalScale + delta * 2.5);
                skyPortal.scale.set(portalScale, portalScale, portalScale);
                if (portalScale >= 1) {
                    portalState = 'active';
                }
            } else if (portalState === 'closing') {
                portalScale = Math.max(0, portalScale - delta * 1.5);
                skyPortal.scale.set(portalScale, portalScale, portalScale);
                if (portalScale <= 0) {
                    portalState = 'closed';
                }
            }

            // Lock camera panning for the full portal transition and display.
            controls.enablePan = idiaPlayer.active || (!walkerExitCameraLocked && !museumCameraLocked && portalState === 'closed');
            controls.enableRotate = !walkerExitCameraLocked && !museumCameraLocked;
            controls.enableZoom = true;

            updateRipples(delta);
            updateFartClouds(delta);
            const idiaTrailLeader = updateIdiaCupidTrail();
            updateHQPerformance(delta);
            if (!idiaTrailLeader) {
                if (!idiaSequence.active && !museumGrwm.blocksDialogue) updateOrangeGroupFormation(delta);
                prepareCupidsForWalkerPose();
            }
            if (navigationCrowd) navigationCrowd.update(Math.min(delta, 0.1));

            if (!postNameWalkerFailed && openingAnxietyDueAt !== null && sceneTime >= openingAnxietyDueAt) {
                openingAnxietyDueAt = null;
                openingWalkerDueAt = sceneTime + openingAnxietyDuration;
                showSceneNarration('Where is Venus?', 'The CUPIDs are anxious.');
            }
            if (episodeStartedAt !== null && sceneGeneration === 0 && !postNameWalkerFailed &&
                !postNameWalker?.started && !postNameWalker?.departed &&
                (walkerOpensEpisode || (openingWalkerDueAt !== null && sceneTime >= openingWalkerDueAt))) {
                if (!postNameWalkerRequested || postNameWalker) startPostNameWalker();
            }
            const waitingForOpeningWalker = openingWalkerDueAt !== null && !postNameWalker?.started && !postNameWalkerFailed;
            anxiousCupids = (waitingForOpeningWalker || museumGrwm.phase === 're-entering') && !idiaSequence.active;
            const holdCUPIDEntrance = walkerOpensEpisode && sceneGeneration === 0 && !postNameWalkerFailed &&
                (episodeStartedAt === null || (walkerNameShownAt === null && sceneTime - episodeStartedAt < 8));
            const viewerIdle = episodeStartedAt !== null &&
                sceneTime - Math.max(episodeStartedAt, lastViewerInputAt) >= 60 &&
                !anxiousCupids && !idiaSequence.active && !museumGrwm.active && !postNameWalker?.started;
            for (const guard of guards) {
                if (holdCUPIDEntrance && guard.state === 'waiting') continue;
                guard.update(delta, guards, guard === idiaEscortCupid ? idiaTrailLeader : null, viewerIdle);
            }
            proximityGrowls.update(delta, idiaEscortCupid ? guards.filter(guard => guard !== idiaEscortCupid) : guards);
            updatePostNameWalker(delta);
            if (!idiaPlayer.atHQ && !idiaJoinDialog?.open &&
                !idiaPlayer.loading && !idiaPlayer.presenting) {
                idiaSequence.update(delta, idiaPlayer.active, idiaPlayer.hasWalked);
            }
            museumWalkerPass.update(delta);
            daySkyTransition.update(delta, museumWalkerPass.transitionPhase);
            // Rotate the floor and its shadow receiver together, easing in and out.
            const targetFloorSpeed = idiaSequence.phase === 'pressing' ? 0.12 : 0;
            const floorEase = Math.exp(-2 * delta);
            const floorTurn = targetFloorSpeed * delta +
                (floorRotationSpeed - targetFloorSpeed) * (1 - floorEase) / 2;
            floorGroup.rotation.y += floorTurn;
            idiaSequence.rotateWithFloor(floorTurn);
            floorRotationSpeed = targetFloorSpeed + (floorRotationSpeed - targetFloorSpeed) * floorEase;
            museumReturn.update(delta);
            museumGrwm.update(delta, dialogueActive);
            const anxiousWalkers = guards.filter(guard =>
                guard !== idiaEscortCupid && guard.hasLanded && guard.model?.visible && !guard.handoffMotion && guard.state === 'walking');
            if (anxiousCupids && !isInfoModalOpen() && !document.getElementById('cupid-id-overlay')?.classList.contains('visible') && anxiousWalkers.length) {
                anxiousWalkers.forEach(guard => {
                    guard.anxiousHopTimer = (guard.anxiousHopTimer ?? (0.4 + guard.id * 0.35)) - delta;
                    if (guard.anxiousHopTimer <= 0) {
                        guard.triggerAnxiousHop();
                        guard.anxiousHopTimer = 1.6 + Math.random() * 2.5;
                    }
                });
                anxiousBurstTimer -= delta;
                if (anxiousBurstTimer <= 0 && !document.querySelector('.price-star-anxious')) {
                    renderDialogueStarburst(anxietyStarburstLabel(), 1900, false, true);
                    anxiousBurstTimer = 2.3 + Math.random() * 1.3;
                }
                anxiousGrowlTimer -= delta;
                if (anxiousGrowlTimer <= 0) {
                    showComicText('Grrrrrrrrr!', true);
                    anxiousGrowlTimer = 2 + Math.random() * 1.5;
                }
            } else if (!anxiousCupids) {
                anxiousBurstTimer = 0;
                document.querySelectorAll('.price-star-anxious').forEach(burst => burst.remove());
                anxiousGrowlTimer = 0;
                guards.forEach(guard => { guard.anxiousHopTimer = null; });
            }
            updateCupidRoster();

            if (portalState === 'active' && guards.length === numGuards) {
                const allGuardsExitedPortal = guards.every(g => g.state !== 'waiting' && g.model.position.y < PORTAL_HEIGHT - 4.0);
                if (allGuardsExitedPortal) {
                    portalState = 'closing';
                }
            }

            const guardsReadyForHud = guards.length === numGuards && guards.every(g => g.state === 'walking');
            if (!tickerShown && guardsReadyForHud) {
                if (!moonRevealed) {
                    document.getElementById('scene-crescent')?.classList.add('visible');
                    moonRevealed = true;
                }
                const tickerHud = document.getElementById('ticker-hud');
                if (tickerHud) {
                    tickerHud.classList.add('visible');
                }
                const rosterList = document.getElementById('roster-list');
                const controlsContainer = document.getElementById('controls-container');
                sceneTimeout(() => {
                    rosterList?.classList.add('visible');
                    controlsContainer?.classList.add('visible');
                }, 700);
                tickerShown = true;
                if (latestRecommendationFeed) nextDialogueAt = sceneTime + 1.2;
            }

            if (sceneEntry?.getAttribute('aria-hidden') !== 'true' && !waitingForOpeningWalker &&
                performanceNoticeTimeout === null) updateDialogue();

            if (episodeStartedAt !== null && !cupidNamesHaveAppeared && !cupidNameSequenceActive &&
                guards.length === numGuards && guards.every(guard => guard.hasLanded)) {
                loadPostNameWalker();
                loadIdiaBoomSound();
                closeCupidIdCard();
                beginCupidNameSequence();
            }

            const focusFinished = updateCameraFocus(delta);
            walkerCameraLimits = setWalkerCameraLimits(
                controls,
                Boolean(postNameWalker?.started && !postNameWalker.departed && postNameWalker.model.visible),
                walkerCameraLimits
            );
            idiaPlayer.update(delta);
            if (!idiaMapTipsShown && idiaPlayer.hasWalked && !idiaPlayer.presenting) {
                idiaMapTipsShown = true;
                idiaMapTips.hidden = false;
            }
            updateIdiaPaparazziCue();
            updatePlayerPaparazziCue();
            updateIdiaWalkingInstructions();
            const museumOrbitAvailable = museumCameraLocked && !cameraFocusTransition &&
                (idiaPlayer.active ? !idiaPlayer.entranceCameraActive
                    : ['entering', 'roaming', 'roaming-after', 'centering', 'aligning', 'pressing', 'recovering',
                       'viewer-approach', 'viewer-pause', 'paparazzi-pose', 'ending-approach', 'ending-idle', 'exiting'].includes(idiaSequence.phase));
            controls.enableRotate = !walkerExitCameraLocked && (!museumCameraLocked || museumOrbitAvailable);
            controls.update();
            updateIdiaJoinCue();
            if (focusFinished) {
                cameraFocusTransition = null;
                if (museumEyeLevelTransition) {
                    museumEyeLevelTransition = false;
                    controls.enableDamping = defaultControlsDamping;
                }
                if (walkerExitCameraLocked) {
                    walkerExitCameraLocked = false;
                    controls.enableDamping = defaultControlsDamping;
                }
            }
            advanceToMuseumAfterDeparture();
            updateWalkerPerspectiveScale();
            updateWalkerNameTag();
            updateIdiaNameTags();
            updateIdiaAttentionResponse();
            updateIdiaConversation(delta);
            updateIdiaBubbleTail();
            updateIdiaRestThought();
            updateSceneMapPositions();
            renderEpisodeFrame(delta);
        }

        function resizeSceneRenderer() {
            const width = container.clientWidth || window.innerWidth;
            const height = container.clientHeight || window.innerHeight;
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
            renderer.setSize(width, height, false);
        }

        new ResizeObserver(resizeSceneRenderer).observe(container);

        const episodeSoundtrack = document.getElementById('episode-soundtrack');

        episodeSoundtrack.volume = 0;
        episodeSoundtrack.addEventListener('timeupdate', updateEpisodeSoundtrackVolume);
        episodeSoundtrack.addEventListener('playing', updateEpisodeSoundtrackVolume);

        function playEpisodeSoundtrack() {
            if (soundtrackStoppedAfterWalkerLeaves) return;
            episodeSoundtrack.play().catch(error => {
                console.warn("Episode soundtrack autoplay was blocked", error);
            });
        }

        playEpisodeSoundtrack();
        window.addEventListener('pointerdown', playEpisodeSoundtrack, { once: true });
        window.addEventListener('keydown', playEpisodeSoundtrack, { once: true });

        function selectCupidInScene(guardId) {
            openCupidIdCard(guardId, true);
            playSpeechBubbleSound();
        }

        const sceneCanvas = renderer.domElement;
        const cupidRaycaster = new THREE.Raycaster();
        const cupidPointer = new THREE.Vector2();
        let cupidPress = null;
        let nextCupidHoverCheck = 0;

        function setHoveredCharacter(character) {
            hoveredCharacter = character;
            sceneCanvas.style.cursor = typeof character === 'number' || character === idiaPlayerGallery ? 'pointer' : '';
        }

        sceneCanvas.addEventListener('pointerdown', (event) => {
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
            if (event.pointerType !== 'mouse' || event.buttons || performance.now() < nextCupidHoverCheck) return;
            nextCupidHoverCheck = performance.now() + 100;
            const owner = cupidAtPointer(event);
            setHoveredCharacter(owner ?? null);
        });
        sceneCanvas.addEventListener('pointerleave', () => { setHoveredCharacter(null); });
        sceneCanvas.addEventListener('pointercancel', () => { cupidPress = null; setHoveredCharacter(null); });

        function cupidAtPointer(event) {
            if (sceneEntry?.getAttribute('aria-hidden') === 'true' || isInfoModalOpen() ||
                museumGrwm.blocksCharacterSelection || isLaughterEffectsTakeoverActive()) return;

            const bounds = sceneCanvas.getBoundingClientRect();
            const x = (event.clientX - bounds.left) / bounds.width;
            const y = (event.clientY - bounds.top) / bounds.height;
            if (!bounds.width || !bounds.height || x < 0 || x > 1 || y < 0 || y > 1) return;

            const meshOwners = new Map();
            guards.forEach(guard => {
                guard.model?.traverseVisible(mesh => {
                    if (mesh.isMesh) meshOwners.set(mesh, guard.id);
                });
            });
            if (idiaSequence.active && !idiaPlayer.presenting) {
                idiaSequence.visibleModel?.traverseVisible(mesh => {
                    if (mesh.isMesh) meshOwners.set(mesh, idiaGallery);
                });
            }
            if (!idiaPlayer.entranceCameraActive) {
                idiaPlayer.visibleModel?.traverseVisible(mesh => {
                    if (mesh.isMesh) meshOwners.set(mesh, idiaPlayerGallery);
                });
            }
            cupidPointer.set(x * 2 - 1, 1 - y * 2);
            cupidRaycaster.layers.mask = camera.layers.mask;
            cupidRaycaster.setFromCamera(cupidPointer, camera);
            const [hit] = cupidRaycaster.intersectObjects([...meshOwners.keys()], false);
            return hit ? meshOwners.get(hit.object) : undefined;
        }

        const idiaDnaCenter = new THREE.Vector3();
        const idiaDnaCameraPan = new THREE.Vector3();
        const idiaDnaViewDirection = new THREE.Vector3();
        const idiaDnaCaptions = ['Leopard + Idia', 'Ẹkpẹn + Idia', 'Part leopard. Part Idia.'];

        function centerIdiaDnaSubject() {
            const { model, center } = idiaDnaFocus;
            if (!model.visible) {
                closeIdiaDnaPanel();
                return;
            }
            model.localToWorld(idiaDnaCenter.copy(center));
            camera.getWorldDirection(idiaDnaViewDirection);
            // Pan across the view plane to preserve the subject's depth and viewing angle.
            idiaDnaCameraPan.copy(idiaDnaCenter).sub(camera.position).projectOnPlane(idiaDnaViewDirection);
            camera.position.add(idiaDnaCameraPan);
            controls.target.add(idiaDnaCameraPan);
        }

        function openIdiaDnaPanel(subject) {
            const model = subject === 'Q' ? idiaSequence.visibleModel : idiaPlayer.visibleModel;
            if (!model) return;
            const center = new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3());
            idiaDnaFocus = { model, center: model.worldToLocal(center) };
            document.querySelector('#idia-dna-title sup').textContent = subject === 'Q'
                ? idiaSequence.displayName.slice('Idia'.length)
                : '(B)';
            document.getElementById('idia-dna-alternate-caption').textContent =
                idiaDnaCaptions[Math.floor(Math.random() * idiaDnaCaptions.length)];
            idiaDnaOverlay.dataset.subject = subject;
            idiaDnaOverlay.ariaHidden = 'false';
            if (subject === 'Q') interruptIdiaPaparazziForDna();
        }

        function closeIdiaDnaPanel() {
            if (idiaDnaOverlay.ariaHidden === 'false' && idiaPaparazziCue?.afterDna) {
                idiaPaparazziCue.startAt = sceneTime + 2;
            }
            idiaDnaFocus = null;
            delete idiaDnaOverlay.dataset.subject;
            idiaDnaOverlay.ariaHidden = 'true';
        }

        idiaDnaOverlay.addEventListener('click', closeIdiaDnaPanel);
        window.addEventListener('venus-scene-change', closeIdiaDnaPanel);
        document.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || event.defaultPrevented || idiaDnaOverlay.ariaHidden !== 'false') return;
            event.preventDefault();
            event.stopPropagation();
            closeIdiaDnaPanel();
        });

        function selectIdiaInScene(owner) {
            const isQuadruped = owner === idiaGallery;
            if (isQuadruped && !idiaJoinAnswered && !idiaJoinDismissed) {
                idiaJoinDismissed = true;
                if (idiaJoinPending || idiaJoinDialog?.open) {
                    idiaJoinPending = false;
                    if (idiaJoinDialog?.open) idiaJoinDialog.close();
                    queueIdiaPaparazzi();
                }
            }
            const showIdiaDna = isQuadruped ? !sessionFindsByGallery.get(owner)?.length : !idiaPlayer.atHQ;
            if (showIdiaDna) openIdiaDnaPanel(isQuadruped ? 'Q' : 'B');
            else openIdiaGallery(owner);
            playSpeechBubbleSound();
        }

        idiaJoinDialog?.addEventListener('click', event => {
            if (!idiaJoinDialog.open || !event.detail || event.target.closest('button')) return;
            // The modal receives pointer input over the canvas while the question is open.
            if (cupidAtPointer(event) === idiaGallery) selectIdiaInScene(idiaGallery);
        });

        sceneCanvas.addEventListener('pointerup', (event) => {
            const press = cupidPress;
            cupidPress = null;
            if (!press || press.id !== event.pointerId || movedFromCupidPress(event, press)) return;
            const owner = cupidAtPointer(event);
            if (owner === idiaGallery || owner === idiaPlayerGallery) {
                selectIdiaInScene(owner);
            } else if (typeof owner === 'number') {
                selectCupidInScene(owner);
            }
        });

        const rosterToggleButton = document.getElementById('roster-toggle-btn');
        const rosterList = document.getElementById('roster-list');
        rosterToggleButton?.addEventListener('pointerdown', (event) => {
            event.stopPropagation();
        });
        rosterToggleButton?.addEventListener('click', (event) => {
            event.stopPropagation();
            if ((!tickerShown && !idiaSequence.active) || !rosterList) return;
            updateCupidRoster();
            rosterList.classList.add('visible');
            const isExpanded = rosterList.classList.toggle('roster-expanded');
            rosterList.toggleAttribute('inert', !isExpanded);
            rosterToggleButton.setAttribute('aria-expanded', String(isExpanded));
            rosterToggleButton.setAttribute('aria-label', isExpanded ? 'Hide CUPID roster' : 'Show CUPID roster');
            rosterList.setAttribute('aria-hidden', String(!isExpanded));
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
            playSpeechBubbleSound();
        });

        rosterItems.forEach((item, index) => {
            item.addEventListener('click', () => {
                if (guardsById[index] && (tickerShown || idiaSequence.active) && !cupidNameSequenceActive) {
                    closeRosterList();
                    openCupidIdCard(index, false, true);
                    playSpeechBubbleSound();
                }
            });
        });

        const infoBtn = document.getElementById('info-btn');
        const infoModal = document.getElementById('info-modal');
        document.getElementById('mute-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            setMuted(!isMuted);
        });

        if (infoBtn && infoModal) {
            let audioWasRunningBeforeInfo = false;
            const pauseSceneForInfo = () => {
                document.body.classList.add('episode-info-modal-open');
                guards.forEach((guard) => {
                    guard.speechBubble?.classList.remove('visible', 'dialogue-line');
                });
                document.querySelectorAll('.price-star-callout').forEach((callout) => callout.remove());
                const comicText = document.getElementById('comic-text');
                if (comicText) comicText.textContent = '';
                audioWasRunningBeforeInfo = audioCtx?.state === 'running';
                if (audioWasRunningBeforeInfo) audioCtx?.suspend().catch(() => {});
                window.dispatchEvent(new Event('venus-info-modal-open'));
            };
            const resumeSceneAfterInfo = () => {
                document.body.classList.remove('episode-info-modal-open');
                if (audioWasRunningBeforeInfo && !isPaused) resumeAudioContext();
                audioWasRunningBeforeInfo = false;
                window.dispatchEvent(new Event('venus-info-modal-close'));
                processStarburstQueue();
                playQueuedCartLaughter();
                infoBtn.focus({ preventScroll: true });
            };
            const closeInfoModal = () => {
                infoModal.classList.remove('visible');
                infoModal.setAttribute('aria-hidden', 'true');
                resumeSceneAfterInfo();
            };
            infoBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                pauseSceneForInfo();
                infoModal.classList.add('visible');
                infoModal.setAttribute('aria-hidden', 'false');
                infoModal.focus({ preventScroll: true });
            });
            document.getElementById('info-modal-close')?.addEventListener('click', (event) => {
                event.stopPropagation();
                closeInfoModal();
            });
            infoModal.addEventListener('click', (event) => {
                if (event.target === infoModal) closeInfoModal();
            });
            document.addEventListener('keydown', (event) => {
                if (event.key === 'Escape' && infoModal.classList.contains('visible')) {
                    closeInfoModal();
                }
            });
        }

        // Interface feedback stays audible when controls pause the scene audio context.
        const controlClickAudio = new Audio('/start.mp3');
        controlClickAudio.preload = 'auto';
        document.querySelectorAll('#roster-toggle-btn, #episode-scene-map button, #info-btn, #venus-cart > button, #pause-play-btn, #mute-btn').forEach(button => {
            button.addEventListener('click', () => {
                controlClickAudio.pause();
                controlClickAudio.currentTime = 0;
                if (isMuted || performanceNoticeTimeout !== null) return;
                controlClickAudio.volume = globalVolume;
                controlClickAudio.play().catch(() => {});
            });
        });
        window.addEventListener('pagehide', () => controlClickAudio.pause());

        animate();
    
