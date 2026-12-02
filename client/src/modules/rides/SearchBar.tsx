import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Calendar } from '../../components/ui/Calendar';
import { Stepper } from '../../components/ui/Feedback';
import { Icon } from '../../components/ui/Icon';
import { formatRelativeDay, pluralize, todayIst } from '../../lib/format';
import { usePopover } from '../../lib/hooks/use-popover';
import { PlaceSearchInput } from '../places/PlaceSearchInput';
import { MAX_SEATS, searchUrl, type SearchCriteria, type SearchPoint } from './search-criteria';

type SearchBarProps = {
  initial?: Partial<SearchCriteria>;
  variant?: 'hero' | 'compact';
};

/** Pickup, drop-off, date and passengers in one bar. Submitting opens the search results page. */
export function SearchBar({ initial = {}, variant = 'hero' }: SearchBarProps) {
  const navigate = useNavigate();
  const [from, setFrom] = useState<SearchPoint | null>(initial.from ?? null);
  const [to, setTo] = useState<SearchPoint | null>(initial.to ?? null);
  const [date, setDate] = useState(initial.date ?? todayIst());
  const [seats, setSeats] = useState(initial.seats ?? 1);
  const [error, setError] = useState<'from' | 'to' | 'same' | null>(null);
  const datePopover = usePopover();
  const seatsPopover = usePopover();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!from) return setError('from');
    if (!to) return setError('to');
    if (from.id === to.id) return setError('same');
    setError(null);
    navigate(searchUrl({ from, to, date, seats }));
  }

  return (
    <form className={`search-bar search-bar--${variant}`} onSubmit={onSubmit} role="search" noValidate>
      <div className="search-bar__segment search-bar__segment--place">
        <PlaceSearchInput
          label="Leaving from"
          placeholder="Leaving from"
          value={from}
          onChange={(point) => {
            setFrom(point);
            setError(null);
          }}
          allowCurrentLocation
          invalid={error === 'from'}
        />
      </div>

      <button
        type="button"
        className="search-bar__swap"
        onClick={() => {
          setFrom(to);
          setTo(from);
        }}
        aria-label="Swap pickup and drop-off"
        title="Swap"
      >
        <Icon name="swap" size={18} />
      </button>

      <div className="search-bar__segment search-bar__segment--place">
        <PlaceSearchInput
          label="Going to"
          placeholder="Going to"
          value={to}
          onChange={(point) => {
            setTo(point);
            setError(null);
          }}
          invalid={error === 'to' || error === 'same'}
        />
      </div>

      <div className="search-bar__segment search-bar__segment--date" ref={datePopover.ref}>
        <button
          type="button"
          className="search-bar__trigger"
          onClick={datePopover.toggle}
          aria-expanded={datePopover.open}
          aria-haspopup="dialog"
        >
          <Icon name="calendar" size={18} />
          <span>{formatRelativeDay(date)}</span>
        </button>
        {datePopover.open && (
          <div className="popover popover--calendar" role="dialog" aria-label="Choose a date">
            <Calendar
              value={date}
              onChange={(day) => {
                setDate(day);
                datePopover.close();
              }}
            />
          </div>
        )}
      </div>

      <div className="search-bar__segment search-bar__segment--seats" ref={seatsPopover.ref}>
        <button
          type="button"
          className="search-bar__trigger"
          onClick={seatsPopover.toggle}
          aria-expanded={seatsPopover.open}
          aria-haspopup="dialog"
        >
          <Icon name="user" size={18} />
          <span>{pluralize(seats, 'passenger')}</span>
        </button>
        {seatsPopover.open && (
          <div className="popover popover--seats" role="dialog" aria-label="Number of passengers">
            <div className="popover__row">
              <span className="popover__label">Passengers</span>
              <Stepper value={seats} min={1} max={MAX_SEATS} onChange={setSeats} label="passengers" />
            </div>
          </div>
        )}
      </div>

      <button type="submit" className="search-bar__submit">
        <Icon name="search" size={20} strokeWidth={2.5} className="search-bar__submit-icon" />
        <span>Search</span>
      </button>

      {error && (
        <p className="search-bar__error" role="alert">
          {error === 'from' && 'Choose where you are leaving from.'}
          {error === 'to' && 'Choose where you are going.'}
          {error === 'same' && 'Pickup and drop-off must be different places.'}
        </p>
      )}
    </form>
  );
}
