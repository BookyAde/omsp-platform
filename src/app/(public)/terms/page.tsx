import type { Metadata } from "next";
import PolicyPage from "@/components/public/PolicyPage";

export const metadata: Metadata = {
  title: "Terms of Use",
};

// Always read the latest published version from the database.
export const dynamic = "force-dynamic";

export default function TermsPage() {
  return <PolicyPage type="terms" />;
}
