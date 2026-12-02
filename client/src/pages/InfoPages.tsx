import { Link } from 'react-router';
import { EmptyRouteIllustration } from '../components/illustrations/Illustrations';
import { usePageTitle } from '../components/layout/AppLayout';
import { Accordion } from '../components/ui/Accordion';
import { Icon, type IconName } from '../components/ui/Icon';
import { FAQ } from '../content/faq';

const PASSENGER_STEPS = [
  'Search for your route and travel date.',
  'Compare departure times, prices, drivers and cars.',
  'Book your seats. Your booking is confirmed instantly.',
  "Call the driver using the number on the ride page to agree the exact pickup point.",
];

const DRIVER_STEPS = [
  'Add the car you drive to your profile.',
  'Publish your route, date, time, seats and price per seat.',
  'Passengers book and you see their names and numbers in "Your rides".',
  'Pick them up, share the journey and split the costs.',
];

const SAFETY: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'user',
    title: 'Profiles you can check',
    text: 'Look at the driver profile, their car and its details before you book.',
  },
  {
    icon: 'phone',
    title: 'Numbers stay private',
    text: 'Phone numbers are only shared between a driver and passengers with a confirmed booking.',
  },
  {
    icon: 'shield',
    title: 'Travel smart',
    text: "Share your trip details with a friend, meet in a public place and trust your instincts. If something feels wrong, don't get in.",
  },
];

export function HelpPage() {
  usePageTitle('Help centre');
  return (
    <div className="container page page--narrow help-page">
      <h1 className="page-title">Help centre</h1>
      <p className="lead">Everything you need to know about travelling with PoolRide.</p>

      <section id="how-it-works" className="help-section">
        <h2>How it works</h2>
        <div className="help-columns">
          <div className="panel">
            <h3 className="panel__title">
              <Icon name="ticket" /> As a passenger
            </h3>
            <ol className="numbered">
              {PASSENGER_STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <Link to="/search" className="btn btn--primary btn--sm">
              Find a ride
            </Link>
          </div>
          <div className="panel">
            <h3 className="panel__title">
              <Icon name="car" /> As a driver
            </h3>
            <ol className="numbered">
              {DRIVER_STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <Link to="/offer-seats" className="btn btn--primary btn--sm">
              Publish a ride
            </Link>
          </div>
        </div>
      </section>

      <section id="safety" className="help-section">
        <h2>Trust and safety</h2>
        <div className="value-grid value-grid--compact">
          {SAFETY.map((item) => (
            <div key={item.title} className="value-card">
              <span className="value-card__icon">
                <Icon name={item.icon} size={26} />
              </span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="help-section">
        <h2>Frequently asked questions</h2>
        <Accordion items={FAQ} />
      </section>

      <section className="panel help-contact">
        <Icon name="mail" size={28} />
        <div>
          <h2 className="panel__title">Still need help?</h2>
          <p>
            Write to us at <a href="mailto:support@poolride.in">support@poolride.in</a> and we will get back to you.
          </p>
        </div>
      </section>
    </div>
  );
}

/** Shown when a page throws while rendering. Rendered outside the layout, so it carries its own links. */
export function RouteErrorPage() {
  return (
    <div className="container page not-found">
      <EmptyRouteIllustration />
      <h1 className="page-title">Something went wrong</h1>
      <p className="lead">An unexpected error stopped this page from loading. Please try again.</p>
      <div className="not-found__actions">
        <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
          Reload the page
        </button>
        <a href="/" className="btn btn--outline">
          Go to the homepage
        </a>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  usePageTitle('Page not found');
  return (
    <div className="container page not-found">
      <EmptyRouteIllustration />
      <h1 className="page-title">Looks like you took a wrong turn</h1>
      <p className="lead">The page you are looking for does not exist or has moved.</p>
      <div className="not-found__actions">
        <Link to="/" className="btn btn--primary">
          Go to the homepage
        </Link>
        <Link to="/search" className="btn btn--outline">
          Find a ride
        </Link>
      </div>
    </div>
  );
}
