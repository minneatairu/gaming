'use client';

import GameButton from '@/components/GameButton';
import GameSettings from '@/components/venus-scene/GameSettings';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createTitleTextShadow, TITLE_TEXT_COLORS } from '@/lib/title-theme';

import { characterShadow } from '../../public/episode-one/character-shadow';
import { INTRO_TIMING } from '../../public/episode-one/intro-cinematic';
import MissionBriefing from './MissionBriefing';
import IntroCinematicOverlay, { INITIAL_INTRO_STATE, type IntroCinematicState } from './IntroCinematicOverlay';
import CinematicLetterbox from './CinematicLetterbox';
import LoadingScreen from './LoadingScreen';
import { LOADING_FADE_OUT_MS, LOADING_MIN_DISPLAY_MS } from './loadingScreenAssets';
import Runway from './Runway';
import {
  computeMatchedLineFontSize,
  detectControllerKind,
  getTitleStartPrompt,
  isTitleStartKey,
  shouldIgnoreTitleStartTarget,
  type ControllerKind,
} from './titleStart';
import { readPreferences, volume } from '../../public/episode-one/preferences';
import { AuctionContext, AuctionEligibilityContext, RestitutionFmContext } from './AuctionItem';
import { SocietyMissionContext } from './SocietyMissionContext';
import {
  clearMissionFromStorage,
  createSocietyMission,
  evaluatePlaythroughAchievability,
  isDevelopmentTestingEnabled,
  logSocietyMission,
  resolveDevMissionOverride,
  restoreMissionForRetry,
  saveMissionToStorage,
  serializeBeneficiaryIdsParam,
  type SocietyMission,
} from '@/lib/society';
import { createRestitutionFmBronzeSelection, type BronzeSelection } from './restitutionFmBronzeSelection';
import { RestitutionFmBroadcastDirector, connectBroadcastDirectorToGameplay } from './restitutionFmBroadcastDirector';
import items from '../auctioneer/items.json';

const briefingFadeOutMs = 600;
// Shared by the gameplay HUD and the intro, which are sibling elements.
const labelStyle = { '--venus-shadow': characterShadow(Math.PI / 4) } as CSSProperties;

type Screen = 'title' | 'loading' | 'cinematic' | 'mission' | 'hold' | 'retry';
type BriefingPhase = 'idle' | 'showing' | 'fading' | 'handoff';

type EpisodeSceneApi = {
  beginEpisode: () => void;
  startIntroCinematic?: (options?: { replay?: boolean }) => unknown;
  startMissionBriefing?: (options?: { beneficiaryIds?: string[] }) => unknown;
  setMissionBriefingReveal?: (count: number) => void;
  beginGameplayHandoff?: () => Promise<void>;
  skipIntroCinematic?: () => unknown;
  stopIntroCinematic?: (options?: { restoreGameplay?: boolean; preservePose?: boolean }) => void;
  subscribeIntroCinematic?: (listener: (state: IntroCinematicState) => void) => () => void;
  openSocietyPreview?: () => Promise<boolean>;
  closeSocietyPreview?: () => boolean;
  runSocietyBenchmark?: (options?: { sampleCount?: number }) => Promise<unknown>;
  getSocietyEnsemble?: () => unknown;
  getSocietyColorPresets?: () => {
    getAll: () => Record<string, { baseColor: string; spotColor: string }>;
    set: (memberId: string, update: { baseColor?: string; spotColor?: string }) => unknown;
    reset: (memberId?: string | null) => unknown;
  };
  ensureSocietyPortraits?: (options?: { force?: boolean }) => Promise<Record<string, string>>;
  getSocietyPortraits?: () => Record<string, string>;
};

