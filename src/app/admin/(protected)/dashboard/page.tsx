"use client";

import { useEffect, useState } from "react";
import DashboardView, { type DashboardData } from "@/components/admin/DashboardView";

function Skeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-52 rounded-2xl bg-ocean-900/60" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-ocean-900/60" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="h-80 rounded-2xl bg-ocean-900/60 lg:col-span-2" />
        <div className="h-80 rounded-2xl bg-ocean-900/60" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [dashRes, analyticsRes] = await Promise.all([
          fetch("/api/admin/dashboard"),
          fetch("/api/admin/dashboard/analytics"),
        ]);
        if (!dashRes.ok) throw new Error("dashboard failed");
        const dash = await dashRes.json();
        const analytics = await analyticsRes.json().catch(() => ({ forms: [] }));

        const countries = ((analytics.forms ?? []) as { title: string; countries: Record<string, number> }[])
          .map((f) => ({
            form: f.title,
            data: Object.entries(f.countries)
              .filter(([name]) => name !== "Unknown")
              .map(([country, count]) => ({ country, count }))
              .sort((a, b) => b.count - a.count),
          }))
          .filter((f) => f.data.length > 0);

        setData({ ...dash, countries });
      } catch (err) {
        console.error(err);
        setFailed(true);
      }
    }
    load();
  }, []);

  if (failed)
    return (
      <div className="glass-card mx-auto max-w-md p-8 text-center">
        <p className="text-white">The dashboard could not load.</p>
        <p className="mt-1 text-sm text-slate-400">Check your connection and try again.</p>
        <button onClick={() => window.location.reload()} className="btn-primary mt-4 px-4 py-2 text-sm">
          Reload
        </button>
      </div>
    );

  if (!data) return <Skeleton />;
  return <DashboardView data={data} />;
}
