import { HIGH_VALUE_THRESHOLD_USD, type BronzeRecord, type BronzeSelection } from './restitutionFmBronzeSelection';

export type BroadcastInterruption = 'gameplay-pause' | 'extraction' | 'nepa-outage' | 'cinematic' | 'fm-disabled' | 'announcement-playback';
export type AnnouncementStatus = 'available' | 'extracting' | 'collected' | 'cupid-collected';
export type BronzeAnnouncement = {
  id: string;
  title: string;
  text: string;
  timestamp: number;
  status: AnnouncementStatus;
  audioReference?: string;
};
export type DirectorEvent<T extends BronzeRecord> =
  | { type: 'announcement'; bronze: T; announcement: BronzeAnnouncement }
  | { type: 'announcement-request'; bronze: T; text: string }
  | { type: 'incorrect-attempt'; id: string }
  | { type: 'extraction-arrived'; id: string }
  | { type: 'funding-complete'; totalUSD: number; goalUSD: number };

type Scheduler = {
  now: () => number;
  setTimeout: (callback: () => void, delayMs: number) => ReturnType<typeof setTimeout>;
  clearTimeout: (handle: ReturnType<typeof setTimeout>) => void;
};

export type BroadcastDirectorOptions<T extends BronzeRecord> = {
  rng?: () => number;
  scheduler?: Scheduler;
  intervalMs?: readonly [number, number];
  initialDelayMs?: number;
  extractionTransitionMs?: number;
  onEvent?: (event: DirectorEvent<T>) => void;
  deferEligibilityUntilPlayback?: boolean;
};

const defaultScheduler: Scheduler = {
  now: () => Date.now(),
  setTimeout: (callback, delay) => setTimeout(callback, delay),
  clearTimeout: handle => clearTimeout(handle),
};

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Keep high-value extractions separated whenever a standard bronze remains. */
export function sequenceBronzeAnnouncements<T extends BronzeRecord>(items: readonly T[], rng: () => number = Math.random): T[] {
  const standard = shuffle(items.filter(item => Number(item.gameplayPriceUSD) <= HIGH_VALUE_THRESHOLD_USD), rng);
  const high = shuffle(items.filter(item => Number(item.gameplayPriceUSD) > HIGH_VALUE_THRESHOLD_USD), rng);
  const sequence: T[] = [];
  while (standard.length || high.length) {
    if (high.length && sequence.length && Number(sequence[sequence.length - 1].gameplayPriceUSD) <= HIGH_VALUE_THRESHOLD_USD &&
        (standard.length <= high.length || rng() < 0.35)) {
      sequence.push(high.pop()!);
    } else if (standard.length) {
      sequence.push(standard.pop()!);
    } else {
      sequence.push(high.pop()!);
    }
  }
  return sequence;
}

export class RestitutionFmBroadcastDirector<T extends BronzeRecord> {
  private selection: BronzeSelection<T>;
  private sequence: T[];
  private history: BronzeAnnouncement[] = [];
  private totalUSD = 0;
  private started = false;
  private completed = false;
  private interruptions = new Set<BroadcastInterruption>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dueAt = 0;
  private remainingMs: number | null = null;
  private extractionId: string | null = null;
  private pendingBronze: T | null = null;
  private readonly deferEligibilityUntilPlayback: boolean;
  private readonly rng: () => number;
  private readonly scheduler: Scheduler;
  private readonly intervalMs: readonly [number, number];
  private readonly initialDelayMs: number | null;
  private readonly extractionTransitionMs: number;
  private readonly onEvent: (event: DirectorEvent<T>) => void;

  constructor(selection: BronzeSelection<T>, options: BroadcastDirectorOptions<T> = {}) {
    this.selection = selection;
    this.rng = options.rng ?? Math.random;
    this.scheduler = options.scheduler ?? defaultScheduler;
    this.intervalMs = options.intervalMs ?? [45_000, 60_000];
    if (this.intervalMs[0] < 0 || this.intervalMs[1] < this.intervalMs[0]) throw new Error('Invalid announcement interval');
    this.initialDelayMs = options.initialDelayMs ?? null;
    if (this.initialDelayMs !== null && (!Number.isFinite(this.initialDelayMs) || this.initialDelayMs < 0)) throw new Error('Invalid initial announcement delay');
    this.extractionTransitionMs = options.extractionTransitionMs ?? 3_000;
    this.onEvent = options.onEvent ?? (() => {});
    this.deferEligibilityUntilPlayback = Boolean(options.deferEligibilityUntilPlayback);
    this.sequence = sequenceBronzeAnnouncements(selection.eligible, this.rng);
  }

