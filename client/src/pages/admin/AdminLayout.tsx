import { NavLink, Outlet } from 'react-router';
import { usePageTitle } from '../../components/layout/AppLayout';

const LINKS = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/users', label: 'Members', end: false },
  { to: '/admin/rides', label: 'Rides', end: false },
  { to: '/admin/bookings', label: 'Bookings', end: false },
  { to: '/admin/catalog', label: 'Vehicle catalog', end: false },
  { to: '/admin/audit', label: 'Audit log', end: false },
];

export function AdminLayout() {
  usePageTitle('Admin');
  return (
    <div className="container page admin-page">
      <h1 className="page-title">Admin</h1>
      <p className="muted admin-lead">Manage members, rides, bookings and the vehicle catalog.</p>
      <nav className="admin-nav" aria-label="Admin">
        {LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
            {link.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
