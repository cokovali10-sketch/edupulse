import type { Metadata } from "next";
import { PublicPortfolioView } from "@/components/public-portfolio";

export const metadata: Metadata = {
  title: "Портфолио ученика",
  robots: { index: false, follow: false },
};

export default async function PublicPortfolioPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PublicPortfolioView slug={slug} />;
}
