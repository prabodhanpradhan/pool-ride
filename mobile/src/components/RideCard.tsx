import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Ride } from '../api/endpoints';
import { estimateArrival, estimateDurationMinutes } from '../lib/geo';
import { firstName, formatDuration, formatPrice, formatTime, initials } from '../lib/format';
import { colors, font, radius, space } from '../theme';
import { Avatar, StatusPill } from './ui';

/** Compact summary of a ride used in search results and trip lists. */
export function RideCard({
  ride,
  onPress,
  showStatus = false,
}: {
  ride: Ride;
  onPress: () => void;
  showStatus?: boolean;
}) {
  const origin = ride.origin;
  const destination = ride.destination;
  const minutes = estimateDurationMinutes(origin, destination);
  const arrival = estimateArrival(ride.departureAt, origin, destination);
  const cancelled = ride.status === 'cancelled';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${origin.name} to ${destination.name}, ${formatTime(ride.departureAt)}, ${formatPrice(ride.pricePerSeat)} per seat`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed, cancelled && styles.cancelled]}
    >
      <View style={styles.timeline}>
        <Text style={styles.time}>{formatTime(ride.departureAt)}</Text>
        <View style={styles.line} />
        <Text style={styles.muted}>{formatDuration(minutes)}</Text>
        <Text style={styles.timeSecondary}>{formatTime(arrival)}</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.places}>
          <Text style={styles.place} numberOfLines={1}>
            {origin.name}
          </Text>
          <Text style={styles.place} numberOfLines={1}>
            {destination.name}
          </Text>
        </View>

        <View style={styles.driverRow}>
          <Avatar label={initials(ride.driver.fullName)} size={28} />
          <Text style={styles.driver} numberOfLines={1}>
            {firstName(ride.driver.fullName)} · {ride.vehicle.make} {ride.vehicle.model}
            {ride.vehicle.hasAc ? ' · AC' : ''}
          </Text>
        </View>

        <View style={styles.footer}>
          {showStatus && cancelled ? (
            <StatusPill label="Cancelled" tone="danger" />
          ) : (
            <Text style={styles.muted}>
              {ride.seatsAvailable} {ride.seatsAvailable === 1 ? 'seat' : 'seats'} left
            </Text>
          )}
          <Text style={styles.price}>
            {formatPrice(ride.pricePerSeat)}
            <Text style={styles.perSeat}> /seat</Text>
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    backgroundColor: colors.bg,
  },
  pressed: { backgroundColor: colors.bgSoft },
  cancelled: { opacity: 0.7 },
  timeline: { width: 56, alignItems: 'center', gap: 4 },
  time: { fontSize: font.body, fontWeight: '800', color: colors.ink },
  timeSecondary: { fontSize: font.small, color: colors.inkSoft },
  line: { width: 2, height: 16, backgroundColor: colors.line, borderRadius: 1 },
  body: { flex: 1, gap: space.sm },
  places: { gap: 4 },
  place: { fontSize: font.body, color: colors.ink, fontWeight: '600' },
  driverRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  driver: { flex: 1, fontSize: font.small, color: colors.inkSoft },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  muted: { fontSize: font.small, color: colors.inkSoft },
  price: { fontSize: font.heading, fontWeight: '800', color: colors.ink },
  perSeat: { fontSize: font.small, fontWeight: '500', color: colors.inkSoft },
});
