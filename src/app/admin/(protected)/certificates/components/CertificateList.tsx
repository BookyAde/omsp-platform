// src/app/admin/(protected)/certificates/components/CertificateList.tsx
"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { StatusBadge, useAdminKit } from "@/components/admin/AdminKit";

type Certificate = {
  id: string;
  certificate_id: string;
  recipient_name: string;
  recipient_email: string | null;
  certificate_title: string | null;
  programme_title: string | null;
  certificate_type: string;
  status: string;
  issue_date: string;
  expiry_date?: string | null;
  email_sent?: boolean;
  email_sent_at?: string | null;
  pdf_url?: string | null;
  qr_code_data_url: string;
  verification_url: string;
};

const PAGE_SIZE = 20;
const FILTERS = ["all", "valid", "revoked", "expired"] as const;

function formatDate(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function CertificateList({
  initialCertificates,
}: {
  initialCertificates: Certificate[];
}) {
  const router = useRouter();
  const { toast, confirm } = useAdminKit();
  const [certificates, setCertificates] = useState(initialCertificates);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [emailFilter, setEmailFilter] = useState<"all" | "not_sent" | "sent" | "no_email">("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkSending, setBulkSending] = useState(false);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: certificates.length, valid: 0, revoked: 0, expired: 0 };
    for (const cert of certificates) c[cert.status] = (c[cert.status] ?? 0) + 1;
    return c;
  }, [certificates]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return certificates.filter((c) => {
      if (filter !== "all" && c.status !== filter) return false;
      if (emailFilter === "sent" && !c.email_sent) return false;
      if (emailFilter === "not_sent" && (c.email_sent || !c.recipient_email || !c.pdf_url)) return false;
      if (emailFilter === "no_email" && c.recipient_email) return false;
      if (!q) return true;
      return [c.recipient_name, c.recipient_email, c.certificate_id, c.certificate_title, c.programme_title]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [certificates, query, filter, emailFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  async function resendEmail(cert: Certificate) {
    if (!cert.recipient_email || !cert.pdf_url) {
      toast("This certificate has no email address or stored PDF to send.", "error");
      return;
    }
    setBusyId(cert.id);
    try {
      const res = await fetch(`/api/certificates/${cert.id}/send-email`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCertificates((prev) =>
          prev.map((c) => (c.id === cert.id ? { ...c, email_sent: true, email_sent_at: data.email_sent_at } : c))
        );
        toast(`Sent to ${cert.recipient_email}.`, "success");
      } else {
        toast(data.error || "Failed to send email.", "error");
      }
    } catch {
      toast("Network error while sending.", "error");
    } finally {
      setBusyId(null);
    }
  }

  const selectedCerts = certificates.filter(
    (c) => selected.includes(c.id) && c.recipient_email && c.pdf_url && c.status === "valid"
  );

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const visibleIds = visible.map((c) => c.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id));

  function toggleVisible() {
    setSelected((prev) =>
      allVisibleSelected ? prev.filter((id) => !visibleIds.includes(id)) : Array.from(new Set([...prev, ...visibleIds]))
    );
  }

  async function sendSelected() {
    if (selectedCerts.length === 0) {
      toast("None of the selected certificates can be emailed (needs a valid status, an email and a stored PDF).", "error");
      return;
    }
    const ok = await confirm({
      title: `Email ${selectedCerts.length} certificate${selectedCerts.length > 1 ? "s" : ""}?`,
      message: "Each recipient gets their certificate PDF and verification link.",
      confirmLabel: "Send",
    });
    if (!ok) return;

    setBulkSending(true);
    let sent = 0;
    let failed = 0;
    for (const cert of selectedCerts) {
      try {
        const res = await fetch(`/api/certificates/${cert.id}/send-email`, { method: "POST" });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          sent++;
          setCertificates((prev) =>
            prev.map((c) => (c.id === cert.id ? { ...c, email_sent: true, email_sent_at: data.email_sent_at } : c))
          );
        } else {
          failed++;
        }
      } catch {
        failed++;
      }
    }
    setBulkSending(false);
    setSelected([]);
    toast(
      failed === 0 ? `Sent ${sent} email${sent === 1 ? "" : "s"}.` : `Sent ${sent}, ${failed} failed. Try the failed ones again from their menu.`,
      failed === 0 ? "success" : "error"
    );
    router.refresh();
  }

  async function revoke(cert: Certificate) {
    const ok = await confirm({
      title: "Revoke this certificate?",
      message: `${cert.recipient_name} (${cert.certificate_id}). The public verification page will show it as no longer valid.`,
      confirmLabel: "Revoke",
      tone: "warning",
    });
    if (!ok) return;
    setBusyId(cert.id);
    try {
      const res = await fetch(`/api/certificates/${cert.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "revoked" }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      setCertificates((prev) => prev.map((c) => (c.id === cert.id ? { ...c, ...updated } : c)));
      toast("Certificate revoked.", "success");
      router.refresh();
    } catch {
      toast("Could not revoke the certificate.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(cert: Certificate) {
    const ok = await confirm({
      title: "Delete this certificate?",
      message: `${cert.recipient_name} (${cert.certificate_id}). The record is removed permanently.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    setBusyId(cert.id);
    try {
      const res = await fetch(`/api/certificates/${cert.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setCertificates((prev) => prev.filter((c) => c.id !== cert.id));
      toast("Certificate deleted.", "success");
      router.refresh();
    } catch {
      toast("Could not delete the certificate.", "error");
    } finally {
      setBusyId(null);
    }
  }

  function downloadQr(cert: Certificate) {
    const link = document.createElement("a");
    link.href = cert.qr_code_data_url;
    link.download = `${cert.certificate_id}-qr.png`;
    link.click();
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast("Verification link copied.", "success");
    } catch {
      toast("Could not copy. Long-press the link on the certificate page instead.", "error");
    }
  }

  if (certificates.length === 0) {
    return (
      <div className="glass-card p-12 text-center">
        <p className="text-slate-300">No certificates yet.</p>
        <p className="mt-1 text-sm text-slate-500">Generate the first one and it will appear here.</p>
        <Link href="/admin/certificates/new" className="btn-primary mt-5 inline-flex px-4 py-2 text-sm">
          + New Certificate
        </Link>
      </div>
    );
  }

  const actions = (cert: Certificate) => {
    const busy = busyId === cert.id;
    const canSend = !!cert.recipient_email && !!cert.pdf_url;
    const item = "block w-full px-3 py-2 text-left text-sm hover:bg-white/5 disabled:opacity-40 disabled:hover:bg-transparent";
    return (
      <div className="relative">
        <button
          aria-label="More actions"
          aria-expanded={menuId === cert.id}
          onClick={() => setMenuId(menuId === cert.id ? null : cert.id)}
          className="rounded-lg border border-white/15 px-2.5 py-1 text-slate-200 hover:bg-white/5"
        >
          ⋯
        </button>
        {menuId === cert.id && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setMenuId(null)} />
            <div
              className="absolute right-0 z-40 mt-1 w-48 overflow-hidden rounded-xl border border-white/10 bg-ocean-900 text-slate-200 shadow-2xl"
              onClick={() => setMenuId(null)}
            >
              <button className={item} onClick={() => downloadQr(cert)}>Download QR</button>
              <button className={item} onClick={() => copyLink(cert.verification_url)}>Copy verify link</button>
              <a className={item} href={`/api/certificates/${cert.id}/pdf`} download>Download PDF</a>
              <button className={item} disabled={busy || !canSend} onClick={() => resendEmail(cert)}>
                {cert.email_sent ? "Resend email" : "Send email"}
              </button>
              <button className={`${item} text-amber-300`} disabled={busy || cert.status === "revoked"} onClick={() => revoke(cert)}>
                Revoke
              </button>
              <button className={`${item} text-red-300`} disabled={busy} onClick={() => remove(cert)}>
                Delete
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Search name, email, ID or programme"
          className="w-full rounded-xl border border-white/10 bg-ocean-900/60 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-teal-400/50 focus:outline-none sm:max-w-sm"
        />
        <div className="flex gap-1.5 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => {
                setFilter(f);
                setPage(1);
              }}
              className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs capitalize ${
                filter === f
                  ? "border-teal-400/60 bg-teal-500/15 text-teal-200"
                  : "border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              {f} ({counts[f] ?? 0})
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={emailFilter}
          onChange={(e) => {
            setEmailFilter(e.target.value as typeof emailFilter);
            setPage(1);
          }}
          className="rounded-xl border border-white/10 bg-ocean-900/60 px-3 py-2 text-sm text-white"
        >
          <option value="all">All email states</option>
          <option value="not_sent">Not emailed yet</option>
          <option value="sent">Emailed</option>
          <option value="no_email">No email address</option>
        </select>
        {selected.length > 0 && (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-400">{selected.length} selected</span>
            <button onClick={() => setSelected([])} className="text-slate-400 underline">Clear</button>
            <button
              onClick={sendSelected}
              disabled={bulkSending}
              className="btn-primary px-4 py-2 text-sm disabled:opacity-50"
            >
              {bulkSending ? "Sending..." : "Email selected"}
            </button>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card p-10 text-center text-sm text-slate-400">Nothing matches that search.</div>
      ) : (
        <>
          <div className="glass-card hidden md:block">
            <table className="min-w-full">
              <thead className="border-b border-ocean-700/50">
                <tr className="text-left text-xs font-mono uppercase text-slate-500">
                  <th className="w-10 px-4 py-3">
                    <input type="checkbox" aria-label="Select all on this page" checked={allVisibleSelected} onChange={toggleVisible} />
                  </th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Certificate</th>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Issued</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((cert) => (
                  <tr key={cert.id} className="border-b border-ocean-700/30 hover:bg-ocean-800/30">
                    <td className="px-4 py-3">
                      <input type="checkbox" aria-label={`Select ${cert.recipient_name}`} checked={selected.includes(cert.id)} onChange={() => toggle(cert.id)} />
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-white">{cert.recipient_name}</p>
                      <p className="text-xs text-slate-500">
                        {cert.recipient_email || "No email"}
                        {cert.email_sent ? " · emailed" : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-300">
                      {cert.certificate_title || cert.certificate_type}
                      {cert.programme_title && <p className="text-xs text-slate-500">{cert.programme_title}</p>}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">{cert.certificate_id}</td>
                    <td className="px-4 py-3 text-sm text-slate-400">{formatDate(cert.issue_date)}</td>
                    <td className="px-4 py-3"><StatusBadge status={cert.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/admin/certificates/${cert.id}`} className="rounded-lg border border-teal-400/30 px-3 py-1 text-xs text-teal-300 hover:bg-teal-500/10">
                          View
                        </Link>
                        {actions(cert)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {visible.map((cert) => (
              <div key={cert.id} className="glass-card space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <input type="checkbox" aria-label={`Select ${cert.recipient_name}`} className="mt-1.5" checked={selected.includes(cert.id)} onChange={() => toggle(cert.id)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-white">{cert.recipient_name}</p>
                    <p className="truncate text-xs text-slate-500">{cert.recipient_email || "No email"}</p>
                  </div>
                  <StatusBadge status={cert.status} />
                </div>
                <p className="text-sm text-slate-300">{cert.certificate_title || cert.certificate_type}</p>
                <p className="font-mono text-xs text-slate-500">
                  {cert.certificate_id} · {formatDate(cert.issue_date)}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <Link href={`/admin/certificates/${cert.id}`} className="flex-1 rounded-lg border border-teal-400/30 py-2 text-center text-sm text-teal-300">
                    View
                  </Link>
                  {actions(cert)}
                </div>
              </div>
            ))}
          </div>

          {pageCount > 1 && (
            <div className="flex items-center justify-between pt-1 text-sm text-slate-400">
              <button disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} className="rounded-lg border border-white/10 px-3 py-1.5 disabled:opacity-40">
                Previous
              </button>
              <span>
                Page {safePage} of {pageCount}
              </span>
              <button disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)} className="rounded-lg border border-white/10 px-3 py-1.5 disabled:opacity-40">
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
