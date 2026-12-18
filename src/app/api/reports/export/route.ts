import { NextResponse } from "next/server";
import { route, badRequest } from "@/lib/api";
import { buildExportTable, resolveReportScope } from "@/lib/reports";
import { audit } from "@/lib/audit";

function csvEscape(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  // Guard against spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * GET /api/reports/export?type=attendance|students|xp|teachers|groups&format=csv|xlsx&from=&to=&groupId=
 * Teacher scope is automatically limited to their own groups. Every export is written to the audit log.
 * (PDF is produced from the print-optimised /reports page in the browser — see docs.)
 */
export const GET = route({ permission: "reports.export", limit: 30 }, async (req, { user, orgId, ip }) => {
  const url = new URL(req.url);
  const type = (url.searchParams.get("type") || "attendance").toLowerCase();
  const format = (url.searchParams.get("format") || "csv").toLowerCase();
  if (!["csv", "xlsx"].includes(format)) throw badRequest("Формат должен быть csv или xlsx");
  const scope = resolveReportScope(user, orgId, url);
  const table = buildExportTable(scope, type);
  const stamp = new Date().toISOString().slice(0, 10);
  const baseName = `edupulse-${type}-${stamp}`;
  audit({ orgId, actorId: user.id, actorName: user.name, action: "report.export", entityType: "report", entityId: type, meta: { format, rows: table.rows.length, groupIds: scope.groupIds, from: scope.fromIso, to: scope.toIso }, ip });

  if (format === "csv") {
    const lines = [table.columns.map((c) => csvEscape(c.header)).join(";")];
    for (const r of table.rows) lines.push(table.columns.map((c) => csvEscape(r[c.key])).join(";"));
    const body = "\uFEFF" + lines.join("\r\n");
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${baseName}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "EduPulse";
  wb.created = new Date();
  const ws = wb.addWorksheet(table.sheet, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = table.columns.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 18 }));
  for (const r of table.rows) ws.addRow(r);
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF7867FF" } };
  header.alignment = { vertical: "middle", horizontal: "left" };
  header.height = 22;
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: table.columns.length } };
  ws.eachRow((row, idx) => {
    if (idx > 1 && idx % 2 === 0) {
      row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F4FB" } };
    }
  });
  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(buf as ArrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${baseName}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
});
