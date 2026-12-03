import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { ApiError, errorMessage } from '../../api/client';
import { vehiclesApi, type BodyType, type FuelType, type VehicleInput } from '../../api/endpoints';
import { OptionPicker } from '../../components/OptionPicker';
import { Button, Card, ErrorBanner, Field, Loading, Muted, Screen, Section, Stepper } from '../../components/ui';
import type { RootStackParamList } from '../../navigation/types';
import { colors, font, space } from '../../theme';

const BODY_TYPES: { value: BodyType; label: string }[] = [
  { value: 'hatchback', label: 'Hatchback' },
  { value: 'sedan', label: 'Sedan' },
  { value: 'suv', label: 'SUV' },
  { value: 'muv', label: 'MUV / MPV' },
  { value: 'van', label: 'Van' },
  { value: 'pickup', label: 'Pickup' },
];

const FUEL_TYPES: { value: FuelType; label: string }[] = [
  { value: 'petrol', label: 'Petrol' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'cng', label: 'CNG' },
  { value: 'electric', label: 'Electric' },
  { value: 'hybrid', label: 'Hybrid' },
];

const OTHER = 'Other';

type Draft = {
  make: string;
  model: string;
  year: string;
  color: string;
  plateNumber: string;
  bodyType: BodyType;
  fuelType: FuelType;
  seatCapacity: number;
  hasAc: boolean;
};

const EMPTY: Draft = {
  make: '',
  model: '',
  year: String(new Date().getFullYear()),
  color: '',
  plateNumber: '',
  bodyType: 'hatchback',
  fuelType: 'petrol',
  seatCapacity: 4,
  hasAc: true,
};

export function VehicleFormScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'VehicleForm'>>();
  const vehicleId = route.params?.vehicleId;
  const queryClient = useQueryClient();

  const catalogQuery = useQuery({ queryKey: ['vehicle-catalog'], queryFn: () => vehiclesApi.catalog(), staleTime: Infinity });
  const vehiclesQuery = useQuery({ queryKey: ['vehicles'], queryFn: () => vehiclesApi.listMine(), enabled: !!vehicleId });
  const existing = vehicleId ? vehiclesQuery.data?.vehicles.find((item) => item.id === vehicleId) : undefined;

  if (catalogQuery.isPending || (vehicleId && vehiclesQuery.isPending)) return <Loading label="Loading car details…" />;

  return (
    <VehicleEditor
      key={existing?.id ?? 'new'}
      vehicleId={vehicleId}
      initial={
        existing
          ? {
              make: existing.make,
              model: existing.model,
              year: String(existing.year),
              color: existing.color,
              plateNumber: existing.plateNumber,
              bodyType: existing.bodyType,
              fuelType: existing.fuelType,
              seatCapacity: existing.seatCapacity,
              hasAc: existing.hasAc,
            }
          : EMPTY
      }
      makes={catalogQuery.data?.makes ?? []}
      onDone={() => {
        queryClient.invalidateQueries({ queryKey: ['vehicles'] });
        navigation.goBack();
      }}
    />
  );
}