export default function EpisodeEntry({ children }: { children: ReactNode }) {
  const [initialScreen, setInitialScreen] = useState<Screen>('title');
  const [replayScreen, setReplayScreen] = useState<Screen | null>(null);
  const replay = useRef<HTMLDialogElement>(null);
  const replaying = replayScreen !== null;
  const screen = replayScreen ?? initialScreen;
  const setScreen = replaying ? setReplayScreen : setInitialScreen;
  const [nextScreen, setNextScreen] = useState<Screen | null>(null);
  const [reduced, setReduced] = useState(false);
  useEffect(() => setReduced(readPreferences().reduced), []);

  const [cinematicState, setCinematicState] = useState<IntroCinematicState>(INITIAL_INTRO_STATE);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneAssetsReady, setSceneAssetsReady] = useState(false);
  const sceneAssetsReadyRef = useRef(false);
  const [loadingMinElapsed, setLoadingMinElapsed] = useState(false);
  const [cinematicPrepared, setCinematicPrepared] = useState(false);
  const [titlePromptReady, setTitlePromptReady] = useState(false);
  const [controllerKind, setControllerKind] = useState<ControllerKind>('none');
  const skipRequestedRef = useRef(false);
  const cinematicStartedRef = useRef(false);
  const titleTransitionTimerRef = useRef<number | null>(null);
  const loadingMinTimerRef = useRef<number | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleTopRef = useRef<HTMLSpanElement>(null);
  const titleBottomRef = useRef<HTMLSpanElement>(null);

  const page = useRef<HTMLDivElement>(null);
  const advance = useCallback((next: Screen) => {
    if (nextScreen) return;
    if (!page.current || reduced || typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      setScreen(next);
    } else {
      setNextScreen(next);
    }
  }, [nextScreen, reduced, setScreen]);

  useEffect(() => {
    if (screen === 'cinematic') return;
    page.current?.focus({ preventScroll: true });
    page.current?.parentElement?.scrollTo(0, 0);
  }, [screen]);

  const [started, setStarted] = useState(false);
  // Keep the same scene mounted across the cinematic, HOLD, reconsideration, and gameplay.
  const [preparing, setPreparing] = useState(false);
  const preparedScene = useRef<Promise<EpisodeSceneApi> | null>(null);
  const introScenePromise = useRef<Promise<EpisodeSceneApi> | null>(null);
  const sceneApiRef = useRef<EpisodeSceneApi | null>(null);
  const entering = initialScreen === 'mission';
  const retrying = initialScreen === 'retry';
  const [fading, setFading] = useState(false);
  const [briefingPhase, setBriefingPhase] = useState<BriefingPhase>('idle');
  const briefingStartedRef = useRef(false);
  const missionRevealRef = useRef(0);
  const playPostedRef = useRef(false);
  const [countComplete, setCountComplete] = useState(false);
  const [sceneError, setSceneError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [mission, setMission] = useState<SocietyMission | null>(null);

  useEffect(() => {
    if (!preparing || preparedScene.current) return;
    const baseUrl = '/episode-one.js?v=shoulders-v1';
    const baseBackoffMs = [1200, 2600, 5000, 9000, 14000];
    const rateLimitBackoffMs = [3000, 6000, 10000, 15000, 20000];

    const parseRetryAfterMs = (header: string | null): number | null => {
      if (!header) return null;
      const seconds = Number(header.trim());
      if (Number.isFinite(seconds) && seconds > 0) {
        return Math.min(25000, Math.max(1500, Math.round(seconds * 1000)));
      }
      const dateMs = Date.parse(header);
      if (Number.isFinite(dateMs)) {
        const delta = dateMs - Date.now();
        if (delta > 0) return Math.min(25000, Math.max(1500, delta));
      }
      return null;
    };

    const waitMs = (ms: number) => new Promise<void>(resolve => {
      window.setTimeout(resolve, ms);
    });

    const importWithRetry = async (): Promise<EpisodeSceneApi & { ready: Promise<void> }> => {
      // Let the title fade-out, letterbox slide-in, and walking-leg canvas paint cleanly
      // before kicking off heavy 3D module evaluation and WebGL context creation.
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        await new Promise<void>(resolve => {
          window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
        });
      }
      let lastError: unknown;
      const totalAttempts = baseBackoffMs.length + 1;
      for (let attempt = 0; attempt < totalAttempts; attempt++) {
        // After a failed ES module import, browsers cache the rejected specifier per exact URL,
        // so append a deterministic retry parameter on subsequent attempts.
        const url = attempt === 0 ? baseUrl : `${baseUrl}&retry=${attempt}`;
        let nextDelayMs = baseBackoffMs[attempt] ?? 10000;
        try {
          if (attempt > 0) {
            // Lightweight readiness check avoids launching a full ~45-module burst while 429 is active.
            const probe = await fetch(baseUrl, { method: 'HEAD', cache: 'default' });
            if (probe.status === 429) {
              const retryAfter = parseRetryAfterMs(probe.headers?.get?.('retry-after') ?? null);
              nextDelayMs = retryAfter ?? rateLimitBackoffMs[Math.min(attempt - 1, rateLimitBackoffMs.length - 1)];
              throw new TypeError('Failed to fetch module (429)');
            }
            if (!probe.ok && probe.status !== 405) {
              throw new TypeError(`Failed to fetch module (${probe.status})`);
            }
          }
          return await import(/* webpackIgnore: true */ url);
        } catch (error) {
          lastError = error;
          const reason = error instanceof Error ? error.message : '';
          const isRateLimited = /\b429\b/.test(reason);
          const transientFetch = error instanceof TypeError && /fetch|import|module|load|network|429/i.test(reason);
          if (!transientFetch || attempt === totalAttempts - 1) throw error;
          const delay = isRateLimited
            ? Math.max(nextDelayMs, rateLimitBackoffMs[Math.min(attempt, rateLimitBackoffMs.length - 1)])
            : nextDelayMs;
          const jitter = Math.round(Math.random() * 450);
          await waitMs(delay + jitter);
        }
      }
      throw lastError;
    };
    const loaded = importWithRetry().then((module: EpisodeSceneApi & { ready: Promise<void> }) => {
      const api: EpisodeSceneApi = {
        beginEpisode: module.beginEpisode,
        startIntroCinematic: module.startIntroCinematic,
        startMissionBriefing: module.startMissionBriefing,
        setMissionBriefingReveal: module.setMissionBriefingReveal,
        beginGameplayHandoff: module.beginGameplayHandoff,
        skipIntroCinematic: module.skipIntroCinematic,
        stopIntroCinematic: module.stopIntroCinematic,
        subscribeIntroCinematic: module.subscribeIntroCinematic,
        openSocietyPreview: module.openSocietyPreview,
        closeSocietyPreview: module.closeSocietyPreview,
        runSocietyBenchmark: module.runSocietyBenchmark,
        getSocietyEnsemble: module.getSocietyEnsemble,
        getSocietyColorPresets: module.getSocietyColorPresets,
        ensureSocietyPortraits: module.ensureSocietyPortraits,
        getSocietyPortraits: module.getSocietyPortraits,
      };
      sceneApiRef.current = api;
      setSceneError(null);
      setSceneReady(true);
      return { api, ready: module.ready };
    });
    const introReady = loaded.then(({ api }) => api);
    introReady.catch(() => {});
    introScenePromise.current = introReady;
    const scene = loaded.then(async ({ api, ready }) => {
      await ready;
      sceneAssetsReadyRef.current = true;
      setSceneAssetsReady(true);
      return api;
    });
    preparedScene.current = scene;
    // A failed preload must not trap the intro or prevent HOLD.
    scene.catch(error => {
      preparedScene.current = null;
      introScenePromise.current = null;
      sceneAssetsReadyRef.current = false;
      setSceneAssetsReady(false);
      console.error('Scene initialization failed', error);
      const reason = error instanceof Error ? error.message : '';
      setSceneError(
        reason === 'WebGL initialization failed' ? 'WebGL couldn’t start. Enable browser hardware acceleration and reload.'
          : reason === 'Venus could not load' ? 'Venus’s character model couldn’t load. Reload to try again.'
          : reason === 'CUPID models could not load' ? 'The CUPID character models couldn’t load. Reload to try again.'
          : /\b429\b/.test(reason) ? 'The server is temporarily busy loading 3D files. Wait a moment and try again.'
          : error instanceof TypeError && /fetch|import|module|load|network/i.test(reason) ? 'The scene’s 3D files couldn’t download. Reload to try again.'
          : 'The scene encountered a startup error. Reload to try again.',
      );
    });
  }, [preparing, loadAttempt]);

  // Connect the live in-engine cinematic controller whenever the cinematic screen is active
  // or being prepared directly underneath the loading screen right before its 500ms fade-out.
  useEffect(() => {
    const activeCinematicScreen =
      (screen === 'cinematic' || (screen === 'loading' && cinematicPrepared)) && (!started || replaying);
    if (!activeCinematicScreen) {
      cinematicStartedRef.current = false;
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    const attach = (api: EpisodeSceneApi) => {
      if (cancelled) return;
      unsubscribe = api.subscribeIntroCinematic?.(nextState => {
        if (!cancelled) setCinematicState(nextState);
      });
      if (!cinematicStartedRef.current) {
        cinematicStartedRef.current = true;
        if (skipRequestedRef.current && !replaying) {
          api.skipIntroCinematic?.();
        } else {
          api.startIntroCinematic?.({ replay: replaying });
        }
      }
    };

    if (sceneApiRef.current) {
      attach(sceneApiRef.current);
    } else if (introScenePromise.current) {
      void introScenePromise.current.then(attach).catch(() => {});
    }

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [cinematicPrepared, replaying, screen, started]);

  const playSession = useRef<string | null>(null);
  // Keep the existing live Igùn Street cinematic and prepare its gameplay handoff.
  useEffect(() => {
    if (!(entering && !started)) {
      if (!entering || started) briefingStartedRef.current = false;
      return;
    }
    let cancelled = false;
    const startBriefing = (api: EpisodeSceneApi) => {
      if (cancelled || briefingStartedRef.current) return;
      briefingStartedRef.current = true;
      api.startMissionBriefing?.({ beneficiaryIds: mission?.beneficiaryIds });
      api.setMissionBriefingReveal?.(missionRevealRef.current);
    };
    if (sceneApiRef.current) {
      startBriefing(sceneApiRef.current);
    } else if (introScenePromise.current) {
      void introScenePromise.current.then(startBriefing).catch(() => {});
    }
    return () => { cancelled = true; };
  }, [entering, mission, started]);

  const revealMissionMembers = useCallback((count: number) => {
    missionRevealRef.current = count;
    sceneApiRef.current?.setMissionBriefingReveal?.(count);
  }, []);

  useEffect(() => {
    if (!(retrying || (entering && countComplete)) || !preparedScene.current) return;
    let disposed = false;
    let fadeTimer: number | undefined;
    const isReduced = reduced || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

    const recordGamePlay = () => {
      if (playPostedRef.current) return;
      playPostedRef.current = true;
      playSession.current ??= globalThis.crypto?.randomUUID?.() ?? null;
      if (!playSession.current) return;
      void fetch('/api/game-plays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: playSession.current }),
        keepalive: true,
      }).catch(() => {});
    };

    const run = async () => {
      try {
        if (retrying) {
          const api = await preparedScene.current!;
          if (disposed) return;
          api.beginEpisode();
          setStarted(true);
        } else {
          const api = await preparedScene.current!;
          if (disposed) return;

          // Fade the unified mission screen before the existing gameplay handoff.
          setBriefingPhase('fading');
          if (!isReduced) {
            await new Promise<void>(resolve => {
              fadeTimer = window.setTimeout(resolve, briefingFadeOutMs);
            });
          }
          if (disposed) return;

          // Retract the cinematic letterbox bars as the camera glides into third-person gameplay behind Venus.
          setBriefingPhase('handoff');
          if (api.beginGameplayHandoff) {
            await api.beginGameplayHandoff();
          }
          if (disposed) return;

          api.beginEpisode();
          setFading(true);
        }

        recordGamePlay();
      } catch (error) {
        if (disposed) return;
        console.error('Could not enter the scene', error);
        setSceneError(previous => previous ?? 'The scene couldn’t start. Reload to try again.');
      }
    };
    void run();
    return () => {
      disposed = true;
      window.clearTimeout(fadeTimer);
    };
  }, [entering, countComplete, retrying, reduced]);

  const [auction, setAuction] = useState<typeof items>([]);
  const [eligibleIds, setEligibleIds] = useState<string[]>([]);
  const [fmSessionEnabled, setFmSessionEnabled] = useState(false);
  const [fmDirector, setFmDirector] = useState<RestitutionFmBroadcastDirector<(typeof items)[number]> | null>(null);
  const bronzeSelectionRef = useRef<BronzeSelection<(typeof items)[number]> | null>(null);
  const bronzeRoundRef = useRef(0);
  const fundingTotalRef = useRef(0);
  const showBronzeRound = (selection: BronzeSelection<(typeof items)[number]>, round: number) => {
    const eligible = selection.eligible.slice(round * 16, (round + 1) * 16);
    const lots = [...eligible, ...selection.ineligible];
    setEligibleIds(eligible.map(item => item.price_id));
    setAuction(lots);
    return lots;
  };
  const fmStageSelection = (selection: BronzeSelection<(typeof items)[number]>, round: number, remainingOnly = false): BronzeSelection<(typeof items)[number]> => {
    const eligible = selection.eligible.slice(round * 16, (round + 1) * 16)
      .filter(item => !remainingOnly || (!soldLotIdsRef.current.has(item.price_id) && !cupidCollectedLotIdsRef.current.has(item.price_id)));
    return {
      fundingGoalUSD: selection.fundingGoalUSD, eligible, ineligible: selection.ineligible,
      announcedIds: new Set(), unannouncedIds: new Set(eligible.map(item => item.price_id)),
      collectedIds: new Set(), extractingIds: new Set(),
    };
  };
  const createFmDirector = (selection: BronzeSelection<(typeof items)[number]>, remainingOnly = false) => {
    const director = new RestitutionFmBroadcastDirector(fmStageSelection(selection, bronzeRoundRef.current, remainingOnly), {
      deferEligibilityUntilPlayback: true,
      initialDelayMs: 1_000,
      onEvent: event => {
        if (event.type === 'announcement-request') window.dispatchEvent(new CustomEvent('venus-fm-announcement-request', { detail: { id: event.bronze.price_id } }));
        if (event.type === 'announcement') window.dispatchEvent(new CustomEvent('venus-fm-announced', { detail: { id: event.bronze.price_id, title: event.bronze.object_name, text: event.announcement.text } }));
        if (event.type === 'funding-complete') window.dispatchEvent(new Event('venus-fm-complete'));
      },
    });
    if (fundingTotalRef.current > 0) director.updateFunding(fundingTotalRef.current);
    return director;
  };
  const createFmDirectorRef = useRef(createFmDirector);
  createFmDirectorRef.current = createFmDirector;
  const createBronzeSession = (fundingGoalUSD: number, fmEnabled: boolean) => {
    const selection = createRestitutionFmBronzeSelection(items, { fundingGoalUSD });
    bronzeSelectionRef.current = selection;
    bronzeRoundRef.current = 0;
    fundingTotalRef.current = 0;
    if (fmEnabled) {
      setFmDirector(createFmDirector(selection));
    } else {
      setFmDirector(null);
    }
    return showBronzeRound(selection, 0);
  };
  useEffect(() => {
    if (!preparing) return;
    const fundDialog = document.getElementById('fund-decision');
    if (!fundDialog) return;
    const disconnect = fmDirector ? connectBroadcastDirectorToGameplay(fmDirector, window, fundDialog) : null;
    const ready = () => fmDirector?.start();
    let tutorialSuspended = false;
    const tutorial = (event: Event) => {
      const detail = (event as CustomEvent<{ active?: boolean; suspended?: boolean }>).detail;
      tutorialSuspended = Boolean(detail?.active || detail?.suspended);
      if (!tutorialSuspended) fmDirector?.resume('cinematic');
    };
    // The first announcement follows the briefing even for a first-time player.
    // Hold later broadcasts while the tutorial uses the same voice player.
    const announced = () => { if (tutorialSuspended) fmDirector?.interrupt('cinematic'); };
    const fundingProgress = (event: Event) => {
      const total = (event as CustomEvent<{ totalProceedsUSD?: number }>).detail?.totalProceedsUSD;
      if (typeof total !== 'number') return;
      fundingTotalRef.current = total;
      if (bronzeRoundRef.current + 1 < Math.ceil((bronzeSelectionRef.current?.eligible.length ?? 0) / 16) &&
          total >= (bronzeRoundRef.current + 1) * 17145) {
        window.dispatchEvent(new Event('venus-advance-auction-round'));
      }
    };
    fundDialog.addEventListener('bronze-sold', fundingProgress);
    const gameOver = () => fmDirector?.stop();
    window.addEventListener('venus-gameplay-ready', ready);
    window.addEventListener('venus-tutorial-change', tutorial);
    window.addEventListener('venus-fm-announced', announced);
    window.addEventListener('venus-game-over', gameOver);
    if (document.querySelector('.episode-one')?.getAttribute('data-gameplay-ready') === 'true') ready();
    return () => {
      fundDialog.removeEventListener('bronze-sold', fundingProgress);
      window.removeEventListener('venus-gameplay-ready', ready);
      window.removeEventListener('venus-tutorial-change', tutorial);
      window.removeEventListener('venus-fm-announced', announced);
      window.removeEventListener('venus-game-over', gameOver);
      disconnect?.();
    };
  }, [fmDirector, preparing]);

  useEffect(() => {
    const toggle = (event: Event) => {
      const enabled = Boolean((event as CustomEvent<{ enabled?: boolean }>).detail?.enabled);
      const selection = bronzeSelectionRef.current;
      if (!preparing || !selection || enabled === fmSessionEnabled) return;
      if (enabled) setFmDirector(createFmDirectorRef.current(selection, true));
      else { fmDirector?.stop(); setFmDirector(null); }
      setFmSessionEnabled(enabled);
      window.dispatchEvent(new CustomEvent('venus-fm-mode-changed', { detail: { enabled } }));
    };
    window.addEventListener('venus-fm-toggle', toggle);
    return () => window.removeEventListener('venus-fm-toggle', toggle);
  }, [preparing, fmSessionEnabled, fmDirector]);
  const soldLotIdsRef = useRef<Set<string>>(new Set());
  const cupidCollectedLotIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const onPickup = (event: Event) => {
      const id = (event as CustomEvent<{ id?: unknown }>).detail?.id;
      if (typeof id === 'string' && id) soldLotIdsRef.current.add(id);
    };
    const onCupidCollect = (event: Event) => {
      const id = (event as CustomEvent<{ id?: unknown }>).detail?.id;
      if (typeof id === 'string' && id) cupidCollectedLotIdsRef.current.add(id);
    };
    window.addEventListener('bbl-fund-pickup', onPickup);
    window.addEventListener('venus-cupid-bronze-collected', onCupidCollect);
    return () => {
      window.removeEventListener('bbl-fund-pickup', onPickup);
      window.removeEventListener('venus-cupid-bronze-collected', onCupidCollect);
    };
  }, []);

  // Temporary development-only balance/testing + Society character preview hooks (never alters production gameplay).
  useEffect(() => {
    if (!isDevelopmentTestingEnabled() || typeof window === 'undefined') return;
    const win = window as Window & {
      __societyDev?: {
        getMission: () => SocietyMission | null;
        getSoldLotIds: () => string[];
        getCupidCollectedLotIds: () => string[];
        getAchievability: (remainingTargetUSD?: number) => ReturnType<typeof evaluatePlaythroughAchievability>;
        testWithCount: (count: number) => void;
        openPreview: () => Promise<boolean>;
        closePreview: () => boolean;
        runBenchmark: (options?: { sampleCount?: number }) => Promise<unknown>;
        getEnsemble: () => unknown;
        getColorPresets: () => Record<string, { baseColor: string; spotColor: string }> | null;
        setMemberColors: (memberId: string, update: { baseColor?: string; spotColor?: string }) => unknown;
        resetColors: (memberId?: string | null) => unknown;
      };
    };
    win.__societyDev = {
      getMission: () => mission,
      getSoldLotIds: () => [...soldLotIdsRef.current],
      getCupidCollectedLotIds: () => [...cupidCollectedLotIdsRef.current],
      getAchievability: (remainingTargetUSD?: number) => evaluatePlaythroughAchievability({
        catalogue: items,
        soldIds: soldLotIdsRef.current,
        cupidCollectedIds: cupidCollectedLotIdsRef.current,
        currentRoundValidIds: auction.map(item => item.price_id),
        remainingTargetUSD: remainingTargetUSD ?? mission?.fundingTargetUSD ?? 0,
      }),
      testWithCount: (count: number) => {
        const clamped = Math.max(1, Math.min(5, Math.trunc(count)));
        const url = new URL(window.location.href);
        url.searchParams.delete('societyBeneficiaries');
        url.searchParams.set('societyCount', String(clamped));
        url.searchParams.delete('societyIncludeVenus');
        window.location.assign(url.toString());
      },
      openPreview: async () => {
        setStarted(true);
        const api = sceneApiRef.current ?? (preparedScene.current ? await preparedScene.current : null);
        return Boolean(await api?.openSocietyPreview?.());
      },
      closePreview: () => Boolean(sceneApiRef.current?.closeSocietyPreview?.()),
      runBenchmark: async (options?: { sampleCount?: number }) => {
        setStarted(true);
        const api = sceneApiRef.current ?? (preparedScene.current ? await preparedScene.current : null);
        return api?.runSocietyBenchmark?.(options) ?? null;
      },
      getEnsemble: () => sceneApiRef.current?.getSocietyEnsemble?.() ?? null,
      getColorPresets: () => sceneApiRef.current?.getSocietyColorPresets?.().getAll() ?? null,
      setMemberColors: (memberId: string, update: { baseColor?: string; spotColor?: string }) =>
        sceneApiRef.current?.getSocietyColorPresets?.().set(memberId, update) ?? null,
      resetColors: (memberId: string | null = null) =>
        sceneApiRef.current?.getSocietyColorPresets?.().reset(memberId) ?? null,
    };
    return () => {
      delete win.__societyDev;
    };
  }, [auction, mission]);

  // Allow direct dev entry to the 5-member Igùn Street preview via ?societyPreview=1.
  useEffect(() => {
    if (!isDevelopmentTestingEnabled() || typeof window === 'undefined' || !sceneReady) return;
    const params = new URLSearchParams(window.location.search);
    const previewParam = params.get('societyPreview');
    if (previewParam !== '1' && previewParam !== 'true') return;
    let cancelled = false;
    setStarted(true);
    void (async () => {
      const api = sceneApiRef.current ?? (preparedScene.current ? await preparedScene.current : null);
      if (!cancelled) await api?.openSocietyPreview?.();
    })();
    return () => { cancelled = true; };
  }, [sceneReady]);

  useEffect(() => {
    const retryPrefix = '#retry=';
    if (!window.location?.hash.startsWith(retryPrefix)) return;
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(url.hash.slice(1));
    const ids = hashParams.get('retry')?.split(',') ?? [];
    const beneficiariesParam = hashParams.get('beneficiaries');
    url.hash = '';
    window.history.replaceState(window.history.state, '', url);
    if (!ids.length) return;
    const restoredMission = restoreMissionForRetry(beneficiariesParam);
    if (restoredMission) {
      saveMissionToStorage(restoredMission);
      logSocietyMission(restoredMission, 'chapter-restart');
      setMission(restoredMission);
    }
    soldLotIdsRef.current.clear();
    cupidCollectedLotIdsRef.current.clear();
    const enabled = readPreferences().fmGameplay;
    setFmSessionEnabled(enabled);
    createBronzeSession(restoredMission?.fundingTargetUSD ?? 17145, enabled);
    setPreparing(true);
    setInitialScreen('retry');
  }, []);

  useEffect(() => {
    const handleAdvanceRound = () => {
      if (document.querySelector('.episode-one')?.getAttribute('data-mission-suspended') === 'true') return;
      const selection = bronzeSelectionRef.current;
      if (!selection || bronzeRoundRef.current + 1 >= Math.ceil(selection.eligible.length / 16)) {
        window.dispatchEvent(new Event('venus-auction-pool-exhausted'));
        return;
      }
      bronzeRoundRef.current++;
      const nextRound = showBronzeRound(selection, bronzeRoundRef.current);
      if (fmDirector) {
        const total = fmDirector.snapshot.accumulatedUSD;
        fmDirector.beginStage(fmStageSelection(selection, bronzeRoundRef.current), total);
        fmDirector.start();
      }
      window.dispatchEvent(new CustomEvent('venus-auction-round-advanced', {
        detail: { lots: nextRound },
      }));
    };
    window.addEventListener('venus-advance-auction-round', handleAdvanceRound);
    return () => window.removeEventListener('venus-advance-auction-round', handleAdvanceRound);
  }, [fmDirector]);

  const [supporters, setSupporters] = useState<number | null>(null);
  const [hold, setHold] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const submitting = useRef(false);
  const showingHold = screen === 'hold';
  // A successful HOLD is already included in the cumulative total.
  const otherHolds = hold === null ? null : Math.max(0, hold - 1).toLocaleString('en-US');

  useEffect(() => {
    if (!showingHold) return;
    const controller = new AbortController();
    let timer: number;
    async function refresh() {
      try {
        const response = await fetch('/api/decision', { cache: 'no-store', signal: controller.signal });
        const data = await response.json();
        if (!controller.signal.aborted && response.ok && Number.isSafeInteger(data.hold)) {
          setHold(data.hold);
        }
      } catch {
        // Keep the most recent confirmed total during temporary outages.
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, 2000);
      }
    }
    timer = window.setTimeout(refresh, 2000);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [showingHold]);

  async function recordDecision(choice: 'FUND' | 'HOLD') {
    const key = 'bbl-intro-visitor';
    const visitor = localStorage.getItem(key) || crypto.randomUUID();
    localStorage.setItem(key, visitor);
    const response = await fetch('/api/decision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitor, choice }),
      signal: AbortSignal.timeout(choice === 'FUND' ? 4000 : 12000),
    });
    if (!response.ok) throw new Error('Decision unavailable');
    const data = await response.json();
    if (!Number.isSafeInteger(data.hold)) throw new Error('Invalid count');
    return data;
  }

  async function decide(choice: 'FUND' | 'HOLD') {
    if (submitting.current || entering || nextScreen) return;
    if (choice === 'FUND' && readPreferences().fullscreen && document.fullscreenEnabled && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    submitting.current = true;
    setPending(true);
    setFailed(false);
    try {
      let data: { hold?: number; fund?: number | null } = {};
      try {
        data = await recordDecision(choice);
      } catch (error) {
        // HOLD shows the recorded total. FUND only feeds a counter, so an outage must not block the game.
        if (choice === 'HOLD') throw error;
      }
      if (choice === 'HOLD') {
        clearMissionFromStorage();
        setMission(null);
        setHold(data.hold!);
        setScreen('hold');
      } else {
        const devOverride = typeof window !== 'undefined'
          ? resolveDevMissionOverride(window.location?.search)
          : null;
        const nextMission = devOverride ?? createSocietyMission();
        saveMissionToStorage(nextMission);
        logSocietyMission(nextMission, devOverride ? 'dev-override' : 'new-playthrough');
        soldLotIdsRef.current.clear();
        cupidCollectedLotIdsRef.current.clear();
        setMission(nextMission);
        setSupporters(typeof data.fund === 'number' && Number.isSafeInteger(data.fund) && data.fund >= 0 ? data.fund : null);
        const enabled = readPreferences().fmGameplay;
        setFmSessionEnabled(enabled);
        createBronzeSession(nextMission.fundingTargetUSD, enabled);
        briefingStartedRef.current = false;
        missionRevealRef.current = 0;
        playPostedRef.current = false;
        setCountComplete(false);
        setBriefingPhase('idle');
        setScreen('mission');
        setBriefingPhase('showing');
      }
    } catch {
      setFailed(true);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const handleRetryLoad = useCallback(() => {
    setSceneError(null);
    sceneAssetsReadyRef.current = false;
    setSceneAssetsReady(false);
    setPreparing(true);
    setLoadAttempt(attempt => attempt + 1);
  }, []);

  const titleStartAudio = useRef<HTMLAudioElement | null>(null);
  const titleStartSoundPlayed = useRef(false);
  useEffect(() => {
    if (screen !== 'title') return;
    titleStartSoundPlayed.current = false;
    if (typeof Audio !== 'undefined' && !titleStartAudio.current) {
      titleStartAudio.current = new Audio('/episode-one/leopard.mp3');
      titleStartAudio.current.preload = 'auto';
    }
  }, [screen]);

  const handlePlay = useCallback(() => {
    if (nextScreen === 'loading' || nextScreen === 'cinematic') return;
    if (screen === 'title' && !titleStartSoundPlayed.current && typeof Audio !== 'undefined') {
      titleStartSoundPlayed.current = true;
      const level = volume(readPreferences(), 'effects');
      if (level > 0) {
        const sound = titleStartAudio.current ??= new Audio('/episode-one/leopard.mp3');
        sound.volume = level;
        sound.currentTime = 0;
        void sound.play().catch(() => {});
      }
    }
    skipRequestedRef.current = false;
    cinematicStartedRef.current = false;
    setFailed(false);
    setSceneError(null);
    setCinematicState(INITIAL_INTRO_STATE);
    setLoadingMinElapsed(false);
    setCinematicPrepared(false);
    // Begin asset preloading immediately without waiting for any fade-in animation.
    setPreparing(true);
    if (!preparedScene.current && !sceneApiRef.current) {
      setLoadAttempt(attempt => attempt + 1);
    }
    const prefersReduced =
      reduced ||
      typeof window === 'undefined' ||
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    if (screen === 'title' && page.current && !prefersReduced) {
      setNextScreen('loading');
      if (titleTransitionTimerRef.current !== null) {
        window.clearTimeout(titleTransitionTimerRef.current);
      }
      titleTransitionTimerRef.current = window.setTimeout(() => {
        titleTransitionTimerRef.current = null;
        setScreen('loading');
        setNextScreen(null);
      }, 620);
    } else {
      setScreen('loading');
    }
  }, [nextScreen, reduced, screen, setScreen]);

  // Measure the 2.5-second minimum display duration from the moment the loading screen becomes visible.
  // On slower devices where assets finish later, this flag is already true so no extra delay is added.
  useEffect(() => {
    if (screen !== 'loading' || started || replaying) {
      if (loadingMinTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(loadingMinTimerRef.current);
        loadingMinTimerRef.current = null;
      }
      setLoadingMinElapsed(false);
      setCinematicPrepared(false);
      return;
    }
    if (loadingMinElapsed || loadingMinTimerRef.current !== null || typeof window === 'undefined') {
      return;
    }
    loadingMinTimerRef.current = window.setTimeout(() => {
      loadingMinTimerRef.current = null;
      setLoadingMinElapsed(true);
    }, LOADING_MIN_DISPLAY_MS);
  }, [loadingMinElapsed, replaying, screen, started]);

  const runwayExiting = screen === 'loading' && !started && !replaying &&
    sceneAssetsReady && sceneReady && loadingMinElapsed && !sceneError && !cinematicPrepared;
  const handleRunwayExit = useCallback(() => setCinematicPrepared(true), []);

  // After the opening cinematic is mounted and painted underneath (preventing any blank frame),
  // smoothly fade the loading screen out over 500ms directly into the live opening cinematic.
  useEffect(() => {
    if (screen !== 'loading' || started || replaying || !cinematicPrepared || sceneError || nextScreen === 'cinematic') {
      return;
    }
    const prefersReduced =
      reduced ||
      typeof window === 'undefined' ||
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    if (!page.current || prefersReduced) {
      setScreen('cinematic');
      return;
    }
    let rafA = 0;
    let rafB = 0;
    const startFadeOut = () => {
      setNextScreen('cinematic');
      if (titleTransitionTimerRef.current !== null) {
        window.clearTimeout(titleTransitionTimerRef.current);
      }
      titleTransitionTimerRef.current = window.setTimeout(() => {
        titleTransitionTimerRef.current = null;
        setScreen('cinematic');
        setNextScreen(null);
      }, LOADING_FADE_OUT_MS + 40);
    };
    if (typeof window.requestAnimationFrame === 'function') {
      rafA = window.requestAnimationFrame(() => {
        rafB = window.requestAnimationFrame(startFadeOut);
      });
    } else {
      startFadeOut();
    }
    return () => {
      if (rafA) window.cancelAnimationFrame(rafA);
      if (rafB) window.cancelAnimationFrame(rafB);
    };
  }, [cinematicPrepared, nextScreen, reduced, replaying, sceneError, screen, setScreen, started]);

  useEffect(() => () => {
    if (titleTransitionTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(titleTransitionTimerRef.current);
      titleTransitionTimerRef.current = null;
    }
    if (loadingMinTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(loadingMinTimerRef.current);
      loadingMinTimerRef.current = null;
    }
  }, []);

  const titleActive = screen === 'title' && !started && !replaying && !nextScreen;

  // Reveal the start prompt only after the existing 1.6s title animation completes.
  useEffect(() => {
    if (screen !== 'title' || started || replaying) return;
    const prefersReduced =
      reduced ||
      typeof window === 'undefined' ||
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    if (prefersReduced) {
      setTitlePromptReady(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setTitlePromptReady(true);
    }, 1650);
    return () => window.clearTimeout(timer);
  }, [reduced, replaying, screen, started]);

  // Resize the second title line ("Leopards") purely via font-size so its rendered
  // horizontal width matches "The Home" without horizontal stretching or tracking.
  useEffect(() => {
    if (screen !== 'title' || started || replaying || typeof window === 'undefined') return;
    const titleEl = titleRef.current;
    const topEl = titleTopRef.current;
    const bottomEl = titleBottomRef.current;
    if (!titleEl || !topEl || !bottomEl) return;

    let rafId = 0;
    const syncBottomFontSize = () => {
      const topWidth = topEl.getBoundingClientRect().width;
      const bottomWidth = bottomEl.getBoundingClientRect().width;
      const currentFontSize = Number.parseFloat(window.getComputedStyle(bottomEl).fontSize);
      const nextFontSize = computeMatchedLineFontSize(topWidth, bottomWidth, currentFontSize);
      if (nextFontSize === null) return;
      titleEl.style.setProperty('--intro-title-bottom-size', `${nextFontSize}px`);

      const refinedBottomWidth = bottomEl.getBoundingClientRect().width;
      if (Math.abs(refinedBottomWidth - topWidth) > 0.5) {
        const refinedFontSize = computeMatchedLineFontSize(topWidth, refinedBottomWidth, nextFontSize);
        if (refinedFontSize !== null) {
          titleEl.style.setProperty('--intro-title-bottom-size', `${refinedFontSize}px`);
        }
      }
    };

    const scheduleSync = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncBottomFontSize();
      });
    };

    syncBottomFontSize();

    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(scheduleSync)
      : null;
    observer?.observe(topEl);
    window.addEventListener('resize', scheduleSync);

    const fonts = document.fonts;
    let cancelled = false;
    if (fonts?.ready) {
      void fonts.ready.then(() => {
        if (!cancelled) syncBottomFontSize();
      });
    }
    fonts?.addEventListener?.('loadingdone', scheduleSync);

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', scheduleSync);
      fonts?.removeEventListener?.('loadingdone', scheduleSync);
    };
  }, [replaying, screen, started]);

  // Dynamically detect connected gamepads so the prompt displays PRESS A / ✕ TO START.
  useEffect(() => {
    if (screen !== 'title' || started || replaying || typeof window === 'undefined') return;
    const syncController = () => {
      try {
        setControllerKind(detectControllerKind(navigator.getGamepads?.()));
      } catch {
        setControllerKind('none');
      }
    };
    syncController();
    window.addEventListener('gamepadconnected', syncController);
    window.addEventListener('gamepaddisconnected', syncController);
    return () => {
      window.removeEventListener('gamepadconnected', syncController);
      window.removeEventListener('gamepaddisconnected', syncController);
    };
  }, [replaying, screen, started]);

  // Allow any non-navigation key to initiate gameplay directly once the prompt is revealed,
  // while keeping About / How to Play keyboard navigation and open modals completely safe.
  useEffect(() => {
    if (!titleActive || !titlePromptReady || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector?.('dialog[open]')) return;
      if (!isTitleStartKey(event)) return;
      if (shouldIgnoreTitleStartTarget(event.target, document.activeElement)) return;
      event.preventDefault();
      handlePlay();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlay, titleActive, titlePromptReady]);

  // Poll a connected controller for A / Cross (button 0) or Start (button 9) to begin.
  useEffect(() => {
    if (!titleActive || !titlePromptReady || controllerKind === 'none' || typeof window === 'undefined') return;
    let rafId = 0;
    let previousPressed = true;
    const poll = () => {
      let pressed = false;
      try {
        const pads = navigator.getGamepads?.() || [];
        for (let i = 0; i < pads.length; i++) {
          const pad = pads[i];
          if (!pad?.connected) continue;
          if (pad.buttons?.[0]?.pressed || pad.buttons?.[9]?.pressed) {
            pressed = true;
            break;
          }
        }
      } catch {
        pressed = false;
      }
      if (pressed && !previousPressed && !document.querySelector?.('dialog[open]')) {
        handlePlay();
        return;
      }
      previousPressed = pressed;
      rafId = window.requestAnimationFrame(poll);
    };
    rafId = window.requestAnimationFrame(poll);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [controllerKind, handlePlay, titleActive, titlePromptReady]);

  const handleSkipCinematic = useCallback(() => {
    skipRequestedRef.current = true;
    setFailed(false);
    setCinematicState({
      active: true,
      replay: false,
      shot: 7,
      phase: 'decision',
      subshot: 'hold',
      time: INTRO_TIMING.decisionSettledAt,
      actProgress: 1,
      zoomProgress: 1,
      statementOpacity: 0,
      decisionReady: true,
      replayComplete: false,
      ambience: 0.72,
      heelEmphasis: 1,
      settled: true,
    });
    sceneApiRef.current?.skipIntroCinematic?.();
  }, []);

  const handleReconsider = useCallback(() => {
    skipRequestedRef.current = true;
    cinematicStartedRef.current = false;
    setFailed(false);
    setCinematicState({
      active: true,
      replay: false,
      shot: 7,
      phase: 'decision',
      subshot: 'hold',
      time: INTRO_TIMING.decisionSettledAt,
      actProgress: 1,
      zoomProgress: 1,
      statementOpacity: 0,
      decisionReady: true,
      replayComplete: false,
      ambience: 0.72,
      heelEmphasis: 1,
      settled: true,
    });
    setScreen('cinematic');
    sceneApiRef.current?.skipIntroCinematic?.();
  }, [setScreen]);

  useEffect(() => {
    const page = document.documentElement;
    const clearKeyboardNavigation = () => { delete page.dataset.gameKeyboardNavigation; };
    const trackKeyboardNavigation = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      const menuControl = target instanceof Element &&
        target.closest('dialog, [role="tablist"], .game-menu-option, .intro-decision-options');
      if (event.key === 'Tab' || (menuControl && event.key.startsWith('Arrow'))) {
        page.dataset.gameKeyboardNavigation = 'true';
      } else if (!menuControl && /^(Arrow(?:Up|Down|Left|Right)|[wasd])$/i.test(event.key)) {
        clearKeyboardNavigation();
      }
    };
    // Capture real navigation before a dialog or menu moves focus internally.
    window.addEventListener('keydown', trackKeyboardNavigation, true);
    window.addEventListener('pointerdown', clearKeyboardNavigation, true);
    return () => {
      window.removeEventListener('keydown', trackKeyboardNavigation, true);
      window.removeEventListener('pointerdown', clearKeyboardNavigation, true);
      clearKeyboardNavigation();
    };
  }, []);

  const sceneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.inert = !started;
    if (started) scene.focus({ preventScroll: true });
  }, [started]);

  const beginReplay = useCallback(() => {
    const unified = document.getElementById('scene-settings') as HTMLDialogElement | null;
    if (!unified?.open || !replay.current || replay.current.open) return;
    if (unified?.open) window.dispatchEvent(new Event('venus-unified-resume'));
    replay.current.showModal();
    skipRequestedRef.current = false;
    cinematicStartedRef.current = false;
    setReduced(readPreferences().reduced);
    setCinematicState({ ...INITIAL_INTRO_STATE, replay: true });
    if (sceneApiRef.current) {
      cinematicStartedRef.current = true;
      sceneApiRef.current.startIntroCinematic?.({ replay: true });
    }
    setReplayScreen('cinematic');
  }, []);
  useEffect(() => {
    window.addEventListener('venus-replay-intro-request', beginReplay);
    return () => window.removeEventListener('venus-replay-intro-request', beginReplay);
  }, [beginReplay]);

  const openTitleModal = useCallback((section: 'GUIDE' | 'ABOUT', trigger: HTMLButtonElement | null) => {
    const dialog = document.getElementById('title-scene-settings') as HTMLDialogElement | null;
    if (!dialog || dialog.open) return;
    dialog.addEventListener('close', () => {
      // The footer links are excluded from title start keys. Restore focus to
      // the Start prompt so the next keyboard/controller action works at once.
      (document.getElementById('title-play') ?? trigger)?.focus({ preventScroll: true });
    }, { once: true });
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>(`#title-unified-tab-${section}`)?.click();
    dialog.querySelector<HTMLButtonElement>(`#title-unified-tab-${section}`)?.focus({ preventScroll: true });
  }, []);

  const exitReplay = useCallback(() => {
    sceneApiRef.current?.stopIntroCinematic?.({ restoreGameplay: true });
    cinematicStartedRef.current = false;
    setNextScreen(null);
    setReplayScreen(null);
    replay.current?.close();
  }, []);

  const colors = TITLE_TEXT_COLORS;
  const titleShadow = createTitleTextShadow(colors.shadow, 40);
  const titleColor = colors.primary;
  const showingLoading = screen === 'loading' && !started && !replaying;
  const showingCinematic = screen === 'cinematic' && (!started || replaying);
  const renderingCinematic = showingCinematic || (showingLoading && cinematicPrepared);
  const inBriefing = screen === 'mission' && !started;
  const briefingFadingOut = briefingPhase === 'fading' || briefingPhase === 'handoff';
  const startingFromTitle = screen === 'title' && (nextScreen === 'loading' || nextScreen === 'cinematic');
  const startingCinematic = (screen === 'title' || screen === 'loading') && nextScreen === 'cinematic';
  const showingLetterbox =
    showingLoading ||
    startingFromTitle ||
    showingCinematic ||
    startingCinematic ||
    screen === 'hold' ||
    (inBriefing && briefingPhase !== 'handoff');
  const startPromptLabel = getTitleStartPrompt(controllerKind);

  const intro = (!started || replaying) && (
    <section
      data-leaving={nextScreen || undefined}
      style={{ ...labelStyle, '--digits': otherHolds === null ? undefined : otherHolds.length + 5 } as CSSProperties}
      data-loading={showingLoading ? 'true' : undefined}
      data-cinematic-ready={showingLoading && cinematicPrepared ? 'true' : undefined}
      data-mission={screen === 'mission' || undefined}
      data-briefing-phase={inBriefing ? briefingPhase : undefined}
      data-briefing-shot={inBriefing ? "8" : undefined}
      data-cinematic={showingCinematic ? 'true' : undefined}
      data-bbl-cinematic={showingLetterbox ? 'film' : undefined}
      className={fading && !started ? 'episode-entry episode-entry-exiting' : 'episode-entry'}
      data-reduced={reduced || undefined}
      aria-label="The Home Leopards"
      onAnimationEnd={event => {
        if (
          event.target === page.current &&
          (event.animationName === 'prologue-out' ||
            event.animationName === 'title-cinematic-out' ||
            event.animationName === 'loading-fade-out') &&
          nextScreen
        ) {
          if (titleTransitionTimerRef.current !== null && typeof window !== 'undefined') {
            window.clearTimeout(titleTransitionTimerRef.current);
            titleTransitionTimerRef.current = null;
          }
          setScreen(nextScreen);
          setNextScreen(null);
        }
        if (event.target === event.currentTarget && event.animationName === 'episode-entry-exit') setStarted(true);
      }}
    >
      <div className="bbl-letterbox-frame" aria-hidden="true">
        <CinematicLetterbox />
      </div>
      {(screen === 'title' || screen === 'loading') && (
        <Runway visible={!cinematicPrepared} exiting={runwayExiting} onExit={handleRunwayExit} />
      )}
      {renderingCinematic && (
        <IntroCinematicOverlay
          state={cinematicState}
          sceneReady={sceneReady && showingCinematic}
          reduced={reduced}
          pending={pending}
          failed={failed}
          replaying={replaying}
          onSkip={handleSkipCinematic}
          onDecide={decide}
          onExitReplay={exitReplay}
        />
      )}
      {!showingCinematic && (
        <div key={screen} className="prologue-page" data-screen={screen} ref={page} tabIndex={-1}>
          {screen === 'title' && <>
            <div className="title-screen-stack">
              <div className="intro-title-lockup">
                <h1 className="intro-title" aria-label="The Home Leopards" ref={titleRef}>
                  <span
                    className="intro-title-line intro-title-line--top"
                    ref={titleTopRef}
                    onAnimationEnd={event => {
                      if (event.animationName === 'prologue-fade') setTitlePromptReady(true);
                    }}
                  >
                    The Home
                  </span>
                  <span
                    className="intro-title-line intro-title-line--bottom"
                    ref={titleBottomRef}
                  >
                    Leopards
                  </span>
                </h1>
              </div>
              <button
                type="button"
                id="title-play"
                className="title-start-prompt"
                data-revealed={titlePromptReady ? 'true' : 'false'}
                data-starting={startingFromTitle ? 'true' : undefined}
                tabIndex={titlePromptReady ? 0 : -1}
                onClick={() => handlePlay()}
              >
                {startPromptLabel}
              </button>
            </div>
            <div className="title-screen-meta">
              <nav
                className="title-footer-links"
                aria-label="Game information"
                data-revealed={titlePromptReady ? 'true' : 'false'}
              >
                <button
                  type="button"
                  id="title-how-to-play"
                  className="title-footer-link"
                  onClick={event => {
                    event.stopPropagation();
                    openTitleModal('GUIDE', event.currentTarget);
                  }}
                >
                  How to Play
                </button>
                <button
                  type="button"
                  id="title-about"
                  className="title-footer-link"
                  onClick={event => {
                    event.stopPropagation();
                    openTitleModal('ABOUT', event.currentTarget);
                  }}
                >
                  About
                </button>
              </nav>
            </div>
          </>}
          {screen === 'loading' && (
            <LoadingScreen
              reduced={reduced}
              error={sceneError}
              onRetry={handleRetryLoad}
            />
          )}
          {screen === 'retry' && (sceneError
            ? <p role="alert">{sceneError}</p>
            : <p role="status" className="loading-label">Starting The Home Leopards.</p>)}
          {screen === 'mission' && (sceneError
            ? <p role="alert">{sceneError}</p>
            : (
              <MissionBriefing
                cinematic
                fadingOut={briefingFadingOut}
                onComplete={setCountComplete}
                playerCount={supporters}
                reduced={reduced}
                targetAmount={mission?.fundingTargetUSD}
                mission={mission}
                onMemberReveal={revealMissionMembers}
              />
            ))}
          {screen === 'hold' && otherHolds !== null && (
            <section className="mission mission--hold" aria-label="HOLD decision outcome">
              <div className="hold-stage">
                <h1 className="intro-subtitle hold-statement" data-visible="true" aria-live="polite">
                  You &amp; {otherHolds} have chosen to keep the Benin Bronzes in the West rather than let the rightful owners determine their fate.
                </h1>
                <button
                  type="button"
                  className="game-menu-option intro-decision-option hold-reconsider"
                  onClick={handleReconsider}
                >
                  <span className="game-menu-chevron" aria-hidden="true">
                    <svg viewBox="0 0 10 12">
                      <path d="M2 1.5L8.5 6L2 10.5V1.5Z" fill="currentColor" />
                    </svg>
                  </span>
                  <span className="game-menu-label intro-decision-option-label">Reconsider</span>
                </button>
              </div>
            </section>
          )}
        </div>
      )}
      {replaying && <GameButton size="small" className="exit-replay" type="button" onClick={exitReplay}>Exit Replay</GameButton>}
    </section>
  );

  return (
    <SocietyMissionContext.Provider value={mission}>
      <div
        className="episode-entry-scene"
        style={{
          ...labelStyle,
          '--episode-title-shadow': titleShadow,
          '--episode-title-color': titleColor,
          '--cupid-id-title-shadow': createTitleTextShadow(colors.shadow, 14),
          '--cupid-id-text-color': titleColor,
          '--cupid-id-row-shadow': createTitleTextShadow(colors.shadow, 5),
        } as CSSProperties}
        ref={sceneRef}
        tabIndex={-1}
        data-idia={preparing ? 'B' : undefined}
        data-restitution-fm={fmSessionEnabled ? 'on' : 'off'}
        data-retry={retrying || undefined}
        data-briefing={entering && !started || undefined}
        data-intro-cinematic={(renderingCinematic || inBriefing) && !fading ? 'true' : undefined}
        data-preloading={preparing && !entering && !started || undefined}
        data-revealing={fading && !started || undefined}
        data-mission-beneficiaries={mission ? serializeBeneficiaryIdsParam(mission.beneficiaryIds) : undefined}
        data-funding-target={mission ? String(mission.fundingTargetUSD) : undefined}
        aria-hidden={started ? undefined : true}
      >
        <AuctionContext.Provider value={auction}><AuctionEligibilityContext.Provider value={eligibleIds}><RestitutionFmContext.Provider value={{ enabled: fmSessionEnabled, director: fmDirector }}>{preparing && children}</RestitutionFmContext.Provider></AuctionEligibilityContext.Provider></AuctionContext.Provider>
      </div>
      {!replaying && intro}
      <dialog id="intro-replay" ref={replay} aria-label="Replay Intro"
        data-cinematic={replaying ? 'true' : undefined}
        onCancel={event => { event.preventDefault(); exitReplay(); }}
        onKeyDown={event => {
          event.stopPropagation();
        }}>
        {replaying && intro}
      </dialog>
      {screen === 'title' && !started && <GameSettings titleOnly />}
    </SocietyMissionContext.Provider>
  );
}
