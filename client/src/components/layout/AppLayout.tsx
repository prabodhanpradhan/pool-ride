import { useEffect } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

type AppLayoutProps = {
  /** Focused flows (login, publishing) hide the footer, as BlaBlaCar does. */
  minimal?: boolean;
};

export function AppLayout({ minimal = false }: AppLayoutProps) {
  const location = useLocation();

  useEffect(() => {
    if (!location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [location.hash, location.pathname]);

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="app-main">
        <Outlet />
      </main>
      {!minimal && <SiteFooter />}
      <ScrollRestoration />
    </div>
  );
}

/** Sets the browser tab title for a page. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} | PoolRide` : 'PoolRide · Carpool rides across India';
  }, [title]);
}
