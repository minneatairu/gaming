const costs = [
  ["Consultation", 250],
  ["Deposit", 1250],
  ["Surgeon's Fee", 11000],
  ["Post-operative Care", 4645],
] as const;

export type FundingTier = {
  name: string;
  cost: number;
  target: number;
};

const cents = (amount: number) => Math.round(amount * 100);

export const bblUnitCost = costs.reduce((sum, [, amount]) => sum + amount, 0);
export const goal = bblUnitCost;

export function tiersForTarget(targetUSD: number = goal): FundingTier[] {
  const safeTarget = Number.isFinite(targetUSD) && targetUSD > 0 ? targetUSD : goal;
  const totalCents = cents(safeTarget);
  const baseCents = cents(bblUnitCost);
  let allocatedCents = 0;

  return costs.map(([name, baseCost], index) => {
    const isLast = index === costs.length - 1;
    const tierCents = isLast
      ? Math.max(0, totalCents - allocatedCents)
      : Math.round((cents(baseCost) * totalCents) / baseCents);
    allocatedCents += tierCents;
    return {
      name,
      cost: tierCents / 100,
      target: allocatedCents / 100,
    };
  });
}

export const tiers = tiersForTarget(goal);
export const dollars = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 0,
});

export type BronzeSale = {
  id: string;
  name: string;
  image: string;
  amount: number; // USD proceeds
};

export const factoryGoal = 25_000_000;
const fractional = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const usd = (value: number) => (Number.isInteger(value) ? dollars : fractional).format(value);

// A receipt is an allocation, never an additional debit. Only the sale ledger
// and the one-way decision determine the available balance.
export type Fund = {
  target?: number;
  sales: BronzeSale[];
  receipts: BronzeSale[][];
  decision: "KEEP" | "INVEST" | null;
};

export type FundAction =
  | BronzeSale
  | "KEEP"
  | "INVEST"
  | { type: "SET_TARGET"; target: number };

export function resolvePersonalGoal(fund: Pick<Fund, "target">): number {
  return typeof fund.target === "number" && Number.isFinite(fund.target) && fund.target > 0
    ? fund.target
    : goal;
}

export function createEmptyFund(target: number = goal): Fund {
  const resolved = Number.isFinite(target) && target > 0 ? target : goal;
  return {
    target: resolved,
    sales: [],
    receipts: tiersForTarget(resolved).map(() => []),
    decision: null,
  };
}

export const emptyFund: Fund = createEmptyFund(goal);

function allocateReceiptsForSales(sales: readonly BronzeSale[], activeTiers: readonly FundingTier[]): BronzeSale[][] {
  const receipts: BronzeSale[][] = activeTiers.map(() => []);
  let before = 0;
  for (const sale of sales) {
    const amount = cents(sale.amount);
    for (let index = 0; index < activeTiers.length; index++) {
      const { target, cost } = activeTiers[index];
      const start = Math.max(before, cents(target - cost));
      const end = Math.min(before + amount, cents(target));
      if (end > start) {
        receipts[index].push({ ...sale, amount: (end - start) / 100 });
      }
    }
    before += amount;
  }
  return receipts;
}

export function finances(fund: Fund) {
  const personalGoal = resolvePersonalGoal(fund);
  const activeTiers = tiersForTarget(personalGoal);
  const gross = fund.sales.reduce((sum, sale) => sum + cents(sale.amount), 0);
  const personal = gross >= cents(personalGoal) ? personalGoal : 0;
  const surplus = gross - cents(personal);
  const factory = fund.decision === "INVEST" && surplus >= cents(factoryGoal) ? factoryGoal : 0;
  const phase = !personal ? "personal" : !fund.decision ? "decision"
    : factory || fund.decision === "KEEP" ? "complete" : "factory";
  const investing = fund.decision === "INVEST";
  const target = investing ? factoryGoal : personalGoal;
  const progress = Math.min(investing ? surplus : gross, cents(target));
  return {
    phase, target, personalGoal, tiers: activeTiers,
    saved: Math.min(gross, cents(personalGoal)) / 100, progress: progress / 100,
    percent: Math.floor(progress / target), outstanding: (cents(target) - progress) / 100,
    personal, factory, balance: (surplus - cents(factory)) / 100,
    proceeds: gross / 100, lots: fund.sales.length,
  };
}

