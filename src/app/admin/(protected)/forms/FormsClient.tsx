"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge, useAdminKit } from "@/components/admin/AdminKit";
import Icon from "@/components/admin/Icon";
import { buttonClass, EmptyState, IconButton, TextInput } from "@/components/admin/ui";

export type AdminForm = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  status: string;
  deadline: string | null;
  max_responses: number | null;
  created_at: string;
  responses: number;
  pending: number;
};

const FILTERS = ["all", "published", "draft", "closed"] as const;

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function FormsClient({ forms }: { forms: AdminForm[] }) {
  const { toast } = useAdminKit();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: forms.length, published: 0, draft: 0, closed: 0 };
    for (const f of forms) c[f.status] = (c[f.status] ?? 0) + 1;
    return c;
  }, [forms]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return forms.filter((f) => {
      if (filter !== "all" && f.status !== filter) return false;
      return !q || `${f.title} ${f.slug} ${f.description ?? ""}`.toLowerCase().includes(q);
    });
  }, [forms, filter, query]);

  async function copyLink(slug: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/f/${slug}`);
      toast("Form link copied.", "success");
    } catch {
      toast("Could not copy the link.", "error");
    }
  }

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search forms" className="pl-9" />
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
              {f} ({counts[f] ?? 0})
            </button>
          ))}
        </div>
      </div>

      {forms.length === 0 ? (
        <EmptyState
          icon="file"
          title="No forms yet"
          message="Create your first form, or let the AI draft one for you."
          action={
            <Link href="/admin/forms/new" className={buttonClass("primary")}>
              <Icon name="plus" className="h-4 w-4" /> Create form
            </Link>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState icon="search" title="Nothing matches" message="Try a different search or filter." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map((f) => {
            const expired = f.deadline ? new Date(f.deadline).getTime() < Date.now() : false;
            const pct = f.max_responses ? Math.min(100, Math.round((f.responses / f.max_responses) * 100)) : null;
            return (
              <div key={f.id} className="rounded-2xl border border-white/10 bg-ocean-900/60 p-5 transition hover:border-teal-400/40">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/admin/forms/${f.id}`} className="min-w-0">
                    <h3 className="truncate font-display text-base font-semibold text-white hover:text-teal-200">{f.title}</h3>
                    {f.description && <p className="mt-0.5 line-clamp-1 text-sm text-slate-400">{f.description}</p>}
                  </Link>
                  <StatusBadge status={expired && f.status === "published" ? "expired" : f.status} />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-ocean-950/50 py-2.5">
                    <p className="text-lg font-bold text-white">{f.responses}</p>
                    <p className="text-[11px] uppercase tracking-wide text-slate-500">Responses</p>
                  </div>
                  <div className="rounded-xl bg-ocean-950/50 py-2.5">
                    <p className={`text-lg font-bold ${f.pending > 0 ? "text-amber-300" : "text-white"}`}>{f.pending}</p>
                    <p className="text-[11px] uppercase tracking-wide text-slate-500">To review</p>
                  </div>
                  <div className="rounded-xl bg-ocean-950/50 py-2.5">
                    <p className={`text-sm font-semibold leading-7 ${expired ? "text-red-300" : "text-white"}`}>
                      {f.deadline ? shortDate(f.deadline) : "No deadline"}
                    </p>
                    <p className="text-[11px] uppercase tracking-wide text-slate-500">Closes</p>
                  </div>
                </div>

                {pct !== null && (
                  <div className="mt-3">
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className={`h-full rounded-full ${pct >= 90 ? "bg-amber-400" : "bg-teal-400"}`} style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {f.responses} of {f.max_responses} places taken
                    </p>
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/5 pt-3">
                  <span className="truncate font-mono text-xs text-slate-500">/f/{f.slug}</span>
                  <div className="flex items-center gap-1">
                    <IconButton icon="link" label="Copy form link" onClick={() => copyLink(f.slug)} />
                    {f.status === "published" && (
                      <a href={`/f/${f.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/5 hover:text-white" aria-label="Open public form" title="Open public form">
                        <Icon name="external" className="h-[18px] w-[18px]" />
                      </a>
                    )}
                    <Link href={`/admin/submissions?form_id=${f.id}`} className={buttonClass("secondary", "sm")}>
                      Submissions
                    </Link>
                    <Link href={`/admin/forms/${f.id}`} className={buttonClass("primary", "sm")}>
                      Edit
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
