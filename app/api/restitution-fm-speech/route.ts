import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import catalogue from '../../auctioneer/items.json';
import { bronzeAnnouncementScript } from '../../one/restitutionFmScript';
import { generateElevenLabsSpeech } from '../../../lib/elevenlabsSpeech';

export const runtime = 'nodejs';
const MODEL = 'eleven_multilingual_v2';
const VOICE_SETTINGS = { speed: 0.85 } as const;
const pending = new Map<string, Promise<Buffer>>();
const clips = new Map<string, Buffer>();

export async function POST(request: Request): Promise<Response> {
  let id: string;
  try { id = (await request.json()).id; } catch { return new Response(null, { status: 400 }); }
  if (typeof id !== 'string') return new Response(null, { status: 400 });
  const bronze = catalogue.find(item => item.price_id === id);
  if (!bronze || !Number.isSafeInteger(bronze.gameplayPriceUSD) || Number(bronze.gameplayPriceUSD) <= 0) {
    return new Response(null, { status: 404 });
  }
  const voice = process.env.ELEVENLABS_VOICE_ID?.trim();
  if (!voice) return new Response(null, { status: 503 });
  const text = bronzeAnnouncementScript(bronze);
  const hash = createHash('sha256').update(JSON.stringify({ text, voice, model: MODEL, settings: VOICE_SETTINGS })).digest('hex');
  const directory = process.env.RESTITUTION_FM_CACHE_DIR || path.join(tmpdir(), 'restitution-fm');
  const filename = path.join(directory, `${hash}.mp3`);
  const cachedClip = clips.get(hash);
  if (cachedClip) return new Response(new Uint8Array(cachedClip), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=31536000, immutable' } });
  try {
    const cached = await readFile(filename);
    if (cached.length) {
      clips.set(hash, cached);
      return new Response(new Uint8Array(cached), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=31536000, immutable' } });
    }
  } catch { /* A missing or unavailable cache must not silence the announcement. */ }
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key) return new Response(null, { status: 503 });
  let job = pending.get(hash);
  if (!job) {
    job = (async () => {
      const audio = Buffer.from(await generateElevenLabsSpeech(key, voice, text));
      clips.set(hash, audio);
      try {
        await mkdir(directory, { recursive: true });
        const temporary = path.join(directory, `${hash}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`);
        await writeFile(temporary, audio);
        await rename(temporary, filename);
      } catch { /* The generated audio is still playable without disk caching. */ }
      return audio;
    })().finally(() => pending.delete(hash));
    pending.set(hash, job);
  }
  try {
    return new Response(new Uint8Array(await job), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=31536000, immutable' } });
  } catch {
    return new Response(null, { status: 502 });
  }
}
