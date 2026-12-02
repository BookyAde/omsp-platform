// src/app/(public)/events/[slug]/page.tsx

import { notFound } from "next/navigation";
import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase";
import { formatDate } from "@/lib/utils";
import { DateBlock, attendanceLabel } from "@/components/public/event-ui";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";
import type { Event } from "@/types";

interface EventPageProps {
  params: {
    slug: string;
  };
}

function LinkifiedText({ text }: { text: string }) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);

  return (
    <>
      {parts.map((part, index) => {
        if (urlRegex.test(part)) {
          return (
            <a
              key={index}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all text-ink underline decoration-sand-500 decoration-2 underline-offset-4 hover:decoration-4"
            >
              {part}
            </a>
          );
        }

        return <span key={index}>{part}</span>;
      })}
    </>
  );
}

export default async function EventPage({ params }: EventPageProps) {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("events")
    .select(
      `
      *,
      registration_form:forms (
        id,
        title,
        slug,
        status
      )
    `
    )
    .eq("slug", params.slug)
    .eq("status", "published")
    .eq("visibility", "public")
    .single();

  if (error || !data) {
    notFound();
  }

  const event = data as Event;

  const facts: { label: string; value: string }[] = [
    { label: "Date", value: formatDate(event.event_date) },
    event.start_time
      ? {
          label: "Time",
          value: event.end_time
            ? `${event.start_time} to ${event.end_time}`
            : event.start_time,
        }
      : null,
    event.attendance_type
      ? {
          label: "Format",
          value:
            attendanceLabel[event.attendance_type] ?? event.attendance_type,
        }
      : null,
    event.location ? { label: "Where", value: event.location } : null,
    event.capacity
      ? { label: "Capacity", value: `${event.capacity} places` }
      : null,
  ].filter((f): f is { label: string; value: string } => f !== null);

  return (
    <div>
      <section className="relative bg-ocean-900 pb-16 pt-36 md:pb-24 md:pt-44">
        <div className="section-container">
          <Reveal variant="rise" className="max-w-4xl">
            <Link
              href="/events"
              className="inline-block border-b-2 border-sand-300/50 pb-0.5 font-mono text-xs uppercase tracking-[0.18em] text-sand-300 transition-colors hover:border-sand-300"
            >
              &larr; All events
            </Link>

            <div className="mt-8 flex items-center gap-5">
              <DateBlock value={event.event_date} tone="sand" />

              <p className="font-mono text-xs uppercase tracking-[0.2em] text-slate-300">
                {attendanceLabel[event.attendance_type] ??
                  event.attendance_type ??
                  "Event"}
              </p>
            </div>

            <h1 className="mt-6 font-display text-4xl leading-[1.08] text-white md:text-6xl">
              {event.title}
            </h1>
          </Reveal>
        </div>
      </section>

      <section className="relative bg-paper py-16 text-ink md:py-24">
        <WaveEdge color="#f3efe6" />

        <div className="section-container grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="order-2 lg:order-1 lg:col-span-7 xl:col-span-8">
            {event.cover_image_url && (
              <Reveal variant="rise" className="mb-12">
                <div className="border-2 border-ink bg-paper-dark shadow-[8px_8px_0_0_#0b2540]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={event.cover_image_url}
                    alt={event.title}
                    className="max-h-[520px] w-full object-contain"
                  />
                </div>
              </Reveal>
            )}

            {event.description ? (
              <Reveal variant="rise">
                <span className="section-eyebrow !text-ink-soft">The details</span>

                <h2 className="mt-4 font-display text-3xl leading-tight md:text-4xl">
                  About this event
                </h2>

                <div className="mt-6 whitespace-pre-line text-lg leading-9 text-ink/85">
                  <LinkifiedText text={event.description} />
                </div>
              </Reveal>
            ) : (
              <p className="text-ink-soft">
                More details about this event will be added soon.
              </p>
            )}
          </div>

          <aside className="order-1 space-y-8 self-start lg:order-2 lg:col-span-5 lg:sticky lg:top-28 xl:col-span-4">
            <Reveal variant="from-right">
              <dl className="border-2 border-ink bg-ink p-7 text-paper shadow-[6px_6px_0_0_#e8c48a]">
                {facts.map((fact) => (
                  <div
                    key={fact.label}
                    className="border-b border-paper/15 py-4 first:pt-0 last:border-b-0 last:pb-0"
                  >
                    <dt className="font-mono text-[11px] uppercase tracking-[0.2em] text-sand-300">
                      {fact.label}
                    </dt>

                    <dd className="mt-1.5 font-display text-xl leading-snug">
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </Reveal>

            {event.registration_form?.slug && (
              <Reveal variant="from-right" delay={0.12}>
                <div className="border-2 border-ink bg-sand-300 p-7">
                  <h3 className="font-display text-2xl leading-tight text-ink">
                    Reserve your place
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-ink/80">
                    Complete the registration form and we will confirm your
                    place by email.
                  </p>

                  <Link
                    href={`/f/${event.registration_form.slug}`}
                    className="btn-ink mt-6 w-full"
                  >
                    Register for this event
                  </Link>
                </div>
              </Reveal>
            )}
          </aside>
        </div>
      </section>
    </div>
  );
}