export function creditFund(fund: Fund, action: FundAction): Fund {
  if (typeof action !== "string" && "type" in action) {
    if (action.type !== "SET_TARGET") return fund;
    const nextTarget = Number.isFinite(action.target) && action.target > 0 ? action.target : goal;
    if (nextTarget === resolvePersonalGoal(fund)) return fund;
    const activeTiers = tiersForTarget(nextTarget);
    return {
      ...fund,
      target: nextTarget,
      receipts: allocateReceiptsForSales(fund.sales, activeTiers),
    };
  }
  const { phase, saved, tiers: activeTiers } = finances(fund);
  if (typeof action === "string") {
    return phase === "decision" ? { ...fund, decision: action } : fund;
  }
  if (phase !== "personal" && phase !== "factory") return fund;
  const amount = cents(action.amount);
  if (!action.id || !Number.isSafeInteger(amount) || amount <= 0 ||
      fund.sales.some(row => row.id === action.id)) return fund;

  const before = cents(saved);
  const receipts = phase === "factory" ? fund.receipts : activeTiers.map(({ target, cost }, index) => {
    const start = Math.max(before, cents(target - cost));
    const end = Math.min(before + amount, cents(target));
    const rows = fund.receipts[index] ?? [];
    return end > start ? [...rows, { ...action, amount: (end - start) / 100 }] : rows;
  });
  return { ...fund, sales: [...fund.sales, action], receipts };
}

export type BeneficiaryDescriptor = Readonly<{
  id: string;
  displayName: string;
  role: string;
  portrait: string | null;
  isPlayableLeader?: boolean;
}>;

export type BeneficiaryFundingStatus = "pending" | "partially-funded" | "fully-funded";

export type BeneficiaryMilestoneProgress = {
  index: number;
  name: string;
  cost: number;
  localStart: number;
  localTarget: number;
  cumulativeStart: number;
  cumulativeTarget: number;
  allocatedUSD: number;
  percent: number;
  cleared: boolean;
  active: boolean;
  receipts: BronzeSale[];
};

export type BeneficiaryProgress = {
  index: number;
  memberId: string;
  displayName: string;
  role: string;
  portrait: string | null;
  isPlayableLeader: boolean;
  unitCostUSD: number;
  startUSD: number;
  endUSD: number;
  allocatedUSD: number;
  remainingUSD: number;
  percent: number;
  status: BeneficiaryFundingStatus;
  milestones: BeneficiaryMilestoneProgress[];
  receipts: BronzeSale[];
};

export type CollectiveFundingBreakdown = {
  beneficiaries: BeneficiaryProgress[];
  fundedCount: number;
  totalCount: number;
  allFunded: boolean;
  activeBeneficiaryIndex: number | null;
  activeBeneficiary: BeneficiaryProgress | null;
  activeMilestone: BeneficiaryMilestoneProgress | null;
  totalAllocatedUSD: number;
  totalTargetUSD: number;
};

export const individualBblMilestones: readonly FundingTier[] = tiersForTarget(bblUnitCost);

export function formatBeneficiaryPossessive(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) return "SB²'s";
  const label = ["VENUS", "VENU$"].includes(trimmed.toUpperCase()) ? "Venus" : trimmed;
  return `${label}'s`;
}

/**
 * Allocates actual Bronze liquidation proceeds sequentially across the randomly selected
 * SB² beneficiaries (preserving their exact selection order) and across each beneficiary's
 * four individual BBL funding categories (Consultation, Deposit, Surgeon's Fee, Post-operative Care).
 */
