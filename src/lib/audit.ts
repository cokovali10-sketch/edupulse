import { run } from "./db";

export interface AuditInput {
  orgId?: number | null;
  actorId?: number | null;
  actorName?: string | null;
  action: string;
  entityType?: string;
  entityId?: string | number | null;
  meta?: Record<string, unknown>;
  ip?: string | null;
}

/** Appends an entry to the immutable audit log. Never throws (audit must not break the main flow). */
export function audit(input: AuditInput) {
  try {
    run(
      `INSERT INTO audit_logs (org_id, actor_id, actor_name, action, entity_type, entity_id, meta, ip)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      input.orgId ?? null,
      input.actorId ?? null,
      input.actorName ?? null,
      input.action,
      input.entityType ?? null,
      input.entityId != null ? String(input.entityId) : null,
      input.meta ? JSON.stringify(input.meta) : null,
      input.ip ?? null,
    );
  } catch (e) {
    console.error("[audit] failed", e);
  }
}
