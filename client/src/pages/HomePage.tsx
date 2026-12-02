import { Link } from 'react-router';
import { DriverIllustration, HeroLandscape } from '../components/illustrations/Illustrations';
import { usePageTitle } from '../components/layout/AppLayout';
import { Accordion } from '../components/ui/Accordion';
import { Icon, type IconName } from '../components/ui/Icon';
import { FAQ } from '../content/faq';
import { addDays, todayIst } from '../lib/format';
import { POPULAR_ROUTES } from '../modules/rides/popular-routes';
import { SearchBar } from '../modules/rides/SearchBar';
import { searchUrl } from '../modules/rides/search-criteria';

const VALUE_PROPS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'wallet',
    title: 'Rides at prices that make sense',
    text: "Across town or across states, find a carpool that fits your budget. Drivers only ask passengers to share fuel and toll costs.",
  },
  {
    icon: 'badge',
    title: 'Know who you travel with',
    text: "Every member has a profile. Check the driver and the car before you book, and get their number as soon as your seat is confirmed.",
  },
  {
    icon: 'zap',
    title: 'Search, book, go!',
    text: 'Choose your route and date, pick the ride that suits you and book in a couple of taps. Your seat is confirmed instantly.',
  },
];

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'search', title: 'Search', text: 'Tell us where and when you want to go. We find rides leaving near you.' },
  { icon: 'ticket', title: 'Book', text: 'Pick a ride, choose your seats and book. No waiting for approval.' },
  { icon: 'car', title: 'Travel', text: "Call your driver, meet at the pickup point and enjoy the ride together." },
];

export function HomePage() {
  usePageTitle('');
  const tomorrow = addDays(todayIst(), 1);

  return (
    <>
      <section className="hero">
        <HeroLandscape />
        <div className="container hero__content">
          <h1 className="hero__title">Go further together, for less</h1>
          <p className="hero__subtitle">Carpool rides between cities and neighbourhoods across India.</p>
        </div>
        <div className="container hero__search">
          <SearchBar />
        </div>
      </section>

      <section className="section">
        <div className="container value-grid">
          {VALUE_PROPS.map((item) => (
            <div key={item.title} className="value-card">
              <span className="value-card__icon">
                <Icon name={item.icon} size={30} />
              </span>
              <h2>{item.title}</h2>
              <p>{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="promo">
        <div className="container promo__inner">
          <DriverIllustration />
          <div className="promo__text">
            <span className="eyebrow">For drivers</span>
            <h2>Driving somewhere? Fill your empty seats.</h2>
            <p>
              Publish your ride in a few minutes and let passengers share your fuel and toll costs. You choose the route,
              the time and the price per seat.
            </p>
            <Link to="/offer-seats" className="btn btn--primary btn--lg">
              <Icon name="plusCircle" /> Offer a ride
            </Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="section__title">Popular carpool routes</h2>
          <div className="route-grid">
            {POPULAR_ROUTES.map((route) => (
              <Link
                key={`${route.from.id}-${route.to.id}`}
                className="route-chip"
                to={searchUrl({ from: route.from, to: route.to, date: tomorrow, seats: 1 })}
              >
                <span>
                  {route.from.name}
                  <Icon name="arrowRight" size={18} className="route-chip__arrow" />
                  {route.to.name}
                </span>
                <Icon name="chevronRight" className="route-chip__chevron" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tinted">
        <div className="container">
          <h2 className="section__title">How PoolRide works</h2>
          <ol className="steps">
            {STEPS.map((step, index) => (
              <li key={step.title} className="step">
                <span className="step__number">{index + 1}</span>
                <span className="step__icon">
                  <Icon name={step.icon} size={26} />
                </span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="container">
          <h2 className="section__title">Carpool help centre</h2>
          <Accordion items={FAQ} columns={2} />
          <div className="section__cta">
            <Link to="/help" className="btn btn--outline">
              Read more in the help centre
            </Link>
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="container cta-band__inner">
          <div>
            <h2>Where do you want to go?</h2>
            <p>Empty seats travel every day. Fill one, or offer yours.</p>
          </div>
          <div className="cta-band__actions">
            <Link to="/search" className="btn btn--white btn--lg">
              <Icon name="search" /> Find a ride
            </Link>
            <Link to="/offer-seats" className="btn btn--outline-white btn--lg">
              <Icon name="plusCircle" /> Offer a ride
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
