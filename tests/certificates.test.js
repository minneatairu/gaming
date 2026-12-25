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

test('certificate issued date and elapsed time formatters match archival sample formats', () => {
  const sampleDate = new Date(2026, 11, 23, 12, 0, 0);
  assert.equal(certs.formatCertificateIssuedDate(sampleDate), 'ISSUED: DEC 23, 2026');
  assert.equal(certs.formatCertificateIssuedDate(new Date(2027, 0, 5, 9, 0, 0)), 'ISSUED: JAN 5, 2027');
  assert.match(certs.formatCertificateIssuedDate('invalid-date'), /^ISSUED: [A-Z]{3} \d{1,2}, \d{4}$/);

  assert.equal(certs.formatCertificateElapsed(252), 'TIME ELAPSED: 04:12');
  assert.equal(certs.formatCertificateElapsed(0), 'TIME ELAPSED: 00:00');
  assert.equal(certs.formatCertificateElapsed(3661), 'TIME ELAPSED: 61:01');
  assert.equal(certs.formatCertificateElapsed(-10), 'TIME ELAPSED: 00:00');

  assert.equal(certs.parseElapsedTimecode('04:12'), 252);
  assert.equal(certs.parseElapsedTimecode('00:00'), 0);
  assert.equal(certs.parseElapsedTimecode('not-a-time'), null);
});

test('BBL certificate renders aged vintage styling with Statement of Liquidation, issued date, and elapsed time below articles', () => {
  const venusFund = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
  const certDownload = fs.readFileSync('app/one/certificateDownload.ts', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');

  // Statement of Liquidation appears after Articles I & II, followed by small ISSUED & TIME ELAPSED metadata.
  const articlesPos = venusFund.indexOf('className="cert-articles"');
  const statementPos = venusFund.indexOf('Statement of Liquidation');
  const ledgerPos = venusFund.indexOf('className="cert-ledger"');
  const metaPos = venusFund.indexOf('className="cert-meta"');
  assert.ok(articlesPos > 0 && statementPos > articlesPos, 'Statement of Liquidation must come below the articles');
  assert.ok(ledgerPos > statementPos, 'liquidation ledger must follow the Statement of Liquidation heading');
  assert.ok(metaPos > ledgerPos, 'issued date and elapsed time must sit below the liquidation list');

  assert.match(venusFund, /formatCertificateIssuedDate\(issuedCertificateDate\)/);
  assert.match(venusFund, /formatCertificateElapsed\(displayedCertificateElapsed\)/);

  // Canvas certificate export stays aligned with DOM layout.
  const dlArticlesPos = certDownload.indexOf('"Article I: Unconditional Title"');
  const dlStatementPos = certDownload.indexOf('ctx.fillText("Statement of Liquidation"');
  const dlMetaPos = certDownload.indexOf('formatCertificateIssuedDate(data.issuedAt)');
  assert.ok(dlArticlesPos > 0 && dlStatementPos > dlArticlesPos);
  assert.ok(dlMetaPos > dlStatementPos);
  assert.match(certDownload, /formatCertificateElapsed\(data\.elapsedSeconds \?\? 0\)/);

  // Aged vintage parchment CSS treatment (aged ochre paper, grain/foxing overlay, fold crease, sepia ink).
  assert.match(css, /\.fund-certificate\s*\{[^}]*--cert-paper:\s*#dfcea9;[^}]*--cert-ink:\s*#261b12;/s);
  assert.match(css, /\.fund-certificate::before\s*\{[^}]*feTurbulence[^}]*mix-blend-mode:\s*multiply;/s);
  assert.match(css, /\.fund-certificate::after\s*\{[^}]*linear-gradient\(180deg,/s);
  assert.match(css, /\.fund-certificate \.cert-statement-title\s*\{/);
  assert.match(css, /\.fund-certificate \.cert-meta\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/s);
});

test('Start Chapter II, Continue to Chapter II, and Return to Title use shared GameMenu without pill chrome', async () => {
  const venusFund = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
  const gameMenu = fs.readFileSync('components/GameMenu.tsx', 'utf8');
  const menuNav = await import('../public/episode-one/menu-navigation.js');

  assert.match(venusFund, /import GameMenu from '@\/components\/GameMenu';/);
  assert.match(venusFund, /className="chapter-question-actions"[\s\S]*defaultSelectedIndex=\{0\}[\s\S]*withinDialog[\s\S]*id: "start-chapter-two", label: "Start Chapter II"/);
  assert.match(venusFund, /className="fund-certificate-action"[\s\S]*defaultSelectedIndex=\{0\}[\s\S]*orientation="horizontal"[\s\S]*withinDialog[\s\S]*label: "Continue to Chapter II"[\s\S]*label: "Return to Title"/);
  assert.doesNotMatch(venusFund, /title-menu-secondary/);
  assert.doesNotMatch(venusFund, /<GameButton[^>]*id="start-chapter-two"/);
  assert.doesNotMatch(venusFund, /<GameButton[^>]*>Continue to Chapter II<\/GameButton>/);
  assert.doesNotMatch(venusFund, /<GameButton[^>]*>Return to Title<\/GameButton>/);

  // GameMenu handles modal dialog containment and capture-phase keyboard navigation.
  assert.match(gameMenu, /hasOtherOpenModalDialog/);
  assert.match(gameMenu, /window\.addEventListener\('keydown', handleKeyDown, true\)/);

  // Horizontal key mapping supports Left/Right/A/D when enabled, without altering vertical default.
  assert.equal(menuNav.getMenuKeyAction({ key: 'ArrowLeft' }), null);
  assert.equal(menuNav.getMenuKeyAction({ key: 'ArrowLeft' }, { horizontal: true }), 'prev');
  assert.equal(menuNav.getMenuKeyAction({ key: 'ArrowRight' }, { horizontal: true }), 'next');
  assert.equal(menuNav.getMenuKeyAction({ key: 'ArrowUp' }, { horizontal: true }), 'prev');
  assert.equal(menuNav.getMenuKeyAction({ key: 'ArrowDown' }, { horizontal: true }), 'next');
});

