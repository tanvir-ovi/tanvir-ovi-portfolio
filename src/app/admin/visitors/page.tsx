import type { Metadata } from "next";
import { InsightsApp } from "@/components/insights/InsightsApp";

export const metadata: Metadata = {
  title: "Visitors",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  alternates: { canonical: null },
};

export default function VisitorsPage() {
  return <InsightsApp />;
}
