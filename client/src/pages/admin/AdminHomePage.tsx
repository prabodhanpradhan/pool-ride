import { Link } from 'react-router';
import { Icon, type IconName } from '../../components/ui/Icon';

const CARDS: { to: string; icon: IconName; title: string; text: string }[] = [
  { to: '/admin/users', icon: 'users', title: 'Members', text: 'Search every account. Suspend one, or lift a suspension.' },
  { to: '/admin/rides', icon: 'route', title: 'Rides', text: 'Look up a ride and cancel it, along with its bookings.' },
  { to: '/admin/bookings', icon: 'ticket', title: 'Bookings', text: 'Cancel a passenger’s booking and release the seats.' },
  { to: '/admin/catalog', icon: 'car', title: 'Vehicle catalog', text: 'Add a make or a model that drivers can pick.' },
  { to: '/admin/audit', icon: 'shield', title: 'Audit log', text: 'See recent admin actions and the reason for each one.' },
];

export function AdminHomePage() {
  return (
    <div className="admin-cards">
      {CARDS.map((card) => (
        <Link key={card.to} to={card.to} className="admin-card">
          <span className="admin-card__icon">
            <Icon name={card.icon} />
          </span>
          <strong>{card.title}</strong>
          <span>{card.text}</span>
        </Link>
      ))}
    </div>
  );
}
