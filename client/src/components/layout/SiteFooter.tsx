import { Link } from 'react-router';
import { addDays, todayIst } from '../../lib/format';
import { POPULAR_ROUTES } from '../../modules/rides/popular-routes';
import { searchUrl } from '../../modules/rides/search-criteria';
import { Icon } from '../ui/Icon';
import { Logo } from '../ui/Logo';

export function SiteFooter() {
  const date = addDays(todayIst(), 1);
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div className="site-footer__col">
          <h3>Top carpool routes</h3>
          <ul>
            {POPULAR_ROUTES.slice(0, 5).map((route) => (
              <li key={`${route.from.id}-${route.to.id}`}>
                <Link to={searchUrl({ from: route.from, to: route.to, date, seats: 1 })}>
                  {route.from.name} → {route.to.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="site-footer__col">
          <h3>Travel with PoolRide</h3>
          <ul>
            <li>
              <Link to="/search">Find a ride</Link>
            </li>
            <li>
              <Link to="/offer-seats">Publish a ride</Link>
            </li>
            <li>
              <Link to="/help#how-it-works">How it works</Link>
            </li>
            <li>
              <Link to="/help#safety">Trust and safety</Link>
            </li>
          </ul>
        </div>
        <div className="site-footer__col">
          <h3>Help</h3>
          <ul>
            <li>
              <Link to="/help">Help centre</Link>
            </li>
            <li>
              <Link to="/help#faq">Frequently asked questions</Link>
            </li>
            <li>
              <a href="mailto:support@poolride.in">support@poolride.in</a>
            </li>
          </ul>
        </div>
        <div className="site-footer__col site-footer__col--brand">
          <Logo />
          <p>Share the journey, split the cost. Carpooling across India for commuters and travellers.</p>
          <p className="site-footer__badge">
            <Icon name="leaf" size={18} /> Fewer cars, cleaner air.
          </p>
        </div>
      </div>
      <div className="container site-footer__bottom">
        <span>English (India) · ₹ INR</span>
        <span>PoolRide © {new Date().getFullYear()}</span>
      </div>
    </footer>
  );
}
