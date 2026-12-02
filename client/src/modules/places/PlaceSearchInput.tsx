import { useEffect, useId, useRef, useState } from 'react';
import { Icon, type IconName } from '../../components/ui/Icon';
import { Spinner } from '../../components/ui/Feedback';
import { errorMessage } from '../../lib/api/client';
import { placeToPoint, type SearchPoint } from '../rides/search-criteria';
import { placesApi, type Place } from './places.api';
import { usePlaceSearch } from './places.queries';

type PlaceSearchInputProps = {
  value: SearchPoint | null;
  onChange: (point: SearchPoint | null) => void;
  /** Accessible name of the input. */
  label: string;
  placeholder: string;
  icon?: IconName;
  /** "bar" sits inside the search bar, "field" is a large standalone input. */
  variant?: 'bar' | 'field';
  autoFocus?: boolean;
  allowCurrentLocation?: boolean;
  invalid?: boolean;
};

type Option = { kind: 'locate' } | { kind: 'place'; place: Place };

/** Locality autocomplete with keyboard support. Calls onChange with the chosen place, or null while typing. */
export function PlaceSearchInput({
  value,
  onChange,
  label,
  placeholder,
  icon = 'circle',
  variant = 'bar',
  autoFocus = false,
  allowCurrentLocation = false,
  invalid = false,
}: PlaceSearchInputProps) {
  const listId = useId();
  const [text, setText] = useState(value?.name ?? '');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const previousValue = useRef(value);
  const inputRef = useRef<HTMLInputElement>(null);

  // Follow changes made by the parent, such as swapping pickup and drop-off.
  useEffect(() => {
    if (previousValue.current === value) return;
    if (value) setText(value.name);
    else if (previousValue.current && text === previousValue.current.name) setText('');
    previousValue.current = value;
  }, [value, text]);

  const { data, error, isFetching } = usePlaceSearch(text);
  const typed = text.trim().length >= 2 && text !== value?.name;

  const options: Option[] = [
    ...(allowCurrentLocation && !typed ? [{ kind: 'locate' } as const] : []),
    ...(typed && data ? data.results.map((place) => ({ kind: 'place', place }) as const) : []),
  ];
  const showList = open && (options.length > 0 || (typed && (isFetching || error || data)) || locateError);

  function choose(point: SearchPoint) {
    setText(point.name);
    setOpen(false);
    setActiveIndex(-1);
    setLocateError(null);
    onChange(point);
  }

  function locateMe() {
    if (!('geolocation' in navigator)) {
      setLocateError('Your browser cannot share your location.');
      return;
    }
    setLocating(true);
    setLocateError(null);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const place = await placesApi.reverse(position.coords.latitude, position.coords.longitude);
          choose(placeToPoint(place));
        } catch (reverseError) {
          setLocateError(errorMessage(reverseError, 'Could not find a locality near you.'));
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setLocateError('Location permission was denied. Type your locality instead.');
      },
      { timeout: 10_000, maximumAge: 60_000 },
    );
  }

  function selectOption(option: Option) {
    if (option.kind === 'locate') locateMe();
    else choose(placeToPoint(option.place));
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(options.length - 1, index + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(0, index - 1));
    } else if (event.key === 'Enter' && open && options.length > 0) {
      event.preventDefault();
      selectOption(options[Math.max(0, activeIndex)]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className={`place-input place-input--${variant} ${invalid ? 'is-invalid' : ''}`}>
      <span className="place-input__icon">
        <Icon name={icon} size={variant === 'field' ? 22 : 18} strokeWidth={2.5} />
      </span>
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={Boolean(showList)}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        aria-invalid={invalid}
        placeholder={placeholder}
        value={text}
        title={value?.displayName}
        autoFocus={autoFocus}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
          if (value) onChange(null);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {text && (
        <button
          type="button"
          className="place-input__clear"
          aria-label={`Clear ${label}`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            setText('');
            onChange(null);
            inputRef.current?.focus();
          }}
        >
          <Icon name="x" size={16} />
        </button>
      )}

      {showList && (
        <div className="place-input__panel" onMouseDown={(event) => event.preventDefault()}>
          <ul className="place-input__list" role="listbox" id={listId} aria-label={`${label} suggestions`}>
            {options.map((option, index) => (
              <li
                key={option.kind === 'locate' ? 'locate' : option.place.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={`place-option ${index === activeIndex ? 'is-active' : ''}`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectOption(option)}
              >
                {option.kind === 'locate' ? (
                  <>
                    <Icon name="locate" size={20} className="place-option__icon is-accent" />
                    <span className="place-option__text">
                      <strong className="is-accent">{locating ? 'Finding your location…' : 'Use my current location'}</strong>
                    </span>
                    {locating && <Spinner label="Locating" />}
                  </>
                ) : (
                  <>
                    <Icon name="mapPin" size={20} className="place-option__icon" />
                    <span className="place-option__text">
                      <strong>{option.place.name}</strong>
                      <small>{option.place.displayName}</small>
                    </span>
                    <Icon name="chevronRight" size={18} className="place-option__chevron" />
                  </>
                )}
              </li>
            ))}
          </ul>
          {typed && isFetching && !data && <p className="place-input__status">Searching…</p>}
          {typed && data && data.results.length === 0 && (
            <p className="place-input__status">No localities match “{text.trim()}”.</p>
          )}
          {typed && error && <p className="place-input__status is-error">{errorMessage(error, 'Could not load places.')}</p>}
          {locateError && <p className="place-input__status is-error">{locateError}</p>}
        </div>
      )}
    </div>
  );
}
