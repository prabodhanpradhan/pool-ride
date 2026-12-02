import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { usePageTitle } from '../components/layout/AppLayout';
import { Avatar } from '../components/ui/Avatar';
import { ConfirmDialog } from '../components/ui/Dialog';
import { Alert, EmptyState, Spinner } from '../components/ui/Feedback';
import { Icon } from '../components/ui/Icon';
import { useToast } from '../components/ui/Toast';
import { errorMessage } from '../lib/api/client';
import { firstName, formatLongDay, formatPhone, pluralize } from '../lib/format';
import { hasDeparted, RideCard, StatusBadge } from '../modules/rides/RideParts';
import type { Booking, Ride } from '../modules/rides/rides.api';
import { useCancelBooking, useCancelRide, useMyBookings, useMyRides } from '../modules/rides/rides.queries';
import { PassengerList } from './RideDetailsPage';

type Tab = 'booked' | 'driving';

function splitByTime<T>(items: T[], departureOf: (item: T) => string) {
  const upcoming: T[] = [];
  const past: T[] = [];
  for (const item of items) {
    (new Date(departureOf(item)).getTime() > Date.now() ? upcoming : past).push(item);
  }
  past.reverse();
  return { upcoming, past };
}

export function MyRidesPage() {
  usePageTitle('Your rides');
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'driving' ? 'driving' : 'booked';

  return (
    <div className="container page page--narrow">
      <h1 className="page-title">Your rides</h1>
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'booked'}
          className={`tabs__tab ${tab === 'booked' ? 'is-active' : ''}`}
          onClick={() => setParams({}, { replace: true })}
        >
          <Icon name="ticket" size={18} /> Booked
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'driving'}
          className={`tabs__tab ${tab === 'driving' ? 'is-active' : ''}`}
          onClick={() => setParams({ tab: 'driving' }, { replace: true })}
        >
          <Icon name="car" size={18} /> Driving
        </button>
      </div>
      {tab === 'booked' ? <BookedRides /> : <DrivingRides />}
    </div>
  );
}

