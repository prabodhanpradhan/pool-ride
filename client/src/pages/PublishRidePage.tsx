import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { usePageTitle } from '../components/layout/AppLayout';
import { Calendar } from '../components/ui/Calendar';
import { Alert, PageLoader, Stepper } from '../components/ui/Feedback';
import { Icon } from '../components/ui/Icon';
import { useToast } from '../components/ui/Toast';
import { ApiError, errorMessage } from '../lib/api/client';
import {
  addDays,
  dateFromIsoDay,
  formatLongDay,
  formatPrice,
  formatTime,
  istDateTime,
  pluralize,
  todayIst,
} from '../lib/format';
import { recommendedPriceRange, roadDistanceKm } from '../lib/geo';
import { PlaceSearchInput } from '../modules/places/PlaceSearchInput';
import { useCreateRide } from '../modules/rides/rides.queries';
import { MAX_SEATS, pointToRidePoint, type SearchPoint } from '../modules/rides/search-criteria';
import type { Vehicle } from '../modules/vehicles/vehicles.api';
import { VehicleForm } from '../modules/vehicles/VehicleForm';
import { useMyVehicles } from '../modules/vehicles/vehicles.queries';

const STEPS = ['from', 'to', 'date', 'time', 'vehicle', 'seats', 'price', 'notes', 'review'] as const;
type Step = (typeof STEPS)[number];

const TIME_OPTIONS = Array.from({ length: 96 }, (_, index) => {
  const hours = String(Math.floor(index / 4)).padStart(2, '0');
  const minutes = String((index % 4) * 15).padStart(2, '0');
  return `${hours}:${minutes}`;
});

/** Earliest bookable departure on a day: 15 minutes from now when the day is today. */
function earliestTime(day: string): string {
  if (day !== todayIst()) return '00:00';
  const soon = formatTime(new Date(Date.now() + 15 * 60_000));
  return soon;
}

function seatLimit(vehicle: Vehicle | undefined): number {
  return vehicle ? Math.max(1, Math.min(MAX_SEATS, vehicle.seatCapacity - 1)) : MAX_SEATS;
}