function VehicleEditor({
  vehicleId,
  initial,
  makes,
  onDone,
}: {
  vehicleId?: string;
  initial: Draft;
  makes: { name: string; models: string[] }[];
  onDone: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const makeOptions = useMemo(
    () => [...makes.map((make) => ({ value: make.name, label: make.name })), ...(makes.some((m) => m.name === OTHER) ? [] : [{ value: OTHER, label: OTHER }])],
    [makes],
  );
  const selectedMake = makes.find((make) => make.name === draft.make);
  const freeTextModel = draft.make === OTHER || !selectedMake || selectedMake.models.length === 0;
  const modelOptions = useMemo(() => (selectedMake?.models ?? []).map((model) => ({ value: model, label: model })), [selectedMake]);

  function patch(next: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...next }));
  }

  const saveMutation = useMutation({
    mutationFn: (body: VehicleInput) => (vehicleId ? vehiclesApi.update(vehicleId, body) : vehiclesApi.create(body)),
    onSuccess: onDone,
    onError: (error) => {
      if (error instanceof ApiError && error.details.length > 0) setErrors(error.fieldErrors());
      setFormError(errorMessage(error, 'We could not save this car.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => vehiclesApi.remove(vehicleId as string),
    onSuccess: onDone,
    onError: (error) => setFormError(errorMessage(error, 'We could not remove this car.')),
  });

  function submit() {
    setFormError(null);
    const next: Record<string, string> = {};
    if (!draft.make) next.make = 'Choose the make.';
    if (!draft.model.trim()) next.model = 'Enter the model.';
    const year = Number(draft.year);
    if (!Number.isInteger(year) || year < 1990 || year > new Date().getFullYear() + 1) next.year = 'Enter a valid year.';
    if (!draft.color.trim()) next.color = 'Enter the colour.';
    if (draft.plateNumber.replace(/[\s-]/g, '').length < 6) next.plateNumber = 'Enter the registration number as on the plate.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    saveMutation.mutate({
      make: draft.make,
      model: draft.model.trim(),
      year,
      color: draft.color.trim(),
      plateNumber: draft.plateNumber.trim().toUpperCase(),
      bodyType: draft.bodyType,
      fuelType: draft.fuelType,
      seatCapacity: draft.seatCapacity,
      hasAc: draft.hasAc,
    });
  }

  function confirmDelete() {
    Alert.alert('Remove this car?', 'You can add it again later. Published rides with this car are not affected.', [
      { text: 'Keep car', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteMutation.mutate() },
    ]);
  }

  const busy = saveMutation.isPending || deleteMutation.isPending;

  return (
    <Screen>
      <Muted>Passengers see the make, model, colour and whether the car has AC. The plate number is shown only to confirmed passengers.</Muted>
      <ErrorBanner message={formError} />

      <Section title="Make and model">
        <Card>
          <OptionPicker
            label="Make"
            value={draft.make}
            placeholder="Choose a make"
            options={makeOptions}
            searchable
            onChange={(value) => patch({ make: value, model: '' })}
            error={errors.make}
          />
          {freeTextModel ? (
            <Field
              label="Model"
              value={draft.model}
              onChangeText={(value) => patch({ model: value })}
              placeholder="e.g. Dzire"
              error={errors.model}
            />
          ) : (
            <OptionPicker
              label="Model"
              value={draft.model}
              placeholder={draft.make ? 'Choose a model' : 'Choose a make first'}
              options={modelOptions}
              searchable
              onChange={(value) => patch({ model: value })}
              error={errors.model}
            />
          )}
        </Card>
      </Section>

      <Section title="Details">
        <Card>
          <Field
            label="Year"
            value={draft.year}
            onChangeText={(value) => patch({ year: value.replace(/\D/g, '').slice(0, 4) })}
            keyboardType="number-pad"
            error={errors.year}
          />
          <Field label="Colour" value={draft.color} onChangeText={(value) => patch({ color: value })} error={errors.color} />
          <Field
            label="Registration number"
            value={draft.plateNumber}
            onChangeText={(value) => patch({ plateNumber: value.toUpperCase() })}
            autoCapitalize="characters"
            placeholder="KA 01 AB 1234"
            error={errors.plateNumber}
          />
          <OptionPicker label="Body type" value={draft.bodyType} options={BODY_TYPES} onChange={(value) => patch({ bodyType: value as BodyType })} />
          <OptionPicker label="Fuel" value={draft.fuelType} options={FUEL_TYPES} onChange={(value) => patch({ fuelType: value as FuelType })} />
        </Card>
      </Section>

      <Section title="Seats and comfort">
        <Card>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.label}>Total seats</Text>
              <Muted>Including your own seat.</Muted>
            </View>
            <Stepper value={draft.seatCapacity} min={2} max={8} onChange={(value) => patch({ seatCapacity: value })} label="Total seats" />
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Air conditioning</Text>
            <Switch
              accessibilityLabel="Air conditioning"
              value={draft.hasAc}
              onValueChange={(value) => patch({ hasAc: value })}
              trackColor={{ true: colors.primary, false: colors.line }}
            />
          </View>
        </Card>
      </Section>

      <Button label={vehicleId ? 'Save car' : 'Add car'} onPress={submit} loading={saveMutation.isPending} disabled={busy && !saveMutation.isPending} />
      {vehicleId ? <Button label="Remove this car" variant="danger" onPress={confirmDelete} loading={deleteMutation.isPending} disabled={busy && !deleteMutation.isPending} /> : null}
      <Pressable accessibilityRole="button" onPress={onDone} style={styles.cancel}>
        <Text style={styles.cancelText}>Cancel</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  rowText: { flex: 1, gap: 2 },
  label: { fontSize: font.body, fontWeight: '700', color: colors.ink },
  cancel: { alignItems: 'center', paddingVertical: space.sm },
  cancelText: { color: colors.inkSoft, fontWeight: '600', fontSize: font.body },
});
