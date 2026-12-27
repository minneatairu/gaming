export type SisterhoodMemberId =
  | 'sb2-venus'
  | 'sb2-2'
  | 'sb2-3'
  | 'sb2-4'
  | 'sb2-5'
  | 'sb2-6'
  | 'sb2-7';

export type SisterhoodMemberRole = 'Leader' | 'Member';

export type SisterhoodMember = Readonly<{
  id: SisterhoodMemberId;
  displayName: string;
  role: SisterhoodMemberRole;
  portrait: string | null;
  isPlayableLeader: boolean;
}>;

export type SisterhoodContributionSource = 'local' | 'async-remote';

export type SisterhoodContribution = {
  contributionId: string;
  contributorId: string;
  contributorName: string | null;
  lotId: string;
  lotName: string;
  amountUSD: number;
  contributedAt: string;
  source: SisterhoodContributionSource;
};

export type BeneficiaryFundingSlot = {
  memberId: SisterhoodMemberId;
  displayName: string;
  role: SisterhoodMemberRole;
  portrait: string | null;
  targetUSD: number;
  allocatedUSD: number;
  funded: boolean;
};

export type SisterhoodMissionMode = 'single-player' | 'async-multiplayer';

export type SisterhoodMission = {
  missionId: string;
  createdAt: string;
  mode: SisterhoodMissionMode;
  playableLeaderId: 'sb2-venus';
  unitCostUSD: number;
  beneficiaryCount: number;
  beneficiaryIds: SisterhoodMemberId[];
  beneficiaries: SisterhoodMember[];
  fundingTargetUSD: number;
  allocations: BeneficiaryFundingSlot[];
  contributions: SisterhoodContribution[];
};

export const DEFAULT_BBL_COST_USD = 17_145;
export const ACTIVE_MISSION_STORAGE_KEY = 'sb2-active-mission-v1';

export const SISTERHOOD_MEMBERS: readonly SisterhoodMember[] = Object.freeze([
  Object.freeze({
    id: 'sb2-venus' as const,
    displayName: 'VENUS',
    role: 'Leader' as const,
    portrait: null,
    isPlayableLeader: true,
  }),
  Object.freeze({
    id: 'sb2-2' as const,
    displayName: 'SB²-2',
    role: 'Member' as const,
    portrait: null,
    isPlayableLeader: false,
  }),
  Object.freeze({
    id: 'sb2-3' as const,
    displayName: 'SB²-3',
    role: 'Member' as const,
    portrait: null,
    isPlayableLeader: false,
  }),
  Object.freeze({
    id: 'sb2-4' as const,
    displayName: 'SB²-4',
    role: 'Member' as const,
    portrait: null,
    isPlayableLeader: false,
  }),
  Object.freeze({
    id: 'sb2-5' as const,
    displayName: 'SB²-5',
    role: 'Member' as const,
    portrait: null,
    isPlayableLeader: false,
  }),
  Object.freeze({
    id: 'sb2-6' as const,
    displayName: 'SB²-6',
    role: 'Member' as const,
    portrait: null,
    isPlayableLeader: false,
  }),
  Object.freeze({
    id: 'sb2-7' as const,
    displayName: 'SB²-7',
    role: 'Member' as const,
    portrait: null,
    isPlayableLeader: false,
  }),
]);

export const MIN_BENEFICIARIES = 1;
export const MAX_BENEFICIARIES = SISTERHOOD_MEMBERS.length;

export const SISTERHOOD_MEMBER_BY_ID: ReadonlyMap<SisterhoodMemberId, SisterhoodMember> = new Map(
  SISTERHOOD_MEMBERS.map(member => [member.id, member]),
);

export function isSisterhoodMemberId(value: unknown): value is SisterhoodMemberId {
  return typeof value === 'string' && SISTERHOOD_MEMBER_BY_ID.has(value as SisterhoodMemberId);
}

export function getSisterhoodMember(id: string): SisterhoodMember | undefined {
  return isSisterhoodMemberId(id) ? SISTERHOOD_MEMBER_BY_ID.get(id) : undefined;
}

