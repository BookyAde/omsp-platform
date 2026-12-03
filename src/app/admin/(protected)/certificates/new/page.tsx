import { createServerSupabaseClient, createAdminClient } from "@/lib/supabase";
import { PageHeader, BackLink } from "@/components/admin/ui";
import NewCertificateForm from "./NewCertificateForm";

export const dynamic = "force-dynamic";

async function getForms() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.from("forms").select("id, title").order("created_at");
  return data ?? [];
}

export default async function NewCertificatePage() {
  const forms = await getForms();
  return (
    <div>
      <PageHeader title="Issue certificates" subtitle="Generate from approved form submissions or enter one manually." actions={<BackLink href="/admin/certificates" label="All certificates" />} />
      <NewCertificateForm forms={forms} />
    </div>
  );
}