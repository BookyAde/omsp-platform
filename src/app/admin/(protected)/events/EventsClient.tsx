"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/admin/AdminKit";
import Icon from "@/components/admin/Icon";
import { EmptyState, TextInput } from "@/components/admin/ui";

export type AdminEvent = {
  id: string;
  title: string;
  event_date: string;
  location: string | null;
  attendance_type: string;
  status: string;
  cover_image_url: string | null;
  is_featured?: boolean | null;
};

const FILTERS = ["all", "upcoming", "past", "draft"] as const;

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function EventsClient({ events }: { events: AdminEvent[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [query, setQuery] = useState("");
  const now = Date.now();

  const counts = useMemo(
    () => ({
      all: events.length,
      upcoming: events.filter((e) => new Date(e.event_date).getTime() >= now && e.status !== "draft").length,
      past: events.filter((e) => new Date(e.event_date).getTime() < now).length,
      draft: events.filter((e) => e.status === "draft").length,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      const t = new Date(e.event_date).getTime();
      if (filter === "upcoming" && !(t >= now && e.status !== "draft")) return false;
      if (filter === "past" && !(t < now)) return false;
      if (filter === "draft" && e.status !== "draft") return false;
      return !q || `${e.title} ${e.location ?? ""}`.toLowerCase().includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, filter, query]);

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events" className="pl-9" />
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs capitalize ${
                filter === f ? "border-teal-400/60 bg-teal-500/15 text-teal-200" : "border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              {f} ({counts[f]})
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon="calendar" title="No events here" message="Try a different filter, or create a new event." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((e) => {
            const d = new Date(e.event_date);
            return (
              <Link
                key={e.id}
                href={`/admin/events/${e.id}`}
                className="group overflow-hidden rounded-2xl border border-white/10 bg-ocean-900/60 transition hover:border-teal-400/40"
              >
                <div className="relative aspect-[16/9] bg-ocean-950">
                  {e.cover_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={e.cover_image_url} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-slate-600">
                      <Icon name="calendar" className="h-10 w-10" />
                    </div>
                  )}
                  <div className="absolute left-3 top-3 flex h-12 w-12 flex-col items-center justify-center rounded-xl bg-ocean-950/90 text-white">
                    <span className="text-[10px] uppercase leading-none text-teal-300">{d.toLocaleDateString("en-GB", { month: "short" })}</span>
                    <span className="text-lg font-bold leading-tight">{d.getDate()}</span>
                  </div>
                  <div className="absolute right-3 top-3">
                    <StatusBadge status={e.status} />
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="line-clamp-1 font-display text-base font-semibold text-white">{e.title}</h3>
                  <p className="mt-1 line-clamp-1 text-sm text-slate-400">{e.location || "Location to be announced"}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>{formatDate(e.event_date)}</span>
                    <span className="capitalize">{e.attendance_type}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
