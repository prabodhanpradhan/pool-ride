import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../../components/ui/Avatar';
import { Icon } from '../../components/ui/Icon';
import { firstName, formatDuration, formatPrice, formatTime, pluralize } from '../../lib/format';
import { estimateArrival, roadDistanceKm } from '../../lib/geo';
import type { Ride } from './rides.api';

export function rideTiming(ride: Pick<Ride, 'origin' | 'destination' | 'departureAt'>) {
  const arrival = estimateArrival(ride.departureAt, ride.origin, ride.destination);
  return {
    departure: formatTime(ride.departureAt),
    arrival: formatTime(arrival),
    duration: formatDuration((arrival.getTime() - new Date(ride.departureAt).getTime()) / 60_000),
    distanceKm: Math.round(roadDistanceKm(ride.origin, ride.destination)),
  };
}

export function hasDeparted(ride: Pick<Ride, 'departureAt'>): boolean {
  return new Date(ride.departureAt).getTime() <= Date.now();
}

/** Horizontal departure → arrival line used on ride cards. */
export function TripLine({ ride }: { ride: Pick<Ride, 'origin' | 'destination' | 'departureAt'> }) {
  const timing = rideTiming(ride);
  return (
    <div className="trip-line">
      <div className="trip-line__stop">
        <strong>{timing.departure}</strong>
        <span title={ride.origin.displayName}>{ride.origin.name}</span>
      </div>
      <div className="trip-line__track" aria-label={`About ${timing.duration}`}>
        <span className="trip-line__dot" />
        <span className="trip-line__bar">
          <em>{timing.duration}</em>
        </span>
        <span className="trip-line__dot" />
      </div>
      <div className="trip-line__stop trip-line__stop--end">
        <strong>{timing.arrival}</strong>
        <span title={ride.destination.displayName}>{ride.destination.name}</span>
      </div>
    </div>
  );
}

/** Vertical itinerary used on the ride details page. */
export function Itinerary({ ride }: { ride: Pick<Ride, 'origin' | 'destination' | 'departureAt'> }) {
  const timing = rideTiming(ride);
  return (
    <ol className="itinerary">
      <li className="itinerary__stop">
        <time className="itinerary__time">{timing.departure}</time>
        <span className="itinerary__node" />
        <div className="itinerary__place">
          <strong>{ride.origin.name}</strong>
          <small>{ride.origin.displayName}</small>
        </div>
      </li>
      <li className="itinerary__leg">
        <span className="itinerary__time itinerary__time--muted">{timing.duration}</span>
        <span className="itinerary__rail" />
        <span className="itinerary__leg-note">About {timing.distanceKm} km by road</span>
      </li>
      <li className="itinerary__stop">
        <time className="itinerary__time">{timing.arrival}</time>
        <span className="itinerary__node" />
        <div className="itinerary__place">
          <strong>{ride.destination.name}</strong>
          <small>{ride.destination.displayName}</small>
        </div>
      </li>
    </ol>
  );
}

type RideCardProps = {
  ride: Ride;
  to: string;
  /** Replaces the default driver row, for example with booking status on "Your rides". */
  footer?: ReactNode;
  badge?: ReactNode;
  muted?: boolean;
};

export function RideCard({ ride, to, footer, badge, muted = false }: RideCardProps) {
  const full = ride.seatsAvailable === 0;
  return (
    <article className={`ride-card ${muted || full ? 'ride-card--muted' : ''}`}>
      <Link to={to} className="ride-card__link" aria-label={`Ride from ${ride.origin.name} to ${ride.destination.name}`}>
        <div className="ride-card__main">
          <TripLine ride={ride} />
          <div className="ride-card__price">
            {badge}
            <strong>{ride.pricePerSeat === 0 ? 'Free' : formatPrice(ride.pricePerSeat)}</strong>
          </div>
        </div>
        <div className="ride-card__footer">
          {footer ?? (
            <>
              <Icon name="car" size={22} className="ride-card__car" />
              <Avatar name={ride.driver.fullName} size="sm" />
              <span className="ride-card__driver">
                <strong>{firstName(ride.driver.fullName)}</strong>
                <small>
                  {ride.vehicle.make} {ride.vehicle.model}
                </small>
              </span>
              <span className="ride-card__perks">
                {ride.vehicle.hasAc && <Icon name="snowflake" size={18} label="Air conditioning" />}
                <span className={`ride-card__seats ${full ? 'is-full' : ''}`}>
                  {full ? 'Full' : `${pluralize(ride.seatsAvailable, 'seat')} left`}
                </span>
              </span>
            </>
          )}
        </div>
      </Link>
    </article>
  );
}

export function StatusBadge({ tone, children }: { tone: 'success' | 'danger' | 'neutral' | 'info'; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
