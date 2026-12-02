import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { usePageTitle } from '../../components/layout/AppLayout';
import { Alert } from '../../components/ui/Feedback';
import { PasswordField, TextField } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { errorMessage } from '../../lib/api/client';
import { authApi } from '../../modules/auth/auth.api';
import { isStrongPassword, PasswordRules } from './password-rules';

export function ForgotPasswordPage() {
  usePageTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div className="auth-page">
        <div className="auth-card auth-card--center">
          <span className="auth-card__icon">
            <Icon name="mail" size={32} />
          </span>
          <h1 className="auth-card__title">Check your inbox</h1>
          <p className="auth-card__lead">
            If an account exists for <strong>{email.trim()}</strong>, we have sent a link to reset your password. It
            expires in 30 minutes.
          </p>
          <Link to="/login" className="btn btn--primary btn--block">
            Back to log in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={onSubmit} noValidate>
        <h1 className="auth-card__title">Forgot your password?</h1>
        <p className="auth-card__lead">Enter the email address you signed up with and we will send you a reset link.</p>
        {error && <Alert tone="error">{error}</Alert>}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoFocus
        />
        <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={pending || !email.trim()}>
          {pending ? 'Sending…' : 'Send reset link'}
        </button>
        <p className="auth-card__switch">
          Remembered it? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}

export function ResetPasswordPage() {
  usePageTitle('Choose a new password');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (token.length < 20) {
    return (
      <div className="auth-page">
        <div className="auth-card auth-card--center">
          <h1 className="auth-card__title">This reset link is not valid</h1>
          <p className="auth-card__lead">Open the link from your email again, or ask for a new one.</p>
          <Link to="/forgot-password" className="btn btn--primary btn--block">
            Request a new link
          </Link>
        </div>
      </div>
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!isStrongPassword(password)) return setError('Your password does not meet the requirements yet.');
    if (password !== confirmation) return setError('The two passwords do not match.');
    setPending(true);
    try {
      await authApi.resetPassword(token, password);
      navigate('/login?reset=1', { replace: true });
    } catch (resetError) {
      setError(errorMessage(resetError));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={onSubmit} noValidate>
        <h1 className="auth-card__title">Choose a new password</h1>
        <p className="auth-card__lead">You will be logged out on every device once it is changed.</p>
        {error && <Alert tone="error">{error}</Alert>}
        <PasswordField
          label="New password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          hint={<PasswordRules value={password} />}
          autoFocus
        />
        <PasswordField
          label="Confirm new password"
          autoComplete="new-password"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
        <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={pending}>
          {pending ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </div>
  );
}
