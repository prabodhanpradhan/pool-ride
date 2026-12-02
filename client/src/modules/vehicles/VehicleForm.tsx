import { useState, type FormEvent } from 'react';
import { Alert } from '../../components/ui/Feedback';
import { Field, TextField } from '../../components/ui/Field';
import { ApiError, errorMessage } from '../../lib/api/client';
import type { BodyType, FuelType, Vehicle, VehicleInput } from './vehicles.api';
import { useCreateVehicle, useUpdateVehicle, useVehicleCatalog } from './vehicles.queries';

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

const COLOURS = ['White', 'Silver', 'Grey', 'Black', 'Red', 'Blue', 'Brown', 'Beige', 'Green', 'Orange', 'Yellow'];
const PLATE_PATTERN = /^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{4}$|^\d{2}BH\d{4}[A-Z]{1,2}$/;
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: CURRENT_YEAR + 1 - 1990 + 1 }, (_, index) => CURRENT_YEAR + 1 - index);

export const BODY_TYPE_LABELS = Object.fromEntries(BODY_TYPES.map((item) => [item.value, item.label])) as Record<
  BodyType,
  string
>;
export const FUEL_TYPE_LABELS = Object.fromEntries(FUEL_TYPES.map((item) => [item.value, item.label])) as Record<
  FuelType,
  string
>;

type VehicleFormProps = {
  vehicle?: Vehicle;
  onSaved: (vehicle: Vehicle) => void;
  onCancel?: () => void;
  submitLabel?: string;
};

type FormState = {
  make: string;
  model: string;
  year: string;
  color: string;
  plateNumber: string;
  bodyType: BodyType;
  fuelType: FuelType;
  seatCapacity: string;
  hasAc: boolean;
};

function initialState(vehicle?: Vehicle): FormState {
  return {
    make: vehicle?.make ?? '',
    model: vehicle?.model ?? '',
    year: String(vehicle?.year ?? CURRENT_YEAR),
    color: vehicle?.color ?? '',
    plateNumber: vehicle?.plateNumber ?? '',
    bodyType: vehicle?.bodyType ?? 'hatchback',
    fuelType: vehicle?.fuelType ?? 'petrol',
    seatCapacity: String(vehicle?.seatCapacity ?? 5),
    hasAc: vehicle?.hasAc ?? true,
  };
}

export function normalizePlate(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase();
}

export function VehicleForm({ vehicle, onSaved, onCancel, submitLabel }: VehicleFormProps) {
  const catalog = useVehicleCatalog();
  const create = useCreateVehicle();
  const update = useUpdateVehicle();
  const [form, setForm] = useState<FormState>(() => initialState(vehicle));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const makes = catalog.data?.makes ?? [];
  const selectedMake = makes.find((make) => make.name === form.make);
  const isOtherMake = form.make === 'Other';
  const pending = create.isPending || update.isPending;

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  }

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};
    if (!form.make) next.make = 'Choose the make.';
    if (!form.model.trim()) next.model = 'Choose the model.';
    if (form.color.trim().length < 2) next.color = 'Enter the colour.';
    if (!PLATE_PATTERN.test(normalizePlate(form.plateNumber))) {
      next.plateNumber = 'Enter a valid registration number, for example KA01AB1234.';
    }
    return next;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    event.stopPropagation();
    setFormError(null);
    const found = validate();
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    const body: VehicleInput = {
      make: form.make,
      model: form.model.trim(),
      year: Number(form.year),
      color: form.color.trim(),
      plateNumber: normalizePlate(form.plateNumber),
      bodyType: form.bodyType,
      fuelType: form.fuelType,
      seatCapacity: Number(form.seatCapacity),
      hasAc: form.hasAc,
    };

    try {
      const saved = vehicle
        ? await update.mutateAsync({ vehicleId: vehicle.id, body })
        : await create.mutateAsync(body);
      onSaved(saved);
    } catch (saveError) {
      if (saveError instanceof ApiError && saveError.status === 409) {
        setErrors({ plateNumber: saveError.message });
      } else if (saveError instanceof ApiError && saveError.details.length > 0) {
        setErrors(saveError.fieldErrors());
      } else {
        setFormError(errorMessage(saveError));
      }
    }
  }

  return (
    <form className="vehicle-form" onSubmit={onSubmit} noValidate>
      {formError && <Alert tone="error">{formError}</Alert>}
      <div className="form-grid">
        <Field label="Make" error={errors.make}>
          {(aria) => (
            <select
              className="input"
              {...aria}
              value={form.make}
              onChange={(event) => {
                set('make', event.target.value);
                set('model', '');
              }}
              disabled={catalog.isPending}
            >
              <option value="">{catalog.isPending ? 'Loading…' : 'Choose a make'}</option>
              {makes.map((make) => (
                <option key={make.name} value={make.name}>
                  {make.name}
                </option>
              ))}
            </select>
          )}
        </Field>

        {isOtherMake ? (
          <TextField
            label="Model"
            value={form.model}
            onChange={(event) => set('model', event.target.value)}
            error={errors.model}
            maxLength={40}
            placeholder="Make and model"
          />
        ) : (
          <Field label="Model" error={errors.model}>
            {(aria) => (
              <select
                className="input"
                {...aria}
                value={form.model}
                onChange={(event) => set('model', event.target.value)}
                disabled={!selectedMake}
              >
                <option value="">{selectedMake ? 'Choose a model' : 'Choose a make first'}</option>
                {selectedMake?.models.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}

        <TextField
          label="Registration number"
          value={form.plateNumber}
          onChange={(event) => set('plateNumber', event.target.value.toUpperCase())}
          error={errors.plateNumber}
          placeholder="KA01AB1234"
          autoCapitalize="characters"
          maxLength={14}
        />

        <Field label="Colour" error={errors.color}>
          {(aria) => (
            <>
              <input
                className="input"
                {...aria}
                list="vehicle-colours"
                value={form.color}
                onChange={(event) => set('color', event.target.value)}
                maxLength={30}
                placeholder="White"
              />
              <datalist id="vehicle-colours">
                {COLOURS.map((colour) => (
                  <option key={colour} value={colour} />
                ))}
              </datalist>
            </>
          )}
        </Field>

        <Field label="Year">
          {(aria) => (
            <select className="input" {...aria} value={form.year} onChange={(event) => set('year', event.target.value)}>
              {YEARS.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field label="Seats (including driver)" error={errors.seatCapacity}>
          {(aria) => (
            <select
              className="input"
              {...aria}
              value={form.seatCapacity}
              onChange={(event) => set('seatCapacity', event.target.value)}
            >
              {[2, 3, 4, 5, 6, 7, 8, 9].map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field label="Body type">
          {(aria) => (
            <select
              className="input"
              {...aria}
              value={form.bodyType}
              onChange={(event) => set('bodyType', event.target.value as BodyType)}
            >
              {BODY_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field label="Fuel">
          {(aria) => (
            <select
              className="input"
              {...aria}
              value={form.fuelType}
              onChange={(event) => set('fuelType', event.target.value as FuelType)}
            >
              {FUEL_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>

      <label className="toggle">
        <input type="checkbox" checked={form.hasAc} onChange={(event) => set('hasAc', event.target.checked)} />
        <span className="toggle__track" />
        <span>Air conditioning</span>
      </label>

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={pending}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn--primary" disabled={pending}>
          {pending ? 'Saving…' : (submitLabel ?? (vehicle ? 'Save changes' : 'Add vehicle'))}
        </button>
      </div>
    </form>
  );
}
