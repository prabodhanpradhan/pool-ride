import { ApiError } from '../../lib/api/client';
import { useHealthStatus } from './health.queries';

export function HealthStatusCard() {
  const { data, error, isPending } = useHealthStatus();

  if (isPending) {
    return <p>Checking API status...</p>;
  }

  if (error) {
    const message = error instanceof ApiError ? error.message : 'Unknown error';
    return <p role="alert">API unavailable: {message}</p>;
  }

  return (
    <p>
      API status: <strong>{data.status}</strong> (checked at {new Date(data.timestamp).toLocaleTimeString()})
    </p>
  );
}
