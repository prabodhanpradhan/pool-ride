import { useState, type FormEvent } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { usePageTitle } from '../components/layout/AppLayout';
import { Avatar } from '../components/ui/Avatar';
import { ConfirmDialog, Dialog } from '../components/ui/Dialog';
import { Alert, Spinner } from '../components/ui/Feedback';
import { Field, PasswordField, TextField } from '../components/ui/Field';
import { Icon } from '../components/ui/Icon';
import { useToast } from '../components/ui/Toast';
import { ApiError, errorMessage } from '../lib/api/client';
import { formatMonthYear, formatPhone } from '../lib/format';
import { authApi } from '../modules/auth/auth.api';
import { useAuth } from '../modules/auth/AuthProvider';
import type { User } from '../modules/users/users.api';
import { useUpdateProfile } from '../modules/users/users.queries';
import type { Vehicle } from '../modules/vehicles/vehicles.api';
import { BODY_TYPE_LABELS, FUEL_TYPE_LABELS, VehicleForm } from '../modules/vehicles/VehicleForm';
import { useDeleteVehicle, useMyVehicles } from '../modules/vehicles/vehicles.queries';
import { isStrongPassword, PasswordRules } from './auth/password-rules';

function ProfileTabs() {
  return (
    <div className="tabs" role="tablist">
      <NavLink to="/profile" end className={({ isActive }) => `tabs__tab ${isActive ? 'is-active' : ''}`}>
        About you
      </NavLink>
      <NavLink to="/profile/account" className={({ isActive }) => `tabs__tab ${isActive ? 'is-active' : ''}`}>
        Account
      </NavLink>
    </div>
  );
}

export function ProfilePage() {
  usePageTitle('Your profile');
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="container page page--narrow">
      <ProfileTabs />
      <div className="profile-hero">
        <div>
          <h1 className="page-title">{user.fullName}</h1>
          <p className="muted">Member since {formatMonthYear(user.createdAt)}</p>
          <Link to={`/users/${user.id}`} className="text-link">
            View your public profile
          </Link>
        </div>
        <Avatar name={user.fullName} size="xl" />
      </div>
      <PersonalDetails user={user} />
      <Vehicles />
    </div>
  );
}

