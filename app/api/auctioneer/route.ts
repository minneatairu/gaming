import { spokenAuctionLine, hasPrice } from '../../auctioneer/proceeds';
import items from '../../auctioneer/items.json';

// Share in-flight requests and reuse clips for the lifetime of this server instance.
const clips = new Map<string, Promise<ArrayBuffer>>();

async function generate(key: string, voice: string, text: string) {
  const response = await fetch('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(voice), {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text,
      model_id: 'eleven_multilingual_v2',
      language_code: 'en',
      voice_settings: { speed: 0.85 },
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) {
    throw new Error('Speech unavailable');
  }
  const bytes = await response.arrayBuffer();
  if (!bytes.byteLength) throw new Error('Empty audio');
  return bytes;
}

export async function POST(request: Request) {
  const id = new URL(request.url).searchParams.get('id');
  const item = items.find(row => row.price_id === id);
  if (!item) return new Response(null, { status: 404 });

  if (!hasPrice(item)) return new Response(null, { status: 422 });

  const key = process.env.ELEVENLABS_API_KEY?.trim();
  const voice = process.env.ELEVENLABS_VOICE_ID?.trim();
  if (!key || !voice) return new Response(null, { status: 503 });

  const line = spokenAuctionLine(item);
  const cacheKey = voice + ':' + item.price_id + ':' + line;
  let clip = clips.get(cacheKey);
  if (!clip) {
    clip = generate(key, voice, line).catch(error => {
      clips.delete(cacheKey);
      throw error;
    });
    clips.set(cacheKey, clip);
  }
  try {
    return new Response(await clip, { headers: { 'Content-Type': 'audio/mpeg' } });
  } catch {
    return new Response(null, { status: 502 });
  }
}
