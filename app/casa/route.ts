import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CASA_HTML_PATH = path.join(
  process.cwd(),
  'public',
  'assets',
  'aistudio',
  '3d_biped_to_quadruped_transformation_059374fb.html'
);

export async function GET() {
  const html = await readFile(CASA_HTML_PATH, 'utf8');

  return new NextResponse(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, must-revalidate',
    },
  });
}
