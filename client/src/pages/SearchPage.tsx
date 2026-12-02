import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EmptyRouteIllustration } from '../components/illustrations/Illustrations';
import { usePageTitle } from '../components/layout/AppLayout';
import { Alert, Spinner } from '../components/ui/Feedback';
import { Icon, type IconName } from '../components/ui/Icon';
import { errorMessage } from '../lib/api/client';
import { addDays, formatLongDay, formatRelativeDay, dateFromIsoDay, formatTime, pluralize, todayIst } from '../lib/format';
import { distanceKm } from '../lib/geo';
import { POPULAR_ROUTES } from '../modules/rides/popular-routes';
import { RideCard } from '../modules/rides/RideParts';
import type { Ride } from '../modules/rides/rides.api';
import { useRideSearch } from '../modules/rides/rides.queries';
import { SearchBar } from '../modules/rides/SearchBar';
import { readCriteria, readPartialCriteria, searchUrl, type SearchCriteria } from '../modules/rides/search-criteria';

type SortKey = 'departure' | 'price' | 'pickup';
type TimeSlot = 'early' | 'morning' | 'afternoon' | 'evening';

const SORT_OPTIONS: { key: SortKey; label: string; icon: IconName }[] = [
  { key: 'departure', label: 'Earliest departure', icon: 'clock' },
  { key: 'price', label: 'Lowest price', icon: 'wallet' },
  { key: 'pickup', label: 'Close to departure point', icon: 'mapPin' },
];

const TIME_SLOTS: { key: TimeSlot; label: string; icon: IconName }[] = [
  { key: 'early', label: 'Before 06:00', icon: 'moon' },
  { key: 'morning', label: '06:00 – 12:00', icon: 'sunrise' },
  { key: 'afternoon', label: '12:01 – 18:00', icon: 'sun' },
  { key: 'evening', label: 'After 18:00', icon: 'sunset' },
];

const RADIUS_OPTIONS = [5, 15, 30, 50];

function timeSlotOf(ride: Ride): TimeSlot {
  const [hours, minutes] = formatTime(ride.departureAt).split(':').map(Number);
  const value = hours * 60 + minutes;
  if (value < 6 * 60) return 'early';
  if (value <= 12 * 60) return 'morning';
  if (value <= 18 * 60) return 'afternoon';
  return 'evening';
}

export function SearchPage() {
  const [params] = useSearchParams();
  const criteria = readCriteria(params);

  if (!criteria) return <SearchLanding initial={readPartialCriteria(params)} />;
  return <SearchResults key={params.toString()} criteria={criteria} />;
}

