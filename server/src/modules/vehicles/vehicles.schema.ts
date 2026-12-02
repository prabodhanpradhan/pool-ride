import { z } from 'zod';
import { isValidPlateNumber, normalizePlateNumber } from './vehicles.catalog.js';

const bodyType = z.enum(['hatchback', 'sedan', 'suv', 'muv', 'van', 'pickup']);
const fuelType = z.enum(['petrol', 'diesel', 'cng', 'electric', 'hybrid']);
const maxYear = new Date().getFullYear() + 1;

const plateNumber = z
  .string()
  .transform(normalizePlateNumber)
  .refine(isValidPlateNumber, 'Enter a valid registration number, for example KA01AB1234');

export const vehicleInputSchema = z.object({
  make: z.string().trim().min(1).max(40),
  model: z.string().trim().min(1).max(40),
  year: z.number().int().min(1990).max(maxYear),
  color: z.string().trim().min(2).max(30),
  plateNumber,
  bodyType,
  fuelType,
  seatCapacity: z.number().int().min(2).max(9),
  hasAc: z.boolean(),
});

export const vehicleUpdateSchema = z
  .object({
    make: z.string().trim().min(1).max(40).optional(),
    model: z.string().trim().min(1).max(40).optional(),
    year: z.number().int().min(1990).max(maxYear).optional(),
    color: z.string().trim().min(2).max(30).optional(),
    plateNumber: plateNumber.optional(),
    bodyType: bodyType.optional(),
    fuelType: fuelType.optional(),
    seatCapacity: z.number().int().min(2).max(9).optional(),
    hasAc: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to update' });

export const vehicleIdParamsSchema = z.object({
  vehicleId: z.uuid(),
});

export type VehicleInput = z.infer<typeof vehicleInputSchema>;
export type VehicleUpdate = z.infer<typeof vehicleUpdateSchema>;
