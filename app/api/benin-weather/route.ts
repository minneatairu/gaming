import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const response = await fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=6.335&longitude=5.6037&current=weather_code,is_day&timezone=Africa%2FLagos',
      { next: { revalidate: 1800 }, signal: AbortSignal.timeout(8000) }
    );
    if (!response.ok) throw new Error('Weather request failed');
    const data = await response.json();
    const current = data.current;
    if (!Number.isInteger(current?.weather_code) || ![0, 1].includes(current?.is_day)) {
      throw new Error('Invalid weather response');
    }
    return NextResponse.json(
      { location: 'Benin City', code: current.weather_code, isDay: current.is_day === 1, observedAt: current.time },
      { headers: { 'Cache-Control': 'public, s-maxage=1800, max-age=300' } }
    );
  } catch {
    return NextResponse.json({ error: 'Weather temporarily unavailable' }, { status: 503 });
  }
}
