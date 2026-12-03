import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PlaceInput } from '../../components/PlaceInput';
import { Button, Card, Chip, Heading, Muted, Screen, Section, Stepper, Title } from '../../components/ui';
import { addDays, formatRelativeDay, formatShortDay, todayIst } from '../../lib/format';
import { POPULAR_ROUTES } from '../../lib/popular-routes';
import { MAX_SEATS, type SearchPoint } from '../../lib/search';
import type { RootStackParamList } from '../../navigation/types';
import { colors, font, radius, space } from '../../theme';

const DATE_CHIPS = Array.from({ length: 14 }, (_, index) => addDays(todayIst(), index));

export function SearchScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [from, setFrom] = useState<SearchPoint | null>(null);
  const [to, setTo] = useState<SearchPoint | null>(null);
  const [date, setDate] = useState(todayIst());
  const [seats, setSeats] = useState(1);
  const [errors, setErrors] = useState<{ from?: string; to?: string }>({});

  function search(nextFrom: SearchPoint | null = from, nextTo: SearchPoint | null = to) {
    const nextErrors: { from?: string; to?: string } = {};
    if (!nextFrom) nextErrors.from = 'Choose where you are leaving from.';
    if (!nextTo) nextErrors.to = 'Choose where you are going.';
    setErrors(nextErrors);
    if (!nextFrom || !nextTo) return;
    if (nextFrom.id === nextTo.id) {
      setErrors({ to: 'Pick a different destination.' });
      return;
    }
    navigation.navigate('Results', { from: nextFrom, to: nextTo, date, seats });
  }

  function swap() {
    setFrom(to);
    setTo(from);
    setErrors({});
  }

  return (
    <Screen>
      <Title>Where are you going?</Title>

      <Card>
        <PlaceInput label="Leaving from" value={from} onChange={setFrom} allowCurrentLocation error={errors.from} />
        <View style={styles.swapRow}>
          <View style={styles.swapLine} />
          <Pressable accessibilityRole="button" accessibilityLabel="Swap pickup and drop-off" onPress={swap} style={styles.swap}>
            <Text style={styles.swapText}>⇅ Swap</Text>
          </Pressable>
        </View>
        <PlaceInput label="Going to" value={to} onChange={setTo} error={errors.to} />
      </Card>

      <Section title="When">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateRow}>
          {DATE_CHIPS.map((day) => (
            <Chip
              key={day}
              label={formatRelativeDay(day)}
              accessibilityLabel={formatShortDay(`${day}T12:00:00+05:30`)}
              selected={day === date}
              onPress={() => setDate(day)}
            />
          ))}
        </ScrollView>
      </Section>

      <Section title="Passengers">
        <Card style={styles.seatsCard}>
          <View style={styles.seatsText}>
            <Text style={styles.seatsLabel}>Seats needed</Text>
            <Muted>Up to {MAX_SEATS} seats for one search.</Muted>
          </View>
          <Stepper value={seats} min={1} max={MAX_SEATS} onChange={setSeats} label="Seats needed" />
        </Card>
      </Section>

      <Button label="Search rides" onPress={() => search()} />

      <Section title="Popular routes">
        <View style={styles.routes}>
          {POPULAR_ROUTES.map((route) => (
            <Pressable
              key={`${route.from.id}-${route.to.id}`}
              accessibilityRole="button"
              onPress={() => {
                setFrom(route.from);
                setTo(route.to);
                search(route.from, route.to);
              }}
              style={({ pressed }) => [styles.route, pressed && styles.routePressed]}
            >
              <Heading style={styles.routeText}>
                {route.from.name} → {route.to.name}
              </Heading>
            </Pressable>
          ))}
        </View>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  swapRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swapLine: { flex: 1, height: 1, backgroundColor: colors.lineSoft },
  swap: { paddingVertical: space.xs, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.bgSoft },
  swapText: { color: colors.ink, fontSize: font.small, fontWeight: '700' },
  dateRow: { gap: space.sm, paddingRight: space.lg },
  seatsCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seatsText: { flex: 1, gap: 2 },
  seatsLabel: { fontSize: font.body, fontWeight: '700', color: colors.ink },
  routes: { gap: space.sm },
  route: {
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    backgroundColor: colors.bg,
  },
  routePressed: { backgroundColor: colors.bgSoft },
  routeText: { fontSize: font.body, fontWeight: '600', color: colors.ink },
});
