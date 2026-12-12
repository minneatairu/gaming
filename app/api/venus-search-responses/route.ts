import { NextResponse } from 'next/server';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'no-store' };
const responseIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function responseCount(responseId: string | null) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Response count is unavailable.' }, { status: 503, headers });
  }

  const { data, error } = await supabaseRequest<number | string>('/rpc/episode_one_venus_search_response_count', {
    method: 'POST',
    body: JSON.stringify({ p_response_id: responseId }),
  });
  const count = Number(data);
  if (error || data === null || !Number.isSafeInteger(count) || count < 0) {
    return NextResponse.json({ error: 'Response count is unavailable.' }, { status: 503, headers });
  }

  return NextResponse.json({ count }, { headers });
}

export async function GET() {
  return responseCount(null);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const responseId = body?.responseId;
  if (typeof responseId !== 'string' || !responseIdPattern.test(responseId)) {
    return NextResponse.json({ error: 'A valid response ID is required.' }, { status: 400, headers });
  }
  return responseCount(responseId);
}
