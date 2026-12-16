export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function formatDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function dateToKey(date: Date): string {
  return formatDateKey(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getTodayKey(): string {
  return dateToKey(new Date());
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysToKey(key: string, offsetDays: number): string {
  const dt = parseDateKey(key);
  dt.setDate(dt.getDate() + offsetDays);
  return dateToKey(dt);
}

export function formatHumanDate(key: string): string {
  const dt = parseDateKey(key);
  return `${SHORT_DAYS[dt.getDay()]}, ${SHORT_MONTHS[dt.getMonth()]} ${dt.getDate()}`;
}

export function formatShortDate(key: string): string {
  const dt = parseDateKey(key);
  return `${SHORT_MONTHS[dt.getMonth()]} ${dt.getDate()}`;
}
