// SJT's records in Cloudflare D1 (the live site). Same Store interface as the file on your Mac
// (server/store-file.ts), so nothing else in the server changes. Table: migrations/0001_records.sql.

import type { Store } from './types';

// The parts of Cloudflare's D1 binding that SJT uses.
type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes?: number } }>;
};
export type D1Database = { prepare(sql: string): D1Statement };

type Row = { id: string; data: string; version: number };

const encode = (value: unknown) => {
  const text = JSON.stringify(value);
  if (text === undefined) throw new Error('Nothing to save.');
  return text;
};

export function d1Store(db: D1Database): Store {
  const read = (collection: string, id: string) =>
    db.prepare('SELECT id, data, version FROM records WHERE collection = ?1 AND id = ?2').bind(collection, id).first<Row>();
  const rows = async (collection: string) =>
    (await db.prepare('SELECT id, data, version FROM records WHERE collection = ?1').bind(collection).all<Row>()).results;
  const time = () => new Date().toISOString();

  return {
    kind: 'Cloudflare D1',
    async get<T>(collection: string, id: string) {
      const row = await read(collection, id);
      return row ? JSON.parse(row.data) as T : undefined;
    },
    async put<T>(collection: string, id: string, value: T) {
      await db.prepare(`INSERT INTO records (collection, id, data, version, updated_at) VALUES (?1, ?2, ?3, 1, ?4)
        ON CONFLICT (collection, id) DO UPDATE SET data = excluded.data, version = records.version + 1, updated_at = excluded.updated_at`)
        .bind(collection, id, encode(value), time()).run();
    },
    async remove(collection: string, id: string) {
      await db.prepare('DELETE FROM records WHERE collection = ?1 AND id = ?2').bind(collection, id).run();
    },
    async list<T>(collection: string) {
      return (await rows(collection)).map((row) => JSON.parse(row.data) as T);
    },
    async entries<T>(collection: string) {
      return (await rows(collection)).map((row) => [row.id, JSON.parse(row.data) as T] as [string, T]);
    },
    // Saves only if the record is still the version that was read (or still missing); if not,
    // another request got there first, so read again and retry.
    async update<T>(collection: string, id: string, change: (current: T | undefined) => T | undefined) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const row = await read(collection, id);
        const next = change(row ? JSON.parse(row.data) as T : undefined);
        if (next === undefined) return undefined;
        const result = row
          ? await db.prepare('UPDATE records SET data = ?3, version = version + 1, updated_at = ?4 WHERE collection = ?1 AND id = ?2 AND version = ?5')
            .bind(collection, id, encode(next), time(), row.version).run()
          : await db.prepare('INSERT INTO records (collection, id, data, version, updated_at) VALUES (?1, ?2, ?3, 1, ?4) ON CONFLICT (collection, id) DO NOTHING')
            .bind(collection, id, encode(next), time()).run();
        if (result.meta.changes === 1) return next;
        await new Promise((resolve) => setTimeout(resolve, 5 + Math.random() * 20 * (attempt + 1)));
      }
      throw new Error(`Too many saves at once to ${collection}/${id}. Please try again.`);
    },
  };
}
