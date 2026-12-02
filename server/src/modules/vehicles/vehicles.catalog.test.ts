import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../lib/errors.js';
import {
  VEHICLE_CATALOG,
  isValidPlateNumber,
  normalizePlateNumber,
  resolveMakeAndModel,
  type CatalogEntry,
} from './vehicles.catalog.js';

const catalog: CatalogEntry[] = VEHICLE_CATALOG.map((make) => ({
  name: make.name,
  models: make.models,
  allowsAnyModel: make.name === 'Other',
}));

describe('vehicle catalog', () => {
  it('returns the canonical make and model regardless of case', () => {
    expect(resolveMakeAndModel(catalog, 'maruti suzuki', 'dzire')).toEqual({ make: 'Maruti Suzuki', model: 'Dzire' });
  });

  it('rejects a make that is not in the catalog', () => {
    expect(() => resolveMakeAndModel(catalog, 'Lamborghini', 'Urus')).toThrow(ValidationError);
  });

  it('rejects a model that does not belong to the make', () => {
    expect(() => resolveMakeAndModel(catalog, 'Tata', 'Dzire')).toThrow(ValidationError);
  });

  it('accepts any model for a make that allows it', () => {
    expect(resolveMakeAndModel(catalog, 'Other', '  Custom Build ')).toEqual({ make: 'Other', model: 'Custom Build' });
  });

  it('uses the catalog it is given, so admin additions are honoured', () => {
    const extended: CatalogEntry[] = [{ name: 'Tata', allowsAnyModel: false, models: ['Tiago', 'Nano EV'] }];
    expect(resolveMakeAndModel(extended, 'tata', 'nano ev')).toEqual({ make: 'Tata', model: 'Nano EV' });
  });
});

describe('plate numbers', () => {
  it('normalizes spaces, hyphens and case', () => {
    expect(normalizePlateNumber('ka 01-ab 1234')).toBe('KA01AB1234');
  });

  it('accepts standard and Bharat series numbers, and rejects others', () => {
    expect(isValidPlateNumber('KA01AB1234')).toBe(true);
    expect(isValidPlateNumber('22BH1234AA')).toBe(true);
    expect(isValidPlateNumber('12345')).toBe(false);
  });
});
