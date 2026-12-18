import { route } from "@/lib/api";
import { buildOverview, resolveReportScope } from "@/lib/reports";

/** GET /api/reports/overview?from=&to=&groupId= — scoped analytics for admins and teachers. */
export const GET = route({ permission: "reports.view" }, async (req, { user, orgId }) => {
  const scope = resolveReportScope(user, orgId, new URL(req.url));
  return buildOverview(scope);
});
