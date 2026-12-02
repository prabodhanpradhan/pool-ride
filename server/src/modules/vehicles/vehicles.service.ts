import type { Db } from '../../db/index.js';
import { isUniqueViolation } from '../../lib/db-errors.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { resolveMakeAndModel } from './vehicles.catalog.js';
import { loadCatalog } from './vehicles.catalog.repository.js';
import {
  countUpcomingOpenRides,
  deleteVehicle,
  findVehicleForOwner,
  insertVehicle,
  listVehiclesForOwner,
  updateVehicle,
} from './vehicles.repository.js';
import type { VehicleInput, VehicleUpdate } from './vehicles.schema.js';
import type { VehicleRow } from './vehicles.table.js';

export type Vehicle = {
  id: string;
  make: string;
  model: string;
  year: number;
  color: string;
  plateNumber: string;
  bodyType: VehicleRow['bodyType'];
  fuelType: VehicleRow['fuelType'];
  seatCapacity: number;
  hasAc: boolean;
  createdAt: string;
  updatedAt: string;
};

export function toVehicle(row: VehicleRow): Vehicle {
  return {
    id: row.id,
    make: row.make,
    model: row.model,
    year: row.year,
    color: row.color,
    plateNumber: row.plateNumber,
    bodyType: row.bodyType,
    fuelType: row.fuelType,
    seatCapacity: row.seatCapacity,
    hasAc: row.hasAc,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const DUPLICATE_PLATE = 'A vehicle with this registration number already exists';

export class VehiclesService {
  constructor(private readonly db: Db) {}

  async catalog() {
    const catalog = await loadCatalog(this.db);
    return {
      makes: catalog.map((make) => ({ name: make.name, models: [...make.models] })),
    };
  }

  async list(ownerId: string): Promise<Vehicle[]> {
    const rows = await listVehiclesForOwner(this.db, ownerId);
    return rows.map(toVehicle);
  }

  async get(ownerId: string, vehicleId: string): Promise<Vehicle> {
    return toVehicle(await this.requireOwned(ownerId, vehicleId));
  }

  async create(ownerId: string, input: VehicleInput): Promise<Vehicle> {
    const { make, model } = resolveMakeAndModel(await loadCatalog(this.db), input.make, input.model);
    try {
      const row = await insertVehicle(this.db, {
        ownerId,
        make,
        model,
        year: input.year,
        color: input.color,
        plateNumber: input.plateNumber,
        bodyType: input.bodyType,
        fuelType: input.fuelType,
        seatCapacity: input.seatCapacity,
        hasAc: input.hasAc,
      });
      return toVehicle(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictError(DUPLICATE_PLATE);
      throw error;
    }
  }

  async update(ownerId: string, vehicleId: string, input: VehicleUpdate): Promise<Vehicle> {
    const existing = await this.requireOwned(ownerId, vehicleId);

    // Make and model are validated as a pair, using the stored value for whichever one is not being changed
    const changesModel = input.make !== undefined || input.model !== undefined;
    const modelFields = changesModel
      ? resolveMakeAndModel(await loadCatalog(this.db), input.make ?? existing.make, input.model ?? existing.model)
      : undefined;

    try {
      const row = await updateVehicle(this.db, vehicleId, {
        ...input,
        ...(modelFields ?? {}),
      });
      if (!row) throw new NotFoundError('Vehicle not found');
      return toVehicle(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictError(DUPLICATE_PLATE);
      throw error;
    }
  }

  async remove(ownerId: string, vehicleId: string): Promise<void> {
    await this.requireOwned(ownerId, vehicleId);

    if ((await countUpcomingOpenRides(this.db, vehicleId, new Date())) > 0) {
      throw new ConflictError('This vehicle is used by an open ride. Cancel the ride first.');
    }
    await deleteVehicle(this.db, vehicleId);
  }

  private async requireOwned(ownerId: string, vehicleId: string): Promise<VehicleRow> {
    const row = await findVehicleForOwner(this.db, ownerId, vehicleId);
    if (!row) throw new NotFoundError('Vehicle not found');
    return row;
  }
}
