export const CERTIFICATE_PREFIX = 'BBL';

export const UUID_V4_PATTERN =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export function isValidChapter(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= 99;
}

export function formatCertificateCode(chapter: number, sequence: number): string {
  const ch = String(Math.max(1, Math.min(99, Math.floor(chapter)))).padStart(2, '0');
  const seq = String(Math.max(1, Math.floor(sequence))).padStart(4, '0');
  return `${CERTIFICATE_PREFIX}-${ch}-${seq}`;
}

export function formatCertificateLabel(code: string): string {
  return `CERT. NO: ${code}`;
}

export function formatPendingCertificateLabel(chapter: number): string {
  const ch = String(Math.max(1, Math.min(99, Math.floor(chapter)))).padStart(2, '0');
  return `CERT. NO: ${CERTIFICATE_PREFIX}-${ch}-····`;
}

export function sanitizeCertificateUsername(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 64);
  return trimmed.length > 0 ? trimmed : null;
}
