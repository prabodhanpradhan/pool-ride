import { asc, desc, eq, ilike, or, type SQL } from 'drizzle-orm';
import type { DbOrTx } from '../../db/index.js';
import { users, type UserRow } from '../users/users.table.js';
import { vehicleMakes, vehicleModels } from '../vehicles/vehicles.table.js';
import { adminActions, type AdminActionRow } from './admin.table.js';

/** Escapes LIKE wildcards so a search for "100%" matches that text and nothing else. */
function containsPattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export type CatalogMakeRecord = {
  id: string;
  name: string;
  allowsAnyModel: boolean;
  models: string[];
};

/** Makes with their model names, "Other" last. Includes ids so an admin can add a model. */
export async function listCatalogMakes(db: DbOrTx): Promise<CatalogMakeRecord[]> {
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
      id: make.id,
      name: make.name,
      allowsAnyModel: make.allowsAnyModel,
      models: modelsByMake.get(make.id) ?? [],
    }))
    .sort((a, b) => Number(a.allowsAnyModel) - Number(b.allowsAnyModel) || a.name.localeCompare(b.name));
}

export async function searchUsers(db: DbOrTx, options: { q?: string; limit: number }): Promise<UserRow[]> {
  let where: SQL | undefined;
  if (options.q) {
    const pattern = containsPattern(options.q);
    where = or(ilike(users.email, pattern), ilike(users.fullName, pattern), ilike(users.phone, pattern));
  }
  return db.select().from(users).where(where).orderBy(desc(users.createdAt)).limit(options.limit);
}

export type AuditEntry = {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  adminEmail: string;
  createdAt: Date;
};

export async function insertAdminAction(
  db: DbOrTx,
  values: Pick<AdminActionRow, 'adminId' | 'action' | 'targetType' | 'targetId' | 'reason'>,
): Promise<void> {
  await db.insert(adminActions).values(values);
}

export async function listAuditEntries(db: DbOrTx, limit: number): Promise<AuditEntry[]> {
  return db
    .select({
      id: adminActions.id,
      action: adminActions.action,
      targetType: adminActions.targetType,
      targetId: adminActions.targetId,
      reason: adminActions.reason,
      adminEmail: users.email,
      createdAt: adminActions.createdAt,
    })
    .from(adminActions)
    .innerJoin(users, eq(users.id, adminActions.adminId))
    .orderBy(desc(adminActions.createdAt))
    .limit(limit);
}
