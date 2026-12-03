import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { bookingsApi, ridesApi, type Booking, type Ride } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthProvider';
import { RideCard } from '../../components/RideCard';
import { SignInPrompt } from '../../components/SignInPrompt';
import { Button, Card, EmptyState, ErrorBanner, Loading, Muted, Segmented, StatusPill } from '../../components/ui';
import { formatLongDay, formatTime } from '../../lib/format';
import type { RootStackParamList } from '../../navigation/types';
import { colors, font, space } from '../../theme';

type Tab = 'booked' | 'driving';

export function TripsScreen() {
  const { status } = useAuth();
  if (status !== 'signedIn') return <SignInPrompt what="Your trips" />;
  return <TripsList />;
}

function TripsList() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('booked');
  const [actionError, setActionError] = useState<string | null>(null);

  const bookingsQuery = useQuery({ queryKey: ['bookings', 'mine'], queryFn: () => bookingsApi.listMine() });
  const drivingQuery = useQuery({ queryKey: ['rides', 'mine'], queryFn: () => ridesApi.listMine() });

  const cancelBooking = useMutation({
    mutationFn: (bookingId: string) => bookingsApi.cancel(bookingId),
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['rides'] });
    },
    onError: (error) => setActionError(errorMessage(error)),
  });

  const now = Date.now();
  const bookings = bookingsQuery.data?.results ?? [];
  const driving = drivingQuery.data?.results ?? [];

  const bookingUpcoming = bookings.filter((item) => new Date(item.ride.departureAt).getTime() >= now);
  const bookingPast = bookings.filter((item) => new Date(item.ride.departureAt).getTime() < now);
  const drivingUpcoming = driving.filter((ride) => new Date(ride.departureAt).getTime() >= now);
  const drivingPast = driving.filter((ride) => new Date(ride.departureAt).getTime() < now);

  const current = tab === 'booked' ? bookings : driving;
  const loading = tab === 'booked' ? bookingsQuery.isPending : drivingQuery.isPending;
  const failed = tab === 'booked' ? bookingsQuery.isError : drivingQuery.isError;
  const refreshing = tab === 'booked' ? bookingsQuery.isRefetching : drivingQuery.isRefetching;

  function refetch() {
    if (tab === 'booked') bookingsQuery.refetch();
    else drivingQuery.refetch();
  }

  function confirmCancel(booking: Booking) {
    Alert.alert('Cancel this booking?', 'Your seats will be released for other passengers.', [
      { text: 'Keep booking', style: 'cancel' },
      { text: 'Cancel booking', style: 'destructive', onPress: () => cancelBooking.mutate(booking.id) },
    ]);
  }

  type Row =
    | { kind: 'header'; key: string; title: string }
    | { kind: 'booking'; key: string; booking: Booking; upcoming: boolean }
    | { kind: 'ride'; key: string; ride: Ride };

  const rows: Row[] = [];
  if (tab === 'booked') {
    if (bookingUpcoming.length) rows.push({ kind: 'header', key: 'h-up', title: 'Upcoming' });
    for (const booking of bookingUpcoming) rows.push({ kind: 'booking', key: booking.id, booking, upcoming: true });
    if (bookingPast.length) rows.push({ kind: 'header', key: 'h-past', title: 'Past' });
    for (const booking of bookingPast) rows.push({ kind: 'booking', key: booking.id, booking, upcoming: false });
  } else {
    if (drivingUpcoming.length) rows.push({ kind: 'header', key: 'h-up', title: 'Upcoming' });
    for (const ride of drivingUpcoming) rows.push({ kind: 'ride', key: ride.id, ride });
    if (drivingPast.length) rows.push({ kind: 'header', key: 'h-past', title: 'Past' });
    for (const ride of drivingPast) rows.push({ kind: 'ride', key: ride.id, ride });
  }

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <Segmented<Tab>
          options={[
            { value: 'booked', label: 'Booked' },
            { value: 'driving', label: 'Driving' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <ErrorBanner message={actionError} />
      </View>

      {loading ? (
        <Loading label="Loading your trips…" />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) => row.key}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { refetch(); }} tintColor={colors.primary} />}
          ItemSeparatorComponent={() => <View style={styles.gap} />}
          ListHeaderComponent={failed ? <ErrorBanner message="We could not load your trips. Pull down to try again." /> : undefined}
          ListEmptyComponent={
            failed ? undefined : (
              <EmptyState
                title={tab === 'booked' ? 'No bookings yet' : 'You are not driving yet'}
                body={
                  tab === 'booked'
                    ? 'Search for a ride and book your seats. Confirmed rides appear here.'
                    : 'Publish a ride to share your trip and the cost with passengers.'
                }
                action={
                  <Button
                    label={tab === 'booked' ? 'Find a ride' : 'Publish a ride'}
                    onPress={() => navigation.navigate('Tabs', { screen: tab === 'booked' ? 'Search' : 'Publish' })}
                  />
                }
              />
            )
          }
          renderItem={({ item }) => {
            if (item.kind === 'header') {
              return <Text style={styles.sectionLabel}>{item.title}</Text>;
            }
            if (item.kind === 'ride') {
              return <RideCard ride={item.ride} showStatus onPress={() => navigation.navigate('RideDetails', { rideId: item.ride.id })} />;
            }
            const { booking, upcoming } = item;
            const cancelled = booking.status === 'cancelled';
            return (
              <Card>
                <Pressable accessibilityRole="button" onPress={() => navigation.navigate('RideDetails', { rideId: booking.rideId })}>
                  <View style={styles.bookingTop}>
                    <Text style={styles.bookingDate}>
                      {formatLongDay(booking.ride.departureAt)} · {formatTime(booking.ride.departureAt)}
                    </Text>
                    {cancelled ? (
                      <StatusPill label="Cancelled" tone="danger" />
                    ) : upcoming ? (
                      <StatusPill label="Confirmed" tone="success" />
                    ) : (
                      <StatusPill label="Completed" tone="neutral" />
                    )}
                  </View>
                  <Text style={styles.route}>
                    {booking.ride.origin.name} → {booking.ride.destination.name}
                  </Text>
                  <Muted>
                    {booking.seats} {booking.seats === 1 ? 'seat' : 'seats'} · driver {booking.ride.driver.fullName}
                  </Muted>
                </Pressable>
                {upcoming && !cancelled ? (
                  <Button
                    label="Cancel booking"
                    variant="danger"
                    fullWidth
                    loading={cancelBooking.isPending && cancelBooking.variables === booking.id}
                    onPress={() => confirmCancel(booking)}
                  />
                ) : null}
              </Card>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { padding: space.lg, gap: space.md },
  list: { paddingHorizontal: space.lg, paddingBottom: space.xxl, flexGrow: 1 },
  gap: { height: space.md },
  sectionLabel: { fontSize: font.small, fontWeight: '700', color: colors.inkSoft, textTransform: 'uppercase', marginTop: space.sm },
  bookingTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  bookingDate: { flex: 1, fontSize: font.small, fontWeight: '700', color: colors.primary },
  route: { fontSize: font.body, fontWeight: '700', color: colors.ink },
});
