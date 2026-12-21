import { Pool, type PoolClient, type QueryResultRow } from "pg";

const g = globalThis as typeof globalThis & { __eduPgPool?: Pool };

export function hasPostgres(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getPgPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }
  if (!g.__eduPgPool) {
    g.__eduPgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }
  return g.__eduPgPool;
}

export async function pgAll<T extends QueryResultRow = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const res = await getPgPool().query<T>(sql, params);
  return res.rows;
}

export async function pgGet<T extends QueryResultRow = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T | undefined> {
  const res = await getPgPool().query<T>(sql, params);
  return res.rows[0];
}

export async function pgTx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPgPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
