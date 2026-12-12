import { NextResponse } from 'next/server';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };
const validId = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

async function snapshot(browserId: unknown, like: boolean) {
  if (!validId(browserId)) return NextResponse.json({ error: 'Invalid browser key.' }, { status: 400, headers });
  if (!isSupabaseConfigured) return NextResponse.json({ error: 'Likes are unavailable.' }, { status: 503, headers });
  const { data, error } = await supabaseRequest<{ count: number | string; liked: boolean }>('/rpc/episode_one_photoshoot_likes', {
    method: 'POST', body: JSON.stringify({ p_browser_id: browserId, p_like: like }),
  });
  if (error || !data || !Number.isSafeInteger(Number(data.count)) || Number(data.count) < 0 || typeof data.liked !== 'boolean') {
    console.error('Photoshoot likes unavailable. Check supabase/photoshoot_likes.sql.', error);
    return NextResponse.json({ error: 'Likes are unavailable.' }, { status: 503, headers });
  }
  return NextResponse.json({ count: Number(data.count), liked: data.liked }, { headers });
}
export async function GET(request: Request) {
  return snapshot(new URL(request.url).searchParams.get('browserId'), false);
}
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  return snapshot(body?.browserId, true);
}
