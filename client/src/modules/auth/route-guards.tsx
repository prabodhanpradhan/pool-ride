import { Link, Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { PageLoader } from '../../components/ui/Feedback';
import { useAuth } from './AuthProvider';

/** Only allow same-site paths, so a crafted link cannot send the user to another site after login. */
export function safeRedirect(target: string | null, fallback = '/'): string {
  if (!target || !target.startsWith('/') || target.startsWith('//')) return fallback;
  return target;
}

export function loginPath(redirectTo: string): string {
  return `/login?redirect=${encodeURIComponent(redirectTo)}`;
}

/** Sends visitors to the login page and brings them back afterwards. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <PageLoader />;
  if (status === 'anonymous') {
    return <Navigate to={loginPath(location.pathname + location.search)} replace />;
  }
  return <Outlet />;
}

/** Login and sign-up pages are pointless once signed in. */
export function GuestOnly() {
  const { status, user } = useAuth();
  const [params] = useSearchParams();

  if (status === 'loading') return <PageLoader />;
  if (status === 'authenticated') {
    const home = user?.role === 'admin' ? '/admin' : '/';
    return <Navigate to={safeRedirect(params.get('redirect'), home)} replace />;
  }
  return <Outlet />;
}

/** Admin pages are only for the platform admin account. */
export function RequireAdmin() {
  const { status, user } = useAuth();

  if (status === 'loading' || (status === 'authenticated' && !user)) return <PageLoader />;
  if (!user || user.role !== 'admin') {
    return (
      <div className="container page page--narrow">
        <h1 className="page-title">Admin access is required</h1>
        <p className="muted">
          {user
            ? 'This account is not an admin. Log out, then sign in with the platform admin account.'
            : 'Sign in with the platform admin account to open these pages.'}
        </p>
        <p>
          <Link to={user ? '/' : loginPath('/admin')} className="btn btn--primary">
            {user ? 'Back home' : 'Log in'}
          </Link>
        </p>
      </div>
    );
  }
  return <Outlet />;
}
