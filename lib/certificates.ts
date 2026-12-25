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

const CERTIFICATE_MONTHS = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
] as const;

export function formatCertificateIssuedDate(dateInput?: Date | string | number | null): string {
  const parsed =
    dateInput instanceof Date
      ? dateInput
      : dateInput !== undefined && dateInput !== null
        ? new Date(dateInput)
        : new Date();
  const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const month = CERTIFICATE_MONTHS[date.getMonth()];
  const day = date.getDate();
  const year = date.getFullYear();
  return `ISSUED: ${month} ${day}, ${year}`;
}

export function formatCertificateElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `TIME ELAPSED: ${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function parseElapsedTimecode(text: string | null | undefined): number | null {
  if (typeof text !== 'string') return null;
  const match = text.trim().match(/^(\d+):([0-5]\d)$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}
