import { asc, eq } from 'drizzle-orm';
import type { Db, DbOrTx } from '../../db/index.js';
import { OTHER_MAKE, VEHICLE_CATALOG, type CatalogEntry } from './vehicles.catalog.js';
import { vehicleMakes, vehicleModels, type VehicleMakeRow } from './vehicles.table.js';

/** Every make with its models. "Other" is listed last. */
export async function loadCatalog(db: DbOrTx): Promise<CatalogEntry[]> {
  const makes = await db.select().from(vehicleMakes).orderBy(asc(vehicleMakes.name));
  const models = await db.select().from(vehicleModels).orderBy(asc(vehicleModels.name));

  const modelsByMake = new Map<string, string[]>();
  for (const model of models) {
    const list = modelsByMake.get(model.makeId) ?? [];
    list.push(model.name);
    modelsByMake.set(model.makeId, list);
  }

  return makes
    .map((make) => ({
      name: make.name,
      allowsAnyModel: make.allowsAnyModel,
      models: modelsByMake.get(make.id) ?? [],
    }))
    .sort((a, b) => Number(a.allowsAnyModel) - Number(b.allowsAnyModel) || a.name.localeCompare(b.name));
}

export async function findMakeById(db: DbOrTx, makeId: string): Promise<VehicleMakeRow | undefined> {
  const [row] = await db.select().from(vehicleMakes).where(eq(vehicleMakes.id, makeId)).limit(1);
  return row;
}

export async function insertMake(db: DbOrTx, values: { name: string; allowsAnyModel: boolean }): Promise<VehicleMakeRow> {
  const [row] = await db.insert(vehicleMakes).values(values).returning();
  if (!row) throw new Error('Insert into vehicle_makes returned no row');
  return row;
}

export async function insertModel(db: DbOrTx, makeId: string, name: string): Promise<{ id: string; name: string }> {
  const [row] = await db.insert(vehicleModels).values({ makeId, name }).returning({
    id: vehicleModels.id,
    name: vehicleModels.name,
  });
  if (!row) throw new Error('Insert into vehicle_models returned no row');
  return row;
}

/**
 * Adds the starting catalog. Existing makes and models are left as they are, so this is safe to run
 * on every deploy: it only fills in entries that are missing.
 */
export async function seedVehicleCatalog(db: Db): Promise<void> {
  await db.transaction(async (tx) => {
    for (const make of VEHICLE_CATALOG) {
      const allowsAnyModel = make.name === OTHER_MAKE;
      await tx
        .insert(vehicleMakes)
        .values({ name: make.name, allowsAnyModel })
        .onConflictDoNothing({ target: vehicleMakes.name });

      const [row] = await tx.select().from(vehicleMakes).where(eq(vehicleMakes.name, make.name)).limit(1);
      if (!row) throw new Error(`Vehicle make ${make.name} is missing after seeding`);

      for (const model of make.models) {
        await tx
          .insert(vehicleModels)
          .values({ makeId: row.id, name: model })
          .onConflictDoNothing({ target: [vehicleModels.makeId, vehicleModels.name] });
      }
    }
  });
}
