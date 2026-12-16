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

export function formatHumanDate(key: string): string {
  const dt = parseDateKey(key);
  return `${SHORT_DAYS[dt.getDay()]}, ${SHORT_MONTHS[dt.getMonth()]} ${dt.getDate()}`;
}

export function formatShortDate(key: string): string {
  const dt = parseDateKey(key);
  return `${SHORT_MONTHS[dt.getMonth()]} ${dt.getDate()}`;
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function isTaskOverdue(
  task: { date: string; status: string; reminderTime?: string },
  todayKey = getTodayKey(),
  currentHHMM = getCurrentTimeHHMM(),
): boolean {
  if (task.status === 'Done') return false;
  if (task.date < todayKey) return true;
  if (task.date === todayKey && task.reminderTime && task.reminderTime < currentHHMM) {
    return true;
  }
  return false;
}

export function addMinutesToTime(hhmm: string, minutesToAdd: number): string {
  const [hStr, mStr] = hhmm.split(':');
  const total = Number(hStr) * 60 + Number(mStr) + minutesToAdd;
  const wrapped = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getNextRecurrenceDate(
  dateKey: string,
  rule: 'daily' | 'weekdays' | 'weekly' | 'monthly',
): string {
  const dt = parseDateKey(dateKey);

  if (rule === 'daily') {
    dt.setDate(dt.getDate() + 1);
    return dateToKey(dt);
  }

  if (rule === 'weekdays') {
    dt.setDate(dt.getDate() + 1);
    while (dt.getDay() === 0 || dt.getDay() === 6) {
      dt.setDate(dt.getDate() + 1);
    }
    return dateToKey(dt);
  }

  if (rule === 'weekly') {
    dt.setDate(dt.getDate() + 7);
    return dateToKey(dt);
  }

  // Monthly: clamp to last day of target month (e.g. Jan 31 -> Feb 28/29)
  const targetYear = dt.getFullYear() + (dt.getMonth() === 11 ? 1 : 0);
  const targetMonth = (dt.getMonth() + 1) % 12;
  const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(dt.getDate(), maxDay);
  return formatDateKey(targetYear, targetMonth, clampedDay);
}