export function calculateFundingTarget(
  beneficiaryCount: number,
  unitCostUSD: number = DEFAULT_BBL_COST_USD,
): number {
  if (!Number.isInteger(beneficiaryCount) || beneficiaryCount < MIN_BENEFICIARIES || beneficiaryCount > MAX_BENEFICIARIES) {
    throw new RangeError(
      `Beneficiary count must be an integer between ${MIN_BENEFICIARIES} and ${MAX_BENEFICIARIES}, received ${beneficiaryCount}`,
    );
  }
  if (!Number.isFinite(unitCostUSD) || unitCostUSD <= 0) {
    throw new RangeError(`Individual BBL cost must be a positive finite number, received ${unitCostUSD}`);
  }
  return Math.round(beneficiaryCount * unitCostUSD * 100) / 100;
}

export function getPossibleFundingTargets(unitCostUSD: number = DEFAULT_BBL_COST_USD): Array<{
  beneficiaryCount: number;
  fundingTargetUSD: number;
}> {
  return Array.from({ length: MAX_BENEFICIARIES }, (_, index) => {
    const beneficiaryCount = index + MIN_BENEFICIARIES;
    return {
      beneficiaryCount,
      fundingTargetUSD: calculateFundingTarget(beneficiaryCount, unitCostUSD),
    };
  });
}

export type BeneficiaryCountWeight = Readonly<{
  count: number;
  weight: number;
}>;

export const BENEFICIARY_COUNT_WEIGHTS: readonly BeneficiaryCountWeight[] = Object.freeze([
  Object.freeze({ count: 1, weight: 25 }),
  Object.freeze({ count: 2, weight: 25 }),
  Object.freeze({ count: 3, weight: 20 }),
  Object.freeze({ count: 4, weight: 15 }),
  Object.freeze({ count: 5, weight: 15 }),
]);

const TOTAL_BENEFICIARY_COUNT_WEIGHT = BENEFICIARY_COUNT_WEIGHTS.reduce(
  (sum, entry) => sum + entry.weight,
  0,
);

function normalizedRandom(random: () => number): number {
  const value = random();
  if (!Number.isFinite(value) || value < 0) return 0;
  if (value >= 1) return 0.9999999999999999;
  return value;
}

export function selectRandomBeneficiaryCount(random: () => number = Math.random): number {
  const roll = normalizedRandom(random) * TOTAL_BENEFICIARY_COUNT_WEIGHT;
  let cumulative = 0;
  for (const entry of BENEFICIARY_COUNT_WEIGHTS) {
    cumulative += entry.weight;
    if (roll < cumulative) return entry.count;
  }
  return BENEFICIARY_COUNT_WEIGHTS[BENEFICIARY_COUNT_WEIGHTS.length - 1].count;
}

export function selectRandomBeneficiaries(random: () => number = Math.random): SisterhoodMember[] {
  const count = selectRandomBeneficiaryCount(random);
  const pool = [...SISTERHOOD_MEMBERS];
  for (let i = pool.length - 1; i > 0; i--) {
    const swapIndex = Math.floor(normalizedRandom(random) * (i + 1));
    [pool[i], pool[swapIndex]] = [pool[swapIndex], pool[i]];
  }
  return pool.slice(0, count);
}

export function allocateFundingToBeneficiaries(
  beneficiaries: readonly SisterhoodMember[],
  totalProceedsUSD: number,
  unitCostUSD: number = DEFAULT_BBL_COST_USD,
): BeneficiaryFundingSlot[] {
  let remainingCents = Math.max(0, Math.round(totalProceedsUSD * 100));
  const unitCents = Math.round(unitCostUSD * 100);
  return beneficiaries.map(member => {
    const allocatedCents = Math.min(remainingCents, unitCents);
    remainingCents -= allocatedCents;
    return {
      memberId: member.id,
      displayName: member.displayName,
      role: member.role,
      portrait: member.portrait,
      targetUSD: unitCostUSD,
      allocatedUSD: allocatedCents / 100,
      funded: allocatedCents >= unitCents,
    };
  });
}