export function PublishRidePage() {
  usePageTitle('Publish a ride');
  const navigate = useNavigate();
  const toast = useToast();
  const vehicles = useMyVehicles();
  const createRide = useCreateRide();

  const [step, setStep] = useState<Step>('from');
  const [from, setFrom] = useState<SearchPoint | null>(null);
  const [to, setTo] = useState<SearchPoint | null>(null);
  const [date, setDate] = useState(todayIst());
  const [time, setTime] = useState('');
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [seats, setSeats] = useState(3);
  const [price, setPrice] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const stepIndex = STEPS.indexOf(step);
  const vehicleList = vehicles.data ?? [];
  const vehicle = vehicleList.find((item) => item.id === vehicleId) ?? (vehicleList.length === 1 ? vehicleList[0] : undefined);
  const range = useMemo(() => (from && to ? recommendedPriceRange(from, to) : null), [from, to]);
  const pricePerSeat = price ?? range?.suggested ?? 0;
  const maxSeats = seatLimit(vehicle);

  const minTime = earliestTime(date);
  const timeValid = time !== '' && time >= minTime;

  function go(target: Step) {
    setSubmitError(null);
    setStep(target);
    window.scrollTo({ top: 0 });
  }

  const next = () => go(STEPS[Math.min(STEPS.length - 1, stepIndex + 1)]);
  const back = () => (stepIndex === 0 ? navigate(-1) : go(STEPS[stepIndex - 1]));

  function canContinue(): boolean {
    switch (step) {
      case 'from':
        return from !== null;
      case 'to':
        return to !== null && to.id !== from?.id;
      case 'date':
        return date >= todayIst();
      case 'time':
        return timeValid;
      case 'vehicle':
        return vehicle !== undefined;
      case 'seats':
        return seats >= 1 && seats <= maxSeats;
      case 'price':
        return pricePerSeat >= 0 && pricePerSeat <= 10_000;
      default:
        return true;
    }
  }

  function onSubmitStep(event: FormEvent) {
    event.preventDefault();
    if (!canContinue()) return;
    if (step === 'vehicle' && vehicle) {
      setVehicleId(vehicle.id);
      setSeats((current) => Math.min(current, seatLimit(vehicle)));
    }
    if (step === 'review') return publish();
    next();
  }

  async function publish() {
    if (!from || !to || !vehicle) return;
    setSubmitError(null);
    try {
      const ride = await createRide.mutateAsync({
        vehicleId: vehicle.id,
        origin: pointToRidePoint(from),
        destination: pointToRidePoint(to),
        departureAt: istDateTime(date, time),
        pricePerSeat,
        seatsOffered: Math.min(seats, maxSeats),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      toast.show('Your ride is online! Passengers can book it now.');
      navigate(`/rides/${ride.id}`, { replace: true });
    } catch (error) {
      const field = error instanceof ApiError ? error.details[0]?.field : undefined;
      setSubmitError(errorMessage(error));
      if (field === 'departureAt') go('time');
      else if (field === 'seatsOffered') go('seats');
      else if (field === 'destination') go('to');
    }
  }

  if (vehicles.isPending) return <PageLoader label="Loading your vehicles" />;

  let title: string;
  let content: ReactNode;
  let hideContinue = false;

  switch (step) {
    case 'from':
      title = 'Where are you leaving from?';
      content = (
        <PlaceSearchInput
          label="Pickup locality"
          placeholder="Enter the full address or locality"
          value={from}
          onChange={setFrom}
          icon="search"
          variant="field"
          autoFocus
          allowCurrentLocation
        />
      );
      break;
    case 'to':
      title = 'Where are you heading?';
      content = (
        <>
          <PlaceSearchInput
            label="Drop-off locality"
            placeholder="Enter the full address or locality"
            value={to}
            onChange={setTo}
            icon="search"
            variant="field"
            autoFocus
          />
          {to && to.id === from?.id && <p className="field__error">Drop-off must be different from pickup.</p>}
        </>
      );
      break;
    case 'date':
      title = 'When are you going?';
      content = (
        <div className="wizard__calendar">
          <Calendar value={date} onChange={setDate} max={addDays(todayIst(), 180)} />
        </div>
      );
      break;
    case 'time':
      title = 'At what time will you pick passengers up?';
      content = (
        <>
          <select
            className="input input--xl"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            aria-label="Departure time"
            autoFocus
          >
            <option value="" disabled>
              Choose a time
            </option>
            {TIME_OPTIONS.map((option) => (
              <option key={option} value={option} disabled={option < minTime}>
                {option}
              </option>
            ))}
          </select>
          <p className="wizard__hint">
            {formatLongDay(dateFromIsoDay(date))}. Times are in India Standard Time.
          </p>
          {time && !timeValid && <p className="field__error">Choose a time at least 15 minutes from now.</p>}
        </>
      );
      break;
    case 'vehicle':
      title = vehicleList.length === 0 ? 'Add the car you will drive' : 'Which car will you drive?';
      if (vehicleList.length === 0 || addingVehicle) {
        hideContinue = true;
        content = (
          <div className="panel">
            <VehicleForm
              submitLabel="Save and continue"
              onCancel={vehicleList.length > 0 ? () => setAddingVehicle(false) : undefined}
              onSaved={(saved) => {
                setAddingVehicle(false);
                setVehicleId(saved.id);
                setSeats((current) => Math.min(current, seatLimit(saved)));
                toast.show(`${saved.make} ${saved.model} added.`);
                go('seats');
              }}
            />
          </div>
        );
      } else {
        content = (
          <div className="option-list" role="radiogroup" aria-label="Vehicle">
            {vehicleList.map((item) => (
              <label key={item.id} className={`option-card ${vehicle?.id === item.id ? 'is-selected' : ''}`}>
                <input
                  type="radio"
                  name="vehicle"
                  checked={vehicle?.id === item.id}
                  onChange={() => setVehicleId(item.id)}
                />
                <Icon name="car" size={26} />
                <span className="option-card__text">
                  <strong>
                    {item.make} {item.model}
                  </strong>
                  <small>
                    {item.color} · {item.plateNumber} · {item.seatCapacity} seats
                  </small>
                </span>
                <span className="choice__control choice__control--radio" />
              </label>
            ))}
            <button type="button" className="option-card option-card--add" onClick={() => setAddingVehicle(true)}>
              <Icon name="plusCircle" size={26} />
              <span className="option-card__text">
                <strong>Add another vehicle</strong>
              </span>
            </button>
          </div>
        );
      }
      break;
    case 'seats':
      title = 'So how many passengers can you take?';
      content = (
        <>
          <Stepper value={Math.min(seats, maxSeats)} min={1} max={maxSeats} onChange={setSeats} label="passenger seats" size="lg" />
          <p className="wizard__hint">
            Your {vehicle?.make} {vehicle?.model} can take up to {pluralize(maxSeats, 'passenger')}. Think comfort: keep
            the middle seat free if you can.
          </p>
        </>
      );
      break;
    case 'price':
      title = 'Set your price per seat';
      content = (
        <>
          <Stepper
            value={pricePerSeat}
            min={0}
            max={10_000}
            step={10}
            onChange={setPrice}
            label="price per seat"
            size="lg"
            format={(value) => formatPrice(value)}
          />
          {range && (
            <p
              className={`price-hint ${
                pricePerSeat > range.max ? 'is-high' : pricePerSeat < range.min ? 'is-low' : 'is-good'
              }`}
            >
              <Icon name={pricePerSeat > range.max ? 'alert' : 'checkCircle'} size={18} />
              Recommended price: {formatPrice(range.min)} – {formatPrice(range.max)} for about{' '}
              {Math.round(roadDistanceKm(from!, to!))} km.
              {pricePerSeat > range.max && ' Rides priced above this get fewer bookings.'}
            </p>
          )}
          <p className="wizard__hint">Passengers pay you directly. PoolRide does not take a commission.</p>
        </>
      );
      break;
    case 'notes':
      title = 'Anything to add about your ride?';
      content = (
        <>
          <textarea
            className="input textarea"
            rows={5}
            maxLength={500}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Flexible about where and when to meet? Not taking the highway? Space for luggage? Let passengers know."
            autoFocus
          />
          <p className="wizard__hint">{notes.length}/500 · Optional</p>
        </>
      );
      break;
    case 'review':
      title = 'Check your ride and publish';
      content = (
        <div className="panel panel--flush review-list">
          <ReviewRow icon="circle" label="Pickup" value={from?.displayName} onEdit={() => go('from')} />
          <ReviewRow icon="mapPin" label="Drop-off" value={to?.displayName} onEdit={() => go('to')} />
          <ReviewRow
            icon="calendar"
            label="Departure"
            value={`${formatLongDay(dateFromIsoDay(date))} at ${time}`}
            onEdit={() => go('date')}
          />
          <ReviewRow
            icon="car"
            label="Vehicle"
            value={vehicle ? `${vehicle.make} ${vehicle.model} · ${vehicle.plateNumber}` : undefined}
            onEdit={() => go('vehicle')}
          />
          <ReviewRow icon="users" label="Passengers" value={pluralize(Math.min(seats, maxSeats), 'seat')} onEdit={() => go('seats')} />
          <ReviewRow icon="wallet" label="Price per seat" value={formatPrice(pricePerSeat)} onEdit={() => go('price')} />
          <ReviewRow icon="message" label="Notes" value={notes.trim() || 'None'} onEdit={() => go('notes')} />
        </div>
      );
      break;
  }

  const body = (
    <>
      <button type="button" className="back-link" onClick={back}>
          <Icon name="arrowLeft" size={18} /> Back
        </button>
        <p className="wizard__step">
          Step {stepIndex + 1} of {STEPS.length}
        </p>
        <h1 className="wizard__title">{title}</h1>
        {submitError && <Alert tone="error">{submitError}</Alert>}
        <div className="wizard__content">{content}</div>
        {!hideContinue && (
          <div className="wizard__actions">
            <button
              type="submit"
              className="btn btn--primary btn--lg"
              disabled={!canContinue() || createRide.isPending}
            >
              {step === 'review' ? (createRide.isPending ? 'Publishing…' : 'Publish ride') : 'Continue'}
              {step !== 'review' && <Icon name="arrowRight" />}
            </button>
          </div>
        )}
    </>
  );

  return (
    <div className="wizard">
      <div className="wizard__progress" aria-hidden="true">
        <span style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }} />
      </div>
      {/* The vehicle step renders its own form, and forms cannot be nested. */}
      {hideContinue ? (
        <div className="container wizard__body">{body}</div>
      ) : (
        <form className="container wizard__body" onSubmit={onSubmitStep} noValidate>
          {body}
        </form>
      )}
    </div>
  );
}

function ReviewRow({ icon, label, value, onEdit }: { icon: Parameters<typeof Icon>[0]['name']; label: string; value?: string; onEdit: () => void }) {
  return (
    <div className="list-row">
      <Icon name={icon} />
      <span className="list-row__text">
        <small>{label}</small>
        <strong>{value ?? '—'}</strong>
      </span>
      <button type="button" className="link-btn" onClick={onEdit}>
        Edit
      </button>
    </div>
  );
}
