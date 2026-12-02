import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { usePageTitle } from '../../components/layout/AppLayout';
import { Alert } from '../../components/ui/Feedback';
import { PasswordField, TextField } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { ApiError, errorMessage } from '../../lib/api/client';
import { firstName } from '../../lib/format';
import { useAuth } from '../../modules/auth/AuthProvider';
import { safeRedirect } from '../../modules/auth/route-guards';
import { isStrongPassword, PasswordRules } from './password-rules';

const PHONE_PATTERN = /^(?:\+?91)?[6-9]\d{9}$/;

type Errors = Partial<Record<'fullName' | 'email' | 'phone' | 'password', string>>;

export function RegisterPage() {
  usePageTitle('Sign up');
  const { register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const redirect = safeRedirect(params.get('redirect'));

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function validate(): Errors {
    const next: Errors = {};
    if (fullName.trim().length < 2) next.fullName = 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (phone.trim() && !PHONE_PATTERN.test(phone.replace(/[\s\-()]/g, ''))) {
      next.phone = 'Enter a valid 10-digit Indian mobile number.';
    }
    if (!isStrongPassword(password)) next.password = 'Your password does not meet the requirements yet.';
    return next;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setPending(true);
    try {
      const user = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      });
      toast.show(`Welcome to PoolRide, ${firstName(user.fullName)}!`);
      navigate(redirect, { replace: true });
    } catch (registerError) {
      if (registerError instanceof ApiError && registerError.status === 409) {
        setErrors({ email: 'An account with this email already exists. Try logging in.' });
      } else if (registerError instanceof ApiError && registerError.details.length > 0) {
        setErrors(registerError.fieldErrors() as Errors);
      } else {
        setFormError(errorMessage(registerError));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={onSubmit} noValidate>
        <h1 className="auth-card__title">Join PoolRide</h1>
        <p className="auth-card__lead">Create an account to book seats and publish your own rides.</p>
        {formError && <Alert tone="error">{formError}</Alert>}
        <TextField
          label="Full name"
          autoComplete="name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          error={errors.fullName}
          maxLength={100}
          autoFocus
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
        />
        <TextField
          label="Mobile number (optional)"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="98765 43210"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          error={errors.phone}
          hint="Shared only with people you travel with, after a booking is confirmed."
        />
        <PasswordField
          label="Password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          hint={<PasswordRules value={password} />}
        />
        <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={pending}>
          {pending ? 'Creating your account…' : 'Sign up'}
        </button>
        <p className="auth-card__legal">By signing up you agree to travel respectfully and keep your rides up to date.</p>
        <p className="auth-card__switch">
          Already a member?{' '}
          <Link to={`/login${params.get('redirect') ? `?redirect=${encodeURIComponent(redirect)}` : ''}`}>Log in</Link>
        </p>
      </form>
    </div>
  );
}
