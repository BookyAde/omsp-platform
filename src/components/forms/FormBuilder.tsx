"use client";

import { useState, useEffect, useMemo } from "react";
import { useDraft } from "@/hooks/useDraft";
import DraftNotice from "./DraftNotice";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { slugify, generateId } from "@/lib/utils";
import { FIELD_TYPE_LABELS } from "@/lib/constants";
import type { FieldType, FormStatus, FormFieldDraft, FormStep } from "@/types";
import StepManager from "./StepManager";
import ThemePicker from "./ThemePicker";
import FormPageShell from "./FormPageShell";
import PublicFormClient from "@/app/f/[slug]/PublicFormClient";
import { normaliseTheme, type FormThemeId } from "@/lib/form-themes";
import type { FormWithFields } from "@/types";
import FormField from "./FormField";
import FormPreview from "./FormPreview";
import AIFormAssistant from "./AIFormAssistant";
import AIHelpers from "./AIHelpers";
import type { AIBlueprint, AIField } from "@/lib/ai-form";
import { Sparkles } from "lucide-react";

interface FormBuilderProps {
  initialData?: {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    status: FormStatus;
    visibility: "public" | "private";
    requires_review: boolean;
    generate_qr?: boolean;
    form_mode?: "single_page" | "multi_step";
    deadline: string | null;
    steps?: FormStep[] | null;
    theme?: string | null;
    review_guidance?: string | null;
    opens_at?: string | null;
    max_responses?: number | null;
    success_title?: string | null;
    success_message?: string | null;
    redirect_url?: string | null;
    fields: FormFieldDraft[];

    approval_email_enabled?: boolean;
    approval_email_subject?: string | null;
    approval_email_message?: string | null;
    rejection_email_enabled?: boolean;
    rejection_email_subject?: string | null;
    rejection_email_message?: string | null;
  };
}

type Tab = "build" | "preview" | "settings";

