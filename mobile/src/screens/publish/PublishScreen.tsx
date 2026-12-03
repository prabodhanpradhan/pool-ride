import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { errorMessage, ApiError } from '../../api/client';
import { ridesApi, vehiclesApi } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthProvider';
import { OptionPicker } from '../../components/OptionPicker';
import { PlaceInput } from '../../components/PlaceInput';
import { SignInPrompt } from '../../components/SignInPrompt';
import {
  Button,
  Card,
  Chip,
  ErrorBanner,
  Field,
  Loading,
  Muted,
  Screen,
  Section,
  Stepper,
  Title,
} from '../../components/ui';
import { recommendedPriceRange } from '../../lib/geo';
import { addDays, formatPrice, formatShortDay, istDateTime, todayIst, TIME_OPTIONS } from '../../lib/format';
import { pointToRidePoint, type SearchPoint } from '../../lib/search';
import type { RootStackParamList } from '../../navigation/types';
import { colors, font, radius, space } from '../../theme';

const DATE_CHIPS = Array.from({ length: 14 }, (_, index) => addDays(todayIst(), index));

export function PublishScreen() {
  const { status } = useAuth();
  if (status !== 'signedIn') return <SignInPrompt what="Publishing a ride" />;
  return <PublishForm />;
}

function PublishForm() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const queryClient = useQueryClient();

  const [from, setFrom] = useState<SearchPoint | null>(null);
  const [to, setTo] = useState<SearchPoint | null>(null);
  const [date, setDate] = useState(todayIst());
  const [time, setTime] = useState('09:00');
  const [vehicleId, setVehicleId] = useState('');
  const [seats, setSeats] = useState(1);
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const vehiclesQuery = useQuery({ queryKey: ['vehicles'], queryFn: () => vehiclesApi.listMine() });
  const vehicles = vehiclesQuery.data?.vehicles ?? [];
  const vehicle = vehicles.find((item) => item.id === vehicleId);
  const maxSeats = Math.max(1, (vehicle?.seatCapacity ?? 2) - 1);

  const suggestion = useMemo(() => {
    if (!from || !to) return null;
    return recommendedPriceRange(from, to);
  }, [from, to]);

  const createMutation = useMutation({
    mutationFn: ridesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rides'] });
      navigation.navigate('Tabs', { screen: 'Trips' });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.details.length > 0) setErrors(error.fieldErrors());
      setFormError(errorMessage(error, 'We could not publish your ride. Please try again.'));
    },
  });

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};
    if (!from) next.from = 'Choose where you are leaving from.';
    if (!to) next.to = 'Choose where you are going.';
    if (from && to && from.id === to.id) next.to = 'Pick a different drop-off point.';
    if (!vehicleId) next.vehicle = vehicles.length === 0 ? 'Add a vehicle first.' : 'Choose the car you are driving.';
    const departure = new Date(istDateTime(date, time));
    if (departure.getTime() <= Date.now()) next.time = 'Pick a departure time in the future.';
    const amount = Number(price);
    if (!price.trim() || !Number.isFinite(amount) || amount < 1) next.price = 'Enter the price per seat in rupees.';
    return next;
  }

  function submit() {
    setFormError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0 || !from || !to) return;

    createMutation.mutate({
      vehicleId,
      origin: pointToRidePoint(from),
      destination: pointToRidePoint(to),
      departureAt: istDateTime(date, time),
      pricePerSeat: Math.round(Number(price)),
      seatsOffered: Math.min(seats, maxSeats),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    });
  }

  if (vehiclesQuery.isPending) return <Loading label="Loading your cars…" />;

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Title>Publish a ride</Title>
      <Muted>Share the cost of your trip. Your ride goes live straight away.</Muted>

      <ErrorBanner message={formError} />

      <Section title="Route">
        <Card>
          <PlaceInput label="Leaving from" value={from} onChange={setFrom} allowCurrentLocation error={errors.from} />
          <PlaceInput label="Going to" value={to} onChange={setTo} error={errors.to} />
        </Card>
      </Section>

      <Section title="Date and time">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateRow}>
          {DATE_CHIPS.map((day) => (
            <Chip
              key={day}
              label={formatShortDay(`${day}T12:00:00+05:30`)}
              selected={day === date}
              onPress={() => setDate(day)}
            />
          ))}
        </ScrollView>
        <OptionPicker
          label="Departure time (IST)"
          value={time}
          options={TIME_OPTIONS.map((value) => ({ value, label: value }))}
          onChange={setTime}
          searchable
          error={errors.time}
        />
      </Section>

      <Section title="Your car">
        {vehicles.length === 0 ? (
          <Card>
            <Muted>You need a car on your profile before you can publish a ride.</Muted>
            <Button label="Add a car" variant="secondary" onPress={() => navigation.navigate('VehicleForm')} />
          </Card>
        ) : (
          <Card>
            <OptionPicker
              label="Car"
              value={vehicleId}
              placeholder="Choose your car"
              options={vehicles.map((item) => ({
                value: item.id,
                label: `${item.make} ${item.model} · ${item.color}`,
                hint: `${item.seatCapacity} seats · ${item.plateNumber}`,
              }))}
              onChange={(value) => {
                setVehicleId(value);
                setSeats((current) => Math.min(current, Math.max(1, (vehicles.find((item) => item.id === value)?.seatCapacity ?? 2) - 1)));
              }}
              error={errors.vehicle}
            />
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate('VehicleForm')}>
              <Text style={styles.link}>+ Add another car</Text>
            </Pressable>
          </Card>
        )}
      </Section>

      <Section title="Passengers and price">
        <Card>
          <View style={styles.seatsRow}>
            <View style={styles.seatsText}>
              <Text style={styles.label}>Seats for passengers</Text>
              <Muted>{vehicle ? `Your car seats ${vehicle.seatCapacity}, including you.` : 'Choose a car to see the limit.'}</Muted>
            </View>
            <Stepper value={Math.min(seats, maxSeats)} min={1} max={maxSeats} onChange={setSeats} label="Seats for passengers" />
          </View>

          <Field
            label="Price per seat (₹)"
            value={price}
            onChangeText={(value) => setPrice(value.replace(/[^\d]/g, ''))}
            keyboardType="number-pad"
            placeholder="e.g. 250"
            error={errors.price}
          />
          {suggestion ? (
            <View style={styles.suggestion}>
              <Muted>
                Fair range {formatPrice(suggestion.min)} to {formatPrice(suggestion.max)} per seat, based on the distance.
              </Muted>
              <Pressable
                accessibilityRole="button"
                onPress={() => setPrice(String(suggestion.suggested))}
                style={styles.useSuggested}
              >
                <Text style={styles.link}>Use suggested {formatPrice(suggestion.suggested)}</Text>
              </Pressable>
            </View>
          ) : null}
        </Card>
      </Section>

      <Section title="Notes (optional)">
        <Card>
          <Field
            label="Message to passengers"
            value={notes}
            onChangeText={setNotes}
            multiline
            style={styles.notes}
            placeholder="Pickup landmark, luggage space, stops on the way…"
          />
        </Card>
      </Section>

      <Button label="Publish ride" onPress={submit} loading={createMutation.isPending} />
      <Muted style={styles.footnote}>
        Passengers pay you directly, by cash or UPI, when you meet. PoolRide does not handle payments.
      </Muted>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: space.xxl, gap: space.lg },
  dateRow: { gap: space.sm, paddingRight: space.lg },
  seatsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  seatsText: { flex: 1, gap: 2 },
  label: { fontSize: font.body, fontWeight: '700', color: colors.ink },
  suggestion: { gap: space.xs },
  useSuggested: { alignSelf: 'flex-start' },
  link: { color: colors.primary, fontWeight: '700', fontSize: font.small },
  notes: { minHeight: 90, paddingTop: space.sm, textAlignVertical: 'top', borderRadius: radius.md },
  footnote: { textAlign: 'center' },
});
