import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase";
import { PageHeader } from "@/components/admin/ui";
import { buttonClass } from "@/components/admin/button-class";
import Icon from "@/components/admin/Icon";
import EventsClient, { type AdminEvent } from "./EventsClient";

export const dynamic = "force-dynamic";

async function getEvents(): Promise<AdminEvent[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase
      .from("events")
      .select("id, title, event_date, location, attendance_type, status, cover_image_url, is_featured")
      .order("event_date", { ascending: false });
    return (data as AdminEvent[]) ?? [];
  } catch {
    return [];
  }
}

export default async function AdminEventsPage() {
  const events = await getEvents();

  return (
    <div>
      <PageHeader
        title="Events"
        subtitle={`${events.length} event${events.length === 1 ? "" : "s"}. Click one to manage it.`}
        actions={
          <Link href="/admin/events/new" className={buttonClass("primary", "md")}>
            <Icon name="plus" className="h-4 w-4" /> Create event
          </Link>
        }
      />
      <EventsClient events={events} />
    </div>
  );
}