function BookedRides() {
  const bookings = useMyBookings();
  const cancel = useCancelBooking();
  const toast = useToast();
  const [toCancel, setToCancel] = useState<Booking | null>(null);

  if (bookings.isPending) return <Spinner />;
  if (bookings.isError) return <Alert tone="error">{errorMessage(bookings.error)}</Alert>;

  const { upcoming, past } = splitByTime(bookings.data, (booking) => booking.ride.departureAt);

  if (bookings.data.length === 0) {
    return (
      <EmptyState
        icon="ticket"
        title="Your future travel plans will appear here"
        action={
          <Link to="/search" className="btn btn--primary">
            <Icon name="search" /> Find a ride
          </Link>
        }
      >
        Search for a ride to where you are going, or publish your own to share travel costs.
      </EmptyState>
    );
  }

  const renderBooking = (booking: Booking) => {
    const cancelled = booking.status === 'cancelled' || booking.ride.status === 'cancelled';
    const departed = hasDeparted(booking.ride);
    return (
      <div key={booking.id} className="trip-item">
        <p className="trip-item__day">{formatLongDay(booking.ride.departureAt)}</p>
        <RideCard
          ride={booking.ride}
          to={`/rides/${booking.rideId}`}
          muted={cancelled || departed}
          badge={
            cancelled ? (
              <StatusBadge tone="danger">{booking.ride.status === 'cancelled' ? 'Ride cancelled' : 'Cancelled'}</StatusBadge>
            ) : departed ? (
              <StatusBadge tone="neutral">Completed</StatusBadge>
            ) : (
              <StatusBadge tone="success">Confirmed</StatusBadge>
            )
          }
          footer={
            <>
              <Avatar name={booking.ride.driver.fullName} size="sm" />
              <span className="ride-card__driver">
                <strong>{firstName(booking.ride.driver.fullName)}</strong>
                <small>{pluralize(booking.seats, 'seat')} booked</small>
              </span>
            </>
          }
        />
        {!cancelled && !departed && (
          <div className="trip-item__actions">
            {booking.ride.driverPhone && (
              <a href={`tel:${booking.ride.driverPhone}`} className="btn btn--outline btn--sm">
                <Icon name="phone" size={16} /> {formatPhone(booking.ride.driverPhone)}
              </a>
            )}
            <button type="button" className="btn btn--ghost-danger btn--sm" onClick={() => setToCancel(booking)}>
              Cancel booking
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <TripSection title="Upcoming" items={upcoming} render={renderBooking} emptyText="No upcoming bookings." />
      {past.length > 0 && <TripSection title="Past" items={past} render={renderBooking} />}
      <ConfirmDialog
        open={toCancel !== null}
        title="Cancel your booking?"
        confirmLabel="Cancel booking"
        pending={cancel.isPending}
        onClose={() => setToCancel(null)}
        onConfirm={() =>
          toCancel &&
          cancel.mutate(toCancel.id, {
            onSuccess: () => {
              setToCancel(null);
              toast.show('Your booking is cancelled.', 'info');
            },
            onError: (error) => toast.show(errorMessage(error), 'error'),
          })
        }
      >
        <p>
          Your {pluralize(toCancel?.seats ?? 1, 'seat')} from {toCancel?.ride.origin.name} to{' '}
          {toCancel?.ride.destination.name} will be released for other passengers.
        </p>
      </ConfirmDialog>
    </>
  );
}

function DrivingRides() {
  const rides = useMyRides();
  const cancel = useCancelRide();
  const toast = useToast();
  const [toCancel, setToCancel] = useState<Ride | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  if (rides.isPending) return <Spinner />;
  if (rides.isError) return <Alert tone="error">{errorMessage(rides.error)}</Alert>;

  if (rides.data.length === 0) {
    return (
      <EmptyState
        icon="car"
        title="You have not published any rides yet"
        action={
          <Link to="/offer-seats" className="btn btn--primary">
            <Icon name="plusCircle" /> Publish a ride
          </Link>
        }
      >
        Driving somewhere? Offer your empty seats and share fuel and toll costs.
      </EmptyState>
    );
  }

  const { upcoming, past } = splitByTime(rides.data, (ride) => ride.departureAt);

  const renderRide = (ride: Ride) => {
    const cancelled = ride.status === 'cancelled';
    const departed = hasDeparted(ride);
    const booked = ride.seatsOffered - ride.seatsAvailable;
    const open = expanded === ride.id;
    return (
      <div key={ride.id} className="trip-item">
        <p className="trip-item__day">{formatLongDay(ride.departureAt)}</p>
        <RideCard
          ride={ride}
          to={`/rides/${ride.id}`}
          muted={cancelled || departed}
          badge={
            cancelled ? (
              <StatusBadge tone="danger">Cancelled</StatusBadge>
            ) : departed ? (
              <StatusBadge tone="neutral">Completed</StatusBadge>
            ) : (
              <StatusBadge tone="info">Published</StatusBadge>
            )
          }
          footer={
            <>
              <Icon name="users" size={20} className="ride-card__car" />
              <span className="ride-card__driver">
                <strong>
                  {booked} of {pluralize(ride.seatsOffered, 'seat')} booked
                </strong>
                <small>
                  {ride.vehicle.make} {ride.vehicle.model}
                </small>
              </span>
            </>
          }
        />
        {!cancelled && (
          <div className="trip-item__actions">
            <button type="button" className="btn btn--outline btn--sm" onClick={() => setExpanded(open ? null : ride.id)}>
              <Icon name={open ? 'chevronUp' : 'chevronDown'} size={16} /> {open ? 'Hide passengers' : 'Passengers'}
            </button>
            {!departed && (
              <button type="button" className="btn btn--ghost-danger btn--sm" onClick={() => setToCancel(ride)}>
                Cancel ride
              </button>
            )}
          </div>
        )}
        {open && <PassengerList ride={ride} />}
      </div>
    );
  };

  return (
    <>
      <div className="section-actions">
        <Link to="/offer-seats" className="btn btn--primary btn--sm">
          <Icon name="plusCircle" size={18} /> Publish a new ride
        </Link>
      </div>
      <TripSection title="Upcoming" items={upcoming} render={renderRide} emptyText="No upcoming rides." />
      {past.length > 0 && <TripSection title="Past" items={past} render={renderRide} />}
      <ConfirmDialog
        open={toCancel !== null}
        title="Cancel this ride?"
        confirmLabel="Cancel ride"
        pending={cancel.isPending}
        onClose={() => setToCancel(null)}
        onConfirm={() =>
          toCancel &&
          cancel.mutate(toCancel.id, {
            onSuccess: () => {
              setToCancel(null);
              toast.show('Your ride is cancelled.', 'info');
            },
            onError: (error) => toast.show(errorMessage(error), 'error'),
          })
        }
      >
        <p>
          {toCancel && toCancel.seatsOffered - toCancel.seatsAvailable > 0
            ? `${pluralize(toCancel.seatsOffered - toCancel.seatsAvailable, 'booked seat')} will be cancelled. Please let your passengers know.`
            : 'Nobody has booked this ride yet.'}
        </p>
      </ConfirmDialog>
    </>
  );
}

function TripSection<T>({
  title,
  items,
  render,
  emptyText,
}: {
  title: string;
  items: T[];
  render: (item: T) => React.ReactNode;
  emptyText?: string;
}) {
  return (
    <section className="trip-section">
      <h2 className="trip-section__title">{title}</h2>
      {items.length === 0 ? <p className="muted">{emptyText}</p> : <div className="trip-list">{items.map(render)}</div>}
    </section>
  );
}