export function computeBeneficiaryProgress(
  beneficiaries: readonly BeneficiaryDescriptor[],
  sales: readonly BronzeSale[],
  unitCostUSD: number = bblUnitCost,
): CollectiveFundingBreakdown {
  const safeUnitCost = Number.isFinite(unitCostUSD) && unitCostUSD > 0 ? unitCostUSD : bblUnitCost;
  const unitCents = cents(safeUnitCost);
  const unitTiers = tiersForTarget(safeUnitCost);
  const grossCents = sales.reduce((sum, sale) => sum + Math.max(0, cents(sale.amount)), 0);

  let activeBeneficiaryIndex: number | null = null;
  let activeMilestone: BeneficiaryMilestoneProgress | null = null;

  const progressList: BeneficiaryProgress[] = beneficiaries.map((member, slotIndex) => {
    const startCents = slotIndex * unitCents;
    const endCents = (slotIndex + 1) * unitCents;
    const allocatedCents = Math.max(0, Math.min(unitCents, grossCents - startCents));
    const remainingCents = Math.max(0, unitCents - allocatedCents);
    const status: BeneficiaryFundingStatus =
      allocatedCents >= unitCents
        ? "fully-funded"
        : allocatedCents > 0
          ? "partially-funded"
          : "pending";
    const isCurrentBeneficiary = status !== "fully-funded" && activeBeneficiaryIndex === null;
    if (isCurrentBeneficiary) {
      activeBeneficiaryIndex = slotIndex;
    }

    const slotReceipts: BronzeSale[] = [];
    const milestoneReceipts: BronzeSale[][] = unitTiers.map(() => []);

    let saleCursorCents = 0;
    for (const sale of sales) {
      const saleAmountCents = Math.max(0, cents(sale.amount));
      const saleStart = saleCursorCents;
      const saleEnd = saleCursorCents + saleAmountCents;
      saleCursorCents = saleEnd;

      const overlapStart = Math.max(saleStart, startCents);
      const overlapEnd = Math.min(saleEnd, endCents);
      if (overlapEnd > overlapStart) {
        slotReceipts.push({ ...sale, amount: (overlapEnd - overlapStart) / 100 });
        for (let mIdx = 0; mIdx < unitTiers.length; mIdx++) {
          const tier = unitTiers[mIdx];
          const mStart = startCents + cents(tier.target - tier.cost);
          const mEnd = startCents + cents(tier.target);
          const mOverlapStart = Math.max(overlapStart, mStart);
          const mOverlapEnd = Math.min(overlapEnd, mEnd);
          if (mOverlapEnd > mOverlapStart) {
            milestoneReceipts[mIdx].push({ ...sale, amount: (mOverlapEnd - mOverlapStart) / 100 });
          }
        }
      }
    }

    let foundActiveMilestoneForSlot = false;
    const milestones: BeneficiaryMilestoneProgress[] = unitTiers.map((tier, mIdx) => {
      const localStartCents = cents(tier.target - tier.cost);
      const localEndCents = cents(tier.target);
      const tierCostCents = cents(tier.cost);
      const mAllocatedCents = Math.max(0, Math.min(tierCostCents, allocatedCents - localStartCents));
      const cleared = allocatedCents >= localEndCents;
      const active = isCurrentBeneficiary && !cleared && !foundActiveMilestoneForSlot;
      if (active) {
        foundActiveMilestoneForSlot = true;
      }
      const milestone: BeneficiaryMilestoneProgress = {
        index: mIdx,
        name: tier.name,
        cost: tier.cost,
        localStart: localStartCents / 100,
        localTarget: localEndCents / 100,
        cumulativeStart: (startCents + localStartCents) / 100,
        cumulativeTarget: (startCents + localEndCents) / 100,
        allocatedUSD: mAllocatedCents / 100,
        percent: tierCostCents > 0 ? Math.min(100, Math.floor((mAllocatedCents / tierCostCents) * 100)) : 100,
        cleared,
        active,
        receipts: milestoneReceipts[mIdx],
      };
      if (active && activeMilestone === null) {
        activeMilestone = milestone;
      }
      return milestone;
    });

    return {
      index: slotIndex,
      memberId: member.id,
      displayName: member.displayName,
      role: member.role,
      portrait: member.portrait,
      isPlayableLeader: Boolean(member.isPlayableLeader),
      unitCostUSD: safeUnitCost,
      startUSD: startCents / 100,
      endUSD: endCents / 100,
      allocatedUSD: allocatedCents / 100,
      remainingUSD: remainingCents / 100,
      percent: unitCents > 0 ? Math.min(100, Math.floor((allocatedCents / unitCents) * 100)) : 100,
      status,
      milestones,
      receipts: slotReceipts,
    };
  });

  const totalTargetCents = beneficiaries.length * unitCents;
  const fundedCount = progressList.filter(entry => entry.status === "fully-funded").length;

  return {
    beneficiaries: progressList,
    fundedCount,
    totalCount: progressList.length,
    allFunded: progressList.length > 0 && fundedCount === progressList.length,
    activeBeneficiaryIndex,
    activeBeneficiary: activeBeneficiaryIndex !== null ? progressList[activeBeneficiaryIndex] : null,
    activeMilestone,
    totalAllocatedUSD: Math.min(grossCents, totalTargetCents) / 100,
    totalTargetUSD: totalTargetCents / 100,
  };
}

