import { createBrowserRouter } from 'react-router';
import { AppLayout } from '../components/layout/AppLayout';
import { GuestOnly, RequireAdmin, RequireAuth } from '../modules/auth/route-guards';
import { LoginPage } from '../pages/auth/LoginPage';
import { ForgotPasswordPage, ResetPasswordPage } from '../pages/auth/PasswordResetPages';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { HomePage } from '../pages/HomePage';
import { HelpPage, NotFoundPage, RouteErrorPage } from '../pages/InfoPages';
import { MyRidesPage } from '../pages/MyRidesPage';
import { AccountPage, ProfilePage } from '../pages/ProfilePage';
import { AdminAuditPage } from '../pages/admin/AdminAuditPage';
import { AdminBookingsPage } from '../pages/admin/AdminBookingsPage';
import { AdminCatalogPage } from '../pages/admin/AdminCatalogPage';
import { AdminHomePage } from '../pages/admin/AdminHomePage';
import { AdminLayout } from '../pages/admin/AdminLayout';
import { AdminRidesPage } from '../pages/admin/AdminRidesPage';
import { AdminUsersPage } from '../pages/admin/AdminUsersPage';
import { PublicProfilePage } from '../pages/PublicProfilePage';
import { PublishRidePage } from '../pages/PublishRidePage';
import { RideDetailsPage } from '../pages/RideDetailsPage';
import { SearchPage } from '../pages/SearchPage';

/** Route table. Each feature module adds its pages here. */
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/search', element: <SearchPage /> },
      { path: '/rides/:rideId', element: <RideDetailsPage /> },
      { path: '/users/:userId', element: <PublicProfilePage /> },
      { path: '/help', element: <HelpPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/my-rides', element: <MyRidesPage /> },
          { path: '/profile', element: <ProfilePage /> },
          { path: '/profile/account', element: <AccountPage /> },
        ],
      },
      {
        element: <RequireAdmin />,
        children: [
          {
            path: '/admin',
            element: <AdminLayout />,
            children: [
              { index: true, element: <AdminHomePage /> },
              { path: 'users', element: <AdminUsersPage /> },
              { path: 'rides', element: <AdminRidesPage /> },
              { path: 'bookings', element: <AdminBookingsPage /> },
              { path: 'catalog', element: <AdminCatalogPage /> },
              { path: 'audit', element: <AdminAuditPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    // Focused flows without the footer
    element: <AppLayout minimal />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
        ],
      },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      {
        element: <RequireAuth />,
        children: [{ path: '/offer-seats', element: <PublishRidePage /> }],
      },
    ],
  },
]);