function PersonalDetails({ user }: { user: User }) {
  const [editing, setEditing] = useState(false);
  const update = useUpdateProfile();
  const toast = useToast();
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  function startEditing() {
    setFullName(user.fullName);
    setPhone(user.phone ?? '');
    setBio(user.bio ?? '');
    setErrors({});
    setEditing(true);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (fullName.trim().length < 2) return setErrors({ fullName: 'Enter your full name.' });
    try {
      await update.mutateAsync({
        fullName: fullName.trim(),
        phone: phone.trim() ? phone.trim() : null,
        bio: bio.trim() ? bio.trim() : null,
      });
      setEditing(false);
      toast.show('Your profile is updated.');
    } catch (error) {
      if (error instanceof ApiError && error.details.length > 0) setErrors(error.fieldErrors());
      else setErrors({ form: errorMessage(error) });
    }
  }

  return (
    <section className="panel">
      <div className="panel__heading">
        <h2 className="panel__title">Personal details</h2>
        {!editing && (
          <button type="button" className="link-btn" onClick={startEditing}>
            <Icon name="edit" size={16} /> Edit
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={onSubmit} noValidate className="stack">
          {errors.form && <Alert tone="error">{errors.form}</Alert>}
          <TextField
            label="Full name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            error={errors.fullName}
            maxLength={100}
          />
          <TextField
            label="Mobile number"
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            error={errors.phone}
            placeholder="98765 43210"
            hint="Shown to your driver or passengers only after a booking is confirmed."
          />
          <Field label="About you" error={errors.bio} hint={`${bio.length}/500`}>
            {(aria) => (
              <textarea
                className="input textarea"
                {...aria}
                rows={4}
                maxLength={500}
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                placeholder="I'm chatty, love music and always on time…"
              />
            )}
          </Field>
          <div className="form-actions">
            <button type="button" className="btn btn--ghost" onClick={() => setEditing(false)} disabled={update.isPending}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={update.isPending}>
              {update.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      ) : (
        <div className="detail-list">
          <div className="list-row">
            <Icon name="mail" />
            <span className="list-row__text">
              <small>Email</small>
              <strong>{user.email}</strong>
            </span>
          </div>
          <div className="list-row">
            <Icon name="phone" />
            <span className="list-row__text">
              <small>Mobile number</small>
              {user.phone ? (
                <strong>{formatPhone(user.phone)}</strong>
              ) : (
                <button type="button" className="link-btn" onClick={startEditing}>
                  Add your mobile number
                </button>
              )}
            </span>
          </div>
          <div className="list-row">
            <Icon name="message" />
            <span className="list-row__text">
              <small>About you</small>
              {user.bio ? (
                <span>{user.bio}</span>
              ) : (
                <button type="button" className="link-btn" onClick={startEditing}>
                  Add a short bio
                </button>
              )}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}

function Vehicles() {
  const vehicles = useMyVehicles();
  const remove = useDeleteVehicle();
  const toast = useToast();
  const [editing, setEditing] = useState<Vehicle | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<Vehicle | null>(null);

  return (
    <section className="panel">
      <div className="panel__heading">
        <h2 className="panel__title">Vehicles</h2>
        <button type="button" className="link-btn" onClick={() => setEditing('new')}>
          <Icon name="plusCircle" size={16} /> Add vehicle
        </button>
      </div>

      {vehicles.isPending && <Spinner />}
      {vehicles.isError && <Alert tone="error">{errorMessage(vehicles.error)}</Alert>}
      {vehicles.data && vehicles.data.length === 0 && (
        <p className="muted">Add the car you drive so you can publish rides.</p>
      )}
      {vehicles.data && vehicles.data.length > 0 && (
        <ul className="vehicle-list">
          {vehicles.data.map((vehicle) => (
            <li key={vehicle.id} className="vehicle-item">
              <span className="vehicle-item__icon">
                <Icon name="car" size={24} />
              </span>
              <span className="vehicle-item__text">
                <strong>
                  {vehicle.make} {vehicle.model}
                </strong>
                <small>
                  {vehicle.color} · {vehicle.year} · {vehicle.plateNumber}
                </small>
                <small>
                  {BODY_TYPE_LABELS[vehicle.bodyType]} · {FUEL_TYPE_LABELS[vehicle.fuelType]} · {vehicle.seatCapacity}{' '}
                  seats{vehicle.hasAc ? ' · AC' : ''}
                </small>
              </span>
              <span className="vehicle-item__actions">
                <button type="button" className="icon-btn" onClick={() => setEditing(vehicle)} aria-label={`Edit ${vehicle.model}`}>
                  <Icon name="edit" size={18} />
                </button>
                <button type="button" className="icon-btn icon-btn--danger" onClick={() => setToDelete(vehicle)} aria-label={`Remove ${vehicle.model}`}>
                  <Icon name="trash" size={18} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={editing !== null}
        title={editing === 'new' ? 'Add a vehicle' : 'Edit vehicle'}
        onClose={() => setEditing(null)}
        size="md"
      >
        {editing !== null && (
          <VehicleForm
            vehicle={editing === 'new' ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSaved={(saved) => {
              setEditing(null);
              toast.show(`${saved.make} ${saved.model} saved.`);
            }}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        title="Remove this vehicle?"
        confirmLabel="Remove"
        pending={remove.isPending}
        onClose={() => setToDelete(null)}
        onConfirm={() =>
          toDelete &&
          remove.mutate(toDelete.id, {
            onSuccess: () => {
              setToDelete(null);
              toast.show('Vehicle removed.', 'info');
            },
            onError: (error) => {
              setToDelete(null);
              toast.show(
                error instanceof ApiError && error.status === 409
                  ? 'This vehicle is used by an upcoming ride. Cancel the ride first.'
                  : errorMessage(error),
                'error',
              );
            },
          })
        }
      >
        <p>
          {toDelete?.make} {toDelete?.model} ({toDelete?.plateNumber}) will be removed from your profile.
        </p>
      </ConfirmDialog>
    </section>
  );
}

export function AccountPage() {
  usePageTitle('Account settings');
  const { user, logout, acceptSession } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  if (!user) return null;

  async function onChangePassword(event: FormEvent) {
    event.preventDefault();
    setErrors({});
    if (!current) return setErrors({ currentPassword: 'Enter your current password.' });
    if (!isStrongPassword(next)) return setErrors({ newPassword: 'Your new password does not meet the requirements.' });
    if (current === next) return setErrors({ newPassword: 'Choose a password different from the current one.' });
    setPending(true);
    try {
      const auth = await authApi.changePassword(current, next);
      acceptSession(auth);
      setCurrent('');
      setNext('');
      toast.show('Password changed. Other devices have been logged out.');
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) setErrors({ currentPassword: 'Your current password is incorrect.' });
      else if (error instanceof ApiError && error.details.length > 0) setErrors(error.fieldErrors());
      else setErrors({ form: errorMessage(error) });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="container page page--narrow">
      <ProfileTabs />
      <section className="panel">
        <h2 className="panel__title">Login details</h2>
        <div className="list-row">
          <Icon name="mail" />
          <span className="list-row__text">
            <small>Email</small>
            <strong>{user.email}</strong>
          </span>
        </div>
      </section>

      <section className="panel">
        <h2 className="panel__title">Change password</h2>
        <form onSubmit={onChangePassword} noValidate className="stack">
          {errors.form && <Alert tone="error">{errors.form}</Alert>}
          <PasswordField
            label="Current password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            error={errors.currentPassword}
          />
          <PasswordField
            label="New password"
            autoComplete="new-password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
            error={errors.newPassword}
            hint={<PasswordRules value={next} />}
          />
          <div className="form-actions">
            <button type="submit" className="btn btn--primary" disabled={pending}>
              {pending ? 'Saving…' : 'Change password'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <button
          type="button"
          className="list-row list-row--link list-row--danger"
          onClick={async () => {
            await navigate('/');
            await logout();
            toast.show('You are logged out.', 'info');
          }}
        >
          <Icon name="logOut" />
          <span className="list-row__text">
            <strong>Log out</strong>
          </span>
          <Icon name="chevronRight" className="list-row__chevron" />
        </button>
      </section>
    </div>
  );
}
