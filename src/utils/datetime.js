/**
 * Helpers for UTC ISO 8601 dates with zero seconds (e.g. 2027-01-05T10:00:00Z)
 * and weekday mapping (0 = Sunday .. 6 = Saturday).
 */

export const WEEKDAY_NAMES_AR = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت'
];

/**
 * Converts a local date & HH:MM time into UTC ISO string with zero seconds ending in 'Z'
 * Example output: "2027-01-05T10:00:00Z"
 */
export function toUtcIsoZeroSeconds(dateStr, timeStr) {
  if (!dateStr || !timeStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hours, minutes] = timeStr.split(':').map(Number);
  if ([year, month, day, hours, minutes].some((n) => Number.isNaN(n))) return '';

  const localDate = new Date(year, month - 1, day, hours, minutes, 0, 0);
  const yyyy = localDate.getUTCFullYear();
  const mm = String(localDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(localDate.getUTCDate()).padStart(2, '0');
  const hh = String(localDate.getUTCHours()).padStart(2, '0');
  const min = String(localDate.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}:00Z`;
}

/**
 * Converts a UTC ISO string (e.g. "2027-01-05T10:00:00Z") into user's local formatted date/time
 */
export function formatUtcToLocal(isoString, options = {}) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  return new Intl.DateTimeFormat('ar-EG', {
    dateStyle: options.dateStyle || 'medium',
    timeStyle: options.timeStyle || 'short'
  }).format(date);
}

/**
 * Extracts local YYYY-MM-DD and HH:MM from a UTC ISO string for form inputs
 */
export function utcIsoToLocalInputParts(isoString) {
  if (!isoString) return { date: '', time: '' };
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return { date: '', time: '' };

  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');

  return {
    date: `${yyyy}-${mm}-${dd}`,
    time: `${hh}:${min}`
  };
}

/**
 * Resolves relative or backend certificate download URLs safely using new URL(path, baseUrl)
 * As specified: Use new URL(download_url, 'http://localhost:5000')
 */
export function resolveCertificateUrl(rawUrl, baseUrl = 'http://localhost:5000') {
  if (!rawUrl) return '';
  try {
    return new URL(rawUrl, baseUrl).toString();
  } catch {
    const cleanBase = String(baseUrl || 'http://localhost:5000').replace(/\/$/, '');
    const cleanPath = String(rawUrl).startsWith('/') ? rawUrl : `/${rawUrl}`;
    return `${cleanBase}${cleanPath}`;
  }
}

export function formatCurrency(amount, currency = 'SAR') {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('ar-EG', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0
  }).format(num);
}
