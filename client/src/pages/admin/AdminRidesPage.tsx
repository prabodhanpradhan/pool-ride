import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Alert, Spinner } from '../../components/ui/Feedback';
import { TextField } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { ApiError, errorMessage } from '../../lib/api/client';
import { formatLongDay, formatPrice, formatTime } from '../../lib/format';
import { isUuid } from '../../modules/admin/admin.api';
import { useAdminCancelRide } from '../../modules/admin/admin.queries';
import { ridesApi } from '../../modules/rides/rides.api';
import { ridesKeys } from '../../modules/rides/rides.queries';
import { ReasonDialog } from './ReasonDialog';

export function AdminRidesPage() {
  const [params, setParams] = useSearchParams();
  const rideId = params.get('rideId') ?? '';
  const [draft, setDraft] = useState(rideId);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const validId = isUuid(rideId);
  const ride = useQuery({
    queryKey: ridesKeys.detail(rideId),
    queryFn: () => ridesApi.get(rideId),
    enabled: validId,
  });
  const cancel = useAdminCancelRide();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  function lookup(event: FormEvent) {
    event.preventDefault();
    const next = draft.trim();
    if (!isUuid(next)) {
      setLookupError('Paste the ride id. It looks like 5763e7bf-1416-4023-8c03-e6b24130a11e.');
      return;
    }
    setLookupError(null);
    setParams({ rideId: next });
  }

  const loaded = validId ? ride.data : undefined;

  return (
    <div className="admin-section">
      <form className="admin-lookup" onSubmit={lookup}>
        <TextField
          label="Ride id"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Paste a ride id"
          error={lookupError ?? undefined}
        />
        <button type="submit" className="btn btn--primary">
          Look up
        </button>
      </form>

      {validId && ride.isPending && <Spinner />}
      {validId && ride.isError && (
        <Alert tone="error">
          {ride.error instanceof ApiError && ride.error.status === 404
            ? 'No ride uses that id.'
            : errorMessage(ride.error)}
        </Alert>
      )}

      {loaded && (
        <article className="panel admin-detail">
          <div>
            <strong>
              {loaded.origin.name} → {loaded.destination.name}
            </strong>
            <p className="muted">
              {formatLongDay(loaded.departureAt)} at {formatTime(loaded.departureAt)} · {formatPrice(loaded.pricePerSeat)} per seat ·{' '}
              {loaded.seatsAvailable} of {loaded.seatsOffered} seats left
            </p>
            <p className="muted">Driver: {loaded.driver.fullName}</p>
            <span className={`badge ${loaded.status === 'open' ? 'badge--success' : 'badge--danger'}`}>
              {loaded.status === 'open' ? 'Open' : 'Cancelled'}
            </span>
          </div>
          <div className="admin-detail__actions">
            <Link to={`/rides/${loaded.id}`} className="btn btn--ghost">
              View ride
            </Link>
            {loaded.status === 'open' && (
              <button
                type="button"
                className="btn btn--danger-outline"
                onClick={() => {
                  setCancelError(null);
                  setConfirming(true);
                }}
              >
                Cancel ride
              </button>
            )}
          </div>
        </article>
      )}

      <ReasonDialog
        open={confirming}
        title="Cancel this ride?"
        description="Every confirmed booking on it is cancelled too. Passengers lose their seats."
        confirmLabel="Cancel ride"
        pending={cancel.isPending}
        error={cancelError}
        onClose={() => setConfirming(false)}
        onConfirm={(reason) => {
          if (!loaded) return;
          cancel.mutate(
            { rideId: loaded.id, reason },
            {
              onSuccess: () => {
                toast.show('The ride is cancelled.');
                setConfirming(false);
              },
              onError: (error) => setCancelError(errorMessage(error)),
            },
          );
        }}
      />
    </div>
  );
}
