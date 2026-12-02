import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";
import { createServerSupabaseClient } from "@/lib/supabase";
import { EventCard, LeadEventCard } from "@/components/public/event-ui";
import type { Event } from "@/types";

async function getUpcomingEvents(): Promise<Event[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const now = new Date().toISOString().split("T")[0];

    const { data } = await supabase
      .from("events")
      .select("*")
      .eq("status", "published")
      .eq("visibility", "public")
      .gte("event_date", now)
      .not("slug", "is", null)
      .order("event_date", { ascending: true })
      .limit(3);

    return (data as Event[]) ?? [];
  } catch {
    return [];
  }
}

export default async function EventsSection() {
  const events = await getUpcomingEvents();
  const [lead, ...rest] = events;

  return (
    <section className="relative bg-paper py-24 text-ink md:py-32">
      <WaveEdge color="#f3efe6" />

      <div className="section-container">
        <Reveal
          variant="rise"
          className="mb-12 flex flex-col justify-between gap-6 sm:flex-row sm:items-end"
        >
          <div>
            <span className="section-eyebrow !text-ink-soft">Upcoming</span>

            <h2 className="mt-4 font-display text-4xl leading-[1.08] text-ink md:text-6xl">
              Upcoming events
            </h2>
          </div>

          <Link
            href="/events"
            className="self-start border-b-2 border-ink pb-1 text-sm font-semibold text-ink transition-colors hover:border-sand-500 hover:text-sand-500 sm:self-auto"
          >
            View all events
          </Link>
        </Reveal>

        {!lead ? (
          <Reveal variant="wipe">
            <div className="border-2 border-dashed border-ink/30 p-10 text-center">
              <p className="text-ink-soft">
                No upcoming events have been scheduled yet.
              </p>
            </div>
          </Reveal>
        ) : (
          <div className="space-y-8">
            <Reveal variant="from-left">
              <LeadEventCard event={lead} />
            </Reveal>

            {rest.length > 0 && (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                {rest.map((event, index) => (
                  <Reveal
                    key={event.id}
                    variant={index % 2 === 0 ? "from-left" : "from-right"}
                    delay={0.1}
                  >
                    <EventCard event={event} />
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
