/** Rides are scheduled in India, so every date and time is shown in IST whatever the browser's zone. */
export const APP_TIME_ZONE = 'Asia/Kolkata';
const IST_OFFSET_MINUTES = 330;

const timeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const longDayFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const shortDayFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const monthYearFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIME_ZONE,
  month: 'long',
  year: 'numeric',
});
const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** "07:30" */
export function formatTime(value: string | Date): string {
  return timeFormatter.format(new Date(value));
}

/** "Wednesday 2 December" */
export function formatLongDay(value: string | Date): string {
  return longDayFormatter.format(new Date(value)).replace(',', '');
}

/** "Wed 2 Dec" */
export function formatShortDay(value: string | Date): string {
  return shortDayFormatter.format(new Date(value)).replace(',', '');
}

/** "March 2026" */
export function formatMonthYear(value: string | Date): string {
  return monthYearFormatter.format(new Date(value));
}

/** "₹450" */
export function formatPrice(amount: number): string {
  return priceFormatter.format(amount);
}

/** "4h20", "45 min" */
export function formatDuration(minutes: number): string {
  const rounded = Math.max(5, Math.round(minutes / 5) * 5);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) return `${mins} min`;
  return mins === 0 ? `${hours}h` : `${hours}h${String(mins).padStart(2, '0')}`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

// ---------- Calendar dates (YYYY-MM-DD in IST) ----------

/** The IST calendar date of an instant, as YYYY-MM-DD. */
export function istDateString(value: Date | string = new Date()): string {
  const shifted = new Date(new Date(value).getTime() + IST_OFFSET_MINUTES * 60_000);
  return shifted.toISOString().slice(0, 10);
}

export function todayIst(): string {
  return istDateString(new Date());
}

/** Midday IST on the given date, safe to format without day rollover. */
export function dateFromIsoDay(day: string): Date {
  return new Date(`${day}T12:00:00+05:30`);
}

export function addDays(day: string, amount: number): string {
  const [year, month, date] = day.split('-').map(Number);
  const result = new Date(Date.UTC(year, month - 1, date + amount));
  return result.toISOString().slice(0, 10);
}

/** "Today", "Tomorrow" or "Wed 2 Dec" */
export function formatRelativeDay(day: string): string {
  const today = todayIst();
  if (day === today) return 'Today';
  if (day === addDays(today, 1)) return 'Tomorrow';
  return formatShortDay(dateFromIsoDay(day));
}

/** The instant for a calendar date and "HH:MM" time in IST, as an ISO string with offset. */
export function istDateTime(day: string, time: string): string {
  return `${day}T${time}:00+05:30`;
}

export function isValidIsoDay(day: string | null): day is string {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  return addDays(day, 0) === day;
}

// ---------- People ----------

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}

/** "+91 98765 00001" */
export function formatPhone(phone: string): string {
  const match = /^\+91(\d{5})(\d{5})$/.exec(phone);
  return match ? `+91 ${match[1]} ${match[2]}` : phone;
}
