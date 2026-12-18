import { route } from "@/lib/api";
import { aiProviderInfo } from "@/lib/ai/provider";
import { getOrgSettings } from "@/lib/settings";

export const GET = route({ permission: "ai.use" }, async (_req, { orgId }) => {
  const settings = getOrgSettings(orgId);
  const info = aiProviderInfo(orgId);
  return { ...info, enabled: settings.ai.enabled, note: settings.ai.note };
});
