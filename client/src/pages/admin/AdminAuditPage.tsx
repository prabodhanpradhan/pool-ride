import { Alert, EmptyState, Spinner } from '../../components/ui/Feedback';
import { errorMessage } from '../../lib/api/client';
import { formatLongDay, formatTime } from '../../lib/format';
import type { AuditLogItem } from '../../modules/admin/admin.api';
import { useAuditLog } from '../../modules/admin/admin.queries';

const ACTION_LABELS: Record<string, string> = {
  'user.suspend': 'Suspended an account',
  'user.unsuspend': 'Lifted a suspension',
  'ride.cancel': 'Cancelled a ride',
  'booking.cancel': 'Cancelled a booking',
  'vehicle_make.create': 'Added a vehicle make',
  'vehicle_model.create': 'Added a vehicle model',
};

function actionLabel(entry: AuditLogItem): string {
  return ACTION_LABELS[entry.action] ?? entry.action;
}

export function AdminAuditPage() {
  const audit = useAuditLog();

  if (audit.isPending) return <Spinner />;
  if (audit.isError) return <Alert tone="error">{errorMessage(audit.error)}</Alert>;
  if (audit.data.length === 0) {
    return (
      <EmptyState icon="shield" title="No admin actions yet">
        Suspending an account, cancelling a ride or adding a vehicle shows up here.
      </EmptyState>
    );
  }

  return (
    <div className="admin-list">
      {audit.data.map((entry) => (
        <article key={entry.id} className="panel admin-audit">
          <div>
            <strong>{actionLabel(entry)}</strong>
            <p className="muted">
              {formatLongDay(entry.createdAt)} at {formatTime(entry.createdAt)} · {entry.adminEmail}
            </p>
            {entry.reason && <p>“{entry.reason}”</p>}
          </div>
          <span className="muted admin-audit__target">
            {entry.targetType} · {entry.targetId}
          </span>
        </article>
      ))}
    </div>
  );
}
