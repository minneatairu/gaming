import { NextResponse } from 'next/server';

import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

type DecisionRow = {
  decision_date: string;
  category: 'hermes' | 'prada' | 'benin';
  item_id: string;
  title: string;
  listing: {
    itemWebUrl: string | null;
    priceValue: string | null;
    priceCurrency: string | null;
    priceUsdEquivalent?: number | null;
    marketplace?: 'US' | 'UK' | 'DE' | 'WORLDWIDE' | null;
  };
  decision: 'approve' | 'hold' | 'reject';
  reason: string;
  created_at: string;
};

export async function GET() {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }
  const { data, error } = await supabaseRequest<DecisionRow[]>(
    '/venus_daily_decisions?select=decision_date,category,item_id,title,listing,decision,reason,created_at&category=in.(hermes,prada,benin)&order=decision_date.desc,created_at.desc&limit=200'
  );
  if (error) {
    return NextResponse.json(
      { error: 'Daily decisions are not available yet. Apply supabase/venus_daily_decisions.sql.' },
      { status: 503 }
    );
  }
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const dateParts = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const today = [dateParts.year, dateParts.month, dateParts.day].join('-');
  const todaysApprovals = (data ?? []).filter((row) =>
    row.decision_date === today && row.decision === 'approve'
  );
  const latestDate = todaysApprovals.length ? today : null;
  const decisions = todaysApprovals;
  return NextResponse.json(
    {
      decisionDate: latestDate,
      decisions,
      reviewCompletedAt: decisions.length ? decisions.map(row => row.created_at).sort().at(-1) : null,
      counts: { approved: decisions.length },
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
