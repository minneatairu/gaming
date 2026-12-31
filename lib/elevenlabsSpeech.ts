/** Shared ElevenLabs request for auctioneer and Restitution FM speech. */
export async function generateElevenLabsSpeech(key: string, voice: string, text: string): Promise<ArrayBuffer> {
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
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) {
    throw new Error('Speech unavailable');
  }
  const bytes = await response.arrayBuffer();
  if (!bytes.byteLength) throw new Error('Empty audio');
  return bytes;
}
