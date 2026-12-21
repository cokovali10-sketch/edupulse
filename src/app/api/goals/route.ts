import { z } from "zod";
import { badRequest, notFound, readJson, route, validate } from "@/lib/api";
import { all, get, insert, run } from "@/lib/db";

const createSchema = z.object({
  title: z.string().trim().min(2).max(160),
  targetValue: z.coerce.number().int().min(1).max(100000).default(100),
  unit: z.string().trim().min(1).max(20).default("%"),
  dueDate: z.string().trim().max(40).optional().nullable(),
});

const patchSchema = z.object({
  id: z.coerce.number().int().positive(),
  currentValue: z.coerce.number().int().min(0).max(100000).optional(),
  status: z.enum(["active", "completed"]).optional(),
});

export const GET = route({}, async (_req, { user }) => {
  const items = all<{
    id: number;
    title: string;
    target_value: number;
    current_value: number;
    unit: string;
    due_date: string | null;
    status: string;
    created_at: string;
  }>(
    `SELECT id, title, target_value, current_value, unit, due_date, status, created_at
     FROM personal_goals WHERE user_id = ? ORDER BY status ASC, id DESC`,
    user.id,
  );
  return { items };
});

export const POST = route({}, async (req, { user, orgId }) => {
  if (!orgId) throw badRequest("Не выбран центр");
  const body = validate(createSchema, await readJson(req));
  const id = insert(
    `INSERT INTO personal_goals (org_id, user_id, title, target_value, current_value, unit, due_date)
     VALUES (?, ?, ?, ?, 0, ?, ?)`,
    orgId,
    user.id,
    body.title,
    body.targetValue,
    body.unit,
    body.dueDate ?? null,
  );
  return { id };
});

export const PATCH = route({}, async (req, { user }) => {
  const body = validate(patchSchema, await readJson(req));
  const goal = get<{ id: number; user_id: number; target_value: number; current_value: number; status: string }>(
    "SELECT id, user_id, target_value, current_value, status FROM personal_goals WHERE id = ?",
    body.id,
  );
  if (!goal || goal.user_id !== user.id) throw notFound("Цель не найдена");

  const nextVal = body.currentValue !== undefined ? body.currentValue : goal.current_value;
  const nextStatus = body.status ?? (nextVal >= goal.target_value ? "completed" : "active");
  run("UPDATE personal_goals SET current_value = ?, status = ? WHERE id = ? AND user_id = ?", nextVal, nextStatus, goal.id, user.id);
  return { ok: true, status: nextStatus, currentValue: nextVal };
});

export const DELETE = route({}, async (req, { user }) => {
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) throw badRequest("Некорректный ID цели");
  run("DELETE FROM personal_goals WHERE id = ? AND user_id = ?", id, user.id);
  return { ok: true };
});
