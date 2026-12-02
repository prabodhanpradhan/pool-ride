import { ValidationError } from '../../lib/errors.js';

/**
 * Starting makes and models, common on Indian roads. This is only seed data: once the database has
 * the catalog, admins manage it there (see the admin module). Re-running the seed adds missing entries
 * and never removes or renames existing ones.
 */
export const VEHICLE_CATALOG: ReadonlyArray<{ name: string; models: readonly string[] }> = [
  { name: 'Maruti Suzuki', models: ['Alto K10', 'S-Presso', 'WagonR', 'Swift', 'Dzire', 'Baleno', 'Ertiga', 'Brezza', 'Fronx', 'Grand Vitara', 'Invicto'] },
  { name: 'Hyundai', models: ['i10 Nios', 'i20', 'Aura', 'Exter', 'Venue', 'Verna', 'Creta', 'Alcazar', 'Tucson'] },
  { name: 'Tata', models: ['Tiago', 'Altroz', 'Punch', 'Nexon', 'Harrier', 'Safari'] },
  { name: 'Mahindra', models: ['Bolero', 'Bolero Neo', 'XUV300', 'Thar', 'Scorpio-N', 'XUV700', 'Marazzo'] },
  { name: 'Honda', models: ['Amaze', 'City', 'Elevate'] },
  { name: 'Toyota', models: ['Glanza', 'Urban Cruiser Hyryder', 'Innova Crysta', 'Innova Hycross', 'Fortuner'] },
  { name: 'Kia', models: ['Sonet', 'Seltos', 'Carens', 'Carnival'] },
  { name: 'Renault', models: ['Kwid', 'Triber', 'Kiger'] },
  { name: 'Volkswagen', models: ['Polo', 'Virtus', 'Taigun', 'Tiguan'] },
  { name: 'Skoda', models: ['Slavia', 'Kushaq', 'Kodiaq', 'Octavia'] },
  { name: 'MG', models: ['Comet EV', 'Astor', 'Hector', 'ZS EV', 'Gloster'] },
  { name: 'Nissan', models: ['Magnite'] },
  { name: 'Other', models: [] },
];

export const OTHER_MAKE = 'Other';

/** A make as stored in the database: its models, and whether any model name is accepted. */
export type CatalogEntry = {
  name: string;
  allowsAnyModel: boolean;
  models: readonly string[];
};

export type ResolvedVehicleModel = { make: string; model: string };

/**
 * Checks that the make exists in the catalog and that the model belongs to it.
 * Matching ignores case, and the canonical spelling from the catalog is returned.
 */
export function resolveMakeAndModel(
  catalog: readonly CatalogEntry[],
  make: string,
  model: string,
): ResolvedVehicleModel {
  const entry = catalog.find((item) => item.name.toLowerCase() === make.trim().toLowerCase());
  if (!entry) {
    throw new ValidationError('Choose a make from the catalog', [{ field: 'make', message: 'Unknown make' }]);
  }

  if (entry.allowsAnyModel) {
    return { make: entry.name, model: model.trim() };
  }

  const canonicalModel = entry.models.find((item) => item.toLowerCase() === model.trim().toLowerCase());
  if (!canonicalModel) {
    throw new ValidationError(`Choose a model of ${entry.name} from the catalog`, [
      { field: 'model', message: `Unknown model for ${entry.name}` },
    ]);
  }
  return { make: entry.name, model: canonicalModel };
}

/** Upper case, without spaces or hyphens: "ka 01-ab 1234" becomes "KA01AB1234". */
export function normalizePlateNumber(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}

/** Standard Indian registration (KA01AB1234) or the Bharat series (22BH1234AA). */
export function isValidPlateNumber(plate: string): boolean {
  return /^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{4}$/.test(plate) || /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(plate);
}
