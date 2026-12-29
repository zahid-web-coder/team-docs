import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { SCHEMA, seed } from './schema';

type Row = Record<string, any>;
export interface Sql {
  query<T = Row>(text: string, params?: unknown[]): Promise<{ rows: T[] }>;
}
export interface Database extends Sql {
  transaction<T>(fn: (sql: Sql) => Promise<T>): Promise<T>;
}

/** Hosted Postgres when DATABASE_URL is set. */
async function openPostgres(connectionString: string): Promise<Database> {
  const { Pool } = await import('pg');
  const pool = new Pool({ connectionString, max: 3 });
  return {
    query: (text, params) => pool.query(text, params as any[]) as any,
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({ query: (text, params) => client.query(text, params as any[]) as any });
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

/** Embedded Postgres, so local runs and tests need no database setup. */
export async function openEmbedded(dataDir?: string): Promise<Database> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dataDir) mkdirSync(path.dirname(dataDir), { recursive: true });
  const pg = await PGlite.create(dataDir);
  return {
    query: (text, params) => pg.query(text, params as any[]) as any,
    transaction: (fn) => pg.transaction((tx) => fn({ query: (text, params) => tx.query(text, params as any[]) as any })) as any,
  };
}

export async function prepare(db: Database): Promise<Database> {
  await db.transaction(async (sql) => {
    // Two cold starts can run this at once; the lock makes the second one wait.
    await sql.query('SELECT pg_advisory_xact_lock(4711)');
    for (const statement of SCHEMA) await sql.query(statement);
    await seed(sql);
  });
  return db;
}

const store = globalThis as unknown as { __db?: Promise<Database> };

export function getDb(): Promise<Database> {
  if (!store.__db) {
    const url = process.env.DATABASE_URL;
    if (!url && process.env.VERCEL) throw new Error('DATABASE_URL must be set when deployed.');
    store.__db = (url ? openPostgres(url) : openEmbedded(path.join(process.cwd(), '.data', 'pg'))).then(prepare);
    // Do not cache a failed connection: the next request should try again.
    store.__db.catch(() => { store.__db = undefined; });
  }
  return store.__db;
}
