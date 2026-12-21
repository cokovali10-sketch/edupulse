import type { QueryResultRow } from "pg";
import { all as sqliteAll, get as sqliteGet, run as sqliteRun } from "./db";
import { hasPostgres, pgAll, pgGet } from "./pg";

type Param = string | number | bigint | boolean | null | undefined;

function toPgPlaceholders(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

export async function dbAll<T extends QueryResultRow = Record<string, unknown>>(
  sql: string,
  params: Param[] = []
): Promise<T[]> {
  if (hasPostgres()) {
    return pgAll<T>(toPgPlaceholders(sql), params);
  }
  return sqliteAll<T>(sql, ...params);
}

export async function dbGet<T extends QueryResultRow = Record<string, unknown>>(
  sql: string,
  params: Param[] = []
): Promise<T | undefined> {
  if (hasPostgres()) {
    return pgGet<T>(toPgPlaceholders(sql), params);
  }
  return sqliteGet<T>(sql, ...params);
}

export async function dbExec(sql: string, params: Param[] = []): Promise<void> {
  if (hasPostgres()) {
    await pgAll(toPgPlaceholders(sql), params);
    return;
  }
  sqliteRun(sql, ...params);
}
