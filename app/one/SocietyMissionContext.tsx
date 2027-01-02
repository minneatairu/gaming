'use client';

import { createContext, useContext } from 'react';
import { DEFAULT_BBL_COST_USD, type SocietyMission } from '@/lib/society';

export const SocietyMissionContext = createContext<SocietyMission | null>(null);

export function useSocietyMission(): SocietyMission | null {
  return useContext(SocietyMissionContext);
}

export function useFundingTarget(): number {
  const mission = useSocietyMission();
  return mission?.fundingTargetUSD ?? DEFAULT_BBL_COST_USD;
}
