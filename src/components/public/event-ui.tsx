import Link from "next/link";
import type { ReactNode } from "react";
import { formatDate } from "@/lib/utils";
import type { Event } from "@/types";

export const attendanceLabel: Record<string, string> = {
  virtual: "Virtual",
  physical: "In person",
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

export function dateParts(value: string) {
  const [, month, day] = value.split("T")[0].split("-");

  return {
    day: String(Number(day)),
    month: MONTHS[Number(month) - 1] ?? "",
  };
}

// A hard offset shadow gives each card a printed, lifted-off-the-page feel.
export const CARD_CLASS =
  "group block border-2 border-ink bg-white shadow-[6px_6px_0_0_#0b2540] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[9px_9px_0_0_#0b2540]";

export function DateBlock({
  value,
  tone = "ink",
}: {
  value: string;
  tone?: "ink" | "sand";
}) {
  const { day, month } = dateParts(value);

  return (
    <div
      className={`flex h-20 w-20 flex-shrink-0 flex-col items-center justify-center ${
        tone === "ink" ? "bg-ink text-paper" : "bg-sand-300 text-ink"
      }`}
    >
      <span className="font-display text-3xl leading-none">{day}</span>
      <span
        className={`mt-1 font-mono text-[11px] uppercase tracking-[0.18em] ${
          tone === "ink" ? "text-sand-300" : "text-ink/70"
        }`}
      >
        {month}
      </span>
    </div>
  );
}

/** Links to the event page when it has a slug, otherwise a plain block. */
export function EventLink({
  event,
  className,
  children,
}: {
  event: Event;
  className?: string;
  children: ReactNode;
}) {
  if (event.slug) {
    return (
      <Link href={`/events/${event.slug}`} className={className}>
        {children}
      </Link>
    );
  }

  return <div className={className}>{children}</div>;
}

export function LeadEventCard({ event }: { event: Event }) {
  return (
    <EventLink event={event} className={`${CARD_CLASS} md:grid md:grid-cols-12`}>
      {event.cover_image_url && (
        <div className="bg-paper-dark md:col-span-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={event.cover_image_url}
            alt={event.title}
            className="h-56 w-full object-contain md:h-full md:min-h-[18rem]"
          />
        </div>
      )}

      <div
        className={`p-7 md:p-10 ${
          event.cover_image_url ? "md:col-span-7" : "md:col-span-12"
        }`}
      >
        <div className="flex items-center gap-4">
          <DateBlock value={event.event_date} />

          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-soft">
              {attendanceLabel[event.attendance_type] ??
                event.attendance_type ??
                "Event"}
            </p>

            <time
              dateTime={event.event_date}
              className="mt-1 block text-sm font-semibold text-ink"
            >
              {formatDate(event.event_date)}
            </time>
          </div>
        </div>

        <h3 className="mt-6 font-display text-3xl leading-tight text-ink md:text-4xl">
          {event.title}
        </h3>

        {event.description && (
          <p className="mt-4 line-clamp-3 text-base leading-7 text-ink/80">
            {event.description}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          {event.location && (
            <p className="font-mono text-xs text-ink-soft">{event.location}</p>
          )}

          {event.slug && (
            <span className="text-sm font-semibold text-ink underline decoration-sand-500 decoration-2 underline-offset-4 group-hover:decoration-4">
              View event
            </span>
          )}
        </div>
      </div>
    </EventLink>
  );
}

export function EventCard({ event }: { event: Event }) {
  return (
    <EventLink event={event} className={`${CARD_CLASS} h-full p-6`}>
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
          <p className="font-mono text-xs text-ink-soft">{event.location}</p>
        )}

        {event.slug && (
          <span className="text-sm font-semibold text-ink underline decoration-sand-500 decoration-2 underline-offset-4">
            View event
          </span>
        )}
      </div>
    </EventLink>
  );
}
