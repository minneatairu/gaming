'use client';

import { createContext, useContext } from 'react';
import { DEFAULT_BBL_COST_USD, type SisterhoodMission } from '@/lib/sisterhood';

export const SisterhoodMissionContext = createContext<SisterhoodMission | null>(null);

export function useSisterhoodMission(): SisterhoodMission | null {
  return useContext(SisterhoodMissionContext);
}

export function useFundingTarget(): number {
  const mission = useSisterhoodMission();
  return mission?.fundingTargetUSD ?? DEFAULT_BBL_COST_USD;
}
