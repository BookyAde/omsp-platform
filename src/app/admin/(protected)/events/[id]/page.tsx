import { notFound } from "next/navigation";
import { PageHeader, BackLink } from "@/components/admin/ui";
import EventForm from "@/components/forms/EventForm";
import { createServerSupabaseClient } from "@/lib/supabase";
import type { Event } from "@/types";

export default async function EditEventPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = await createServerSupabaseClient();

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", params.id)
    .single();

  if (!event) {
    notFound();
  }

  const { data: forms } = await supabase
    .from("forms")
    .select("id, title, slug")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  return (
    <div>
      <PageHeader title="Manage event" subtitle="Edit details, image, QR code, visibility and the registration link." actions={<BackLink href="/admin/events" label="All events" />} />

      <EventForm
        event={event as Event}
        publishedForms={forms ?? []}
      />
    </div>
  );
}