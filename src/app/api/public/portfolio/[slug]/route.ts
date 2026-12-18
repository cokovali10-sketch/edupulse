import { route, notFound, jsonError } from "@/lib/api";
import { getPublicPortfolio } from "@/lib/portfolio";

/**
 * Public portfolio endpoint. No authentication: only explicitly approved (is_public = 1)
 * portfolios with PUBLISHED + visible projects are exposed; the student's surname is shortened
 * to an initial and no contact/personal data is ever returned.
 */
export const GET = route<{ slug: string }>({ isPublic: true, limit: 60 }, async (_req, { params }) => {
  const slug = String(params.slug || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return jsonError("Портфолио не найдено", 404);
  const data = getPublicPortfolio(slug);
  if (!data) throw notFound("Портфолио не найдено или ещё не опубликовано");
  return data;
});
