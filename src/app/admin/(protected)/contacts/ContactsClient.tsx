"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAdminKit, StatusBadge } from "@/components/admin/AdminKit";
import Icon from "@/components/admin/Icon";
import { Button, Drawer, EmptyState, TextInput } from "@/components/admin/ui";

export type Contact = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "unread" | "read" | "archived";
  submitted_at: string;
};

const FILTERS = ["all", "unread", "read", "archived"] as const;

function when(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function replyHref(c: Contact) {
  const quoted = c.message
    .split("\n")
    .map((l) => `> ${l}`)
    .join("\n");
  const body = `Hello ${c.name.split(" ")[0]},\n\n\n\nOn ${when(c.submitted_at)} you wrote:\n${quoted}`;
  return `mailto:${c.email}?subject=${encodeURIComponent(`Re: ${c.subject}`)}&body=${encodeURIComponent(body)}`;
}

export default function ContactsClient({ initial }: { initial: Contact[] }) {
  const router = useRouter();
  const { toast, confirm } = useAdminKit();
  const [contacts, setContacts] = useState(initial);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const counts = useMemo(() => {
    const c = { all: contacts.length, unread: 0, read: 0, archived: 0 };
    for (const m of contacts) c[m.status]++;
    return c;
  }, [contacts]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter((c) => {
      if (filter !== "all" && c.status !== filter) return false;
      return !q || `${c.name} ${c.email} ${c.subject} ${c.message}`.toLowerCase().includes(q);
    });
  }, [contacts, filter, query]);

  const open = contacts.find((c) => c.id === openId) ?? null;

  async function setStatus(id: string, status: Contact["status"], silent = false) {
    const prev = contacts;
    setContacts((list) => list.map((c) => (c.id === id ? { ...c, status } : c)));
    const res = await fetch(`/api/contacts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      setContacts(prev);
      toast("Could not update the message.", "error");
      return;
    }
    if (!silent) toast(status === "archived" ? "Archived." : status === "unread" ? "Marked as unread." : "Marked as read.", "success");
    router.refresh();
  }

  function openMessage(c: Contact) {
    setOpenId(c.id);
    if (c.status === "unread") setStatus(c.id, "read", true);
  }

  async function remove(c: Contact) {
    const ok = await confirm({ title: "Delete this message?", message: `From ${c.name}. This cannot be undone.`, confirmLabel: "Delete", tone: "danger" });
    if (!ok) return;
    setBusy(true);
    const res = await fetch(`/api/contacts/${c.id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      toast("Could not delete the message.", "error");
      return;
    }
    setContacts((list) => list.filter((m) => m.id !== c.id));
    setOpenId(null);
    toast("Message deleted.", "success");
    router.refresh();
  }

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search messages" className="pl-9" />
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

      {contacts.length === 0 ? (
        <EmptyState icon="mail" title="No messages yet" message="Messages from the contact form on the public site land here." />
      ) : visible.length === 0 ? (
        <EmptyState icon="search" title="Nothing matches" message="Try a different search or filter." />
      ) : (
        <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-ocean-900/60">
          {visible.map((c) => (
            <li key={c.id}>
              <button onClick={() => openMessage(c)} className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-white/[0.03]">
                <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${c.status === "unread" ? "bg-sky-400" : "bg-transparent"}`} />
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-semibold text-slate-200">
                  {c.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-3">
                    <span className={`truncate text-sm ${c.status === "unread" ? "font-semibold text-white" : "text-slate-200"}`}>{c.name}</span>
                    <span className="shrink-0 text-xs text-slate-500">{new Date(c.submitted_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
                  </span>
                  <span className={`block truncate text-sm ${c.status === "unread" ? "text-slate-200" : "text-slate-400"}`}>{c.subject}</span>
                  <span className="block truncate text-xs text-slate-500">{c.message}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Drawer
        open={!!open}
        onClose={() => setOpenId(null)}
        title={open?.subject ?? ""}
        subtitle={open ? `${open.name} · ${when(open.submitted_at)}` : undefined}
        width="max-w-xl"
        footer={
          open && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="danger" icon="trash" disabled={busy} onClick={() => remove(open)}>
                Delete
              </Button>
              <div className="flex flex-wrap gap-2">
                {open.status === "archived" ? (
                  <Button onClick={() => setStatus(open.id, "read")}>Unarchive</Button>
                ) : (
                  <Button onClick={() => { setStatus(open.id, "archived"); setOpenId(null); }}>Archive</Button>
                )}
                <Button onClick={() => setStatus(open.id, open.status === "unread" ? "read" : "unread")}>
                  {open.status === "unread" ? "Mark read" : "Mark unread"}
                </Button>
                <a
                  href={replyHref(open)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-500 px-4 text-sm font-semibold text-ocean-950 hover:bg-teal-400"
                >
                  <Icon name="reply" className="h-4 w-4" /> Reply
                </a>
              </div>
            </div>
          )
        }
      >
        {open && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-ocean-950/50 p-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-500/15 font-semibold text-teal-300">
                {open.name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">{open.name}</p>
                <a href={`mailto:${open.email}`} className="truncate text-sm text-teal-300 hover:text-teal-200">
                  {open.email}
                </a>
              </div>
              <StatusBadge status={open.status} />
            </div>
            <p className="whitespace-pre-wrap text-sm leading-7 text-slate-200">{open.message}</p>
          </div>
        )}
      </Drawer>
    </div>
  );
}
