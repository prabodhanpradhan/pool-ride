import { Link, useParams } from 'react-router';
import { usePageTitle } from '../components/layout/AppLayout';
import { Avatar } from '../components/ui/Avatar';
import { EmptyState, PageLoader } from '../components/ui/Feedback';
import { Icon } from '../components/ui/Icon';
import { formatMonthYear } from '../lib/format';
import { useAuth } from '../modules/auth/AuthProvider';
import { usePublicProfile } from '../modules/users/users.queries';

export function PublicProfilePage() {
  const { userId = '' } = useParams();
  const profile = usePublicProfile(userId);
  const { user } = useAuth();
  usePageTitle(profile.data?.fullName ?? 'Member profile');

  if (profile.isPending) return <PageLoader />;
  if (profile.isError) {
    return (
      <div className="container page">
        <EmptyState icon="user" title="This member could not be found" action={<Link to="/" className="btn btn--primary">Go home</Link>}>
          The profile may have been removed, or the link is wrong.
        </EmptyState>
      </div>
    );
  }

  const member = profile.data;
  return (
    <div className="container page page--narrow">
      <div className="profile-hero">
        <div>
          <h1 className="page-title">{member.fullName}</h1>
          <p className="muted">Member since {formatMonthYear(member.memberSince)}</p>
        </div>
        <Avatar name={member.fullName} size="xl" />
      </div>

      <section className="panel">
        <h2 className="panel__title">About {member.fullName.split(' ')[0]}</h2>
        {member.bio ? <p className="bio">{member.bio}</p> : <p className="muted">No bio yet.</p>}
      </section>

      <section className="panel panel--flush">
        <div className="list-row">
          <Icon name="badge" />
          <span className="list-row__text">PoolRide member since {formatMonthYear(member.memberSince)}</span>
        </div>
        <div className="list-row">
          <Icon name="phone" />
          <span className="list-row__text">Phone number shared only after a confirmed booking</span>
        </div>
      </section>

      {user?.id === member.id && (
        <Link to="/profile" className="btn btn--outline">
          <Icon name="edit" size={18} /> Edit your profile
        </Link>
      )}
    </div>
  );
}
