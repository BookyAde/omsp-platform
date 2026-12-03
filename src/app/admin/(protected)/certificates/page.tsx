// src/app/admin/(protected)/certificates/page.tsx
import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase";
import { PageHeader } from "@/components/admin/ui";
import { buttonClass } from "@/components/admin/button-class";
import Icon from "@/components/admin/Icon";
import CertificateList from "./components/CertificateList";

export const dynamic = "force-dynamic";

async function getCertificates() {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("certificates")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Failed to load certificates:", error);
    return [];
  }
  return data || [];
}

export default async function CertificatesPage() {
  const certificates = await getCertificates();

  return (
    <div>
      <PageHeader
        title="Certificates"
        subtitle="Manage issued certificates, generate new ones, and send them to recipients."
        actions={
          <Link href="/admin/certificates/new" className={buttonClass("primary")}>
            <Icon name="plus" className="h-4 w-4" /> New certificate
          </Link>
        }
      />

      <div>
        <CertificateList initialCertificates={certificates} />
      </div>
    </div>
  );
}