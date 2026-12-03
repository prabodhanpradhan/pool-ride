import { useQuery } from '@tanstack/react-query';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { errorMessage } from '../../api/client';
import { usersApi } from '../../api/endpoints';
import { StyleSheet, View } from 'react-native';
import { Avatar, Card, ErrorBanner, Heading, Loading, Muted, Screen, Title } from '../../components/ui';
import { formatMonthYear, initials } from '../../lib/format';
import type { RootStackParamList } from '../../navigation/types';
import { space } from '../../theme';

export function PublicProfileScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'PublicProfile'>>();
  const { userId, name } = route.params;
  const query = useQuery({ queryKey: ['users', userId], queryFn: () => usersApi.getPublicProfile(userId) });

  if (query.isPending) return <Loading />;
  if (query.isError || !query.data) {
    return (
      <Screen>
        <ErrorBanner message={errorMessage(query.error, 'We could not load this profile.')} />
      </Screen>
    );
  }

  const profile = query.data;
  return (
    <Screen>
      <Card style={styles.header}>
        <Avatar label={initials(profile.fullName || name || '?')} size={72} />
        <Title>{profile.fullName}</Title>
        <Muted>PoolRide member since {formatMonthYear(profile.memberSince)}</Muted>
      </Card>
      <Card>
        <Heading>About</Heading>
        <View>
          <Muted>{profile.bio?.trim() ? profile.bio : 'No bio yet.'}</Muted>
        </View>
      </Card>
      <Muted style={styles.note}>Phone numbers are shared only with people whose booking is confirmed.</Muted>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  note: { textAlign: 'center' },
});
