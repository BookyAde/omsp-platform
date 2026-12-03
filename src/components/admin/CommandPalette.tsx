"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon, { type IconName } from "./Icon";

type Hit = { type: string; title: string; subtitle: string; href: string };

const PAGES: { title: string; href: string; icon: IconName }[] = [
  { title: "Dashboard", href: "/admin/dashboard", icon: "dashboard" },
  { title: "Forms", href: "/admin/forms", icon: "file" },
  { title: "New form", href: "/admin/forms/new", icon: "plus" },
  { title: "Submissions", href: "/admin/submissions", icon: "inbox" },
  { title: "Certificates", href: "/admin/certificates", icon: "award" },
  { title: "Issue certificate", href: "/admin/certificates/new", icon: "plus" },
  { title: "Events", href: "/admin/events", icon: "calendar" },
  { title: "New event", href: "/admin/events/new", icon: "plus" },
  { title: "Gallery", href: "/admin/gallery", icon: "image" },
  { title: "Broadcasts", href: "/admin/broadcasts", icon: "megaphone" },
  { title: "New broadcast", href: "/admin/broadcasts/new", icon: "plus" },
  { title: "Policies", href: "/admin/policies", icon: "shield" },
  { title: "Seasonal theme", href: "/admin/seasonal", icon: "sparkles" },
  { title: "Team", href: "/admin/team", icon: "users" },
  { title: "Contacts", href: "/admin/contacts", icon: "mail" },
  { title: "Sponsors", href: "/admin/sponsors", icon: "building" },
];

const TYPE_ICON: Record<string, IconName> = {
  Form: "file",
  Event: "calendar",
  Certificate: "award",
  Message: "mail",
  Gallery: "image",
};

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setHits([]);
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    if (term.length < 2) {
      setHits([]);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const data = await res.json();
        setHits(data.hits ?? []);
      } catch {
        /* aborted or offline */
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, open]);

  const pages = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (term ? PAGES.filter((p) => p.title.toLowerCase().includes(term)) : PAGES.slice(0, 7)).map((p) => ({
      key: p.href,
      title: p.title,
      subtitle: "Go to page",
      href: p.href,
      icon: p.icon,
    }));
  }, [q]);

  const rows = [
    ...hits.map((h) => ({ key: h.type + h.href + h.title, title: h.title, subtitle: `${h.type} · ${h.subtitle}`, href: h.href, icon: TYPE_ICON[h.type] ?? ("search" as IconName) })),
    ...pages,
  ];

  function go(href: string) {
    onClose();
    router.push(href);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, rows.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && rows[active]) {
      go(rows[active].href);
    } else if (e.key === "Escape") {
      onClose();
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/70 p-4 pt-[12vh] backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-ocean-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4">
          <Icon name="search" className="h-5 w-5 text-slate-500" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKey}
            placeholder="Search people, forms, events, certificates, or jump to a page"
            className="h-14 flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          {loading && <span className="text-xs text-slate-500">Searching</span>}
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {rows.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-slate-500">Nothing found.</li>
          ) : (
            rows.map((r, i) => (
              <li key={r.key}>
                <button
                  onClick={() => go(r.href)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left ${i === active ? "bg-white/8" : ""}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-teal-300">
                    <Icon name={r.icon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-white">{r.title}</span>
                    <span className="block truncate text-xs text-slate-500">{r.subtitle}</span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
