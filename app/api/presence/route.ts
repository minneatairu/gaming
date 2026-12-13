import { NextResponse } from 'next/server';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!request.headers.get('content-type')?.startsWith('application/json') ||
      typeof body?.visitor !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.visitor)) {
    return NextResponse.json({ error: 'Invalid visitor' }, { status: 400 });
  }
  if (isSupabaseConfigured) {
    const { data } = await supabaseRequest<number>('/rpc/game_heartbeat', {
      method: 'POST',
      body: JSON.stringify({ p_visitor: body.visitor }),
    });
    if (typeof data === 'number' && Number.isSafeInteger(data) && data >= 0) {
      return NextResponse.json({ online: data }, { headers: { 'Cache-Control': 'no-store' } });
    }
  }
  return NextResponse.json({ error: 'Presence unavailable' }, { status: 503 });
}
