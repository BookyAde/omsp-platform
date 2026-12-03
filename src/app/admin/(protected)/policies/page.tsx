"use client";

import { useEffect, useMemo, useState } from "react";
import PolicyContent from "@/components/public/PolicyContent";
import {
  POLICY_META,
  POLICY_TYPES,
  type PolicyDocument,
  type PolicyType,
} from "@/lib/policy-meta";
import { StatusBadge, useAdminKit } from "@/components/admin/AdminKit";
import { Button, Drawer, EmptyState, Field, PageHeader, Select, TextInput } from "@/components/admin/ui";


function formatDate(value: string | null) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminPoliciesPage() {
  const { toast, confirm } = useAdminKit();
  const [docs, setDocs] = useState<PolicyDocument[]>([]);
  const [fetching, setFetching] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<PolicyDocument | null>(null);

  const [policyType, setPolicyType] = useState<PolicyType>("privacy");
  const [version, setVersion] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);

  async function load() {
    try {
      setFetching(true);
      const res = await fetch("/api/policies");
      const data = await res.json();
      setDocs(Array.isArray(data) ? data : []);
    } finally {
      setFetching(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const liveByType = useMemo(() => {
    const map = new Map<PolicyType, PolicyDocument>();
    docs.forEach((d) => {
      if (d.status === "published") map.set(d.policy_type, d);
    });
    return map;
  }, [docs]);

  async function handleUpload(e?: React.FormEvent) {
    e?.preventDefault();

    if (!file || !version.trim()) {
      toast("Add a version label and choose a Word (.docx) file.", "error");
      return;
    }

    setSaving(true);

    const formData = new FormData();
    formData.append("policy_type", policyType);
    formData.append("version", version.trim());
    formData.append("effective_date", effectiveDate);
    formData.append("file", file);

    try {
      const res = await fetch("/api/policies", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast(data?.error || data?.message || "Upload failed.", "error");
        return;
      }

      toast("Saved as a draft. Preview it, then publish when it looks right.", "success");
      setVersion("");
      setFile(null);
      setFileKey((k) => k + 1);
      setUploadOpen(false);
      await load();
      setPreview(data as PolicyDocument);
    } finally {
      setSaving(false);
    }
  }

  async function act(id: string, action: "publish" | "archive") {
    if (
      action === "publish" &&
      !(await confirm({
        title: "Publish this version?",
        message: "It goes live on the website straight away and replaces the current one.",
        confirmLabel: "Publish",
      }))
    ) {
      return;
    }

    setBusyId(id);

    try {
      const res = await fetch(`/api/policies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast(data?.error || data?.message || "Action failed.", "error");
        return;
      }

      setPreview(null);
      toast(action === "publish" ? "Published and live." : "Archived.", "success");
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    if (!(await confirm({ title: "Delete this draft?", confirmLabel: "Delete", tone: "danger" }))) return;

    setBusyId(id);

    try {
      const res = await fetch(`/api/policies/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast(data?.error || data?.message || "Delete failed.", "error");
        return;
      }

      setPreview((p) => (p?.id === id ? null : p));
      await load();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Policies & Legal"
        subtitle="Upload your Privacy Policy, Cookie Policy and Terms of Use as Word files. Headings, lists and tables carry over, and the public pages update as soon as you publish."
        actions={<Button variant="primary" icon="upload" onClick={() => setUploadOpen(true)}>Upload new version</Button>}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {POLICY_TYPES.map((type) => {
          const live = liveByType.get(type);

          return (
            <div
              key={type}
              className="rounded-2xl border border-ocean-700/50 bg-ocean-900/60 p-5"
            >
              <p className="text-sm font-semibold text-white">
                {POLICY_META[type].label}
              </p>

              {live ? (
                <>
                  <p className="mt-2 text-xs text-teal-400 font-mono">
                    Live: {live.version}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Effective {formatDate(live.effective_date)}
                  </p>
                  <a
                    href={POLICY_META[type].path}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-block text-xs text-teal-300 hover:text-teal-200"
                  >
                    View public page
                  </a>
                </>
              ) : (
                <p className="mt-2 text-xs text-yellow-300">
                  Nothing published yet
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="rounded-2xl border border-ocean-700/50 bg-ocean-900/60 p-6">
          <h3 className="font-display text-lg font-semibold text-white mb-4">
            All Versions
          </h3>

          {fetching ? (
            <p className="text-sm text-slate-400">Loading...</p>
          ) : docs.length === 0 ? (
            <EmptyState icon="shield" title="No policies uploaded yet" message="Start with your Privacy Policy." action={<Button variant="primary" icon="upload" onClick={() => setUploadOpen(true)}>Upload new version</Button>} />
          ) : (
            <ul className="divide-y divide-ocean-800/70">
              {docs.map((doc) => (
                <li
                  key={doc.id}
                  className="py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        {POLICY_META[doc.policy_type].label}
                      </span>
                      <span className="font-mono text-xs text-slate-400">
                        {doc.version}
                      </span>
                      <StatusBadge status={doc.status === "archived" ? "draft" : doc.status} />
                    </div>

                    <p className="mt-1 text-xs text-slate-500 truncate">
                      Effective {formatDate(doc.effective_date)}
                      {doc.source_filename ? ` · ${doc.source_filename}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPreview(doc)}
                      className="rounded-lg border border-ocean-700 px-3 py-1.5 text-xs text-slate-200 hover:border-teal-400/50"
                    >
                      Preview
                    </button>

                    {doc.status !== "published" && (
                      <button
                        type="button"
                        disabled={busyId === doc.id}
                        onClick={() => act(doc.id, "publish")}
                        className="rounded-lg bg-teal-500/20 px-3 py-1.5 text-xs font-medium text-teal-300 hover:bg-teal-500/30 disabled:opacity-60"
                      >
                        Publish
                      </button>
                    )}

                    {doc.status === "published" && (
                      <button
                        type="button"
                        disabled={busyId === doc.id}
                        onClick={() => act(doc.id, "archive")}
                        className="rounded-lg border border-ocean-700 px-3 py-1.5 text-xs text-slate-300 hover:border-yellow-400/50 disabled:opacity-60"
                      >
                        Archive
                      </button>
                    )}

                    {doc.status === "draft" && (
                      <button
                        type="button"
                        disabled={busyId === doc.id}
                        onClick={() => remove(doc.id)}
                        className="rounded-lg border border-red-400/30 px-3 py-1.5 text-xs text-red-300 hover:bg-red-400/10 disabled:opacity-60"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Drawer
        open={!!preview}
        onClose={() => setPreview(null)}
        title={preview ? `${POLICY_META[preview.policy_type].label} · ${preview.version}` : ""}
        subtitle="Preview of how it will look on the site"
        width="max-w-4xl"
        footer={
          preview && (
            <div className="flex justify-end gap-2">
              <Button onClick={() => setPreview(null)}>Close</Button>
              {preview.status !== "published" && (
                <Button variant="primary" loading={busyId === preview.id} onClick={() => act(preview.id, "publish")}>
                  Publish
                </Button>
              )}
            </div>
          )
        }
      >
        {preview && <PolicyContent doc={preview} />}
      </Drawer>

      <Drawer
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload new version"
        subtitle="Saved as a draft first, so nothing goes live by accident."
        width="max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button variant="primary" icon="upload" loading={saving} onClick={handleUpload}>
              Upload as draft
            </Button>
          </div>
        }
      >
        <form onSubmit={handleUpload} className="space-y-5">
          <Field label="Policy">
            <Select value={policyType} onChange={(e) => setPolicyType(e.target.value as PolicyType)}>
              {POLICY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {POLICY_META[type].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Version label">
            <TextInput value={version} onChange={(e) => setVersion(e.target.value)} placeholder="v1.0 or December 2026" maxLength={40} />
          </Field>
          <Field label="Effective date">
            <TextInput type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
          </Field>
          <Field label="Word document (.docx)" hint="Up to 5MB. Images in the document are skipped.">
            <input
              key={fileKey}
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-teal-500/20 file:px-4 file:py-2 file:text-sm file:font-medium file:text-teal-300"
            />
          </Field>
        </form>
      </Drawer>
    </div>
  );
}
