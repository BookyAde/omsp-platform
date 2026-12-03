"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon, { type IconName } from "./Icon";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

/* ------------------------------ types ------------------------------ */

export type DashboardData = {
  stats: {
    total_forms: number;
    published_forms: number;
    total_submissions: number;
    submissions_this_month: number;
    total_events: number;
    upcoming_events: number;
    unread_contacts: number;
    active_sponsors: number;
  };
  workspace: {
    admin_name: string | null;
    submissions_last_month: number;
    certificates_by_month: { month: string; count: number }[];
    team_active: number;
    team_total: number;
    sponsors: { id: string; name: string }[];
    certificates_total: number;
    certificates_this_month: number;
    status_counts: { pending: number; approved: number; rejected: number };
    upcoming_events: { id: string; title: string; event_date: string; location_type: string }[];
    review_queue: { id: string; form_title: string; submitted_at: string }[];
    open_forms: {
      id: string;
      title: string;
      deadline: string | null;
      max_responses: number | null;
      responses: number;
    }[];
  };
  attention: {
    pending_submissions: number;
    unread_contacts: number;
    closing_forms: { id: string; title: string; deadline: string }[];
  };
  chartData: { date: string; count: number }[];
  activities: { type: string; title: string; subtitle: string; at: string; link: string }[];
  submissionsByForm: { title: string; count: number }[];
  countries: { form: string; data: { country: string; count: number }[] }[];
};

/* ----------------------------- helpers ----------------------------- */

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function shortDate(iso: string) {
  return new Date(iso.length === 10 ? iso + "T00:00:00" : iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

function daysUntil(iso: string) {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: { label: string; href: string };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-white/10 bg-ocean-900/60 p-5 ${className}`}>
      {title && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-white">{title}</h3>
          {action && (
            <Link href={action.href} className="text-xs text-teal-300 hover:text-teal-200">
              {action.label}
            </Link>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-slate-500">{children}</p>;
}

const ACTIVITY_STYLE: Record<string, { icon: IconName; bg: string }> = {
  submission: { icon: "inbox", bg: "bg-sky-500/15 text-sky-300" },
  certificate: { icon: "award", bg: "bg-amber-500/15 text-amber-300" },
  contact: { icon: "mail", bg: "bg-purple-500/15 text-purple-300" },
  broadcast: { icon: "megaphone", bg: "bg-teal-500/15 text-teal-300" },
};

/* ---------------------------- sparkline ---------------------------- */

function Sparkline({ points }: { points: number[] }) {
  const w = 260;
  const h = 64;
  const max = Math.max(...points, 1);
  const step = w / Math.max(points.length - 1, 1);
  const coords = points.map((v, i) => [i * step, h - 6 - (v / max) * (h - 14)] as const);
  const line = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-16 w-full" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="spark" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#spark)" />
      <path d={line} fill="none" stroke="#2dd4bf" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------ donut ------------------------------ */

function StatusDonut({ counts }: { counts: { pending: number; approved: number; rejected: number } }) {
  const total = counts.pending + counts.approved + counts.rejected;
  const parts = [
    { key: "Approved", value: counts.approved, color: "#34d399" },
    { key: "Pending", value: counts.pending, color: "#fbbf24" },
    { key: "Rejected", value: counts.rejected, color: "#f87171" },
  ];
  const r = 42;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative h-36 w-36">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="10" />
          {total > 0 &&
            parts.map((p) => {
              const len = (p.value / total) * c;
              const el = (
                <circle
                  key={p.key}
                  cx="50"
                  cy="50"
                  r={r}
                  fill="none"
                  stroke={p.color}
                  strokeWidth="10"
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-white">{total.toLocaleString()}</span>
          <span className="text-[11px] uppercase tracking-wide text-slate-500">total</span>
        </div>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
              {p.key}
            </span>
            <span className="font-mono text-white">{p.value.toLocaleString()}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ----------------------------- KPI card ---------------------------- */

const TONES = {
  teal: "bg-teal-500/10 text-teal-300",
  sky: "bg-sky-500/10 text-sky-300",
  purple: "bg-purple-500/10 text-purple-300",
  amber: "bg-amber-500/10 text-amber-300",
} as const;

function Kpi({
  label,
  value,
  sub,
  glyph,
  tone,
  href,
}: {
  label: string;
  value: number;
  sub: string;
  glyph: IconName;
  tone: keyof typeof TONES;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-ocean-900/60 p-4 transition hover:border-teal-400/40"
    >
      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${TONES[tone]}`}>
        <Icon name={glyph} className="h-6 w-6" />
      </div>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
        <p className="text-2xl font-bold leading-tight text-white">{value.toLocaleString()}</p>
        <p className="truncate text-xs text-slate-400">{sub}</p>
      </div>
    </Link>
  );
}