/**
 * Returns beneficiaries (in allocation sequence order) that crossed into fully-funded status
 * between `previousProceedsUSD` and `nextProceedsUSD`.
 */
export function getNewlyFundedBeneficiaries<T extends BeneficiaryDescriptor>(
  beneficiaries: readonly T[],
  previousProceedsUSD: number,
  nextProceedsUSD: number,
  unitCostUSD: number = bblUnitCost,
): T[] {
  const safeUnitCost = Number.isFinite(unitCostUSD) && unitCostUSD > 0 ? unitCostUSD : bblUnitCost;
  const unitCents = cents(safeUnitCost);
  const prevCents = Math.max(0, cents(previousProceedsUSD));
  const nextCents = Math.max(0, cents(nextProceedsUSD));
  if (nextCents <= prevCents) return [];

  const funded: T[] = [];
  for (let i = 0; i < beneficiaries.length; i++) {
    const endCents = (i + 1) * unitCents;
    if (prevCents < endCents && nextCents >= endCents) {
      funded.push(beneficiaries[i]);
    }
  }
  return funded;
}

/**
 * Returns individual beneficiary milestones cleared between `previousProceedsUSD` and `nextProceedsUSD`.
 */
export function getNewlyClearedBeneficiaryMilestones(
  beneficiaries: readonly BeneficiaryDescriptor[],
  previousProceedsUSD: number,
  nextProceedsUSD: number,
  unitCostUSD: number = bblUnitCost,
): Array<{ memberId: string; displayName: string; milestoneName: string }> {
  const safeUnitCost = Number.isFinite(unitCostUSD) && unitCostUSD > 0 ? unitCostUSD : bblUnitCost;
  const unitCents = cents(safeUnitCost);
  const unitTiers = tiersForTarget(safeUnitCost);
  const prevCents = Math.max(0, cents(previousProceedsUSD));
  const nextCents = Math.max(0, cents(nextProceedsUSD));
  if (nextCents <= prevCents) return [];

  const cleared: Array<{ memberId: string; displayName: string; milestoneName: string }> = [];
  for (let i = 0; i < beneficiaries.length; i++) {
    const startCents = i * unitCents;
    for (const tier of unitTiers) {
      const targetCents = startCents + cents(tier.target);
      if (prevCents < targetCents && nextCents >= targetCents) {
        cleared.push({
          memberId: beneficiaries[i].id,
          displayName: beneficiaries[i].displayName,
          milestoneName: tier.name,
        });
      }
    }
  }
  return cleared;
}

