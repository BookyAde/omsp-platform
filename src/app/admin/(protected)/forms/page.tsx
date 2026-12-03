import Link from "next/link";
import { createAdminClient, createServerSupabaseClient } from "@/lib/supabase";
import { PageHeader } from "@/components/admin/ui";
import { buttonClass } from "@/components/admin/button-class";
import Icon from "@/components/admin/Icon";
import FormsClient, { type AdminForm } from "./FormsClient";

export const dynamic = "force-dynamic";

async function getForms(): Promise<AdminForm[]> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("forms")
    .select("id, title, slug, description, status, deadline, max_responses, created_at")
    .order("created_at", { ascending: false });

  const admin = createAdminClient();
  const { data: subs } = await admin.from("form_submissions").select("form_id, status");

  const total = new Map<string, number>();
  const pending = new Map<string, number>();
  for (const s of subs ?? []) {
    total.set(s.form_id, (total.get(s.form_id) ?? 0) + 1);
    if (s.status === "pending") pending.set(s.form_id, (pending.get(s.form_id) ?? 0) + 1);
  }

  return (data ?? []).map((f: any) => ({
    ...f,
    responses: total.get(f.id) ?? 0,
    pending: pending.get(f.id) ?? 0,
  }));
}

export default async function FormsPage() {
  const forms = await getForms();
  const published = forms.filter((f) => f.status === "published").length;

  return (
    <div>
      <PageHeader
        title="Forms"
        subtitle={`${forms.length} total, ${published} published`}
        actions={
          <Link href="/admin/forms/new" className={buttonClass("primary")}>
            <Icon name="plus" className="h-4 w-4" /> Create form
          </Link>
        }
      />
      <FormsClient forms={forms} />
    </div>
  );
}