/* --------------------------- main component ------------------------ */

export default function DashboardView({ data }: { data: DashboardData }) {
  const { stats, workspace: ws, attention, chartData, activities } = data;
  const [countryIdx, setCountryIdx] = useState(0);
  const [hello, setHello] = useState("Welcome back");

  useEffect(() => setHello(greeting()), []);

  const first = ws.admin_name?.split(" ")[0];
  const delta =
    ws.submissions_last_month > 0
      ? Math.round(((stats.submissions_this_month - ws.submissions_last_month) / ws.submissions_last_month) * 100)
      : null;

  const summaryBits: string[] = [];
  if (attention.pending_submissions > 0)
    summaryBits.push(`${attention.pending_submissions} submission${attention.pending_submissions > 1 ? "s" : ""} to review`);
  if (attention.unread_contacts > 0)
    summaryBits.push(`${attention.unread_contacts} unread message${attention.unread_contacts > 1 ? "s" : ""}`);
  if (ws.upcoming_events.length > 0) {
    const next = ws.upcoming_events[0];
    const d = daysUntil(next.event_date);
    summaryBits.push(`${next.title} ${d <= 0 ? "is today" : d === 1 ? "is tomorrow" : `is in ${d} days`}`);
  }

  const country = data.countries[countryIdx];
  const countryMax = Math.max(...(country?.data.map((c) => c.count) ?? [1]), 1);
  const formMax = Math.max(...data.submissionsByForm.map((f) => f.count), 1);

  const quick: { label: string; href: string; glyph: IconName }[] = [
    { label: "New form", href: "/admin/forms/new", glyph: "file" },
    { label: "Issue certificate", href: "/admin/certificates/new", glyph: "award" },
    { label: "Create event", href: "/admin/events/new", glyph: "calendar" },
    { label: "Send broadcast", href: "/admin/broadcasts/new", glyph: "megaphone" },
    { label: "Add photos", href: "/admin/gallery", glyph: "image" },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-ocean-800/70 via-ocean-900/70 to-ocean-950 p-6">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-teal-300/80">
              {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {hello}
              {first ? `, ${first}` : ""}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">
              {summaryBits.length > 0 ? summaryBits.join(". ") + "." : "Nothing is waiting on you right now."}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {quick.map((q) => (
                <Link
                  key={q.href}
                  href={q.href}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm text-slate-100 transition hover:border-teal-400/50 hover:bg-teal-500/10"
                >
                  <Icon name={q.glyph} className="h-4 w-4 text-teal-300" />
                  {q.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">Submissions this month</p>
                <p className="text-4xl font-bold text-white">{stats.submissions_this_month.toLocaleString()}</p>
              </div>
              {delta !== null && (
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    delta >= 0 ? "bg-emerald-500/10 text-emerald-300" : "bg-red-500/10 text-red-300"
                  }`}
                >
                  {delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}% vs last month
                </span>
              )}
            </div>
            <div className="mt-3">
              <Sparkline points={chartData.map((p) => p.count)} />
            </div>
          </div>
        </div>
      </section>

      {/* Needs attention */}
      {(attention.pending_submissions > 0 || attention.unread_contacts > 0 || attention.closing_forms.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {attention.pending_submissions > 0 && (
            <Link href="/admin/submissions" className="rounded-xl border border-amber-400/25 bg-amber-500/5 px-4 py-3 transition hover:bg-amber-500/10">
              <p className="flex items-center gap-2 text-sm font-medium text-white"><Icon name="inbox" className="h-4 w-4 text-amber-300" />{attention.pending_submissions} awaiting review</p>
              <p className="text-xs text-amber-200/70">Open the review queue</p>
            </Link>
          )}
          {attention.unread_contacts > 0 && (
            <Link href="/admin/contacts" className="rounded-xl border border-sky-400/25 bg-sky-500/5 px-4 py-3 transition hover:bg-sky-500/10">
              <p className="text-sm font-medium text-white">{attention.unread_contacts} unread message{attention.unread_contacts > 1 ? "s" : ""}</p>
              <p className="text-xs text-sky-200/70">Read and reply</p>
            </Link>
          )}
          {attention.closing_forms.map((f) => (
            <Link key={f.id} href={`/admin/forms/${f.id}`} className="rounded-xl border border-red-400/25 bg-red-500/5 px-4 py-3 transition hover:bg-red-500/10">
              <p className="truncate text-sm font-medium text-white">{f.title}</p>
              <p className="text-xs text-red-200/70">Closes in {Math.max(daysUntil(f.deadline), 0)} day{daysUntil(f.deadline) === 1 ? "" : "s"}</p>
            </Link>
          ))}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Forms" value={stats.total_forms} sub={`${stats.published_forms} published`} glyph="file" tone="teal" href="/admin/forms" />
        <Kpi label="Submissions" value={stats.total_submissions} sub={`${ws.status_counts.approved} approved`} glyph="inbox" tone="sky" href="/admin/submissions" />
        <Kpi label="Certificates" value={ws.certificates_total} sub={`${ws.certificates_this_month} issued this month`} glyph="award" tone="amber" href="/admin/certificates" />
        <Kpi label="Upcoming events" value={stats.upcoming_events} sub={`${stats.total_events} in total, ${stats.active_sponsors} sponsors`} glyph="calendar" tone="purple" href="/admin/events" />
      </div>

      {/* Trend + status */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Submissions, last 30 days" className="lg:col-span-2">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="trend" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#2dd4bf" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="date" tickFormatter={shortDate} interval={4} tick={{ fill: "#94a3b8", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: "#94a3b8", fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0b1b2b", borderColor: "#1f3a52", borderRadius: 10 }}
                  labelStyle={{ color: "#cbd5e1" }}
                  labelFormatter={(v) => shortDate(String(v))}
                />
                <Area type="monotone" dataKey="count" name="Submissions" stroke="#2dd4bf" strokeWidth={2} fill="url(#trend)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Review status">
          <StatusDonut counts={ws.status_counts} />
        </Card>
      </div>

      {/* Workspace lists */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Review queue" action={{ label: "View all", href: "/admin/submissions" }}>
          {ws.review_queue.length === 0 ? (
            <Empty>The queue is empty.</Empty>
          ) : (
            <ul className="divide-y divide-white/5">
              {ws.review_queue.map((r) => (
                <li key={r.id}>
                  <Link href="/admin/submissions" className="flex items-center justify-between gap-3 py-2.5 hover:text-teal-200">
                    <span className="truncate text-sm text-slate-200">{r.form_title}</span>
                    <span className="shrink-0 text-xs text-slate-500">waiting {timeAgo(r.submitted_at).replace(" ago", "")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Upcoming events" action={{ label: "Manage", href: "/admin/events" }}>
          {ws.upcoming_events.length === 0 ? (
            <Empty>No events scheduled.</Empty>
          ) : (
            <ul className="space-y-3">
              {ws.upcoming_events.map((e) => {
                const d = new Date(e.event_date);
                return (
                  <li key={e.id} className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-purple-500/10 text-purple-200">
                      <span className="text-[10px] uppercase leading-none">{d.toLocaleDateString("en-GB", { month: "short" })}</span>
                      <span className="text-lg font-bold leading-tight">{d.getDate()}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{e.title}</p>
                      <p className="text-xs capitalize text-slate-500">
                        {e.location_type.replace("_", " ")} · in {Math.max(daysUntil(e.event_date), 0)} days
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Open forms" action={{ label: "All forms", href: "/admin/forms" }}>
          {ws.open_forms.length === 0 ? (
            <Empty>No published forms.</Empty>
          ) : (
            <ul className="space-y-4">
              {ws.open_forms.map((f) => {
                const pct = f.max_responses ? Math.min(100, Math.round((f.responses / f.max_responses) * 100)) : null;
                const left = f.deadline ? daysUntil(f.deadline) : null;
                return (
                  <li key={f.id}>
                    <Link href={`/admin/forms/${f.id}`} className="block">
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-sm text-slate-200">{f.title}</span>
                        <span className="shrink-0 text-xs text-slate-500">
                          {f.responses}
                          {f.max_responses ? ` / ${f.max_responses}` : ""}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full ${pct !== null && pct >= 90 ? "bg-amber-400" : "bg-teal-400"}`}
                          style={{ width: `${pct ?? Math.min(100, (f.responses / formMax) * 100)}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {left === null ? "No deadline" : left < 0 ? "Deadline passed" : left === 0 ? "Closes today" : `Closes in ${left} day${left === 1 ? "" : "s"}`}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* Certificates + people */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Certificates issued, last 6 months" action={{ label: "Open", href: "/admin/certificates" }} className="lg:col-span-2">
          <div className="flex items-end gap-3">
            {ws.certificates_by_month.map((m) => {
              const max = Math.max(...ws.certificates_by_month.map((x) => x.count), 1);
              return (
                <div key={m.month} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-xs text-slate-400">{m.count}</span>
                  <div className="flex h-28 w-full items-end">
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-amber-500/70 to-amber-300/90"
                      style={{ height: Math.max(Math.round((m.count / max) * 112), m.count > 0 ? 6 : 2) }}
                    />
                  </div>
                  <span className="text-xs text-slate-500">{m.month}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card title="People and partners">
          <ul className="space-y-3 text-sm">
            <li>
              <Link href="/admin/team" className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-white/5">
                <span className="flex items-center gap-2.5 text-slate-200"><Icon name="users" className="h-4 w-4 text-teal-300" />Public team</span>
                <span className="font-mono text-white">{ws.team_active}<span className="text-slate-500"> / {ws.team_total}</span></span>
              </Link>
            </li>
            <li>
              <Link href="/admin/sponsors" className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-white/5">
                <span className="flex items-center gap-2.5 text-slate-200"><Icon name="building" className="h-4 w-4 text-teal-300" />Active sponsors</span>
                <span className="font-mono text-white">{stats.active_sponsors}</span>
              </Link>
            </li>
          </ul>
          {ws.sponsors.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-white/5 pt-4">
              {ws.sponsors.map((sp) => (
                <span key={sp.id} className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-slate-300">{sp.name}</span>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Activity + geography */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Recent activity" className="lg:col-span-2">
          {activities.length === 0 ? (
            <Empty>No recent activity.</Empty>
          ) : (
            <ul className="divide-y divide-white/5">
              {activities.map((a, i) => (
                <li key={`${a.type}-${a.at}-${i}`}>
                  <Link href={a.link} className="flex items-center gap-3 py-2.5 hover:bg-white/[0.03]">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${ACTIVITY_STYLE[a.type]?.bg ?? "bg-white/10 text-slate-300"}`}>
                      <Icon name={ACTIVITY_STYLE[a.type]?.icon ?? "clock"} className="h-[18px] w-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-white">{a.title}</span>
                      <span className="block truncate text-xs text-slate-500">{a.subtitle}</span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">{timeAgo(a.at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Where applicants are from">
          {data.countries.length === 0 ? (
            <Empty>Add a country question to a form to see this.</Empty>
          ) : (
            <>
              <select
                value={countryIdx}
                onChange={(e) => setCountryIdx(Number(e.target.value))}
                className="mb-4 w-full rounded-lg border border-white/10 bg-ocean-950 px-3 py-2 text-sm text-white"
              >
                {data.countries.map((c, i) => (
                  <option key={c.form} value={i}>
                    {c.form}
                  </option>
                ))}
              </select>
              <ul className="space-y-2.5">
                {country?.data.slice(0, 6).map((c) => (
                  <li key={c.country} className="flex items-center gap-3 text-sm">
                    <span className="w-24 shrink-0 truncate text-slate-300">{c.country}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <span className="block h-full rounded-full bg-teal-400" style={{ width: `${(c.count / countryMax) * 100}%` }} />
                    </span>
                    <span className="w-7 text-right font-mono text-xs text-slate-400">{c.count}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
