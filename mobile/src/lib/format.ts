// Date, time and price formatting written without Intl, so it behaves the same on Hermes (Android and iOS).
// Rides are scheduled in India, so everything is shown in IST (UTC+05:30) whatever the phone's time zone.

const IST_OFFSET_MS = 330 * 60_000;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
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

/** The wall-clock fields in IST for an instant. */
function ist(value: string | Date) {
  const shifted = new Date(new Date(value).getTime() + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
  };
}

const pad = (value: number) => String(value).padStart(2, '0');

/** "07:30" */
export function formatTime(value: string | Date): string {
  const parts = ist(value);
  return `${pad(parts.hours)}:${pad(parts.minutes)}`;
}

/** "Wednesday 2 December" */
export function formatLongDay(value: string | Date): string {
  const parts = ist(value);
  return `${DAYS[parts.weekday]} ${parts.day} ${MONTHS[parts.month]}`;
}

/** "Wed 2 Dec" */
export function formatShortDay(value: string | Date): string {
  const parts = ist(value);
  return `${DAYS[parts.weekday].slice(0, 3)} ${parts.day} ${MONTHS[parts.month].slice(0, 3)}`;
}

/** "March 2026" */
export function formatMonthYear(value: string | Date): string {
  const parts = ist(value);
  return `${MONTHS[parts.month]} ${parts.year}`;
}

/** "₹1,250" with Indian digit grouping */
export function formatPrice(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const digits = String(Math.abs(rounded));
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3;
  return `${sign}₹${grouped}`;
}

/** "4h20", "45 min" */
export function formatDuration(minutes: number): string {
  const rounded = Math.max(5, Math.round(minutes / 5) * 5);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) return `${mins} min`;
  return mins === 0 ? `${hours}h` : `${hours}h${pad(mins)}`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

// ---------- Calendar dates (YYYY-MM-DD in IST) ----------

/** The IST calendar date of an instant, as YYYY-MM-DD. */
export function istDateString(value: Date | string = new Date()): string {
  const parts = ist(value);
  return `${parts.year}-${pad(parts.month + 1)}-${pad(parts.day)}`;
}

export function todayIst(): string {
  return istDateString(new Date());
}

export function addDays(day: string, amount: number): string {
  const [year, month, date] = day.split('-').map(Number);
  const result = new Date(Date.UTC(year, month - 1, date + amount));
  return `${result.getUTCFullYear()}-${pad(result.getUTCMonth() + 1)}-${pad(result.getUTCDate())}`;
}

/** "Today", "Tomorrow" or "Wed 2 Dec" */
export function formatRelativeDay(day: string): string {
  const today = todayIst();
  if (day === today) return 'Today';
  if (day === addDays(today, 1)) return 'Tomorrow';
  return formatShortDay(`${day}T12:00:00+05:30`);
}

/** The instant for a calendar date and "HH:MM" time in IST, as an ISO string with offset. */
export function istDateTime(day: string, time: string): string {
  return `${day}T${time}:00+05:30`;
}

export function isValidIsoDay(day: string | null | undefined): day is string {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  return addDays(day, 0) === day;
}

/** "00:00" ... "23:45" in 15-minute steps, for pickers. */
export const TIME_OPTIONS: string[] = Array.from({ length: 96 }, (_, index) => {
  return `${pad(Math.floor(index / 4))}:${pad((index % 4) * 15)}`;
});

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
