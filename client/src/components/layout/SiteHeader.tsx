import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../../modules/auth/AuthProvider';
import { usePopover } from '../../lib/hooks/use-popover';
import { Avatar } from '../ui/Avatar';
import { Icon } from '../ui/Icon';
import { Logo } from '../ui/Logo';
import { useToast } from '../ui/Toast';

export function SiteHeader() {
  const { status, user, logout } = useAuth();
  const menu = usePopover();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const { close } = menu;
  useEffect(() => close(), [location.pathname, close]);

  async function onLogout() {
    menu.close();
    // Leave protected pages first, otherwise their guard redirects to the login page.
    await navigate('/');
    await logout();
    toast.show('You are logged out. See you soon!', 'info');
  }

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container site-header__inner">
        <Link to="/" className="site-header__brand" aria-label="PoolRide home">
          <Logo />
        </Link>

        <nav className="site-header__nav" aria-label="Main">
          <NavLink to="/search" className="nav-link">
            <Icon name="search" size={22} strokeWidth={2.4} />
            <span className="nav-link__text">Search</span>
          </NavLink>
          <NavLink to="/offer-seats" className="nav-link">
            <Icon name="plusCircle" size={22} strokeWidth={2.4} />
            <span className="nav-link__text">Publish a ride</span>
          </NavLink>
          {user?.role === 'admin' && (
            <NavLink to="/admin" className="nav-link">
              <Icon name="shield" size={22} strokeWidth={2.4} />
              <span className="nav-link__text">Admin</span>
            </NavLink>
          )}

          <div className="profile-menu" ref={menu.ref}>
            <button
              type="button"
              className="profile-menu__trigger"
              onClick={menu.toggle}
              aria-expanded={menu.open}
              aria-haspopup="menu"
              aria-label={user ? `Account menu for ${user.fullName}` : 'Account menu'}
            >
              {user ? (
                <Avatar name={user.fullName} size="sm" />
              ) : (
                <span className="profile-menu__placeholder">
                  <Icon name="user" size={22} />
                </span>
              )}
              <Icon name={menu.open ? 'chevronUp' : 'chevronDown'} size={20} className="profile-menu__chevron" />
            </button>

            {menu.open && (
              <div className="menu" role="menu">
                {status === 'authenticated' && user ? (
                  <>
                    <div className="menu__header">
                      <Avatar name={user.fullName} size="md" />
                      <div>
                        <strong>{user.fullName}</strong>
                        <small>{user.email}</small>
                      </div>
                    </div>
                    {user.role === 'admin' && <MenuLink to="/admin" icon="shield" label="Admin" />}
                    <MenuLink to="/my-rides" icon="ticket" label="Your rides" />
                    <MenuLink to="/offer-seats" icon="plusCircle" label="Publish a ride" />
                    <MenuLink to="/profile" icon="user" label="Profile" />
                    <MenuLink to="/profile/account" icon="settings" label="Account settings" />
                    <MenuLink to="/help" icon="help" label="Help centre" />
                    <button type="button" className="menu__item" role="menuitem" onClick={onLogout}>
                      <Icon name="logOut" />
                      <span>Log out</span>
                    </button>
                  </>
                ) : (
                  <>
                    <MenuLink to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} icon="user" label="Log in" />
                    <MenuLink to="/register" icon="plusCircle" label="Sign up" />
                    <MenuLink to="/help" icon="help" label="Help centre" />
                  </>
                )}
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

function MenuLink({ to, icon, label }: { to: string; icon: Parameters<typeof Icon>[0]['name']; label: string }) {
  return (
    <Link to={to} className="menu__item" role="menuitem">
      <Icon name={icon} />
      <span>{label}</span>
      <Icon name="chevronRight" size={18} className="menu__chevron" />
    </Link>
  );
}
