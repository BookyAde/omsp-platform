"use client";

import { useEffect, useMemo, useState } from "react";
import type { Sponsor, SponsorTier } from "@/types";
import { SPONSOR_TIERS } from "@/lib/constants";
import { useAdminKit } from "@/components/admin/AdminKit";
import Icon from "@/components/admin/Icon";
import { Button, Drawer, EmptyState, Field, IconButton, PageHeader, Select, TextArea, TextInput, Toggle } from "@/components/admin/ui";

const BLANK = {
  name: "",
  website_url: "",
  logo_url: "",
  tier: "partner" as SponsorTier,
  is_active: true,
  description: "",
};

const FILTERS = ["all", "active", "inactive"] as const;

export default function SponsorsPage() {
  const { toast, confirm } = useAdminKit();
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [query, setQuery] = useState("");
  const [drawer, setDrawer] = useState<null | "new" | Sponsor>(null);
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/sponsors", { cache: "no-store" });
      const data = await res.json();
      setSponsors(Array.isArray(data) ? data : []);
    } catch {
      toast("Could not load sponsors.", "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const counts = useMemo(
    () => ({
      all: sponsors.length,
      active: sponsors.filter((s) => s.is_active).length,
      inactive: sponsors.filter((s) => !s.is_active).length,
    }),
    [sponsors]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sponsors.filter((s) => {
      if (filter === "active" && !s.is_active) return false;
      if (filter === "inactive" && s.is_active) return false;
      return !q || `${s.name} ${s.website_url ?? ""} ${s.tier}`.toLowerCase().includes(q);
    });
  }, [sponsors, filter, query]);

  function open(target: "new" | Sponsor) {
    setDrawer(target);
    setForm(
      target === "new"
        ? BLANK
        : {
            name: target.name,
            website_url: target.website_url ?? "",
            logo_url: target.logo_url ?? "",
            tier: target.tier,
            is_active: target.is_active,
            description: target.description ?? "",
          }
    );
  }

  async function save() {
    if (!form.name.trim()) {
      toast("The organisation name is required.", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        website_url: form.website_url || null,
        logo_url: form.logo_url || null,
        description: form.description || null,
      };
      const isNew = drawer === "new";
      const res = await fetch(isNew ? "/api/sponsors" : `/api/sponsors/${(drawer as Sponsor).id}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save. Check the website and logo links start with https://.");
      toast(isNew ? "Sponsor added." : "Changes saved.", "success");
      setDrawer(null);
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not save.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(s: Sponsor) {
    const res = await fetch(`/api/sponsors/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !s.is_active }),
    });
    if (!res.ok) {
      toast("Could not update the sponsor.", "error");
      return;
    }
    toast(s.is_active ? "Hidden from the public site." : "Now shown on the public site.", "success");
    load();
  }

  async function remove(s: Sponsor) {
    const ok = await confirm({
      title: `Delete ${s.name}?`,
      message: "They are removed from the public site. You can also just set them inactive instead.",
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    const res = await fetch(`/api/sponsors/${s.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast("Could not delete the sponsor.", "error");
      return;
    }
    toast("Sponsor deleted.", "success");
    setDrawer(null);
    load();
  }

  return (
    <div>
      <PageHeader
        title="Sponsors & Partners"
        subtitle={`${counts.active} active of ${counts.all}. Click a card to edit.`}
        actions={
          <Button variant="primary" icon="plus" onClick={() => open("new")}>
            Add sponsor
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search sponsors" className="pl-9" />
        </div>
        <div className="flex gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-full border px-3 py-1.5 text-xs capitalize ${
                filter === f ? "border-teal-400/60 bg-teal-500/15 text-teal-200" : "border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              {f} ({counts[f]})
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-ocean-900/60" />
          ))}
        </div>
      ) : sponsors.length === 0 ? (
        <EmptyState
          icon="building"
          title="No sponsors yet"
          message="Add the organisations that support OMSP."
          action={<Button variant="primary" icon="plus" onClick={() => open("new")}>Add sponsor</Button>}
        />
      ) : visible.length === 0 ? (
        <EmptyState icon="search" title="Nothing matches" message="Try a different search or filter." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((s) => (
            <div
              key={s.id}
              className={`flex items-center gap-4 rounded-2xl border bg-ocean-900/60 p-4 transition hover:border-teal-400/40 ${
                s.is_active ? "border-white/10" : "border-white/5 opacity-60"
              }`}
            >
              <button onClick={() => open(s)} className="flex min-w-0 flex-1 items-center gap-4 text-left" aria-label={`Edit ${s.name}`}>
                <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
                  {s.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.logo_url} alt="" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-lg font-bold text-ocean-900">{s.name.charAt(0)}</span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-white">{s.name}</span>
                  <span className="block text-xs capitalize text-teal-300">{s.tier}</span>
                  {s.website_url && <span className="block truncate text-xs text-slate-500">{s.website_url.replace(/^https?:\/\//, "")}</span>}
                </span>
              </button>
              <IconButton
                icon={s.is_active ? "eyeOff" : "eye"}
                label={s.is_active ? "Hide from public site" : "Show on public site"}
                onClick={() => toggleActive(s)}
              />
            </div>
          ))}
        </div>
      )}

      <Drawer
        open={drawer !== null}
        onClose={() => setDrawer(null)}
        title={drawer === "new" ? "Add sponsor" : "Edit sponsor"}
        width="max-w-lg"
        footer={
          <div className="flex items-center justify-between gap-3">
            {drawer && drawer !== "new" ? (
              <Button variant="danger" icon="trash" onClick={() => remove(drawer)}>
                Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button onClick={() => setDrawer(null)}>Cancel</Button>
              <Button variant="primary" loading={saving} onClick={save}>
                {drawer === "new" ? "Add sponsor" : "Save changes"}
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-5">
          <Field label="Organisation name">
            <TextInput value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Tier">
            <Select value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value as SponsorTier })}>
              {SPONSOR_TIERS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Website" hint="Starts with https://">
            <TextInput type="url" placeholder="https://" value={form.website_url} onChange={(e) => setForm({ ...form, website_url: e.target.value })} />
          </Field>
          <Field label="Logo link" hint="A direct link to the logo image. Transparent PNG or SVG looks best.">
            <TextInput type="url" placeholder="https://" value={form.logo_url} onChange={(e) => setForm({ ...form, logo_url: e.target.value })} />
          </Field>
          {form.logo_url && (
            <div className="flex h-20 items-center justify-center rounded-xl bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={form.logo_url} alt="Logo preview" className="max-h-full max-w-full object-contain" />
            </div>
          )}
          <Field label="Description">
            <TextArea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label="Active" hint="Show on the public site" />
        </div>
      </Drawer>
    </div>
  );
}
