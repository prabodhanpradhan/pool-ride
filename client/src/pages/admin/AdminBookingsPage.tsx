import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Alert } from '../../components/ui/Feedback';
import { TextField } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { errorMessage } from '../../lib/api/client';
import { formatLongDay, formatTime, pluralize } from '../../lib/format';
import { isUuid } from '../../modules/admin/admin.api';
import { useAdminCancelBooking } from '../../modules/admin/admin.queries';
import type { Booking } from '../../modules/rides/rides.api';

export function AdminBookingsPage() {
  const [bookingId, setBookingId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Booking | null>(null);
  const cancel = useAdminCancelBooking();
  const toast = useToast();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!isUuid(bookingId)) {
      setError('Paste the booking id. It is the id on the passenger’s booking, not the ride id.');
      return;
    }
    if (reason.trim().length < 3) {
      setError('Give a reason of at least 3 characters.');
      return;
    }
    cancel.mutate(
      { bookingId: bookingId.trim(), reason: reason.trim() },
      {
        onSuccess: (booking) => {
          setResult(booking);
          toast.show('The booking is cancelled and the seats are free again.');
        },
        onError: (cancelError) => setError(errorMessage(cancelError)),
      },
    );
  }

  return (
    <div className="admin-section">
      <form className="panel admin-form" onSubmit={onSubmit}>
        <p className="muted">
          Cancelling a booking releases its seats. The passenger and the driver are not emailed automatically.
        </p>
        {error && <Alert tone="error">{error}</Alert>}
        <TextField label="Booking id" value={bookingId} onChange={(event) => setBookingId(event.target.value)} required />
        <TextField
          label="Reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          hint="Kept in the audit log."
          required
        />
        <button type="submit" className="btn btn--danger" disabled={cancel.isPending}>
          {cancel.isPending ? 'Cancelling…' : 'Cancel booking'}
        </button>
      </form>

      {result && (
        <article className="panel admin-detail">
          <div>
            <strong>
              {result.ride.origin.name} → {result.ride.destination.name}
            </strong>
            <p className="muted">
              {formatLongDay(result.ride.departureAt)} at {formatTime(result.ride.departureAt)} · {pluralize(result.seats, 'seat')}
            </p>
            <span className="badge badge--danger">Cancelled</span>
          </div>
          <Link to={`/rides/${result.rideId}`} className="btn btn--ghost">
            View ride
          </Link>
        </article>
      )}
    </div>
  );
}
