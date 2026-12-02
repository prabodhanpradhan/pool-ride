import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { usePageTitle } from '../components/layout/AppLayout';
import { Avatar } from '../components/ui/Avatar';
import { ConfirmDialog } from '../components/ui/Dialog';
import { Alert, EmptyState, PageLoader, Spinner, Stepper } from '../components/ui/Feedback';
import { Icon } from '../components/ui/Icon';
import { useToast } from '../components/ui/Toast';
import { ApiError, errorMessage } from '../lib/api/client';
import { firstName, formatLongDay, formatPhone, formatPrice, formatShortDay, pluralize } from '../lib/format';
import { useAuth } from '../modules/auth/AuthProvider';
import { loginPath } from '../modules/auth/route-guards';
import { hasDeparted, Itinerary, rideTiming } from '../modules/rides/RideParts';
import type { Ride } from '../modules/rides/rides.api';
import {
  useBookRide,
  useCancelBooking,
  useCancelRide,
  useMyBookings,
  useRide,
  useRidePassengers,
} from '../modules/rides/rides.queries';
import { MAX_SEATS } from '../modules/rides/search-criteria';

export function RideDetailsPage() {
  const { rideId = '' } = useParams();
  const rideQuery = useRide(rideId);

  if (rideQuery.isPending) return <PageLoader label="Loading ride" />;
  if (rideQuery.isError) {
    const notFound =
      rideQuery.error instanceof ApiError && (rideQuery.error.status === 404 || rideQuery.error.status === 400);
    return (
      <div className="container page">
        <EmptyState
          icon="route"
          title={notFound ? 'This ride does not exist' : 'We could not load this ride'}
          action={
            <Link to="/search" className="btn btn--primary">
              Find another ride
            </Link>
          }
        >
          {notFound ? 'It may have been removed, or the link is wrong.' : errorMessage(rideQuery.error)}
        </EmptyState>
      </div>
    );
  }
  return <RideDetails ride={rideQuery.data} />;
}