  get snapshot() {
    return {
      fundingGoalUSD: this.selection.fundingGoalUSD,
      accumulatedUSD: this.totalUSD,
      remainingUSD: Math.max(0, this.selection.fundingGoalUSD - this.totalUSD),
      completed: this.completed,
      pendingId: this.pendingBronze?.price_id ?? null,
      interruptions: [...this.interruptions],
      announcedIds: [...this.selection.announcedIds],
      unannouncedIds: [...this.selection.unannouncedIds],
      collectedIds: [...this.selection.collectedIds],
      extractingIds: [...this.selection.extractingIds],
      history: this.history.map(record => ({ ...record })),
      latestAnnouncement: this.history.length ? { ...this.history[this.history.length - 1] } : null,
    };
  }

  canCollect(id: string): boolean {
    return !this.completed && this.selection.announcedIds.has(id) &&
      !this.selection.collectedIds.has(id) && !this.selection.extractingIds.has(id);
  }

  start(): void {
    if (this.started || this.completed) return;
    this.started = true;
    this.schedule();
  }

  interrupt(reason: BroadcastInterruption): void {
    if (this.interruptions.has(reason)) return;
    this.interruptions.add(reason);
    this.pauseTimer();
  }

  resume(reason: BroadcastInterruption): void {
    if (!this.interruptions.delete(reason)) return;
    this.schedule();
  }

  private pauseTimer(): void {
    if (this.timer === null) return;
    this.remainingMs = Math.max(0, this.dueAt - this.scheduler.now());
    this.scheduler.clearTimeout(this.timer);
    this.timer = null;
  }

  private nextInterval(): number {
    const [minimum, maximum] = this.intervalMs;
    return minimum + Math.floor(this.rng() * (maximum - minimum + 1));
  }

  private schedule(): void {
    if (!this.started || this.completed || this.interruptions.size || this.timer !== null ||
        !this.selection.unannouncedIds.size) return;
    const delay = this.remainingMs ?? (this.history.length === 0 && this.initialDelayMs !== null
      ? this.initialDelayMs : this.nextInterval());
    this.remainingMs = null;
    this.dueAt = this.scheduler.now() + delay;
    this.timer = this.scheduler.setTimeout(() => {
      this.timer = null;
      this.announceNext();
      this.schedule();
    }, delay);
  }

  private announceNext(): void {
    if (this.completed || this.interruptions.size) return;
    const nextIndex = this.sequence.findIndex(item => this.selection.unannouncedIds.has(item.price_id) &&
      !this.selection.collectedIds.has(item.price_id));
    if (nextIndex < 0) return;
    const [bronze] = this.sequence.splice(nextIndex, 1);
    if (this.deferEligibilityUntilPlayback) {
      this.pendingBronze = bronze;
      this.interrupt('announcement-playback');
      this.onEvent({ type: 'announcement-request', bronze, text: `${bronze.object_name}.` });
      return;
    }
    this.commitAnnouncement(bronze, `${bronze.object_name}.`);
  }

  /** Commit eligibility at the first audible frame, or when the text fallback is shown. */
  beginAnnouncement(id: string, text: string): boolean {
    if (!this.pendingBronze || this.pendingBronze.price_id !== id || this.completed) return false;
    const bronze = this.pendingBronze;
    this.pendingBronze = null;
    this.commitAnnouncement(bronze, text);
    return true;
  }

  finishAnnouncement(): void {
    this.resume('announcement-playback');
  }

  private commitAnnouncement(bronze: T, text: string): void {
    const id = bronze.price_id;
    this.selection.unannouncedIds.delete(id);
    this.selection.announcedIds.add(id);
    const announcement: BronzeAnnouncement = {
      id, title: bronze.object_name, text,
      timestamp: this.scheduler.now(), status: 'available',
    };
    this.history.push(announcement);
    this.onEvent({ type: 'announcement', bronze, announcement: { ...announcement } });
  }

  incorrectAttempt(id: string): void {
    this.onEvent({ type: 'incorrect-attempt', id });
  }

  standardCollected(id: string): boolean {
    const bronze = this.selection.eligible.find(item => item.price_id === id);
    if (!bronze || Number(bronze.gameplayPriceUSD) > HIGH_VALUE_THRESHOLD_USD || !this.canCollect(id)) return false;
    this.markCollected(id);
    return true;
  }

  private markCollected(id: string, status: AnnouncementStatus = 'collected'): void {
    this.selection.collectedIds.add(id);
    this.selection.extractingIds.delete(id);
    const record = this.history.find(item => item.id === id);
    if (record) record.status = status;
  }

