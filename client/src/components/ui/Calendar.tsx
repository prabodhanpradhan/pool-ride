import { useState } from 'react';
import { addDays, todayIst } from '../../lib/format';
import { Icon } from './Icon';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_FORMATTER = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

type CalendarProps = {
  /** Selected day as YYYY-MM-DD. */
  value: string;
  onChange: (day: string) => void;
  /** Earliest selectable day. Defaults to today in IST. */
  min?: string;
  /** Latest selectable day. */
  max?: string;
};

function monthStart(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

function shiftMonth(firstOfMonth: string, amount: number): string {
  const [year, month] = firstOfMonth.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + amount, 1));
  return date.toISOString().slice(0, 10);
}

/** Month grid date picker. Weeks start on Monday. */
export function Calendar({ value, onChange, min = todayIst(), max }: CalendarProps) {
  const [visibleMonth, setVisibleMonth] = useState(() => monthStart(value || min));

  const [year, month] = visibleMonth.split('-').map(Number);
  const firstWeekday = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => addDays(visibleMonth, index)),
  ];

  const canGoBack = visibleMonth > monthStart(min);
  const canGoForward = !max || shiftMonth(visibleMonth, 1) <= max;
  const today = todayIst();

  return (
    <div className="calendar">
      <div className="calendar__header">
        <button
          type="button"
          className="icon-btn"
          onClick={() => setVisibleMonth(shiftMonth(visibleMonth, -1))}
          disabled={!canGoBack}
          aria-label="Previous month"
        >
          <Icon name="chevronLeft" />
        </button>
        <span className="calendar__month">{MONTH_FORMATTER.format(new Date(`${visibleMonth}T00:00:00Z`))}</span>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setVisibleMonth(shiftMonth(visibleMonth, 1))}
          disabled={!canGoForward}
          aria-label="Next month"
        >
          <Icon name="chevronRight" />
        </button>
      </div>
      <div className="calendar__grid" role="grid">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="calendar__weekday" role="columnheader">
            {weekday}
          </span>
        ))}
        {cells.map((day, index) =>
          day ? (
            <button
              key={day}
              type="button"
              className={[
                'calendar__day',
                day === value ? 'is-selected' : '',
                day === today ? 'is-today' : '',
              ].join(' ')}
              disabled={day < min || (max !== undefined && day > max)}
              onClick={() => onChange(day)}
              aria-pressed={day === value}
              aria-label={day}
            >
              {Number(day.slice(8))}
            </button>
          ) : (
            <span key={`blank-${index}`} />
          ),
        )}
      </div>
    </div>
  );
}
