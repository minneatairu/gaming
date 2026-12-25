import { NextResponse } from 'next/server';
import {
  formatCertificateCode,
  formatCertificateLabel,
  isValidChapter,
  sanitizeCertificateUsername,
  UUID_V4_PATTERN,
} from '@/lib/certificates';
import { isSupabaseConfigured, supabaseRequest } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

type CertificateRpcRow = {
  certificate_number: string;
  chapter: number;
  seq: number | string;
  issued_at: string;
};

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: 'Invalid certificate request' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const body = (await request.json().catch(() => null)) as {
    visitor?: unknown;
    chapter?: unknown;
    username?: unknown;
  } | null;

  const visitor = body?.visitor;
  const chapter = body?.chapter === undefined ? 1 : body.chapter;
  const username = sanitizeCertificateUsername(body?.username);

  if (typeof visitor !== 'string' || !UUID_V4_PATTERN.test(visitor) || !isValidChapter(chapter)) {
    return NextResponse.json({ error: 'Invalid visitor or chapter' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Certificates unavailable' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const { data, error } = await supabaseRequest<CertificateRpcRow[]>('/rpc/issue_certificate', {
    method: 'POST',
    body: JSON.stringify({
      p_visitor: visitor,
      p_chapter: chapter,
      p_username: username,
    }),
  });

  const row = Array.isArray(data) ? data[0] : null;
  const sequence = row ? Number(row.seq) : NaN;
  if (error || !row || typeof row.certificate_number !== 'string' || !Number.isSafeInteger(sequence) || sequence < 1) {
    return NextResponse.json({ error: 'Certificates unavailable' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const certificateNumber = row.certificate_number || formatCertificateCode(chapter, sequence);
  return NextResponse.json(
    {
      certificateNumber,
      formatted: formatCertificateLabel(certificateNumber),
      chapter,
      sequence,
      issuedAt: row.issued_at,
    },
    { headers: NO_STORE_HEADERS },
  );
}
