import { NextResponse } from "next/server";
import { get } from "@/lib/db";
import { hasPostgres, pgGet } from "@/lib/pg";

export async function GET() {
  try {
    const sqliteRow = get<{ ok: number }>("SELECT 1 AS ok");
    let pgStatus: "ok" | "not_configured" | "error" = "not_configured";
    if (hasPostgres()) {
      try {
        const pgRow = await pgGet<{ ok: number }>("SELECT 1 AS ok");
        pgStatus = pgRow?.ok === 1 ? "ok" : "error";
      } catch {
        pgStatus = "error";
      }
    }
    return NextResponse.json({
      ok: true,
      service: "edupulse",
      sqlite: sqliteRow?.ok === 1 ? "ok" : "degraded",
      postgres: pgStatus,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, service: "edupulse", error: String(err) },
      { status: 500 }
    );
  }
}
