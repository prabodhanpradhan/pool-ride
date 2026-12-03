import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { bookingsApi, ridesApi } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthProvider';
import { SignInPrompt } from '../../components/SignInPrompt';
import {
  Avatar,
  Button,
  Card,
  ErrorBanner,
  Heading,
  InfoBanner,
  KeyValue,
  Loading,
  Muted,
  Screen,
  Section,
  StatusPill,
  Stepper,
} from '../../components/ui';
import { estimateArrival, estimateDurationMinutes, roadDistanceKm } from '../../lib/geo';
import { firstName, formatDuration, formatLongDay, formatPhone, formatPrice, formatTime, initials } from '../../lib/format';
import type { RootStackParamList } from '../../navigation/types';
import { colors, font, space } from '../../theme';

export function RideDetailsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'RideDetails'>>();
  const { rideId } = route.params;
  const { user, status } = useAuth();
  const queryClient = useQueryClient();
  const [seats, setSeats] = useState(1);
  const [actionError, setActionError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const rideQuery = useQuery({ queryKey: ['rides', rideId], queryFn: () => ridesApi.get(rideId) });
  const ride = rideQuery.data;
  const isDriver = !!user && !!ride && ride.driver.id === user.id;

  // Only signed-in passengers have bookings to look up.
  const bookingsQuery = useQuery({
    queryKey: ['bookings', 'mine'],
    queryFn: () => bookingsApi.listMine(),
    enabled: status === 'signedIn',
  });
  const myBooking = bookingsQuery.data?.results.find((item) => item.rideId === rideId && item.status === 'confirmed');

  // Passenger list is shown to the driver only.
  const passengersQuery = useQuery({
    queryKey: ['rides', rideId, 'passengers'],
    queryFn: () => ridesApi.listPassengers(rideId),
    enabled: isDriver,
  });

  function refreshAfterChange() {
    queryClient.invalidateQueries({ queryKey: ['rides'] });
    queryClient.invalidateQueries({ queryKey: ['bookings'] });
  }

  const bookMutation = useMutation({
    mutationFn: () => ridesApi.book(rideId, seats),
    onSuccess: () => {
      setMessage('Booked! The driver will see you on their passenger list.');
      setActionError(null);
      refreshAfterChange();
    },
    onError: (error) => setActionError(errorMessage(error)),
  });

  const cancelBookingMutation = useMutation({
    mutationFn: (bookingId: string) => bookingsApi.cancel(bookingId),
    onSuccess: () => {
      setMessage('Your booking is cancelled and the seats are free again.');
      setActionError(null);
      refreshAfterChange();
    },
    onError: (error) => setActionError(errorMessage(error)),
  });

  const cancelRideMutation = useMutation({
    mutationFn: () => ridesApi.cancel(rideId),
    onSuccess: () => {
      setMessage('The ride is cancelled. Passengers have been released from their bookings.');
      setActionError(null);
      refreshAfterChange();
    },
    onError: (error) => setActionError(errorMessage(error)),
  });

  if (rideQuery.isPending) return <Loading label="Loading ride…" />;
  if (rideQuery.isError || !ride) {
    return (
      <Screen>
        <ErrorBanner message={errorMessage(rideQuery.error, 'We could not load this ride.')} />
      </Screen>
    );
  }

  const cancelled = ride.status === 'cancelled';
  const minutes = estimateDurationMinutes(ride.origin, ride.destination);
  const arrival = estimateArrival(ride.departureAt, ride.origin, ride.destination);
  const distance = Math.round(roadDistanceKm(ride.origin, ride.destination));
  const maxBookable = Math.min(ride.seatsAvailable, 8);
  const busy = bookMutation.isPending || cancelBookingMutation.isPending || cancelRideMutation.isPending;

  function confirmCancelRide() {
    Alert.alert('Cancel this ride?', 'Every passenger on this ride will be told and their booking cancelled.', [
      { text: 'Keep ride', style: 'cancel' },
      {
        text: 'Cancel ride',
        style: 'destructive',
        onPress: () => {
          setMessage(null);
          cancelRideMutation.mutate();
        },
      },
    ]);
  }

  function confirmCancelBooking() {
    if (!myBooking) return;
    Alert.alert('Cancel your booking?', 'Your seats will be released for other passengers.', [
      { text: 'Keep booking', style: 'cancel' },
      {
        text: 'Cancel booking',
        style: 'destructive',
        onPress: () => {
          setMessage(null);
          cancelBookingMutation.mutate(myBooking.id);
        },
      },
    ]);
  }

  return (
    <Screen>
      <Card>
        <View style={styles.statusRow}>
          <Text style={styles.date}>{formatLongDay(ride.departureAt)}</Text>
          {cancelled ? <StatusPill label="Cancelled" tone="danger" /> : null}
        </View>

        <View style={styles.route}>
          <View style={styles.timeline}>
            <View style={styles.dot} />
            <View style={styles.vertical} />
            <View style={[styles.dot, styles.dotEnd]} />
          </View>
          <View style={styles.stops}>
            <View>
              <Text style={styles.time}>{formatTime(ride.departureAt)}</Text>
              <Heading>{ride.origin.name}</Heading>
              <Muted numberOfLines={2}>{ride.origin.displayName}</Muted>
            </View>
            <View>
              <Text style={styles.time}>{formatTime(arrival)}</Text>
              <Heading>{ride.destination.name}</Heading>
              <Muted numberOfLines={2}>{ride.destination.displayName}</Muted>
            </View>
          </View>
        </View>

        <Muted>
          About {formatDuration(minutes)} · around {distance} km · arrival time is an estimate
        </Muted>
      </Card>

      <Card>
        <KeyValue label="Price per seat" value={formatPrice(ride.pricePerSeat)} />
        <KeyValue label="Seats left" value={`${ride.seatsAvailable} of ${ride.seatsOffered}`} />
        <KeyValue label="Payment" value="Pay the driver directly, by cash or UPI" />
      </Card>

      <Section title="Driver">
        <Card>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('PublicProfile', { userId: ride.driver.id, name: ride.driver.fullName })}
            style={styles.person}
          >
            <Avatar label={initials(ride.driver.fullName)} />
            <View style={styles.personText}>
              <Heading>{ride.driver.fullName}</Heading>
              <Muted>View profile</Muted>
            </View>
          </Pressable>
          <View style={styles.divider} />
          <KeyValue label="Car" value={`${ride.vehicle.make} ${ride.vehicle.model}, ${ride.vehicle.color}`} />
          <KeyValue label="Air conditioning" value={ride.vehicle.hasAc ? 'Yes' : 'No'} />
          {ride.driverPhone ? (
            <Button
              label={`Call ${firstName(ride.driver.fullName)} · ${formatPhone(ride.driverPhone)}`}
              variant="secondary"
              onPress={() => Linking.openURL(`tel:${ride.driverPhone}`)}
            />
          ) : (
            <Muted>The driver's number is shown once your seats are booked.</Muted>
          )}
        </Card>
      </Section>

      {ride.notes ? (
        <Section title="Notes from the driver">
          <Card>
            <Text style={styles.notes}>{ride.notes}</Text>
          </Card>
        </Section>
      ) : null}

      {message ? <InfoBanner message={message} tone="success" /> : null}
      <ErrorBanner message={actionError} />

      {isDriver ? (
        <Section title="Your ride">
          <Card>
            <Muted>
              {cancelled
                ? 'You cancelled this ride.'
                : `${ride.seatsOffered - ride.seatsAvailable} of ${ride.seatsOffered} seats booked.`}
            </Muted>
            {passengersQuery.isPending ? <Loading label="Loading passengers…" /> : null}
            {(passengersQuery.data?.results ?? []).map((passenger) => (
              <View key={passenger.bookingId} style={styles.passenger}>
                <Avatar label={initials(passenger.passenger.fullName)} size={36} />
                <View style={styles.personText}>
                  <Text style={styles.passengerName}>
                    {passenger.passenger.fullName} · {passenger.seats} {passenger.seats === 1 ? 'seat' : 'seats'}
                  </Text>
                  {passenger.passenger.phone ? (
                    <Pressable onPress={() => Linking.openURL(`tel:${passenger.passenger.phone}`)} accessibilityRole="button">
                      <Text style={styles.callLink}>{formatPhone(passenger.passenger.phone)}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ))}
            {!cancelled && passengersQuery.data && passengersQuery.data.results.length === 0 ? (
              <Muted>No passengers yet. Your ride is live and visible in search.</Muted>
            ) : null}
            {!cancelled ? (
              <Button label="Cancel this ride" variant="danger" onPress={confirmCancelRide} loading={cancelRideMutation.isPending} />
            ) : null}
          </Card>
        </Section>
      ) : status === 'signedOut' ? (
        <Section title="Book this ride">
          <SignInPrompt what="Booking a seat" />
        </Section>
      ) : cancelled ? (
        <InfoBanner message="This ride was cancelled by the driver." />
      ) : myBooking ? (
        <Section title="You are booked">
          <Card>
            <Text style={styles.booked}>
              {myBooking.seats} {myBooking.seats === 1 ? 'seat' : 'seats'} reserved for you · {formatPrice(myBooking.seats * ride.pricePerSeat)} to pay the driver
            </Text>
            <Button
              label="Cancel my booking"
              variant="danger"
              onPress={confirmCancelBooking}
              loading={cancelBookingMutation.isPending}
              disabled={busy && !cancelBookingMutation.isPending}
            />
          </Card>
        </Section>
      ) : ride.seatsAvailable === 0 ? (
        <InfoBanner message="This ride is fully booked." />
      ) : (
        <Section title="Book this ride">
          <Card>
            <View style={styles.bookRow}>
              <View style={styles.bookText}>
                <Text style={styles.bookLabel}>Seats</Text>
                <Muted>Total {formatPrice(seats * ride.pricePerSeat)}</Muted>
              </View>
              <Stepper value={Math.min(seats, maxBookable)} min={1} max={maxBookable} onChange={setSeats} label="Seats to book" />
            </View>
            <Button label={`Book ${seats} ${seats === 1 ? 'seat' : 'seats'}`} onPress={() => bookMutation.mutate()} loading={bookMutation.isPending} />
            <Muted>Confirmed instantly. You can cancel any time before departure.</Muted>
          </Card>
        </Section>
      )}

      <Muted style={styles.posted}>Posted {formatLongDay(ride.createdAt)}</Muted>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { fontSize: font.body, fontWeight: '700', color: colors.primary },
  route: { flexDirection: 'row', gap: space.md, marginVertical: space.sm },
  timeline: { alignItems: 'center', paddingTop: 6 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },
  dotEnd: { backgroundColor: colors.ink },
  vertical: { width: 2, flex: 1, backgroundColor: colors.line, marginVertical: 4 },
  stops: { flex: 1, gap: space.lg },
  time: { fontSize: font.small, fontWeight: '800', color: colors.inkSoft },
  notes: { fontSize: font.body, color: colors.ink, lineHeight: 21 },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  personText: { flex: 1, gap: 2 },
  divider: { height: 1, backgroundColor: colors.lineSoft, marginVertical: space.xs },
  booked: { fontSize: font.body, fontWeight: '600', color: colors.success },
  bookRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  bookText: { flex: 1, gap: 2 },
  bookLabel: { fontSize: font.body, fontWeight: '700', color: colors.ink },
  passenger: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
  passengerName: { fontSize: font.body, fontWeight: '600', color: colors.ink },
  callLink: { fontSize: font.small, fontWeight: '700', color: colors.primary },
  posted: { textAlign: 'center', marginTop: space.md },
});
