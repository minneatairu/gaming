import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import catalogue from '../../auctioneer/items.json';
import { bronzeAnnouncementScript } from '../../one/restitutionFmScript';

export const runtime = 'nodejs';
const MODEL = 'eleven_multilingual_v2';
const VOICE_SETTINGS = { speed: 0.85 } as const;
const pending = new Map<string, Promise<Buffer>>();

async function generate(text: string, voice: string, key: string): Promise<Buffer> {
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: MODEL, language_code: 'en', voice_settings: VOICE_SETTINGS }),
    signal: AbortSignal.timeout(30_000),
    cache: 'no-store',
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) throw new Error('Speech unavailable');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length) throw new Error('Empty speech response');
  return bytes;
}

export async function POST(request: Request): Promise<Response> {
  let id: string;
  try { id = (await request.json()).id; } catch { return new Response(null, { status: 400 }); }
  if (typeof id !== 'string') return new Response(null, { status: 400 });
  const bronze = catalogue.find(item => item.price_id === id);
  if (!bronze || !Number.isSafeInteger(bronze.gameplayPriceUSD) || Number(bronze.gameplayPriceUSD) <= 0) {
    return new Response(null, { status: 404 });
  }
  const voice = process.env.ELEVENLABS_FM_VOICE_ID?.trim() || process.env.ELEVENLABS_VOICE_ID?.trim();
  if (!voice) return new Response(null, { status: 503 });
  const text = bronzeAnnouncementScript(bronze);
  const hash = createHash('sha256').update(JSON.stringify({ text, voice, model: MODEL, settings: VOICE_SETTINGS })).digest('hex');
  const directory = process.env.RESTITUTION_FM_CACHE_DIR || path.join(process.cwd(), '.cache', 'restitution-fm');
  const filename = path.join(directory, `${hash}.mp3`);
  try {
    const cached = await readFile(filename);
    if (cached.length) return new Response(new Uint8Array(cached), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=31536000, immutable' } });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return new Response(null, { status: 500 });
  }
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key) return new Response(null, { status: 503 });
  let job = pending.get(hash);
  if (!job) {
    job = (async () => {
      const audio = await generate(text, voice, key);
      await mkdir(directory, { recursive: true });
      const temporary = path.join(directory, `${hash}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`);
      await writeFile(temporary, audio);
      await rename(temporary, filename);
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
