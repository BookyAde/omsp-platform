// src/app/admin/(protected)/broadcasts/new/page.tsx
import NewBroadcastWrapper from "./NewBroadcastWrapper";
import { createServerSupabaseClient, createAdminClient } from "@/lib/supabase";
import { PageHeader, BackLink } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

async function getForms() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("forms")
    .select("id, title")
    .order("created_at", { ascending: false });
  return data ?? [];
}

async function getUsers() {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, email_promotions")
    .not("email", "is", null)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export default async function NewBroadcastPage() {
  const forms = await getForms();
  const users = await getUsers();

  return (
    <div>
      <PageHeader title="New broadcast" subtitle="Compose and send an email to your selected audience." actions={<BackLink href="/admin/broadcasts" label="All broadcasts" />} />

      <NewBroadcastWrapper forms={forms} users={users} />
    </div>
  );
}