"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { StatusBadge, useAdminKit } from "@/components/admin/AdminKit";
import Icon from "@/components/admin/Icon";
import { BackLink, Button, buttonClass, PageHeader } from "@/components/admin/ui";

type Certificate = {
  id: string;
  certificate_id: string;
  recipient_name: string;
  recipient_email: string | null;
  certificate_title: string | null;
  programme_title: string | null;
  certificate_type: string;
  issue_date: string;
  expiry_date?: string | null;
  status: string;
  verification_url: string;
  qr_code_data_url: string;
  pdf_url?: string | null;
  email_sent?: boolean | null;
  email_sent_at?: string | null;
};

// Child component that receives a guaranteed non‑null certificate
function CertificateDetail({ cert }: { cert: Certificate }) {
  const router = useRouter();
  const { toast, confirm } = useAdminKit();

  async function handleRevoke() {
    if (!(await confirm({ title: "Revoke this certificate?", message: "The public verification page will show it as no longer valid.", confirmLabel: "Revoke", tone: "warning" }))) return;
    const res = await fetch(`/api/certificates/${cert.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "revoked" }),
      headers: { "Content-Type": "application/json" }
    });
    if (res.ok) {
      toast("Certificate revoked.", "success");
      router.refresh();
    } else {
      toast("Failed to revoke certificate.", "error");
    }
  }

  async function handleDelete() {
    if (!(await confirm({ title: "Delete this certificate?", message: "The record is removed permanently.", confirmLabel: "Delete", tone: "danger" }))) return;
    const res = await fetch(`/api/certificates/${cert.id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/admin/certificates");
    } else {
      toast("Failed to delete certificate.", "error");
    }
  }

  async function resendEmail() {
    if (!cert.recipient_email || !cert.pdf_url) {
      toast("Cannot send: this certificate has no email or stored PDF.", "error");
      return;
    }
    const res = await fetch(`/api/certificates/${cert.id}/send-email`, { method: "POST" });
    if (res.ok) {
      toast("Email sent.", "success");
      router.refresh();
    } else {
      const data = await res.json();
      toast(data.error || "Failed to send email.", "error");
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(cert.verification_url);
      toast("Verification link copied.", "success");
    } catch {
      toast("Could not copy the link.", "error");
    }
  }

  const rows: [string, React.ReactNode][] = [
    ["Recipient", cert.recipient_name],
    ["Email", cert.recipient_email || "None on record"],
    ["Certificate", cert.certificate_title || cert.certificate_type],
    ["Programme", cert.programme_title || "Not set"],
    ["Issued", new Date(cert.issue_date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })],
    ...(cert.expiry_date
      ? ([["Expires", new Date(cert.expiry_date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })]] as [string, React.ReactNode][])
      : []),
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={cert.recipient_name}
        subtitle={cert.certificate_id}
        actions={
          <>
            <StatusBadge status={cert.status} />
            <BackLink href="/admin/certificates" label="All certificates" />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-white/10 bg-ocean-900/60 p-6">
            <dl className="divide-y divide-white/5">
              {rows.map(([k, v]) => (
                <div key={k} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-6">
                  <dt className="w-32 shrink-0 text-xs uppercase tracking-wide text-slate-500">{k}</dt>
                  <dd className="text-sm text-slate-100">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-2xl border border-white/10 bg-ocean-900/60 p-6">
            <h3 className="mb-3 text-sm font-semibold text-white">Actions</h3>
            <div className="flex flex-wrap gap-2">
              <a href={`/api/certificates/${cert.id}/pdf`} download className={buttonClass("primary")}>
                <Icon name="upload" className="h-4 w-4 rotate-180" /> Download PDF
              </a>
              <Button icon="send" onClick={resendEmail} disabled={!cert.recipient_email || !cert.pdf_url}>
                {cert.email_sent ? "Resend email" : "Send email"}
              </Button>
              <Button variant="warning" onClick={handleRevoke} disabled={cert.status === "revoked"}>
                Revoke
              </Button>
              <Button variant="danger" icon="trash" onClick={handleDelete}>
                Delete
              </Button>
            </div>
            {cert.email_sent && (
              <p className="mt-3 text-xs text-slate-500">
                Emailed
                {cert.email_sent_at ? ` on ${new Date(cert.email_sent_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : ""}.
              </p>
            )}
            {!cert.pdf_url && <p className="mt-3 text-xs text-amber-300">No stored PDF, so emailing is off. Download still works.</p>}
          </section>
        </div>

        <aside className="space-y-4 self-start rounded-2xl border border-white/10 bg-ocean-900/60 p-6 text-center">
          {cert.qr_code_data_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cert.qr_code_data_url} alt="Verification QR code" className="mx-auto h-40 w-40 rounded-lg bg-white p-2" />
          )}
          <p className="text-xs text-slate-400">Scan to verify this certificate</p>
          <div className="flex flex-col gap-2">
            <Button icon="link" onClick={copyLink}>
              Copy verify link
            </Button>
            <a href={cert.verification_url} target="_blank" rel="noreferrer" className={buttonClass("ghost")}>
              <Icon name="external" className="h-4 w-4" /> Open public page
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function CertificateViewPage({ params }: { params: { id: string } }) {
  const [cert, setCert] = useState<Certificate | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/certificates/${params.id}`)
      .then(res => {
        if (!res.ok) throw new Error("Not found");
        return res.json();
      })
      .then(data => {
        setCert(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
        setCert(null);
      });
  }, [params.id]);

  if (loading) {
    return <div className="text-center py-12 text-slate-400">Loading certificate...</div>;
  }

  if (!cert) {
    notFound();
    return null;
  }

  return <CertificateDetail cert={cert} />;
}