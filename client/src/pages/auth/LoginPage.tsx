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

const DEMO_ACCOUNTS = [
  { role: 'Passenger', email: 'passenger@poolride.local', password: 'Demo@12345' },
  { role: 'Driver', email: 'driver@poolride.local', password: 'Demo@12345' },
  { role: 'Admin', email: 'admin@poolride.local', password: 'Admin@12345' },
];

export function LoginPage() {
  usePageTitle('Log in');
  const { login } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const redirect = safeRedirect(params.get('redirect'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const user = await login({ email: email.trim(), password });
      toast.show(`Welcome back, ${firstName(user.fullName)}!`);
      const destination = user.role === 'admin' && !params.get('redirect') ? '/admin' : redirect;
      navigate(destination, { replace: true });
    } catch (loginError) {
      setError(
        loginError instanceof ApiError && loginError.status === 401
          ? 'That email and password combination is not right.'
          : errorMessage(loginError),
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={onSubmit} noValidate>
        <h1 className="auth-card__title">What are your email and password?</h1>
        {params.get('reset') === '1' && <Alert tone="success">Your password is updated. Log in with the new one.</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          autoFocus
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <Link to="/forgot-password" className="auth-card__aside-link">
          Forgot password?
        </Link>
        <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={pending || !email || !password}>
          {pending ? 'Logging in…' : 'Log in'}
        </button>
        <p className="auth-card__switch">
          Not a member yet?{' '}
          <Link to={`/register${params.get('redirect') ? `?redirect=${encodeURIComponent(redirect)}` : ''}`}>
            Sign up
          </Link>
        </p>
        <div className="demo-logins">
          <p className="demo-logins__title">Demo accounts — click one to fill the form</p>
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              className="demo-logins__account"
              onClick={() => {
                setEmail(account.email);
                setPassword(account.password);
                setError(null);
              }}
            >
              <span className="demo-logins__role">{account.role}</span>
              <span className="demo-logins__email">{account.email}</span>
              <span className="demo-logins__password">{account.password}</span>
            </button>
          ))}
        </div>
      </form>
    </div>
  );
}
