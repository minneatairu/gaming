import { NextResponse } from 'next/server';

import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

const CUPID_IDS = ['CUPID-I', 'CUPID-II', 'CUPID-III', 'CUPID-IV'] as const;
const MAX_DEVICE_STEPS = 1_000_000_000;

type CupidStepRow = {
  cupid_id: (typeof CUPID_IDS)[number];
  total_steps: number | string;
  device_steps: number | string;
};

type CupidStepSnapshot = {
  totals: Record<(typeof CUPID_IDS)[number], number>;
  deviceCounts: Record<(typeof CUPID_IDS)[number], number>;
};

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function emptySnapshot(): CupidStepSnapshot {
  return {
    totals: Object.fromEntries(CUPID_IDS.map((id) => [id, 0])) as CupidStepSnapshot['totals'],
    deviceCounts: Object.fromEntries(CUPID_IDS.map((id) => [id, 0])) as CupidStepSnapshot['deviceCounts'],
  };
}

async function readSnapshot(deviceId: string): Promise<CupidStepSnapshot | null> {
  const { data, error } = await supabaseRequest<CupidStepRow[]>('/rpc/get_cupid_step_counts', {
    method: 'POST',
    body: JSON.stringify({ p_device_id: deviceId }),
  });
  if (error) return null;

  const snapshot = emptySnapshot();
  for (const row of data ?? []) {
    if (!CUPID_IDS.includes(row.cupid_id)) continue;
    snapshot.totals[row.cupid_id] = Math.max(0, Number(row.total_steps) || 0);
    snapshot.deviceCounts[row.cupid_id] = Math.max(0, Number(row.device_steps) || 0);
  }
  return snapshot;
}

export async function GET(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }
  const deviceId = new URL(request.url).searchParams.get('deviceId');
  if (!isUuid(deviceId)) {
    return NextResponse.json({ error: 'A valid device ID is required.' }, { status: 400 });
  }

  const snapshot = await readSnapshot(deviceId);
  if (!snapshot) return NextResponse.json({ error: 'CUPID step counts are unavailable.' }, { status: 502 });
  return NextResponse.json(snapshot, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as { deviceId?: unknown; counts?: unknown } | null;
  const deviceId = body?.deviceId;
  const sourceCounts = body?.counts;
  if (!isUuid(deviceId) || !sourceCounts || typeof sourceCounts !== 'object' || Array.isArray(sourceCounts)) {
    return NextResponse.json({ error: 'A valid device ID and step counts are required.' }, { status: 400 });
  }

  const counts: Record<string, number> = {};
  for (const id of CUPID_IDS) {
    const count = (sourceCounts as Record<string, unknown>)[id];
    if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0 || count > MAX_DEVICE_STEPS) {
      return NextResponse.json({ error: 'Step counts must be non-negative whole numbers.' }, { status: 400 });
    }
    counts[id] = count;
  }

  const { error } = await supabaseRequest<null>('/rpc/set_cupid_device_steps', {
    method: 'POST',
    body: JSON.stringify({ p_device_id: deviceId, p_counts: counts }),
  });
  if (error) return NextResponse.json({ error: 'Could not save CUPID step counts.' }, { status: 502 });

  const snapshot = await readSnapshot(deviceId);
  if (!snapshot) return NextResponse.json({ error: 'CUPID step counts were saved but could not be refreshed.' }, { status: 502 });
  return NextResponse.json(snapshot, { headers: { 'Cache-Control': 'no-store' } });
}
