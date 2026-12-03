import { createServerSupabaseClient } from "@/lib/supabase";
import { PageHeader, BackLink } from "@/components/admin/ui";
import EventForm from "@/components/forms/EventForm";

async function getPublishedForms() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("forms")
    .select("id, title, slug")
    .eq("status", "published")
    .order("title");
  return data ?? [];
}

export default async function NewEventPage() {
  const publishedForms = await getPublishedForms();
  return (
    <div>
      <PageHeader title="Create event" subtitle="Add a new OMSP event to the public calendar." actions={<BackLink href="/admin/events" label="All events" />} />
      <EventForm publishedForms={publishedForms as any} />
    </div>
  );
}
