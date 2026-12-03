// src/app/admin/(protected)/broadcasts/page.tsx
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { buttonClass } from "@/components/admin/button-class";
import Icon from "@/components/admin/Icon";
import BroadcastHistoryClient from "./BroadcastHistoryClient";
import { createAdminClient, createServerSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

async function getBroadcasts() {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("email_broadcasts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(20);
  return data ?? [];
}

async function getForms() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("forms")
    .select("id, title")
    .order("created_at", { ascending: false });
  return data ?? [];
}

function formatAudience(audience: string, forms: { id: string; title: string }[]) {
  if (audience === "all") return "All registered users";
  if (audience === "promotional") return "Promotional users";
  if (audience === "admins") return "Admins only";
  if (audience.startsWith("form:")) {
    const [, formId, status] = audience.split(":");
    const form = forms.find((f) => f.id === formId);
    const statusLabel =
      status === "approved"
        ? "Approved applicants"
        : status === "rejected"
        ? "Rejected applicants"
        : status === "pending"
        ? "Pending applicants"
        : "All applicants";
    return `${form?.title ?? "Unknown form"} • ${statusLabel}`;
  }
  if (audience.startsWith("selected_users:")) {
    const count = audience.split(":")[1] ?? "0";
    return `${count} selected user${count === "1" ? "" : "s"}`;
  }
  if (audience.startsWith("manual_emails:")) {
    const count = audience.split(":")[1] ?? "0";
    return `${count} manual email${count === "1" ? "" : "s"}`;
  }
  return audience;
}

export default async function BroadcastsListPage() {
  const broadcasts = await getBroadcasts();
  const forms = await getForms();

  const formattedBroadcasts = broadcasts.map((broadcast) => ({
    ...broadcast,
    audience_label: formatAudience(broadcast.audience, forms),
  }));

  return (
    <div>
      <PageHeader
        title="Broadcast emails"
        subtitle="Past broadcasts and delivery results. Start a new one any time."
        actions={
          <Link href="/admin/broadcasts/new" className={buttonClass("primary")}>
            <Icon name="plus" className="h-4 w-4" /> New broadcast
          </Link>
        }
      />

      <div>
        <BroadcastHistoryClient broadcasts={formattedBroadcasts} />
      </div>
    </div>
  );
}