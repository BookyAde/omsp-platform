import type { Metadata } from "next";
import PolicyPage from "@/components/public/PolicyPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
};

// Always read the latest published version from the database.
export const dynamic = "force-dynamic";

export default function PrivacyPage() {
  return <PolicyPage type="privacy" />;
}
