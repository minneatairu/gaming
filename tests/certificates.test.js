import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

function loadTsModule(filePath) {
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  new Function('exports', transpiled)(exports);
  return exports;
}

const certs = loadTsModule('lib/certificates.ts');

test('certificate formatting produces CERT. NO: BBL-01-0001 style per chapter and sequence', () => {
  assert.equal(certs.formatCertificateCode(1, 1), 'BBL-01-0001');
  assert.equal(certs.formatCertificateCode(1, 42), 'BBL-01-0042');
  assert.equal(certs.formatCertificateCode(2, 7), 'BBL-02-0007');
  assert.equal(certs.formatCertificateCode(12, 10005), 'BBL-12-10005');
  assert.equal(certs.formatCertificateLabel('BBL-01-0001'), 'CERT. NO: BBL-01-0001');
  assert.equal(certs.formatPendingCertificateLabel(1), 'CERT. NO: BBL-01-····');
  assert.equal(certs.formatPendingCertificateLabel(2), 'CERT. NO: BBL-02-····');
});

test('certificate validation rejects invalid chapters and cleans usernames', () => {
  assert.equal(certs.isValidChapter(1), true);
  assert.equal(certs.isValidChapter(2), true);
  assert.equal(certs.isValidChapter(99), true);
  assert.equal(certs.isValidChapter(0), false);
  assert.equal(certs.isValidChapter(100), false);
  assert.equal(certs.isValidChapter(1.5), false);
  assert.equal(certs.isValidChapter('1'), false);

  assert.equal(certs.UUID_V4_PATTERN.test('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(certs.UUID_V4_PATTERN.test('not-a-uuid'), false);

  assert.equal(certs.sanitizeCertificateUsername('  Unconditional_Mango\u0000 '), 'Unconditional_Mango');
  assert.equal(certs.sanitizeCertificateUsername('   '), null);
  assert.equal(certs.sanitizeCertificateUsername(null), null);
});

test('Supabase certificate migration enforces unique per-user per-chapter sequential issuance with RLS', () => {
  const sql = fs.readFileSync('supabase/certificates.sql', 'utf8');

  assert.match(sql, /create table if not exists public\.certificate_counters/i);
  assert.match(sql, /create table if not exists public\.certificates/i);
  assert.match(sql, /primary key \(visitor, chapter\)/i);
  assert.match(sql, /unique \(chapter, seq\)/i);
  assert.match(sql, /alter table public\.certificate_counters enable row level security/i);
  assert.match(sql, /alter table public\.certificates enable row level security/i);
  assert.match(sql, /for update;/i);
  assert.match(sql, /'BBL-' \|\| lpad\(p_chapter::text, 2, '0'\) \|\| '-' \|\| lpad\(next_seq::text, 4, '0'\)/);
  assert.match(sql, /revoke all on function public\.issue_certificate\(uuid, integer, text\) from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.issue_certificate\(uuid, integer, text\) to service_role/i);
});

test('POST /api/certificates validates inputs and delegates atomic issuance to issue_certificate RPC', () => {
  const route = fs.readFileSync('app/api/certificates/route.ts', 'utf8');

  assert.match(route, /export const dynamic = 'force-dynamic';/);
  assert.match(route, /content-type'\)\?\.startsWith\('application\/json'\)/);
  assert.match(route, /!UUID_V4_PATTERN\.test\(visitor\)/);
  assert.match(route, /!isValidChapter\(chapter\)/);
  assert.match(route, /supabaseRequest<CertificateRpcRow\[\]>\('\/rpc\/issue_certificate'/);
  assert.match(route, /'Cache-Control': 'no-store'/);
});