function RideDetails({ ride }: { ride: Ride }) {
  usePageTitle(`${ride.origin.name} to ${ride.destination.name}, ${formatShortDay(ride.departureAt)}`);
  const navigate = useNavigate();
  const { user, status } = useAuth();
  const [params] = useSearchParams();
  const isDriver = user?.id === ride.driver.id;
  const bookings = useMyBookings(status === 'authenticated' && !isDriver);
  const myBooking = bookings.data?.find((booking) => booking.rideId === ride.id && booking.status === 'confirmed');
  const departed = hasDeparted(ride);
  const timing = rideTiming(ride);

  const requestedSeats = Math.trunc(Number(params.get('seats'))) || 1;
  const maxBookable = Math.max(1, Math.min(MAX_SEATS, ride.seatsAvailable));
  const [seats, setSeats] = useState(Math.min(Math.max(1, requestedSeats), maxBookable));

  const displaySeats = myBooking?.seats ?? seats;

  return (
    <div className="container page ride-page">
      <button type="button" className="back-link" onClick={() => navigate(-1)}>
        <Icon name="arrowLeft" size={18} /> Back
      </button>
      <h1 className="ride-page__date">{formatLongDay(ride.departureAt)}</h1>

      <div className="ride-page__grid">
        <div className="ride-page__main">
          {ride.status === 'cancelled' && (
            <Alert tone="error">This ride has been cancelled by the driver. Bookings on it are cancelled too.</Alert>
          )}
          {ride.status === 'open' && departed && <Alert tone="info">This ride has already left.</Alert>}
          {user?.role === 'admin' && (
            <p>
              <Link to={`/admin/rides?rideId=${ride.id}`} className="text-link">
                Open this ride in admin
              </Link>
            </p>
          )}

          <div className="panel">
            <Itinerary ride={ride} />
          </div>

          <div className="panel panel--row price-summary">
            {isDriver ? (
              <>
                <span>
                  Price per seat
                  <small>Paid to you directly by each passenger</small>
                </span>
                <strong>{formatPrice(ride.pricePerSeat)}</strong>
              </>
            ) : (
              <>
                <span>
                  Total price for {pluralize(displaySeats, 'passenger')}
                  <small>{formatPrice(ride.pricePerSeat)} per seat</small>
                </span>
                <strong>{formatPrice(ride.pricePerSeat * displaySeats)}</strong>
              </>
            )}
          </div>

          <div className="panel panel--flush">
            <Link to={`/users/${ride.driver.id}`} className="list-row list-row--link">
              <span className="list-row__text">
                <strong className="list-row__title">{ride.driver.fullName}</strong>
                <small>{isDriver ? 'You are driving' : 'Driver · view profile'}</small>
              </span>
              <Avatar name={ride.driver.fullName} size="lg" />
              <Icon name="chevronRight" className="list-row__chevron" />
            </Link>

            {ride.driverPhone && !isDriver && (
              <a href={`tel:${ride.driverPhone}`} className="list-row list-row--link list-row--accent">
                <Icon name="phone" />
                <span className="list-row__text">
                  <strong>Call {firstName(ride.driver.fullName)}</strong>
                  <small>{formatPhone(ride.driverPhone)}</small>
                </span>
                <Icon name="chevronRight" className="list-row__chevron" />
              </a>
            )}

            {ride.notes && (
              <div className="list-row">
                <Icon name="message" />
                <p className="ride-notes">“{ride.notes}”</p>
              </div>
            )}

            <div className="list-row">
              <Icon name="zap" />
              <span className="list-row__text">
                {isDriver ? 'Passengers are confirmed instantly' : 'Your booking is confirmed instantly'}
              </span>
            </div>
            <div className="list-row">
              <Icon name="snowflake" />
              <span className="list-row__text">{ride.vehicle.hasAc ? 'Air conditioning' : 'No air conditioning'}</span>
            </div>
            <div className="list-row">
              <Icon name="users" />
              <span className="list-row__text">
                {ride.seatsAvailable === 0
                  ? 'This ride is full'
                  : `${ride.seatsAvailable} of ${pluralize(ride.seatsOffered, 'seat')} available`}
              </span>
            </div>
            <div className="list-row">
              <Icon name="car" />
              <span className="list-row__text">
                <strong>
                  {ride.vehicle.make} {ride.vehicle.model}
                </strong>
                <small>{ride.vehicle.color}</small>
              </span>
            </div>
          </div>

          {isDriver && <PassengerList ride={ride} />}

          <p className="fine-print">
            Arrival time and distance are estimates ({timing.duration}, about {timing.distanceKm} km). Confirm the exact
            pickup point with {isDriver ? 'your passengers' : 'your driver'} before you travel.
          </p>
        </div>

        <aside className="ride-page__aside">
          <BookingCard
            ride={ride}
            seats={seats}
            onSeatsChange={setSeats}
            maxBookable={maxBookable}
            isDriver={isDriver}
            departed={departed}
            myBooking={myBooking ? { id: myBooking.id, seats: myBooking.seats } : null}
            bookingsLoading={status === 'authenticated' && !isDriver && bookings.isPending}
          />
        </aside>
      </div>
    </div>
  );
}

type BookingCardProps = {
  ride: Ride;
  seats: number;
  onSeatsChange: (seats: number) => void;
  maxBookable: number;
  isDriver: boolean;
  departed: boolean;
  myBooking: { id: string; seats: number } | null;
  bookingsLoading: boolean;
};

