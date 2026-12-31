import { spokenAuctionLine, hasPrice } from '../../auctioneer/proceeds';
import items from '../../auctioneer/items.json';
import { generateElevenLabsSpeech } from '../../../lib/elevenlabsSpeech';

// Share in-flight requests and reuse clips for the lifetime of this server instance.
const clips = new Map<string, Promise<ArrayBuffer>>();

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
    clip = generateElevenLabsSpeech(key, voice, line).catch(error => {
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