function SearchLanding({ initial }: { initial: Partial<SearchCriteria> }) {
  usePageTitle('Find a ride');
  const tomorrow = addDays(todayIst(), 1);
  return (
    <section className="search-landing">
      <div className="container">
        <h1 className="page-title page-title--center">Where do you want to go?</h1>
        <SearchBar initial={initial} />
        <h2 className="section__title section__title--sm">Popular right now</h2>
        <div className="route-grid">
          {POPULAR_ROUTES.slice(0, 6).map((route) => (
            <Link
              key={`${route.from.id}-${route.to.id}`}
              className="route-chip"
              to={searchUrl({ from: route.from, to: route.to, date: tomorrow, seats: 1 })}
            >
              <span>
                {route.from.name}
                <Icon name="arrowRight" size={18} className="route-chip__arrow" />
                {route.to.name}
              </span>
              <Icon name="chevronRight" className="route-chip__chevron" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function SearchResults({ criteria }: { criteria: SearchCriteria }) {
  usePageTitle(`${criteria.from.name} to ${criteria.to.name}`);
  const [sort, setSort] = useState<SortKey>('departure');
  const [slots, setSlots] = useState<Set<TimeSlot>>(new Set());
  const [acOnly, setAcOnly] = useState(false);
  const [radiusKm, setRadiusKm] = useState(15);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const query = useRideSearch({
    originLat: criteria.from.latitude,
    originLon: criteria.from.longitude,
    destinationLat: criteria.to.latitude,
    destinationLon: criteria.to.longitude,
    date: criteria.date,
    seats: criteria.seats,
    radiusKm,
  });

  const rides = query.data ?? [];
  const slotCounts = useMemo(() => {
    const counts: Record<TimeSlot, number> = { early: 0, morning: 0, afternoon: 0, evening: 0 };
    for (const ride of rides) counts[timeSlotOf(ride)] += 1;
    return counts;
  }, [rides]);

  const visible = useMemo(() => {
    const filtered = rides.filter(
      (ride) => (slots.size === 0 || slots.has(timeSlotOf(ride))) && (!acOnly || ride.vehicle.hasAc),
    );
    const pickupDistance = (ride: Ride) => distanceKm(criteria.from, ride.origin);
    return [...filtered].sort((a, b) => {
      if (sort === 'price') return a.pricePerSeat - b.pricePerSeat || a.departureAt.localeCompare(b.departureAt);
      if (sort === 'pickup') return pickupDistance(a) - pickupDistance(b);
      return a.departureAt.localeCompare(b.departureAt);
    });
  }, [rides, slots, acOnly, sort, criteria.from]);

  const filtersActive = slots.size > 0 || acOnly || sort !== 'departure' || radiusKm !== 15;
  const today = todayIst();
  const dayUrl = (offset: number) => searchUrl({ ...criteria, date: addDays(criteria.date, offset) });

  function toggleSlot(slot: TimeSlot) {
    setSlots((current) => {
      const next = new Set(current);
      if (next.has(slot)) next.delete(slot);
      else next.add(slot);
      return next;
    });
  }

  function clearFilters() {
    setSort('departure');
    setSlots(new Set());
    setAcOnly(false);
    setRadiusKm(15);
  }

  return (
    <div className="search-page">
      <div className="search-page__bar">
        <div className="container">
          <SearchBar initial={criteria} variant="compact" />
        </div>
      </div>

      <div className="container search-page__layout">
        <aside className={`filters ${filtersOpen ? 'is-open' : ''}`} aria-label="Filters">
          <div className="filters__header">
            <h2>Sort by</h2>
            {filtersActive && (
              <button type="button" className="link-btn" onClick={clearFilters}>
                Clear all
              </button>
            )}
          </div>
          <div className="filters__group" role="radiogroup" aria-label="Sort by">
            {SORT_OPTIONS.map((option) => (
              <label key={option.key} className="choice">
                <input
                  type="radio"
                  name="sort"
                  checked={sort === option.key}
                  onChange={() => setSort(option.key)}
                />
                <span className="choice__control choice__control--radio" />
                <Icon name={option.icon} size={18} className="choice__icon" />
                <span className="choice__label">{option.label}</span>
              </label>
            ))}
          </div>

          <h2 className="filters__title">Departure time</h2>
          <div className="filters__group">
            {TIME_SLOTS.map((slot) => (
              <label key={slot.key} className="choice">
                <input type="checkbox" checked={slots.has(slot.key)} onChange={() => toggleSlot(slot.key)} />
                <span className="choice__control" />
                <Icon name={slot.icon} size={18} className="choice__icon" />
                <span className="choice__label">{slot.label}</span>
                <span className="choice__count">{slotCounts[slot.key]}</span>
              </label>
            ))}
          </div>

          <h2 className="filters__title">Amenities</h2>
          <div className="filters__group">
            <label className="choice">
              <input type="checkbox" checked={acOnly} onChange={(event) => setAcOnly(event.target.checked)} />
              <span className="choice__control" />
              <Icon name="snowflake" size={18} className="choice__icon" />
              <span className="choice__label">Air conditioning</span>
              <span className="choice__count">{rides.filter((ride) => ride.vehicle.hasAc).length}</span>
            </label>
          </div>

          <h2 className="filters__title">Search radius</h2>
          <div className="segmented" role="radiogroup" aria-label="Search radius">
            {RADIUS_OPTIONS.map((radius) => (
              <button
                key={radius}
                type="button"
                role="radio"
                aria-checked={radiusKm === radius}
                className={`segmented__option ${radiusKm === radius ? 'is-active' : ''}`}
                onClick={() => setRadiusKm(radius)}
              >
                {radius} km
              </button>
            ))}
          </div>
          <p className="filters__note">Rides starting and ending within this distance of your places.</p>

          <button type="button" className="btn btn--primary btn--block filters__done" onClick={() => setFiltersOpen(false)}>
            Show {pluralize(visible.length, 'ride')}
          </button>
        </aside>

        <section className="results" aria-live="polite">
          <div className="results__day">
            <Link
              to={dayUrl(-1)}
              className={`icon-btn icon-btn--bordered ${criteria.date <= today ? 'is-disabled' : ''}`}
              aria-label="Previous day"
              aria-disabled={criteria.date <= today}
              onClick={(event) => criteria.date <= today && event.preventDefault()}
            >
              <Icon name="chevronLeft" />
            </Link>
            <div className="results__day-label">
              <strong>{formatRelativeDay(criteria.date)}</strong>
              <span>{formatLongDay(dateFromIsoDay(criteria.date))}</span>
            </div>
            <Link to={dayUrl(1)} className="icon-btn icon-btn--bordered" aria-label="Next day">
              <Icon name="chevronRight" />
            </Link>
          </div>

          <div className="results__header">
            <div>
              <h1 className="results__route">
                {criteria.from.name} <Icon name="arrowRight" size={20} /> {criteria.to.name}
              </h1>
              <p className="results__count">
                {query.isPending
                  ? 'Looking for rides…'
                  : `${pluralize(visible.length, 'ride')} available${visible.length !== rides.length ? ` (of ${rides.length})` : ''}`}
                {query.isFetching && !query.isPending && <Spinner label="Updating" />}
              </p>
            </div>
            <button type="button" className="btn btn--outline btn--sm filters-toggle" onClick={() => setFiltersOpen(true)}>
              <Icon name="sliders" size={18} /> Filter
            </button>
          </div>

          {query.isError && <Alert tone="error">{errorMessage(query.error, 'Could not load rides.')}</Alert>}

          {query.isPending && (
            <div className="ride-list">
              {[0, 1, 2].map((index) => (
                <div key={index} className="ride-card ride-card--skeleton" />
              ))}
            </div>
          )}

          {!query.isPending && !query.isError && visible.length > 0 && (
            <div className="ride-list">
              {visible.map((ride) => (
                <RideCard key={ride.id} ride={ride} to={`/rides/${ride.id}?seats=${criteria.seats}`} />
              ))}
            </div>
          )}

          {!query.isPending && !query.isError && visible.length === 0 && (
            <div className="no-results">
              <EmptyRouteIllustration />
              <h2>{rides.length > 0 ? 'No rides match your filters' : 'There are no rides yet for this day'}</h2>
              <p>
                {rides.length > 0
                  ? 'Try removing a filter to see more rides.'
                  : 'Drivers often publish their rides a few days before they leave. Try another date or widen the search radius.'}
              </p>
              <div className="no-results__actions">
                {rides.length > 0 ? (
                  <button type="button" className="btn btn--primary" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : (
                  <>
                    <Link to={dayUrl(1)} className="btn btn--primary">
                      Try {formatRelativeDay(addDays(criteria.date, 1)).replace('Tomorrow', 'tomorrow')}
                    </Link>
                    {radiusKm < 50 && (
                      <button type="button" className="btn btn--outline" onClick={() => setRadiusKm(50)}>
                        Widen to 50 km
                      </button>
                    )}
                  </>
                )}
              </div>
              <p className="no-results__driver">
                Driving this way? <Link to="/offer-seats">Publish your ride</Link> and share the cost.
              </p>
            </div>
          )}
        </section>
      </div>
      {filtersOpen && <div className="filters-backdrop" onClick={() => setFiltersOpen(false)} />}
    </div>
  );
}