function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toIso(local: string) {
  if (!local) return null;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function Toggle({
  checked,
  onChange,
  title,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-4 text-left py-1"
    >
      <span>
        <span className="block text-sm text-white">{title}</span>
        <span className="block text-xs text-slate-500 mt-0.5">{hint}</span>
      </span>
      <span
        className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors ${
          checked ? "bg-teal-500" : "bg-ocean-700"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
            checked ? "left-[22px]" : "left-0.5"
          }`}
        />
      </span>
    </button>
  );
}

export default function FormBuilder({ initialData }: FormBuilderProps) {
  const router = useRouter();
  const isEdit = !!initialData?.id;

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<FormStatus>("draft");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [requiresReview, setRequiresReview] = useState(false);
  const [generateQr, setGenerateQr] = useState(false);
  const [formMode, setFormMode] = useState<"single_page" | "multi_step">("single_page");
  const [deadline, setDeadline] = useState("");
  const [theme, setTheme] = useState<FormThemeId>("classic");
  const [reviewGuidance, setReviewGuidance] = useState("");
  const [opensAt, setOpensAt] = useState("");
  const [maxResponses, setMaxResponses] = useState("");
  const [successTitle, setSuccessTitle] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [redirectUrl, setRedirectUrl] = useState("");
  const [stepMeta, setStepMeta] = useState<FormStep[]>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [slugEdited, setSlugEdited] = useState(isEdit);
  const [fields, setFields] = useState<FormFieldDraft[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>("build");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [copyText, setCopyText] = useState("Copy link");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showAIAssistant, setShowAIAssistant] = useState(false);

  const [approvalEmailEnabled, setApprovalEmailEnabled] = useState(true);
  const [approvalEmailSubject, setApprovalEmailSubject] = useState("");
  const [approvalEmailMessage, setApprovalEmailMessage] = useState("");

  const [rejectionEmailEnabled, setRejectionEmailEnabled] = useState(true);
  const [rejectionEmailSubject, setRejectionEmailSubject] = useState("");
  const [rejectionEmailMessage, setRejectionEmailMessage] = useState("");

  useEffect(() => {
    if (!initialData) return;

    setTitle(initialData.title ?? "");
    setSlug(initialData.slug ?? "");
    setDescription(initialData.description ?? "");
    setStatus(initialData.status ?? "draft");
    setVisibility(initialData.visibility ?? "public");
    setRequiresReview(initialData.requires_review ?? false);
    setGenerateQr(initialData.generate_qr ?? false);
    setFormMode(initialData.form_mode ?? "single_page");
    setDeadline(toLocalInput(initialData.deadline));
    setOpensAt(toLocalInput(initialData.opens_at));
    setTheme(normaliseTheme(initialData.theme));
    setReviewGuidance(initialData.review_guidance ?? "");
    setMaxResponses(initialData.max_responses ? String(initialData.max_responses) : "");
    setSuccessTitle(initialData.success_title ?? "");
    setSuccessMessage(initialData.success_message ?? "");
    setRedirectUrl(initialData.redirect_url ?? "");
    setStepMeta(
      (initialData.steps ?? []).map((s) => ({ name: s.name, description: s.description ?? "" }))
    );

    setApprovalEmailEnabled(initialData.approval_email_enabled ?? true);
    setApprovalEmailSubject(initialData.approval_email_subject ?? "");
    setApprovalEmailMessage(initialData.approval_email_message ?? "");

    setRejectionEmailEnabled(initialData.rejection_email_enabled ?? true);
    setRejectionEmailSubject(initialData.rejection_email_subject ?? "");
    setRejectionEmailMessage(initialData.rejection_email_message ?? "");

    setFields(
      (initialData.fields ?? []).map((field, index) => ({
        ...field,
        step: field.step ?? "General",
        accepted_types: field.accepted_types ?? [],
        max_size_mb: field.max_size_mb ?? 5,
        field_order: index,
      }))
    );
  }, [initialData]);

  // Autosave so a refresh never loses unsaved work
  const draftSnapshot = useMemo(
    () => ({
      title, slug, slugEdited, description, status, visibility, requiresReview,
      generateQr, formMode, deadline, fields,
      opensAt, maxResponses, successTitle, successMessage, redirectUrl, stepMeta, theme, reviewGuidance,
      approvalEmailEnabled, approvalEmailSubject, approvalEmailMessage,
      rejectionEmailEnabled, rejectionEmailSubject, rejectionEmailMessage,
    }),
    [
      title, slug, slugEdited, description, status, visibility, requiresReview,
      generateQr, formMode, deadline, fields,
      opensAt, maxResponses, successTitle, successMessage, redirectUrl, stepMeta, theme, reviewGuidance,
      approvalEmailEnabled, approvalEmailSubject, approvalEmailMessage,
      rejectionEmailEnabled, rejectionEmailSubject, rejectionEmailMessage,
    ]
  );

  const draft = useDraft(
    `form:${initialData?.id ?? "new"}`,
    draftSnapshot,
    (d) => {
      setTitle(d.title); setSlug(d.slug); setSlugEdited(d.slugEdited);
      setDescription(d.description); setStatus(d.status);
      setVisibility(d.visibility); setRequiresReview(d.requiresReview);
      setGenerateQr(d.generateQr); setFormMode(d.formMode);
      setDeadline(d.deadline); setFields(d.fields);
      setTheme(normaliseTheme(d.theme)); setReviewGuidance(d.reviewGuidance ?? ""); setOpensAt(d.opensAt ?? ""); setMaxResponses(d.maxResponses ?? "");
      setSuccessTitle(d.successTitle ?? ""); setSuccessMessage(d.successMessage ?? "");
      setRedirectUrl(d.redirectUrl ?? ""); setStepMeta(d.stepMeta ?? []);
      setApprovalEmailEnabled(d.approvalEmailEnabled);
      setApprovalEmailSubject(d.approvalEmailSubject);
      setApprovalEmailMessage(d.approvalEmailMessage);
      setRejectionEmailEnabled(d.rejectionEmailEnabled);
      setRejectionEmailSubject(d.rejectionEmailSubject);
      setRejectionEmailMessage(d.rejectionEmailMessage);
    },
    title.trim() !== "" || fields.length > 0
  );

  function discardDraft() {
    draft.clear();
    window.location.reload();
  }

  // Toast Notification
  const showToast = (message: string, type: "success" | "error" = "success") => {
    const toast = document.createElement("div");
    toast.className = `fixed bottom-6 right-6 px-6 py-4 rounded-2xl text-sm font-medium shadow-2xl z-[100] transition-all ${
      type === "success" ? "bg-green-600 text-white" : "bg-red-600 text-white"
    }`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
  };

  // Steps: the saved order and notes, plus any step a question points at
  const stepList: FormStep[] = useMemo(() => {
    const list = [...stepMeta];
    for (const f of fields) {
      const name = f.step || "General";
      if (!list.some((s) => s.name === name)) list.push({ name, description: "" });
    }
    return list.length ? list : [{ name: "General", description: "" }];
  }, [stepMeta, fields]);

  const stepCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const f of fields) {
      const name = f.step || "General";
      counts[name] = (counts[name] ?? 0) + 1;
    }
    return counts;
  }, [fields]);

  function sortFieldsByStepOrder(list: FormFieldDraft[], order: FormStep[]) {
    const rank = (name: string) => {
      const i = order.findIndex((s) => s.name === name);
      return i === -1 ? order.length : i;
    };
    return [...list]
      .map((f, i) => ({ f, i }))
      .sort((a, b) => rank(a.f.step || "General") - rank(b.f.step || "General") || a.i - b.i)
      .map(({ f }, idx) => ({ ...f, field_order: idx }));
  }

  function renameStep(oldName: string, newName: string) {
    if (stepList.some((s) => s.name.toLowerCase() === newName.toLowerCase() && s.name !== oldName)) {
      showToast("A step with that name already exists.", "error");
      return;
    }
    setStepMeta(stepList.map((s) => (s.name === oldName ? { ...s, name: newName } : s)));
    setFields((prev) => prev.map((f) => ((f.step || "General") === oldName ? { ...f, step: newName } : f)));
  }

  function describeStep(name: string, description: string) {
    setStepMeta(stepList.map((s) => (s.name === name ? { ...s, description } : s)));
  }

  function moveStep(name: string, direction: "up" | "down") {
    const i = stepList.findIndex((s) => s.name === name);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= stepList.length) return;
    const next = [...stepList];
    [next[i], next[j]] = [next[j], next[i]];
    setStepMeta(next);
    setFields((prev) => sortFieldsByStepOrder(prev, next));
  }

  function addStep(name: string) {
    setStepMeta([...stepList, { name, description: "" }]);
  }

  function removeStep(name: string) {
    const rest = stepList.filter((s) => s.name !== name);
    if (rest.length === 0) return;
    setStepMeta(rest);
    setFields((prev) => prev.map((f) => ((f.step || "General") === name ? { ...f, step: rest[0].name } : f)));
  }

  function duplicateField(id: string) {
    setFields((prev) => {
      const i = prev.findIndex((f) => f.id === id);
      if (i < 0) return prev;
      const src = prev[i];
      const copy: FormFieldDraft = {
        ...src,
        id: generateId(),
        label: `${src.label} (copy)`,
        options: src.options ? [...src.options] : null,
      };
      const next = [...prev];
      next.splice(i + 1, 0, copy);
      return next.map((f, idx) => ({ ...f, field_order: idx }));
    });
  }

  function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) return;
    setFields((prev) => {
      const from = prev.findIndex((f) => f.id === dragId);
      const to = prev.findIndex((f) => f.id === targetId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next.map((f, idx) => ({ ...f, field_order: idx }));
    });
    setDragId(null);
  }

  // What the public page will receive, built from the unsaved builder state
  const previewForm = useMemo(
    () =>
      ({
        id: "preview",
        title: title || "Untitled Form",
        slug,
        description: description || null,
        status,
        visibility,
        requires_review: requiresReview,
        form_mode: formMode,
        deadline: toIso(deadline),
        theme,
        steps: stepList,
        opens_at: toIso(opensAt),
        max_responses: maxResponses ? Number(maxResponses) : null,
        success_title: successTitle || null,
        success_message: successMessage || null,
        redirect_url: null,
        created_at: "",
        updated_at: "",
        created_by: null,
        form_fields: fields.map((f, i) => ({
          ...f,
          form_id: "preview",
          field_order: i,
          created_at: "",
          archived_at: null,
        })),
      }) as unknown as FormWithFields,
    [title, slug, description, status, visibility, requiresReview, formMode, deadline, theme, stepList, opensAt, maxResponses, successTitle, successMessage, fields]
  );

  // Apply the version the admin picked in the AI Form Studio
  const handleBlueprintApply = (b: AIBlueprint) => {
    setTitle(b.title);
    if (!slugEdited || !slug) setSlug(b.slug || slugify(b.title));
    setDescription(b.description);
    setVisibility(b.visibility);
    setRequiresReview(b.requires_review);
    setGenerateQr(b.generate_qr);
    setFormMode(b.form_mode);
    setDeadline(b.deadline ?? "");
    setTheme(normaliseTheme(b.theme));
    setStepMeta(
      Array.from(new Set(b.fields.map((f) => f.step))).map((name) => ({ name, description: "" }))
    );

    setApprovalEmailEnabled(b.approval_email_enabled);
    setApprovalEmailSubject(b.approval_email_subject);
    setApprovalEmailMessage(b.approval_email_message);
    setRejectionEmailEnabled(b.rejection_email_enabled);
    setRejectionEmailSubject(b.rejection_email_subject);
    setRejectionEmailMessage(b.rejection_email_message);

    setFields(
      b.fields.map((f, index) => ({
        id: generateId(),
        label: f.label,
        field_type: f.field_type,
        placeholder: f.placeholder,
        required: f.required,
        options: f.options,
        field_order: index,
        is_active: true,
        step: f.step,
        accepted_types: [],
        max_size_mb: 5,
        help_text: f.help_text,
        min_length: f.min_length,
        max_length: f.max_length,
      }))
    );

    showToast("Form loaded. Review it, then save.", "success");
  };

  // Add one AI suggested question to the end of the form
  const addSuggestedField = (f: AIField) => {
    setFields((prev) => [
      ...prev,
      {
        id: generateId(),
        label: f.label,
        field_type: f.field_type,
        placeholder: f.placeholder,
        required: f.required,
        options: f.options,
        field_order: prev.length,
        is_active: true,
        step: f.step || "General",
        accepted_types: [],
        max_size_mb: 5,
        help_text: f.help_text,
        min_length: f.min_length,
        max_length: f.max_length,
      },
    ]);
  };

  function handleTitleChange(value: string) {
    setTitle(value);
    if (!slugEdited) setSlug(slugify(value));
  }

  function handleSlugChange(value: string) {
    setSlug(slugify(value));
    setSlugEdited(true);
  }

  function addField(type: FieldType) {
    const newField: FormFieldDraft = {
      id: generateId(),
      label: FIELD_TYPE_LABELS[type] ?? type,
      field_type: type,
      placeholder: null,
      required: false,
      options: ["select", "radio", "checkbox"].includes(type)
        ? ["Option 1", "Option 2"]
        : null,
      field_order: fields.length,
      is_active: true,
      step: fields[fields.length - 1]?.step ?? stepList[0]?.name ?? "General",
      accepted_types: type === "file" ? [] : null,
      max_size_mb: type === "file" ? 5 : null,
      help_text: null,
      min_length: null,
      max_length: null,
    };

    setFields((prev) => [...prev, newField]);
  }

  function updateField(id: string, updates: Partial<FormFieldDraft>) {
    setFields((prev) =>
      prev.map((field) => {
        if (field.id !== id) return field;
        return {
          ...field,
          ...updates,
          step: updates.step ?? field.step ?? "General",
          accepted_types: updates.accepted_types ?? field.accepted_types ?? [],
          max_size_mb: updates.max_size_mb ?? field.max_size_mb ?? 5,
        };
      })
    );
  }

  function removeField(id: string) {
    setFields((prev) =>
      prev
        .filter((field) => field.id !== id)
        .map((field, index) => ({ ...field, field_order: index }))
    );
  }

  function moveField(id: string, direction: "up" | "down") {
    setFields((prev) => {
      const index = prev.findIndex((field) => field.id === id);
      if ((direction === "up" && index === 0) || (direction === "down" && index === prev.length - 1)) return prev;

      const next = [...prev];
      const swapIndex = direction === "up" ? index - 1 : index + 1;
      [next[index], next[swapIndex]] = [next[swapIndex], next[index]];

      return next.map((field, order) => ({ ...field, field_order: order }));
    });
  }

  async function handleSave(saveStatus?: FormStatus) {
    if (!title.trim()) {
      setError("Title is required.");
      showToast("Title is required.", "error");
      return;
    }

    if (!slug.trim()) {
      setError("Slug is required.");
      showToast("Slug is required.", "error");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload = {
        title,
        slug,
        description: description || null,
        status: saveStatus ?? status,
        visibility,
        requires_review: requiresReview,
        generate_qr: generateQr,
        form_mode: formMode,
        deadline: toIso(deadline),
        theme,
        review_guidance: reviewGuidance.trim() || null,
        opens_at: toIso(opensAt),
        max_responses: maxResponses ? Math.max(1, Math.floor(Number(maxResponses))) : null,
        success_title: successTitle.trim() || null,
        success_message: successMessage.trim() || null,
        redirect_url: redirectUrl.trim() || null,
        steps: stepList.filter((s) => (stepCounts[s.name] ?? 0) > 0 || s.description),

        approval_email_enabled: approvalEmailEnabled,
        approval_email_subject: approvalEmailSubject.trim() || null,
        approval_email_message: approvalEmailMessage.trim() || null,
        rejection_email_enabled: rejectionEmailEnabled,
        rejection_email_subject: rejectionEmailSubject.trim() || null,
        rejection_email_message: rejectionEmailMessage.trim() || null,

        fields: fields.map((field, index) => ({
          ...field,
          step: field.step ?? "General",
          accepted_types: field.accepted_types ?? [],
          max_size_mb: field.max_size_mb ?? 5,
          field_order: index,
        })),
      };

      const res = await fetch(
        isEdit ? `/api/forms/${initialData!.id}` : "/api/forms",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error ?? "Failed to save form.");
        showToast(data.error ?? "Failed to save form.", "error");
        return;
      }

      showToast(isEdit ? "Form updated successfully!" : "Form created successfully!", "success");
      draft.clear();
      router.push("/admin/forms");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save form.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!initialData?.id) return;

    setSaving(true);

    try {
      await fetch(`/api/forms/${initialData.id}`, { method: "DELETE" });
      showToast("Form deleted successfully", "success");
      draft.clear();
      router.push("/admin/forms");
      router.refresh();
    } finally {
      setSaving(false);
      setShowDeleteModal(false);
    }
  }

  async function copyPublicLink() {
    const url = `${window.location.origin}/f/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopyText("Copied!");
    setTimeout(() => setCopyText("Copy link"), 2000);
    showToast("Link copied to clipboard");
  }

  return (
    <div className="flex flex-col gap-6">
      <DraftNotice restoredAt={draft.restoredAt} onKeep={draft.dismiss} onDiscard={discardDraft} />
      <div className="glass-card p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <input
          type="text"
          placeholder="Form title..."
          value={title}
          onChange={(e) => handleTitleChange(e.target.value)}
          className="flex-1 bg-transparent text-white font-display text-xl font-bold placeholder-ocean-600 focus:outline-none border-b border-transparent hover:border-ocean-600 focus:border-teal-500 pb-0.5 transition-colors w-full"
        />

        <div className="flex items-center gap-2 flex-shrink-0">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as FormStatus)}
            className="form-input py-2 text-sm w-auto"
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="closed">Closed</option>
          </select>

          <button
            type="button"
            onClick={() => handleSave()}
            disabled={saving}
            className="btn-primary text-sm px-5 py-2.5"
          >
            {saving ? "Saving..." : isEdit ? "Save" : "Create"}
          </button>

          {isEdit && status !== "published" && (
            <button
              type="button"
              onClick={() => handleSave("published")}
              disabled={saving}
              className="btn-ghost text-sm px-4 py-2.5 border-teal-500/50 text-teal-400"
            >
              Publish
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-4 py-3">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      <div className="flex gap-1 border-b border-ocean-700/50 pb-0">
        {(["build", "preview", "settings"] as Tab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-2.5 text-sm font-medium capitalize rounded-t-lg transition-colors -mb-px border-b-2 ${
              activeTab === tab
                ? "text-teal-400 border-teal-500 bg-teal-500/5"
                : "text-slate-400 border-transparent hover:text-white"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "build" && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1">
            <div className="glass-card p-5 sticky top-24">
              <p className="text-xs font-mono text-slate-500 uppercase tracking-wider mb-4">
                Add Field
              </p>

              <button
                type="button"
                onClick={() => setShowAIAssistant(true)}
                className="w-full mb-6 flex items-center justify-center gap-2 bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white py-3 rounded-xl font-medium transition-all"
              >
                <Sparkles size={18} />
                AI Form Studio
              </button>

              <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                {(Object.keys(FIELD_TYPE_LABELS) as FieldType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => addField(type)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left bg-ocean-800/60 hover:bg-ocean-700/60 border border-ocean-700/40 hover:border-teal-500/30 text-slate-300 hover:text-white transition-all duration-150 text-xs font-medium"
                  >
                    <span className="text-teal-500 flex-shrink-0">
                      <FieldIcon type={type} />
                    </span>
                    {FIELD_TYPE_LABELS[type]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <AIHelpers
              title={title}
              description={description}
              formMode={formMode}
              fields={fields}
              onPickTitle={handleTitleChange}
              onAddField={addSuggestedField}
            />
            {formMode === "multi_step" && fields.length > 0 && (
              <StepManager
                steps={stepList}
                counts={stepCounts}
                onRename={renameStep}
                onDescribe={describeStep}
                onMove={moveStep}
                onAdd={addStep}
                onRemove={removeStep}
              />
            )}
            {fields.length === 0 ? (
              <div className="glass-card p-16 text-center border-dashed border-ocean-600/40">
                <p className="text-slate-500 text-sm">
                  No fields yet. Add fields from the palette on the left or use AI Assistant.
                </p>
              </div>
            ) : (
              fields.map((field, index) => (
                <div
                  key={field.id}
                  onDragOver={(e) => dragId && e.preventDefault()}
                  onDrop={() => dropOn(field.id)}
                  className={dragId === field.id ? "opacity-40" : ""}
                >
                <FormField
                  field={field}
                  formTitle={title}
                  showStep={formMode === "multi_step"}
                  stepNames={stepList.map((s) => s.name)}
                  onDuplicate={() => duplicateField(field.id)}
                  dragHandle={{
                    draggable: true,
                    onDragStart: (e) => {
                      e.dataTransfer.effectAllowed = "move";
                      setDragId(field.id);
                    },
                    onDragEnd: () => setDragId(null),
                  }}
                  isFirst={index === 0}
                  isLast={index === fields.length - 1}
                  onUpdate={(updates) => updateField(field.id, updates)}
                  onRemove={() => removeField(field.id)}
                  onMove={(direction) => moveField(field.id, direction)}
                />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === "preview" && (
        <div className="max-w-4xl mx-auto w-full space-y-4">
          <div className="glass-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-mono uppercase tracking-wider text-slate-500">Theme</p>
              <p className="text-xs text-slate-500">This is exactly what people will see. Try it out.</p>
            </div>
            <ThemePicker value={theme} onChange={setTheme} compact />
          </div>

          <FormPageShell form={previewForm} preview>
            {fields.length === 0 ? (
              <p className="ft-muted text-center text-sm py-10">
                Add fields in the Build tab to preview the form.
              </p>
            ) : (
              <PublicFormClient key={`${formMode}-${theme}`} form={previewForm} preview />
            )}
          </FormPageShell>
        </div>
      )}

      {activeTab === "settings" && (
        <div className="max-w-2xl space-y-5">
          <div className="glass-card p-6 space-y-5">
            <h3 className="font-display font-bold text-white">Form Settings</h3>

            <div>
              <label className="form-label">Description</label>
              <textarea
                rows={3}
                className="form-input resize-none"
                placeholder="What is this form for? This appears on the public form page."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div>
              <label className="form-label">Visibility</label>
              <select
                className="form-input"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as "public" | "private")}
              >
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
            </div>

            <div className="rounded-xl border border-ocean-700/60 p-4 space-y-3">
              <Toggle
                checked={requiresReview}
                onChange={setRequiresReview}
                title="Admin review"
                hint="Submissions wait for approval. Off means they are accepted straight away."
              />
              <div className="border-t border-ocean-700/40" />
              <Toggle
                checked={generateQr}
                onChange={setGenerateQr}
                title="QR code"
                hint="Create a QR code people can scan to open this form."
              />
            </div>

            <div>
              <label className="form-label">Theme</label>
              <ThemePicker value={theme} onChange={setTheme} />
              <p className="text-xs text-slate-500 mt-2">
                Open the Preview tab to see it with your real questions.
              </p>
            </div>

            <div>
              <label className="form-label">Form Layout</label>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setFormMode("single_page")}
                  className={`px-4 py-2 rounded-xl border text-sm ${
                    formMode === "single_page" ? "border-teal-400 bg-teal-500/10 text-teal-300" : "border-white/10 text-slate-400 hover:text-white"
                  }`}
                >
                  Single Page
                </button>
                <button
                  type="button"
                  onClick={() => setFormMode("multi_step")}
                  className={`px-4 py-2 rounded-xl border text-sm ${
                    formMode === "multi_step" ? "border-teal-400 bg-teal-500/10 text-teal-300" : "border-white/10 text-slate-400 hover:text-white"
                  }`}
                >
                  Multi Step
                </button>
              </div>
            </div>

            <div>
              <label className="form-label">URL Slug</label>
              <div className="flex items-center gap-0">
                <span className="px-3 py-3 bg-ocean-900 border border-r-0 border-ocean-600 rounded-l-lg text-slate-500 text-sm font-mono">
                  /f/
                </span>
                <input
                  type="text"
                  className="form-input rounded-l-none flex-1"
                  value={slug}
                  onChange={(e) => handleSlugChange(e.target.value)}
                  placeholder="your-form-slug"
                />
              </div>
            </div>

            <div className="rounded-xl border border-ocean-700/60 p-4 space-y-4">
              <div>
                <p className="text-sm text-white">Schedule and limits</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Times use your device clock. Leave any of these empty for no limit.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="form-label text-xs">Opens</label>
                  <input
                    type="datetime-local"
                    className="form-input"
                    value={opensAt}
                    onChange={(e) => setOpensAt(e.target.value)}
                  />
                </div>
                <div>
                  <label className="form-label text-xs">Closes (deadline)</label>
                  <input
                    type="datetime-local"
                    className="form-input"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="form-label text-xs">Maximum responses</label>
                <input
                  type="number"
                  min={1}
                  className="form-input"
                  value={maxResponses}
                  onChange={(e) => setMaxResponses(e.target.value)}
                  placeholder="Unlimited"
                />
                <p className="text-xs text-slate-500 mt-1.5">
                  The form closes by itself once this many people have responded.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-ocean-700/60 p-4 space-y-3">
              <div>
                <p className="text-sm text-white">AI review guidance</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tell the AI what a strong application looks like for this form. It uses this when you run a review.
                </p>
              </div>
              <textarea
                rows={4}
                className="form-input resize-none"
                value={reviewGuidance}
                onChange={(e) => setReviewGuidance(e.target.value)}
                placeholder="Example: Prefer applicants with hands-on coastal or GIS experience. A clear project idea matters more than grades. Flag anyone outside Nigeria."
              />
            </div>

            <div className="rounded-xl border border-ocean-700/60 p-4 space-y-4">
              <div>
                <p className="text-sm text-white">After submission</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  What people see once they submit. Leave empty to use the default message.
                </p>
              </div>

              <div>
                <label className="form-label text-xs">Thank you title</label>
                <input
                  type="text"
                  className="form-input"
                  value={successTitle}
                  onChange={(e) => setSuccessTitle(e.target.value)}
                  placeholder="Application Received"
                />
              </div>

              <div>
                <label className="form-label text-xs">Thank you message</label>
                <textarea
                  rows={3}
                  className="form-input resize-none"
                  value={successMessage}
                  onChange={(e) => setSuccessMessage(e.target.value)}
                  placeholder="Your submission has been received. We will be in touch."
                />
              </div>

              <div>
                <label className="form-label text-xs">Redirect to a link afterwards (optional)</label>
                <input
                  type="url"
                  className="form-input"
                  value={redirectUrl}
                  onChange={(e) => setRedirectUrl(e.target.value)}
                  placeholder="https://"
                />
              </div>
            </div>

            {isEdit && (
              <div>
                <label className="form-label">Public Link</label>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={`${
                      typeof window !== "undefined" ? window.location.origin : "https://omsp.org"
                    }/f/${slug}`}
                    className="form-input flex-1 text-slate-400 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={copyPublicLink}
                    className="btn-ghost text-sm px-4 py-2.5 flex-shrink-0"
                  >
                    {copyText}
                  </button>
                  <a
                    href={`/f/${slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-ghost text-sm px-4 py-2.5 flex-shrink-0"
                  >
                    Open
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="glass-card p-6 space-y-5">
            <div>
              <h3 className="font-display font-bold text-white">Approval & Rejection Emails</h3>
              <p className="text-slate-500 text-sm mt-1">
                Configure the automatic emails sent when submissions for this form are approved or rejected.
              </p>
            </div>

            {/* Approval Email Section */}
            <div className="rounded-xl border border-ocean-700/50 bg-ocean-900/40 p-5 space-y-4">
              <div>
                <label className="form-label">Send Approval Email</label>
                <select
                  className="form-input"
                  value={approvalEmailEnabled ? "yes" : "no"}
                  onChange={(e) => setApprovalEmailEnabled(e.target.value === "yes")}
                >
                  <option value="yes">Yes, send approval email</option>
                  <option value="no">No, do not send approval email</option>
                </select>
              </div>

              <div>
                <label className="form-label">Approval Email Subject</label>
                <input
                  type="text"
                  className="form-input"
                  value={approvalEmailSubject}
                  onChange={(e) => setApprovalEmailSubject(e.target.value)}
                  placeholder="Your submission has been approved"
                />
              </div>

              <div>
                <label className="form-label">Approval Email Message</label>
                <textarea
                  rows={8}
                  className="form-input resize-y"
                  value={approvalEmailMessage}
                  onChange={(e) => setApprovalEmailMessage(e.target.value)}
                  placeholder={`Hello {{name}},

Your submission for {{form_title}} has been approved.

You can now proceed with the next step here:
https://example.com

Regards,
{{site_name}} Team`}
                />
              </div>
            </div>

            {/* Rejection Email Section */}
            <div className="rounded-xl border border-ocean-700/50 bg-ocean-900/40 p-5 space-y-4">
              <div>
                <label className="form-label">Send Rejection Email</label>
                <select
                  className="form-input"
                  value={rejectionEmailEnabled ? "yes" : "no"}
                  onChange={(e) => setRejectionEmailEnabled(e.target.value === "yes")}
                >
                  <option value="yes">Yes, send rejection email</option>
                  <option value="no">No, do not send rejection email</option>
                </select>
              </div>

              <div>
                <label className="form-label">Rejection Email Subject</label>
                <input
                  type="text"
                  className="form-input"
                  value={rejectionEmailSubject}
                  onChange={(e) => setRejectionEmailSubject(e.target.value)}
                  placeholder="Update on your submission"
                />
              </div>

              <div>
                <label className="form-label">Rejection Email Message</label>
                <textarea
                  rows={8}
                  className="form-input resize-y"
                  value={rejectionEmailMessage}
                  onChange={(e) => setRejectionEmailMessage(e.target.value)}
                  placeholder={`Hello {{name}},

Thank you for submitting {{form_title}}.

After review, we are unable to approve your submission at this time.

Reason:
{{review_note}}

Regards,
{{site_name}} Team`}
                />
              </div>
            </div>

            <div className="rounded-xl border border-teal-500/20 bg-teal-500/10 p-4">
              <p className="text-teal-300 text-sm font-medium mb-2">Available placeholders</p>
              <p className="text-slate-400 text-xs leading-6 font-mono">
                {"{{name}}"} {"{{email}}"} {"{{form_title}}"} {"{{status}}"} {"{{review_note}}"} {"{{organization_name}}"} {"{{site_name}}"}
              </p>
            </div>
          </div>

          {generateQr && slug && (
            <div className="glass-card p-6">
              <h3 className="font-display font-bold text-white mb-3">Form QR Code</h3>
              <p className="text-slate-400 text-sm mb-4">This QR code opens the public form link.</p>
              <QRCodePreview slug={slug} />
            </div>
          )}

          {isEdit && (
            <div className="glass-card p-6 border-red-500/20">
              <h3 className="font-display font-bold text-red-400 mb-3">Danger Zone</h3>
              <p className="text-slate-400 text-sm mb-5">
                Deleting this form will permanently remove all submissions. This cannot be undone.
              </p>
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                disabled={saving}
                className="px-5 py-2.5 rounded-lg text-red-400 hover:text-white hover:bg-red-500/15 border border-red-500/30 text-sm font-medium transition-all"
              >
                Delete Form
              </button>
            </div>
          )}
        </div>
      )}

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/20 bg-ocean-950 shadow-2xl">
            <div className="border-b border-ocean-700/50 px-6 py-5">
              <h2 className="font-display text-xl font-bold text-white">Delete Form</h2>
              <p className="mt-2 text-sm text-slate-500">This action cannot be undone.</p>
            </div>

            <div className="px-6 py-5">
              <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4">
                <p className="text-sm text-slate-300 leading-7">
                  Permanently delete this form and all associated submissions?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-ocean-700/50 px-6 py-4">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={saving}
                className="btn-ghost text-sm px-4 py-2"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="px-5 py-2.5 rounded-lg bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/20 text-sm font-medium transition-all disabled:opacity-50"
              >
                {saving ? "Deleting..." : "Delete Form"}
              </button>
            </div>
          </div>
        </div>
      )}

      <AIFormAssistant
        isOpen={showAIAssistant}
        onClose={() => setShowAIAssistant(false)}
        onApply={handleBlueprintApply}
      />
    </div>
  );
}

function QRCodePreview({ slug }: { slug: string }) {
  const [qrCode, setQrCode] = useState("");

  useEffect(() => {
    async function makeQr() {
      const url = `${window.location.origin}/f/${slug}`;
      const qr = await QRCode.toDataURL(url);
      setQrCode(qr);
    }
    makeQr();
  }, [slug]);

  if (!qrCode) return null;

  return (
    <div>
      <img
        src={qrCode}
        alt="Form QR Code"
        className="w-52 h-52 rounded-xl border border-ocean-700 bg-white p-2"
      />
      <a
        href={qrCode}
        download={`${slug}-form-qr.png`}
        className="btn-primary inline-block mt-4 px-5 py-2"
      >
        Download QR
      </a>
    </div>
  );
}

function FieldIcon({ type }: { type: FieldType }) {
  const icons: Record<FieldType, string> = {
    text: "T",
    textarea: "¶",
    email: "@",
    phone: "#",
    select: "▾",
    radio: "◉",
    checkbox: "☑",
    date: "▦",
    file: "↥",
    number: "1",
    url: "↗",
    header: "H",
  };

  return (
    <span className="font-mono text-xs w-4 text-center">
      {icons[type] ?? "?"}
    </span>
  );
}