import { useState } from 'react';
import { Avatar } from '../../components/ui/Avatar';
import { ConfirmDialog } from '../../components/ui/Dialog';
import { Alert, EmptyState, Spinner } from '../../components/ui/Feedback';
import { TextField } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { errorMessage } from '../../lib/api/client';
import { formatLongDay, formatPhone } from '../../lib/format';
import { useDebouncedValue } from '../../lib/hooks/use-debounced-value';
import { useAuth } from '../../modules/auth/AuthProvider';
import type { AdminUser } from '../../modules/admin/admin.api';
import { useAdminUsers, useSuspendUser, useUnsuspendUser } from '../../modules/admin/admin.queries';
import { ReasonDialog } from './ReasonDialog';

export function AdminUsersPage() {
  const { user: me } = useAuth();
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 300);
  const users = useAdminUsers(debounced);
  const suspend = useSuspendUser();
  const unsuspend = useUnsuspendUser();
  const toast = useToast();
  const [toSuspend, setToSuspend] = useState<AdminUser | null>(null);
  const [toRestore, setToRestore] = useState<AdminUser | null>(null);
  const [suspendError, setSuspendError] = useState<string | null>(null);

  return (
    <div className="admin-section">
      <TextField
        label="Search members"
        placeholder="Name, email or phone"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      {users.isPending && <Spinner />}
      {users.isError && <Alert tone="error">{errorMessage(users.error)}</Alert>}
      {users.data && users.data.length === 0 && (
        <EmptyState icon="users" title="No accounts match">
          Try a different name, email or phone number.
        </EmptyState>
      )}

      <div className="admin-list">
        {users.data?.map((account) => {
          const isSelf = account.id === me?.id;
          const canSuspend = account.role !== 'admin' && !isSelf && !account.suspendedAt;
          return (
            <article key={account.id} className="panel admin-row">
              <div className="admin-row__main">
                <Avatar name={account.fullName} size="md" />
                <div>
                  <strong>{account.fullName}</strong>
                  <div className="admin-meta">
                    <span className={`badge ${account.role === 'admin' ? 'badge--info' : 'badge--neutral'}`}>
                      {account.role === 'admin' ? 'Admin' : 'Member'}
                    </span>
                    {account.suspendedAt && <span className="badge badge--danger">Suspended</span>}
                    {isSelf && <span className="badge badge--neutral">You</span>}
                  </div>
                  <p className="muted">
                    {account.email}
                    {account.phone ? ` · ${formatPhone(account.phone)}` : ''}
                  </p>
                  <p className="muted">Member since {formatLongDay(account.createdAt)}</p>
                </div>
              </div>
              {canSuspend && (
                <button type="button" className="btn btn--danger-outline" onClick={() => { setSuspendError(null); setToSuspend(account); }}>
                  Suspend
                </button>
              )}
              {account.suspendedAt && (
                <button type="button" className="btn btn--ghost" onClick={() => setToRestore(account)}>
                  Lift suspension
                </button>
              )}
            </article>
          );
        })}
      </div>

      <ReasonDialog
        open={toSuspend !== null}
        title={toSuspend ? `Suspend ${toSuspend.fullName}?` : 'Suspend account'}
        description="They will be signed out, and rides they offer will disappear from search."
        confirmLabel="Suspend account"
        pending={suspend.isPending}
        error={suspendError}
        onClose={() => setToSuspend(null)}
        onConfirm={(reason) => {
          if (!toSuspend) return;
          suspend.mutate(
            { userId: toSuspend.id, reason },
            {
              onSuccess: () => {
                toast.show(`${toSuspend.fullName} is suspended.`);
                setToSuspend(null);
              },
              onError: (error) => setSuspendError(errorMessage(error)),
            },
          );
        }}
      />

      <ConfirmDialog
        open={toRestore !== null}
        title={toRestore ? `Lift the suspension on ${toRestore.fullName}?` : 'Lift suspension'}
        confirmLabel="Lift suspension"
        cancelLabel="Keep suspended"
        tone="primary"
        pending={unsuspend.isPending}
        onClose={() => setToRestore(null)}
        onConfirm={() => {
          if (!toRestore) return;
          unsuspend.mutate(toRestore.id, {
            onSuccess: () => {
              toast.show(`${toRestore.fullName} can sign in again.`);
              setToRestore(null);
            },
            onError: (error) => toast.show(errorMessage(error), 'error'),
          });
        }}
      >
        They will be able to sign in and publish rides again.
      </ConfirmDialog>
    </div>
  );
}
