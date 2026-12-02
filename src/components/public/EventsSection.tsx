import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";
import { createServerSupabaseClient } from "@/lib/supabase";
import { formatDate } from "@/lib/utils";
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

const attendanceLabel: Record<string, string> = {
  virtual: "Virtual",
  physical: "Physical",
  hybrid: "Hybrid",
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function dateParts(value: string) {
  const [, month, day] = value.split("T")[0].split("-");

  return {
    day: String(Number(day)),
    month: MONTHS[Number(month) - 1] ?? "",
  };
}

// A hard offset shadow gives each card a printed, lifted-off-the-page feel.
const CARD =
  "group block border-2 border-ink bg-white shadow-[6px_6px_0_0_#0b2540] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[9px_9px_0_0_#0b2540]";

function DateBlock({ value }: { value: string }) {
  const { day, month } = dateParts(value);

  return (
    <div className="flex h-20 w-20 flex-shrink-0 flex-col items-center justify-center bg-ink text-paper">
      <span className="font-display text-3xl leading-none">{day}</span>
      <span className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-sand-300">
        {month}
      </span>
    </div>
  );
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
              <Link href={`/events/${lead.slug}`} className={`${CARD} md:grid md:grid-cols-12`}>
                {lead.cover_image_url && (
                  <div className="bg-paper-dark md:col-span-5">
                    <img
                      src={lead.cover_image_url}
                      alt={lead.title}
                      className="h-56 w-full object-contain md:h-full md:min-h-[18rem]"
                    />
                  </div>
                )}

                <div
                  className={`p-7 md:p-10 ${
                    lead.cover_image_url ? "md:col-span-7" : "md:col-span-12"
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <DateBlock value={lead.event_date} />

                    <div>
                      <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-soft">
                        {attendanceLabel[lead.attendance_type] ??
                          lead.attendance_type ??
                          "Event"}
                      </p>

                      <time className="mt-1 block text-sm font-semibold text-ink">
                        {formatDate(lead.event_date)}
                      </time>
                    </div>
                  </div>

                  <h3 className="mt-6 font-display text-3xl leading-tight text-ink md:text-4xl">
                    {lead.title}
                  </h3>

                  {lead.description && (
                    <p className="mt-4 line-clamp-3 text-base leading-7 text-ink/80">
                      {lead.description}
                    </p>
                  )}

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    {lead.location && (
                      <p className="font-mono text-xs text-ink-soft">
                        {lead.location}
                      </p>
                    )}

                    <span className="text-sm font-semibold text-ink underline decoration-sand-500 decoration-2 underline-offset-4 group-hover:decoration-4">
                      View event
                    </span>
                  </div>
                </div>
              </Link>
            </Reveal>

            {rest.length > 0 && (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                {rest.map((event, index) => (
                  <Reveal
                    key={event.id}
                    variant={index % 2 === 0 ? "from-left" : "from-right"}
                    delay={0.1}
                  >
                    <Link
                      href={`/events/${event.slug}`}
                      className={`${CARD} h-full p-6`}
                    >
                      <div className="flex items-start gap-5">
                        <DateBlock value={event.event_date} />

                        <div className="min-w-0">
                          <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-soft">
                            {attendanceLabel[event.attendance_type] ??
                              event.attendance_type ??
                              "Event"}
                          </p>

                          <h3 className="mt-2 font-display text-2xl leading-snug text-ink">
                            {event.title}
                          </h3>
                        </div>
                      </div>

                      {event.description && (
                        <p className="mt-4 line-clamp-2 text-sm leading-7 text-ink/80">
                          {event.description}
                        </p>
                      )}

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                        {event.location && (
                          <p className="font-mono text-xs text-ink-soft">
                            {event.location}
                          </p>
                        )}

                        <span className="text-sm font-semibold text-ink underline decoration-sand-500 decoration-2 underline-offset-4">
                          View event
                        </span>
                      </div>
                    </Link>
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
