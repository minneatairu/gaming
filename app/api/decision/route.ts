import { NextResponse } from 'next/server';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

function result(hold?: number | null) {
  const headers = { 'Cache-Control': 'no-store' };
  return typeof hold === 'number' && Number.isSafeInteger(hold) && hold >= 0
    ? NextResponse.json({ hold }, { headers })
    : NextResponse.json({ error: 'Decisions unavailable' }, { status: 503, headers });
}

export async function GET() {
  if (!isSupabaseConfigured) return result();
  const { data } = await supabaseRequest<{ hold_count: number }[]>('/intro_totals?select=hold_count');
  return result(data?.[0]?.hold_count);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!request.headers.get('content-type')?.startsWith('application/json') ||
      typeof body?.visitor !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.visitor) ||
      !['FUND', 'HOLD'].includes(body.choice)) {
    return NextResponse.json({ error: 'Invalid decision' }, { status: 400 });
  }
  if (!isSupabaseConfigured) return result();
  const { data } = await supabaseRequest<number>('/rpc/record_intro_decision', {
    method: 'POST',
    body: JSON.stringify({ p_visitor: body.visitor, p_choice: body.choice }),
  });
  if (data === null || body.choice !== 'FUND') return result(data);
  const { data: totals } = await supabaseRequest<{ fund: number }[]>('/intro_supporters?select=fund', {
    signal: AbortSignal.timeout(3000),
  });
  // Never retry a successful decision or substitute a click count if the read fails.
  return NextResponse.json({ hold: data, fund: totals?.[0]?.fund ?? null }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