function BookingCard({ ride, seats, onSeatsChange, maxBookable, isDriver, departed, myBooking, bookingsLoading }: BookingCardProps) {
  const { status } = useAuth();
  const toast = useToast();
  const book = useBookRide();
  const cancelBooking = useCancelBooking();
  const cancelRide = useCancelRide();
  const [confirm, setConfirm] = useState<'booking' | 'ride' | null>(null);
  const timing = rideTiming(ride);

  const summary = (
    <div className="booking-card__summary">
      <strong>{formatShortDay(ride.departureAt)}</strong>
      <div className="booking-card__route">
        <span>
          <b>{timing.departure}</b> {ride.origin.name}
        </span>
        <span>
          <b>{timing.arrival}</b> {ride.destination.name}
        </span>
      </div>
    </div>
  );

  let body: React.ReactNode;

  if (ride.status === 'cancelled') {
    body = <p className="booking-card__state">This ride is cancelled.</p>;
  } else if (isDriver) {
    const booked = ride.seatsOffered - ride.seatsAvailable;
    body = (
      <>
        <p className="booking-card__state">
          <Icon name="car" /> This is your ride. {pluralize(booked, 'seat')} booked so far.
        </p>
        {!departed && (
          <button type="button" className="btn btn--danger-outline btn--block" onClick={() => setConfirm('ride')}>
            Cancel ride
          </button>
        )}
        <Link to="/my-rides?tab=driving" className="btn btn--ghost btn--block">
          Go to your rides
        </Link>
      </>
    );
  } else if (bookingsLoading) {
    body = <Spinner />;
  } else if (myBooking) {
    body = (
      <>
        <p className="booking-card__state booking-card__state--success">
          <Icon name="checkCircle" /> You are booked! {pluralize(myBooking.seats, 'seat')} confirmed.
        </p>
        {ride.driverPhone && (
          <a href={`tel:${ride.driverPhone}`} className="btn btn--primary btn--block">
            <Icon name="phone" /> Call {firstName(ride.driver.fullName)}
          </a>
        )}
        {!departed && (
          <button type="button" className="btn btn--danger-outline btn--block" onClick={() => setConfirm('booking')}>
            Cancel my booking
          </button>
        )}
      </>
    );
  } else if (departed) {
    body = <p className="booking-card__state">This ride has left and can no longer be booked.</p>;
  } else if (ride.seatsAvailable === 0) {
    body = <p className="booking-card__state">This ride is full.</p>;
  } else {
    body = (
      <>
        <div className="booking-card__seats">
          <span>Seats</span>
          <Stepper value={seats} min={1} max={maxBookable} onChange={onSeatsChange} label="seats" />
        </div>
        <div className="booking-card__total">
          <span>Total</span>
          <strong>{formatPrice(ride.pricePerSeat * seats)}</strong>
        </div>
        {book.isError && <Alert tone="error">{errorMessage(book.error)}</Alert>}
        {status === 'authenticated' ? (
          <button
            type="button"
            className="btn btn--primary btn--block btn--lg"
            disabled={book.isPending}
            onClick={() =>
              book.mutate(
                { rideId: ride.id, seats },
                {
                  onSuccess: () => {
                    toast.show(`Booked! ${firstName(ride.driver.fullName)}'s number is now on this page.`);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  },
                },
              )
            }
          >
            <Icon name="zap" /> {book.isPending ? 'Booking…' : 'Book'}
          </button>
        ) : (
          <Link
            to={loginPath(`/rides/${ride.id}?seats=${seats}`)}
            className="btn btn--primary btn--block btn--lg"
          >
            Log in to book
          </Link>
        )}
        <p className="booking-card__note">Pay the driver directly when you meet.</p>
      </>
    );
  }

  return (
    <div className="booking-card">
      {summary}
      {body}

      <ConfirmDialog
        open={confirm === 'booking'}
        title="Cancel your booking?"
        confirmLabel="Cancel booking"
        pending={cancelBooking.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          myBooking &&
          cancelBooking.mutate(myBooking.id, {
            onSuccess: () => {
              setConfirm(null);
              toast.show('Your booking is cancelled and the seats are released.', 'info');
            },
            onError: (error) => toast.show(errorMessage(error), 'error'),
          })
        }
      >
        <p>
          Your {pluralize(myBooking?.seats ?? 1, 'seat')} will be released so other passengers can book.{' '}
          {firstName(ride.driver.fullName)} will no longer expect you.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm === 'ride'}
        title="Cancel this ride?"
        confirmLabel="Cancel ride"
        pending={cancelRide.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          cancelRide.mutate(ride.id, {
            onSuccess: () => {
              setConfirm(null);
              toast.show('Your ride is cancelled. Passengers have been released.', 'info');
            },
            onError: (error) => toast.show(errorMessage(error), 'error'),
          })
        }
      >
        <p>
          Every booking on this ride will be cancelled. Please let your passengers know as early as possible so they can
          find another ride.
        </p>
      </ConfirmDialog>
    </div>
  );
}

export function PassengerList({ ride }: { ride: Ride }) {
  const passengers = useRidePassengers(ride.id, true);
  return (
    <div className="panel">
      <h2 className="panel__title">Passengers</h2>
      {passengers.isPending && <Spinner />}
      {passengers.isError && <Alert tone="error">{errorMessage(passengers.error)}</Alert>}
      {passengers.data && passengers.data.length === 0 && (
        <p className="muted">No bookings yet. Share your ride so passengers can find it.</p>
      )}
      {passengers.data && passengers.data.length > 0 && (
        <ul className="passenger-list">
          {passengers.data.map((item) => (
            <li key={item.bookingId} className="passenger">
              <Avatar name={item.passenger.fullName} size="md" />
              <span className="passenger__text">
                <Link to={`/users/${item.passenger.id}`}>{item.passenger.fullName}</Link>
                <small>{pluralize(item.seats, 'seat')}</small>
              </span>
              {item.passenger.phone ? (
                <a href={`tel:${item.passenger.phone}`} className="btn btn--outline btn--sm">
                  <Icon name="phone" size={16} /> {formatPhone(item.passenger.phone)}
                </a>
              ) : (
                <small className="muted">No phone added</small>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