  cupidCollected(id: string): boolean {
    if (!this.selection.eligible.some(item => item.price_id === id) || this.selection.collectedIds.has(id)) return false;
    this.selection.unannouncedIds.delete(id);
    this.markCollected(id, 'cupid-collected');
    if (!this.selection.unannouncedIds.size) this.pauseTimer();
    return true;
  }

  extractionPickedUp(id: string): boolean {
    const bronze = this.selection.eligible.find(item => item.price_id === id);
    if (!bronze || Number(bronze.gameplayPriceUSD) <= HIGH_VALUE_THRESHOLD_USD || !this.canCollect(id)) return false;
    this.extractionId = id;
    this.selection.extractingIds.add(id);
    const record = this.history.find(item => item.id === id);
    if (record) record.status = 'extracting';
    this.interrupt('extraction');
    return true;
  }

  extractionTeamArrived(id: string): void {
    if (this.extractionId === id) this.onEvent({ type: 'extraction-arrived', id });
  }

  extractionDeparted(id: string, transferred: boolean): void {
    if (this.extractionId !== id) return;
    this.extractionId = null;
    if (transferred) this.markCollected(id);
    else {
      this.selection.extractingIds.delete(id);
      const record = this.history.find(item => item.id === id);
      if (record) record.status = 'available';
    }
    if (this.completed) return;
    this.remainingMs = Math.max(this.remainingMs ?? this.nextInterval(), this.extractionTransitionMs);
    this.resume('extraction');
  }

  updateFunding(totalUSD: number): void {
    if (!Number.isFinite(totalUSD) || totalUSD < 0 || this.completed) return;
    this.totalUSD = totalUSD;
    if (totalUSD < this.selection.fundingGoalUSD) return;
    this.completed = true;
    this.pauseTimer();
    this.remainingMs = null;
    this.onEvent({ type: 'funding-complete', totalUSD, goalUSD: this.selection.fundingGoalUSD });
  }

  /** Starts a new funding stage without retaining any old timer or announcement. */
  beginStage(selection: BronzeSelection<T>, totalUSD = 0): void {
    this.stop();
    this.selection = selection;
    this.sequence = sequenceBronzeAnnouncements(selection.eligible, this.rng);
    this.history = [];
    this.totalUSD = totalUSD;
    this.completed = totalUSD >= selection.fundingGoalUSD;
    this.started = false;
    this.extractionId = null;
    this.pendingBronze = null;
    this.interruptions.clear();
  }

  stop(): void {
    this.pauseTimer();
    this.remainingMs = null;
    this.started = false;
    this.pendingBronze = null;
  }
}

/** Optional Phase 3 wiring. Creating a director alone never attaches gameplay listeners. */
export function connectBroadcastDirectorToGameplay<T extends BronzeRecord>(
  director: RestitutionFmBroadcastDirector<T>,
  gameplayEvents: EventTarget,
  fundingEvents: EventTarget,
): () => void {
  const listeners: Array<[EventTarget, string, EventListener]> = [];
  const listen = (target: EventTarget, name: string, handler: (detail: any) => void) => {
    const listener: EventListener = event => handler((event as CustomEvent).detail);
    target.addEventListener(name, listener);
    listeners.push([target, name, listener]);
  };
  listen(gameplayEvents, 'venus-pause', () => director.interrupt('gameplay-pause'));
  listen(gameplayEvents, 'venus-resume', () => director.resume('gameplay-pause'));
  listen(gameplayEvents, 'venus-bronze-incorrect-attempt', detail => {
    if (typeof detail?.id === 'string') director.incorrectAttempt(detail.id);
  });
  listen(gameplayEvents, 'bbl-fund-pickup', detail => {
    if (typeof detail?.id === 'string') director.standardCollected(detail.id);
  });
  listen(gameplayEvents, 'venus-cupid-bronze-collected', detail => {
    if (typeof detail?.id === 'string') director.cupidCollected(detail.id);
  });
  listen(gameplayEvents, 'venus-rb2-extraction-change', detail => {
    if (typeof detail?.id !== 'string') return;
    if (detail.status === 'awaiting-special-extraction') director.extractionPickedUp(detail.id);
    if (detail.status === 'caught-awaiting-transfer') director.extractionTeamArrived(detail.id);
  });
  listen(gameplayEvents, 'venus-rb2-extraction-departed', detail => {
    if (typeof detail?.id === 'string') director.extractionDeparted(detail.id, Boolean(detail.transferred));
  });
  listen(fundingEvents, 'bronze-sold', detail => {
    if (!detail?.practice && typeof detail?.totalProceedsUSD === 'number') {
      director.updateFunding(detail.totalProceedsUSD);
    }
  });
  return () => {
    for (const [target, name, listener] of listeners) target.removeEventListener(name, listener);
    director.stop();
  };
}
