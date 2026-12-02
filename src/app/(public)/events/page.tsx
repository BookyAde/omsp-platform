import type { Metadata } from "next";
import { createServerSupabaseClient } from "@/lib/supabase";
import PageHero from "@/components/public/PageHero";
import { EventCard, EventLink, LeadEventCard, attendanceLabel } from "@/components/public/event-ui";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";
import { formatDate } from "@/lib/utils";
import type { Event } from "@/types";

export const metadata: Metadata = {
  title: "Events",
  description:
    "Upcoming and past OMSP events: webinars, workshops, and the annual conference.",
};

export const revalidate = 300;

async function getEvents() {
  try {
    const supabase = await createServerSupabaseClient();
    const now = new Date().toISOString().split("T")[0];

    const [upcoming, past] = await Promise.all([
      supabase
        .from("events")
        .select("*")
        .eq("status", "published")
        .eq("visibility", "public")
        .gte("event_date", now)
        .order("event_date", { ascending: true }),

      supabase
        .from("events")
        .select("*")
        .eq("status", "published")
        .eq("visibility", "public")
        .lt("event_date", now)
        .order("event_date", { ascending: false })
        .limit(6),
    ]);

    return {
      upcoming: (upcoming.data as Event[]) ?? [],
      past: (past.data as Event[]) ?? [],
    };
  } catch {
    return { upcoming: [], past: [] };
  }
}

export default async function EventsPage() {
  const { upcoming, past } = await getEvents();
  const [lead, ...rest] = upcoming;

  return (
    <div>
      <PageHero
        eyebrow="What's on"
        title="Events"
        lede="Webinars, workshops, and the annual OMSP virtual conference. All events are free for OMSP members."
      />

      <section className="relative bg-paper py-20 text-ink md:py-28">
        <WaveEdge color="#f3efe6" />

        <div className="section-container">
          <Reveal variant="rise" className="mb-12">
            <span className="section-eyebrow !text-ink-soft">Coming up</span>
            <h2 className="mt-4 font-display text-4xl leading-[1.08] md:text-5xl">
              Upcoming events
            </h2>
          </Reveal>

          {!lead ? (
            <Reveal variant="wipe">
              <div className="border-2 border-dashed border-ink/30 p-12 text-center">
                <p className="text-ink">No upcoming events yet.</p>
                <p className="mt-2 text-sm text-ink-soft">
                  Check back soon, new dates are added as they are confirmed.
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
                      delay={Math.min(index, 3) * 0.08}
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

      {past.length > 0 && (
        <section className="relative bg-ocean-900 py-20 md:py-28">
          <WaveEdge color="#041529" />

          <div className="section-container">
            <Reveal variant="rise" className="mb-10">
              <span className="section-eyebrow">Archive</span>
              <h2 className="mt-4 font-display text-4xl leading-[1.08] text-white md:text-5xl">
                Past events
              </h2>
            </Reveal>

            <ul className="border-t border-ocean-600">
              {past.map((event) => (
                <li key={event.id} className="border-b border-ocean-600">
                  <EventLink
                    event={event}
                    className="group grid grid-cols-12 items-baseline gap-4 px-2 py-6 transition-colors hover:bg-ocean-800 md:px-4"
                  >
                    <time
                      dateTime={event.event_date}
                      className="col-span-12 font-mono text-sm text-sand-300 sm:col-span-3 md:col-span-2"
                    >
                      {formatDate(event.event_date)}
                    </time>

                    <h3 className="col-span-12 font-display text-xl text-white sm:col-span-9 md:col-span-7 md:text-2xl">
                      {event.title}
                    </h3>

                    <span className="col-span-12 font-mono text-xs text-slate-400 md:col-span-3 md:text-right">
                      {event.location ??
                        attendanceLabel[event.attendance_type] ??
                        ""}
                    </span>
                  </EventLink>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
