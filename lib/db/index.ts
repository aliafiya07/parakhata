import { SqliteKhataRepository } from './sqlite';
import type { KhataRepository } from './types';

export * from './types';

declare global {
  // eslint-disable-next-line no-var
  var __parakhataRepo: SqliteKhataRepository | undefined;
}

export function getDefaultShopId(): string {
  return process.env.PARAKHATA_SHOP_ID || 'shop_para_demo';
}

/**
 * Returns the active persistence repository.
 * Currently backed by SQLite; swap implementation here when introducing PostgreSQL.
 */
export function getRepository(): KhataRepository {
  if (!globalThis.__parakhataRepo) {
    globalThis.__parakhataRepo = new SqliteKhataRepository();
  }
  return globalThis.__parakhataRepo;
}
