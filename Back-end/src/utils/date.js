export function toSqlDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError('Invalid date');
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

export function toIsoUtc(value) {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().replace('.000Z', 'Z');
  }
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(str)) {
    return `${str.replace(' ', 'T')}Z`;
  }
  const date = new Date(str);
  if (Number.isNaN(date.getTime())) return str;
  return date.toISOString().replace('.000Z', 'Z');
}