function createMissionId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `sb2-mission-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export type CreateSisterhoodMissionOptions = {
  random?: () => number;
  unitCostUSD?: number;
  beneficiaryIds?: readonly string[];
  missionId?: string;
  createdAt?: string;
  mode?: SisterhoodMissionMode;
  contributions?: readonly SisterhoodContribution[];
};

export function resolveBeneficiariesFromIds(ids: readonly string[]): SisterhoodMember[] | null {
  if (!Array.isArray(ids) || ids.length < MIN_BENEFICIARIES || ids.length > MAX_BENEFICIARIES) {
    return null;
  }
  const seen = new Set<SisterhoodMemberId>();
  const resolved: SisterhoodMember[] = [];
  for (const rawId of ids) {
    if (!isSisterhoodMemberId(rawId) || seen.has(rawId)) return null;
    seen.add(rawId);
    const member = SISTERHOOD_MEMBER_BY_ID.get(rawId);
    if (!member) return null;
    resolved.push(member);
  }
  return resolved;
}

export function createSisterhoodMission(options: CreateSisterhoodMissionOptions = {}): SisterhoodMission {
  const unitCostUSD = options.unitCostUSD ?? DEFAULT_BBL_COST_USD;
  let beneficiaries: SisterhoodMember[];

  if (options.beneficiaryIds !== undefined) {
    const resolved = resolveBeneficiariesFromIds(options.beneficiaryIds);
    if (!resolved) {
      throw new Error(`Invalid SB² beneficiary IDs: ${JSON.stringify(options.beneficiaryIds)}`);
    }
    beneficiaries = resolved;
  } else {
    beneficiaries = selectRandomBeneficiaries(options.random ?? Math.random);
  }

  const beneficiaryCount = beneficiaries.length;
  const fundingTargetUSD = calculateFundingTarget(beneficiaryCount, unitCostUSD);
  const contributions = options.contributions ? [...options.contributions] : [];
  const contributedTotal = contributions.reduce((sum, entry) => sum + entry.amountUSD, 0);

  return {
    missionId: options.missionId ?? createMissionId(),
    createdAt: options.createdAt ?? new Date().toISOString(),
    mode: options.mode ?? 'single-player',
    playableLeaderId: 'sb2-venus',
    unitCostUSD,
    beneficiaryCount,
    beneficiaryIds: beneficiaries.map(member => member.id),
    beneficiaries,
    fundingTargetUSD,
    allocations: allocateFundingToBeneficiaries(beneficiaries, contributedTotal, unitCostUSD),
    contributions,
  };
}

export function serializeBeneficiaryIdsParam(beneficiaryIds: readonly SisterhoodMemberId[]): string {
  return beneficiaryIds.join(',');
}

export function parseBeneficiaryIdsParam(raw: string | null | undefined): SisterhoodMemberId[] | null {
  if (!raw) return null;
  const parts = raw
    .split(',')
    .map(part => part.trim())
    .filter(Boolean);
  const resolved = resolveBeneficiariesFromIds(parts);
  return resolved ? resolved.map(member => member.id) : null;
}

type StoredMissionPayload = {
  missionId?: unknown;
  createdAt?: unknown;
  mode?: unknown;
  unitCostUSD?: unknown;
  beneficiaryIds?: unknown;
};

function defaultStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function saveMissionToStorage(mission: SisterhoodMission, storage: Storage | null = defaultStorage()): void {
  if (!storage) return;
  try {
    const payload: StoredMissionPayload = {
      missionId: mission.missionId,
      createdAt: mission.createdAt,
      mode: mission.mode,
      unitCostUSD: mission.unitCostUSD,
      beneficiaryIds: mission.beneficiaryIds,
    };
    storage.setItem(ACTIVE_MISSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export function restoreMissionFromStorage(storage: Storage | null = defaultStorage()): SisterhoodMission | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(ACTIVE_MISSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredMissionPayload | null;
    if (!parsed || !Array.isArray(parsed.beneficiaryIds)) return null;
    const beneficiaryIds = resolveBeneficiariesFromIds(parsed.beneficiaryIds.map(String))?.map(m => m.id);
    if (!beneficiaryIds) return null;
    const unitCostUSD =
      typeof parsed.unitCostUSD === 'number' && Number.isFinite(parsed.unitCostUSD) && parsed.unitCostUSD > 0
        ? parsed.unitCostUSD
        : DEFAULT_BBL_COST_USD;
    const mode: SisterhoodMissionMode =
      parsed.mode === 'async-multiplayer' ? 'async-multiplayer' : 'single-player';
    return createSisterhoodMission({
      missionId: typeof parsed.missionId === 'string' && parsed.missionId ? parsed.missionId : undefined,
      createdAt: typeof parsed.createdAt === 'string' && parsed.createdAt ? parsed.createdAt : undefined,
      mode,
      unitCostUSD,
      beneficiaryIds,
    });
  } catch {
    return null;
  }
}

export function clearMissionFromStorage(storage: Storage | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(ACTIVE_MISSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function restoreMissionForRetry(
  beneficiariesHashParam: string | null | undefined,
  storage: Storage | null = defaultStorage(),
): SisterhoodMission | null {
  const hashIds = parseBeneficiaryIdsParam(beneficiariesHashParam);
  const stored = restoreMissionFromStorage(storage);

  if (hashIds) {
    if (
      stored &&
      stored.beneficiaryIds.length === hashIds.length &&
      stored.beneficiaryIds.every((id, index) => id === hashIds[index])
    ) {
      return stored;
    }
    return createSisterhoodMission({ beneficiaryIds: hashIds });
  }

  return stored;
}

export type PricedCatalogueItem = {
  price_id?: string;
  gameplayPriceUSD?: number | null;
};

export type AchievabilityReport = {
  targetUSD: number;
  pricedItemCount: number;
  totalCatalogueUSD: number;
  achievable: boolean;
  minimumLotsRequired: number;
  maximumLotsRequired: number;
  singleEightLotRoundCanFallShort: boolean;
  lowestEightLotSumUSD: number;
};

export function verifyMissionAchievability(
  targetUSD: number,
  pricedItems: readonly PricedCatalogueItem[],
): AchievabilityReport {
  const prices = pricedItems
    .map(item => item.gameplayPriceUSD)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0);
  const ascending = [...prices].sort((a, b) => a - b);
  const descending = [...ascending].reverse();
  const totalCatalogueUSD = ascending.reduce((sum, value) => sum + value, 0);

  let minLots = 0;
  let highSum = 0;
  for (const price of descending) {
    if (highSum >= targetUSD) break;
    highSum += price;
    minLots += 1;
  }

  let maxLots = 0;
  let lowSum = 0;
  for (const price of ascending) {
    if (lowSum >= targetUSD) break;
    lowSum += price;
    maxLots += 1;
  }

  const lowestEightLotSumUSD = ascending.slice(0, 8).reduce((sum, value) => sum + value, 0);

  return {
    targetUSD,
    pricedItemCount: prices.length,
    totalCatalogueUSD,
    achievable: totalCatalogueUSD >= targetUSD,
    minimumLotsRequired: totalCatalogueUSD >= targetUSD ? minLots : Infinity,
    maximumLotsRequired: totalCatalogueUSD >= targetUSD ? maxLots : Infinity,
    singleEightLotRoundCanFallShort: lowestEightLotSumUSD < targetUSD,
    lowestEightLotSumUSD,
  };
}

export const DEFAULT_ALLOCATED_MISSION_SECONDS = 600;

export type PlaythroughAchievabilityInput = {
  catalogue: readonly PricedCatalogueItem[];
  soldIds: ReadonlySet<string> | readonly string[];
  cupidCollectedIds?: ReadonlySet<string> | readonly string[];
  currentRoundValidIds?: ReadonlySet<string> | readonly string[];
  remainingTargetUSD: number;
};

export type PlaythroughAchievabilityReport = {
  remainingTargetUSD: number;
  soldCount: number;
  cupidCollectedCount: number;
  remainingEligibleCount: number;
  remainingEligibleUSD: number;
  replacementEligibleCount: number;
  replacementEligibleUSD: number;
  availableAuctioneerCount: number;
  availableAuctioneerUSD: number;
  currentRoundCoversRemaining: boolean;
  achievableWithReplacements: boolean;
};

/**
 * Evaluates live playthrough achievability across sold Bronzes, CUPID-collected Bronzes,
 * remaining eligible Bronzes in the active round, replacement Bronzes available in subsequent
 * rounds, and remaining financial target — without altering any documented historical prices.
 */
export function evaluatePlaythroughAchievability({
  catalogue,
  soldIds,
  cupidCollectedIds = [],
  currentRoundValidIds = [],
  remainingTargetUSD,
}: PlaythroughAchievabilityInput): PlaythroughAchievabilityReport {
  const soldSet = soldIds instanceof Set ? soldIds : new Set(soldIds);
  const cupidSet = cupidCollectedIds instanceof Set ? cupidCollectedIds : new Set(cupidCollectedIds);
  const validSet = currentRoundValidIds instanceof Set ? currentRoundValidIds : new Set(currentRoundValidIds);
  const safeRemainingTarget = Math.max(0, Number.isFinite(remainingTargetUSD) ? remainingTargetUSD : 0);

  const priced = catalogue.filter(
    (item): item is { price_id: string; gameplayPriceUSD: number } =>
      typeof item.price_id === 'string' &&
      item.price_id.length > 0 &&
      typeof item.gameplayPriceUSD === 'number' &&
      Number.isFinite(item.gameplayPriceUSD) &&
      item.gameplayPriceUSD > 0,
  );

  let remainingEligibleCount = 0;
  let remainingEligibleUSD = 0;
  let replacementEligibleCount = 0;
  let replacementEligibleUSD = 0;
  let availableAuctioneerCount = 0;
  let availableAuctioneerUSD = 0;

  for (const item of priced) {
    if (soldSet.has(item.price_id)) continue;
    availableAuctioneerCount += 1;
    availableAuctioneerUSD += item.gameplayPriceUSD;

    if (validSet.has(item.price_id) && !cupidSet.has(item.price_id)) {
      remainingEligibleCount += 1;
      remainingEligibleUSD += item.gameplayPriceUSD;
    } else if (!cupidSet.has(item.price_id)) {
      replacementEligibleCount += 1;
      replacementEligibleUSD += item.gameplayPriceUSD;
    }
  }

  return {
    remainingTargetUSD: safeRemainingTarget,
    soldCount: soldSet.size,
    cupidCollectedCount: cupidSet.size,
    remainingEligibleCount,
    remainingEligibleUSD,
    replacementEligibleCount,
    replacementEligibleUSD,
    availableAuctioneerCount,
    availableAuctioneerUSD,
    currentRoundCoversRemaining: remainingEligibleUSD >= safeRemainingTarget,
    achievableWithReplacements: availableAuctioneerUSD >= safeRemainingTarget,
  };
}

function isDevelopmentLoggingEnabled(): boolean {
  if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'production') {
    return false;
  }
  return true;
}

export function isDevelopmentTestingEnabled(): boolean {
  return isDevelopmentLoggingEnabled();
}

/**
 * Temporary development-only override parser for testing any of the 7 beneficiary counts
 * (`?sb2Count=1..7` with optional `&sb2IncludeVenus=false`, or `?sb2Beneficiaries=sb2-2,sb2-4`)
 * without altering production randomization behavior.
 */
export function resolveDevMissionOverride(
  search: string | null | undefined,
  random: () => number = Math.random,
): SisterhoodMission | null {
  if (!isDevelopmentTestingEnabled() || !search) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const explicitIds = parseBeneficiaryIdsParam(params.get('sb2Beneficiaries'));
  if (explicitIds) {
    return createSisterhoodMission({ beneficiaryIds: explicitIds });
  }
  const rawCount = params.get('sb2Count');
  if (!rawCount) return null;
  const count = Number.parseInt(rawCount, 10);
  if (!Number.isInteger(count) || count < MIN_BENEFICIARIES || count > MAX_BENEFICIARIES) {
    return null;
  }
  const includeVenusParam = params.get('sb2IncludeVenus');
  const pool = includeVenusParam === 'false' && count < MAX_BENEFICIARIES
    ? SISTERHOOD_MEMBERS.filter(member => member.id !== 'sb2-venus')
    : [...SISTERHOOD_MEMBERS];
  for (let i = pool.length - 1; i > 0; i--) {
    const swapIndex = Math.floor(normalizedRandom(random) * (i + 1));
    [pool[i], pool[swapIndex]] = [pool[swapIndex], pool[i]];
  }
  return createSisterhoodMission({
    beneficiaryIds: pool.slice(0, count).map(member => member.id),
  });
}

export function logSisterhoodMission(
  mission: SisterhoodMission,
  context: 'new-playthrough' | 'chapter-restart' | 'dev-override' = 'new-playthrough',
): void {
  if (!isDevelopmentLoggingEnabled()) return;
  const formattedTarget = `$${mission.fundingTargetUSD.toLocaleString('en-US')}`;
  console.info(`[SB² Mission] (${context})`, {
    missionId: mission.missionId,
    beneficiaryCount: mission.beneficiaryCount,
    beneficiaries: mission.beneficiaries.map(member => `${member.displayName} (${member.id}, ${member.role})`),
    includesVenus: mission.beneficiaryIds.includes('sb2-venus'),
    unitCostUSD: mission.unitCostUSD,
    fundingTargetUSD: mission.fundingTargetUSD,
    formattedTarget,
  });
}

