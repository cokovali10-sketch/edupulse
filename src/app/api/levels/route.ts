import { z } from "zod";
import { route, readJson, validate, badRequest } from "@/lib/api";
import { all, get, run, tx } from "@/lib/db";
import { getLevels, saveOrgSettings, computeLevelThresholds, getOrgSettings } from "@/lib/settings";
import { audit } from "@/lib/audit";

export const GET = route({ permission: "dashboard.view" }, async (_req, { orgId }) => {
  return { levels: getLevels(orgId), formula: getOrgSettings(orgId).gamification.levelFormula };
});

const levelsSchema = z.object({
  levels: z
    .array(
      z.object({
        level: z.coerce.number().int().min(1).max(50),
        name: z.string().trim().min(1).max(60),
        xpRequired: z.coerce.number().int().min(0).max(1_000_000),
      }),
    )
    .min(1)
    .max(50)
    .optional(),
  formula: z.object({ base: z.coerce.number().int().min(0).max(100000), step: z.coerce.number().int().min(1).max(100000), growth: z.coerce.number().min(1).max(3) }).optional(),
});

export const PUT = route({ permission: "settings.manage" }, async (req, { user, orgId, ip }) => {
  const body = validate(levelsSchema, await readJson(req));
  if (!body.levels && !body.formula) throw badRequest("Передайте levels или formula");
  const current = getLevels(orgId);
  let next: { level: number; name: string; xpRequired: number }[];
  if (body.levels) {
    const sorted = [...body.levels].sort((a, b) => a.level - b.level);
    if (sorted[0].level !== 1 || sorted[0].xpRequired !== 0) throw badRequest("Уровень 1 должен иметь порог 0 XP");
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].level !== i + 1) throw badRequest("Уровни должны идти подряд, начиная с 1");
      if (i > 0 && sorted[i].xpRequired <= sorted[i - 1].xpRequired) throw badRequest("Порог XP каждого следующего уровня должен быть больше предыдущего");
      if (sorted[i].name.length < 1) throw badRequest("У каждого уровня должно быть название");
    }
    next = sorted;
  } else {
    const f = body.formula!;
    const thresholds = computeLevelThresholds(current.length || 10, f);
    next = (current.length ? current : thresholds.map((_, i) => ({ level: i + 1, name: `Уровень ${i + 1}`, xp_required: 0 }))).map((l, i) => ({
      level: l.level,
      name: l.name,
      xpRequired: thresholds[i] ?? l.xp_required,
    }));
    saveOrgSettings(orgId, { gamification: { levelFormula: f } });
  }
  tx(() => {
    run("DELETE FROM levels WHERE org_id = ?", orgId);
    for (const l of next) {
      run("INSERT INTO levels (org_id, level, name, xp_required) VALUES (?, ?, ?, ?)", orgId, l.level, l.name, l.xpRequired);
    }
  });
  audit({ orgId, actorId: user.id, actorName: user.name, action: "levels.update", entityType: "organization", entityId: orgId, meta: { count: next.length, mode: body.formula ? "formula" : "manual" }, ip });
  return { levels: all<{ level: number; name: string; xp_required: number }>("SELECT level, name, xp_required FROM levels WHERE org_id = ? ORDER BY level", orgId) };
});
