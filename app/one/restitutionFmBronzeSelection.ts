import catalogue from '../auctioneer/items.json';
import { goal as existingFundingGoal } from './funding';

export const MINIMUM_FUNDING_GOAL_USD = 17_000;
export const HIGH_VALUE_THRESHOLD_USD = 3_000;
const ELIGIBLE_PER_STAGE = 16;
const STANDARD_PER_STAGE = 14;
const MAX_ATTEMPTS = 100;

export type BronzeRecord = {
  price_id: string;
  object_name: string;
  price_category: string;
  gameplayPriceUSD: number | null;
};

export type BronzeSelection<T extends BronzeRecord> = {
  fundingGoalUSD: number;
  eligible: readonly T[];
  ineligible: readonly T[];
  /** Phase 2 owns transitions; these sets start empty for each session. */
  announcedIds: Set<string>;
  unannouncedIds: Set<string>;
  collectedIds: Set<string>;
  extractingIds: Set<string>;
};

type SelectionOptions<T extends BronzeRecord> = {
  fundingGoalUSD?: number;
  rng?: () => number;
  /** A caller can check extra per-object assets before a bronze enters either pool. */
  hasUsableAsset?: (record: T) => boolean;
};

function shuffle<T>(input: readonly T[], rng: () => number): T[] {
  const result = [...input];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function validRecord<T extends BronzeRecord>(item: T, hasUsableAsset: (item: T) => boolean): boolean {
  return Boolean(item.price_id?.trim() && item.object_name?.trim() && item.price_category?.trim()) &&
    Number.isSafeInteger(item.gameplayPriceUSD) && Number(item.gameplayPriceUSD) > 0 &&
    hasUsableAsset(item);
}

/** Checks the pool once, including two distinct ways to finish without collecting every bronze. */
export function validateBronzeSelection<T extends BronzeRecord>(
  selection: BronzeSelection<T>,
  hasUsableAsset: (item: T) => boolean = () => true,
): boolean {
  const { eligible, ineligible, fundingGoalUSD } = selection;
  if (!Number.isSafeInteger(fundingGoalUSD) || fundingGoalUSD < MINIMUM_FUNDING_GOAL_USD ||
      eligible.length !== ELIGIBLE_PER_STAGE * Math.ceil(fundingGoalUSD / existingFundingGoal) || ineligible.length < 6 || ineligible.length > 8) return false;
  const ids = new Set<string>();
  for (const item of [...eligible, ...ineligible]) {
    if (!validRecord(item, hasUsableAsset) || ids.has(item.price_id)) return false;
    ids.add(item.price_id);
  }
  let total = 0;
  let highCount = 0;
  let largest = 0;
  let secondLargest = 0;
  for (const item of eligible) {
    const value = Number(item.gameplayPriceUSD);
    if (value >= fundingGoalUSD) return false;
    if (value > HIGH_VALUE_THRESHOLD_USD) highCount++;
    total += value;
    if (value > largest) { secondLargest = largest; largest = value; }
    else if (value > secondLargest) secondLargest = value;
  }
  // Omitting either of the two most valuable bronzes gives distinct successful subsets.
  return highCount >= 1 && highCount <= 2 * Math.ceil(fundingGoalUSD / existingFundingGoal) && total - largest >= fundingGoalUSD &&
    total - secondLargest >= fundingGoalUSD;
}

/** Creates the session pool used by the episode and the future broadcast director. */
export function createRestitutionFmBronzeSelection<T extends BronzeRecord>(
  records: readonly T[],
  options: SelectionOptions<T> = {},
): BronzeSelection<T> {
  const fundingGoalUSD = options.fundingGoalUSD ?? existingFundingGoal;
  const rng = options.rng ?? Math.random;
  const hasUsableAsset = options.hasUsableAsset ?? (() => true);
  if (!Number.isSafeInteger(fundingGoalUSD) || fundingGoalUSD < MINIMUM_FUNDING_GOAL_USD) {
    throw new Error('Restitution FM requires a valid funding goal of at least $17,000');
  }
  const stages = Math.ceil(fundingGoalUSD / existingFundingGoal);
  const standardCount = STANDARD_PER_STAGE * stages;
  const highCount = 2 * stages;
  const unique = [...new Map(records.filter(item => validRecord(item, hasUsableAsset))
    .map(item => [item.price_id, item])).values()];
  const standard = unique.filter(item => Number(item.gameplayPriceUSD) <= HIGH_VALUE_THRESHOLD_USD);
  const high = unique.filter(item => Number(item.gameplayPriceUSD) > (stages > 1 ? existingFundingGoal : HIGH_VALUE_THRESHOLD_USD) &&
    Number(item.gameplayPriceUSD) < fundingGoalUSD);
  if (standard.length < standardCount || high.length < highCount || unique.length < ELIGIBLE_PER_STAGE * stages + 6) {
    throw new Error('Insufficient usable bronzes for a balanced Restitution FM session');
  }

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    // Favor standard bronzes that can meaningfully help fund the goal, while
    // retaining a few smaller finds. Shuffle both bands on every attempt.
    const meaningful = shuffle(standard.filter(item => Number(item.gameplayPriceUSD) >= 500), rng);
    const small = shuffle(standard.filter(item => Number(item.gameplayPriceUSD) < 500), rng);
    const standards = meaningful.slice(0, Math.min(Math.max(12, standardCount - 2), meaningful.length));
    standards.push(...shuffle([...meaningful.slice(standards.length), ...small], rng)
      .slice(0, standardCount - standards.length));
    const chosenHigh = shuffle(high, rng).slice(0, highCount);
    const eligible = Array.from({ length: stages }, (_, stage) => shuffle([
      ...standards.slice(stage * STANDARD_PER_STAGE, (stage + 1) * STANDARD_PER_STAGE),
      ...chosenHigh.slice(stage * 2, stage * 2 + 2),
    ], rng)).flat();
    const eligibleIds = new Set(eligible.map(item => item.price_id));
    const ineligibleCount = 6 + Math.floor(rng() * 3);
    const ineligible = shuffle(unique.filter(item => !eligibleIds.has(item.price_id)), rng)
      .slice(0, ineligibleCount);
    const selection: BronzeSelection<T> = {
      fundingGoalUSD, eligible, ineligible,
      announcedIds: new Set(),
      unannouncedIds: new Set(eligibleIds),
      collectedIds: new Set(),
      extractingIds: new Set(),
    };
    if (validateBronzeSelection(selection, hasUsableAsset)) return selection;
  }
  throw new Error('Unable to build an achievable Restitution FM bronze pool');
}

/** Uses the current auction catalogue and shared bronze placement/model infrastructure. */
export function createCatalogueRestitutionFmSelection(
  fundingGoalUSD: number = existingFundingGoal,
): BronzeSelection<(typeof catalogue)[number]> {
  return createRestitutionFmBronzeSelection(catalogue, { fundingGoalUSD });
}
