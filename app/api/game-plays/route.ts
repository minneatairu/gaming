import { NextResponse } from 'next/server';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'no-store' };

function unavailable() {
  return NextResponse.json({ error: 'Play count unavailable' }, { status: 503, headers });
}

export async function GET() {
  if (!isSupabaseConfigured) return unavailable();
  const { data } = await supabaseRequest<{ plays: number }[]>('/game_play_total?select=plays', {
    signal: AbortSignal.timeout(3000),
  });
  const plays = data?.[0]?.plays;
  if (typeof plays !== 'number' || !Number.isSafeInteger(plays) || plays < 0) return unavailable();
  return NextResponse.json({ plays }, { headers });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!request.headers.get('content-type')?.startsWith('application/json') ||
      typeof body?.sessionId !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.sessionId)) {
    return NextResponse.json({ error: 'Invalid play session' }, { status: 400, headers });
  }
  if (!isSupabaseConfigured) return unavailable();
  const { error } = await supabaseRequest('/rpc/record_game_play', {
    method: 'POST',
    body: JSON.stringify({ p_session_id: body.sessionId }),
    signal: AbortSignal.timeout(3000),
  });
  return error ? unavailable() : new Response(null, { status: 204, headers });
}
