"use client";

import { useMemo, useState } from "react";
import { createBrowserClient } from "@/lib/supabase";
import type { FormWithFields, FormField } from "@/types";

interface PublicFormClientProps {
  form: FormWithFields;
}

type FieldValue = string | string[] | File | null;
type FieldValues = Record<string, FieldValue>;
type Status = "idle" | "loading" | "success" | "error" | "duplicate";
type FormMode = "single_page" | "multi_step";

type StepGroup = {
  title: string;
  description: string;
  fields: FormField[];
};

export default function PublicFormClient({ form }: PublicFormClientProps) {
  const [values, setValues] = useState<FieldValues>({});
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [step, setStep] = useState(0);
  const [consent, setConsent] = useState(false);

  const formMode: FormMode = form.form_mode ?? "single_page";
  const isMultiStep = formMode === "multi_step";

  const steps = useMemo<StepGroup[]>((() => {
    const groups: Record<string, FormField[]> = {};

    for (const field of form.form_fields) {
      const stepName = field.step?.trim() || "General";

      if (!groups[stepName]) {
        groups[stepName] = [];
      }

      groups[stepName].push(field);
    }

    const configured = Array.isArray(form.steps) ? form.steps : [];
    const order = configured.map((s) => s.name);

    // Steps follow the order set in the builder; any others follow in field order.
    const names = [
      ...order.filter((name) => groups[name]),
      ...Object.keys(groups).filter((name) => !order.includes(name)),
    ];

    const result = names.map((title) => ({
      title,
      description: configured.find((s) => s.name === title)?.description ?? "",
      fields: groups[title],
    }));

    return result.length
      ? result
      : [{ title: "General", description: "", fields: [] }];
  }) as () => StepGroup[], [form.form_fields, form.steps]);

  const currentStep = steps[step] ?? { title: "General", description: "", fields: [] };
  const visibleFields = isMultiStep ? currentStep.fields : form.form_fields;
  const isLastStep = step === steps.length - 1;

  const requiredFields = useMemo(
    () => form.form_fields.filter((field) => field.required),
    [form.form_fields]
  );

  const completedRequired = useMemo(() => {
    return requiredFields.filter((field) => {
      const val = values[field.id];

      return !(
        !val ||
        (Array.isArray(val) && val.length === 0) ||
        (typeof val === "string" && val.trim() === "")
      );
    }).length;
  }, [requiredFields, values]);

  const progress =
    requiredFields.length === 0
      ? 100
      : Math.round((completedRequired / requiredFields.length) * 100);

  function getFieldIndex(fieldId: string) {
    const questions = form.form_fields.filter((f) => f.field_type !== "header");
    const index = questions.findIndex((field) => field.id === fieldId);
    return index >= 0 ? index : 0;
  }

  function handleChange(fieldId: string, value: FieldValue) {
    setValues((prev) => ({ ...prev, [fieldId]: value }));
  }

  function handleCheckboxChange(
    fieldId: string,
    option: string,
    checked: boolean
  ) {
    const current = (values[fieldId] as string[]) ?? [];
    const updated = checked
      ? [...current, option]
      : current.filter((value) => value !== option);

    setValues((prev) => ({ ...prev, [fieldId]: updated }));
  }

  function validateFields(fieldsToValidate: FormField[]) {
    for (const field of fieldsToValidate) {
      if (field.field_type === "header") continue;

      const typed = values[field.id];

      if (typeof typed === "string" && typed.trim() !== "") {
        const text = typed.trim();
        let problem = "";

        if (field.min_length && text.length < field.min_length) {
          problem = `"${field.label}" must be at least ${field.min_length} characters.`;
        } else if (field.max_length && text.length > field.max_length) {
          problem = `"${field.label}" must be at most ${field.max_length} characters.`;
        } else if (field.field_type === "number" && !Number.isFinite(Number(text))) {
          problem = `"${field.label}" must be a number.`;
        } else if (field.field_type === "url" && !/^https?:\/\/\S+\.\S+/i.test(text)) {
          problem = `"${field.label}" must be a full link starting with https://`;
        }

        if (problem) {
          setErrorMsg(problem);
          setStatus("error");
          return false;
        }
      }

      if (!field.required) continue;

      const val = values[field.id];

      const isEmpty =
        !val ||
        (Array.isArray(val) && val.length === 0) ||
        (typeof val === "string" && val.trim() === "");

      if (isEmpty) {
        setErrorMsg(`"${field.label}" is required.`);
        setStatus("error");
        return false;
      }
    }

    setErrorMsg("");
    if (status === "error") setStatus("idle");
    return true;
  }

  function goNext() {
    if (!validateFields(currentStep.fields)) return;

    setStep((current) => Math.min(current + 1, steps.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goBack() {
    setErrorMsg("");
    if (status === "error") setStatus("idle");

    setStep((current) => Math.max(current - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadFile(field: FormField, file: File) {
    const supabase = createBrowserClient();

    const fileExt = file.name.split(".").pop()?.toLowerCase() ?? "file";
    const safeFileName = `${crypto.randomUUID()}.${fileExt}`;
    const filePath = `forms/${form.id}/${field.id}/${safeFileName}`;

    const { error } = await supabase.storage
      .from("form-uploads")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      console.error("Supabase file upload error:", error);
      throw new Error(`Failed to upload "${field.label}": ${error.message}`);
    }

    return filePath;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!validateFields(form.form_fields)) return;

    if (!consent) {
      setErrorMsg(
        "Please confirm that you have read the Privacy Policy before submitting."
      );
      setStatus("error");
      return;
    }

    setStatus("loading");
    setErrorMsg("");

    try {
      const serializedValues: Record<string, string> = {};

      for (const field of form.form_fields) {
        if (field.field_type === "header") continue;

        const val = values[field.id];

        if (!val) {
          serializedValues[field.id] = "";
          continue;
        }

        if (field.field_type === "file" && val instanceof File) {
          const ext = val.name.split(".").pop()?.toLowerCase();
          const allowed = field.accepted_types ?? [];

          if (allowed.length && (!ext || !allowed.includes(ext))) {
            throw new Error(
              `"${field.label}" must be one of: ${allowed
                .join(", ")
                .toUpperCase()}`
            );
          }

          const maxSizeMB = field.max_size_mb ?? 5;
          const maxSize = maxSizeMB * 1024 * 1024;

          if (val.size > maxSize) {
            throw new Error(`"${field.label}" must not exceed ${maxSizeMB}MB`);
          }

          const filePath = await uploadFile(field, val);
          serializedValues[field.id] = filePath;
          continue;
        }

        serializedValues[field.id] = Array.isArray(val)
          ? val.join(", ")
          : String(val);
      }

      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form_id: form.id,
          values: serializedValues,
          consent: true,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const message =
          data?.message ||
          data?.error ||
          "Something went wrong. Please try again.";

        if (
          res.status === 409 ||
          message.toLowerCase().includes("already submitted")
        ) {
          setStatus("duplicate");
          setErrorMsg(message);
          return;
        }

        setErrorMsg(message);
        setStatus("error");
        return;
      }

      setStatus("success");

      if (form.redirect_url) {
        setTimeout(() => {
          window.location.href = form.redirect_url as string;
        }, 2500);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong.");
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <ResultCard
        type="success"
        title={form.success_title?.trim() || "Application Received"}
        message={
          form.success_message?.trim() ||
          "Your submission has been received. The OMSP team will review it and contact you with the next steps."
        }
      />
    );
  }

  if (status === "duplicate") {
    return (
      <ResultCard
        type="warning"
        title="Already Submitted"
        message="You have already submitted this form. Only one response is allowed per applicant."
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {isMultiStep ? (
        <div className="border border-ocean-600/80 border-t-[4px] border-t-sand-300 bg-ocean-800 p-5 sm:p-6">
          <div className="mb-4">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-sand-300">
              Step {step + 1} of {steps.length}
            </p>

            <h2 className="mt-2 font-display text-2xl text-white">
              {currentStep.title}
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              {currentStep.description || "Complete this section to continue."}
            </p>
          </div>

          <div className="flex gap-2">
            {steps.map((stepItem, index) => (
              <div
                key={`${stepItem.title}-${index}`}
                className={`h-1.5 flex-1 rounded-full transition-all ${
                  index <= step ? "bg-teal-400" : "bg-white/10"
                }`}
                title={stepItem.title}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="border border-ocean-600/80 border-t-[4px] border-t-sand-300 bg-ocean-800 p-5 sm:p-6">
          <div className="mb-2 flex justify-between text-xs text-slate-500">
            <span>Application progress</span>
            <span>{progress}%</span>
          </div>

          <div className="h-1.5 overflow-hidden bg-white/10">
            <div
              className="h-full bg-sand-300 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {visibleFields.map((field) => (
        <Field
          key={field.id}
          field={field}
          index={getFieldIndex(field.id)}
          value={values[field.id]}
          onChange={(value: FieldValue) => handleChange(field.id, value)}
          onCheckboxChange={(option: string, checked: boolean) =>
            handleCheckboxChange(field.id, option, checked)
          }
        />
      ))}

      {status === "error" && errorMsg && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3">
          <p className="text-sm leading-relaxed text-red-300">{errorMsg}</p>
        </div>
      )}

      <div className="border border-ocean-600/70 bg-ocean-900 p-5">
        {(!isMultiStep || isLastStep) && (
          <label className="mb-4 flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-slate-300">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-sand-300"
              required
            />

            <span>
              I have read the{" "}
              <a
                href="/privacy"
                target="_blank"
                rel="noreferrer"
                className="text-sand-300 underline underline-offset-2"
              >
                Privacy Policy
              </a>{" "}
              and I consent to OMSP storing and reviewing my response for
              membership and opportunity-related purposes.
            </span>
          </label>
        )}

        {isMultiStep ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={step === 0 || status === "loading"}
              onClick={goBack}
              className="btn-line !py-3"
            >
              Back
            </button>

            {isLastStep ? (
              <SubmitButton status={status} />
            ) : (
              <button
                type="button"
                disabled={status === "loading"}
                onClick={goNext}
                className="btn-sand"
              >
                Continue
              </button>
            )}
          </div>
        ) : (
          <SubmitButton status={status} fullWidth />
        )}

      </div>
    </form>
  );
}

function SubmitButton({
  status,
  fullWidth = false,
}: {
  status: Status;
  fullWidth?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={status === "loading"}
      className={`btn-primary justify-center py-3 text-base disabled:cursor-not-allowed disabled:opacity-60 ${
        fullWidth ? "w-full" : "px-6"
      }`}
    >
      {status === "loading" ? (
        <span className="flex items-center gap-2">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          Submitting application...
        </span>
      ) : (
        "Submit Application"
      )}
    </button>
  );
}

interface FieldProps {
  field: FormField;
  index: number;
  value: FieldValue | undefined;
  onChange: (value: FieldValue) => void;
  onCheckboxChange: (option: string, checked: boolean) => void;
}

function Field({
  field,
  index,
  value,
  onChange,
  onCheckboxChange,
}: FieldProps) {
  if (field.field_type === "header") {
    return (
      <div className="border-l-4 border-sand-300 bg-ocean-800/60 px-5 py-4">
        <h3 className="font-display text-xl text-white">{field.label}</h3>
        {field.help_text && (
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-300">
            {field.help_text}
          </p>
        )}
      </div>
    );
  }

  const help = field.help_text ? (
    <p className="-mt-1 mb-3 whitespace-pre-line text-xs leading-relaxed text-slate-400">
      {field.help_text}
    </p>
  ) : null;

  const label = (
    <label
      htmlFor={field.id}
      className="mb-3 block text-sm font-semibold leading-relaxed text-white"
    >
      <span className="mr-2 inline-flex h-6 w-6 items-center justify-center bg-sand-300 font-mono text-xs font-bold text-ink">
        {index + 1}
      </span>
      {field.label}
      {field.required && <span className="ml-1 text-red-400">*</span>}
    </label>
  );

  return (
    <div className="border border-ocean-600/70 bg-ocean-900 p-5 transition duration-200 hover:border-sand-300/60">
      {renderField()}
    </div>
  );

  function renderField() {
    switch (field.field_type) {
      case "textarea":
        return (
          <div>
            {label}
            {help}
            <textarea
              id={field.id}
              required={field.required}
              rows={5}
              minLength={field.min_length ?? undefined}
              maxLength={field.max_length ?? undefined}
              className="form-input w-full resize-none"
              placeholder={field.placeholder ?? ""}
              value={(value as string) ?? ""}
              onChange={(e) => onChange(e.target.value)}
            />
          </div>
        );

      case "select":
        return (
          <div>
            {label}
            {help}
            <select
              id={field.id}
              required={field.required}
              className="form-input w-full"
              value={(value as string) ?? ""}
              onChange={(e) => onChange(e.target.value)}
            >
              <option value="">Select an option</option>
              {(field.options ?? []).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        );

      case "radio":
        return (
          <fieldset>
            <legend className="mb-3 block text-sm font-semibold leading-relaxed text-white">
              <span className="mr-2 inline-flex h-6 w-6 items-center justify-center bg-sand-300 font-mono text-xs font-bold text-ink">
                {index + 1}
              </span>
              {field.label}
              {field.required && <span className="ml-1 text-red-400">*</span>}
            </legend>
            {help}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(field.options ?? []).map((option) => {
                const checked = (value as string) === option;

                return (
                  <label
                    key={option}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${
                      checked
                        ? "border-teal-400/50 bg-teal-500/10"
                        : "border-white/10 bg-ocean-950/40 hover:border-white/20"
                    }`}
                  >
                    <input
                      type="radio"
                      name={field.id}
                      value={option}
                      required={field.required}
                      checked={checked}
                      onChange={() => onChange(option)}
                      className="h-4 w-4 border-ocean-600 bg-ocean-800 text-sand-300 focus:ring-sand-300/30 focus:ring-offset-0"
                    />
                    <span className="text-sm text-slate-200">{option}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        );

      case "checkbox":
        return (
          <fieldset>
            <legend className="mb-3 block text-sm font-semibold leading-relaxed text-white">
              <span className="mr-2 inline-flex h-6 w-6 items-center justify-center bg-sand-300 font-mono text-xs font-bold text-ink">
                {index + 1}
              </span>
              {field.label}
              {field.required && <span className="ml-1 text-red-400">*</span>}
            </legend>
            {help}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(field.options ?? []).map((option) => {
                const checked = ((value as string[]) ?? []).includes(option);

                return (
                  <label
                    key={option}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${
                      checked
                        ? "border-teal-400/50 bg-teal-500/10"
                        : "border-white/10 bg-ocean-950/40 hover:border-white/20"
                    }`}
                  >
                    <input
                      type="checkbox"
                      value={option}
                      checked={checked}
                      onChange={(e) =>
                        onCheckboxChange(option, e.target.checked)
                      }
                      className="h-4 w-4 rounded border-ocean-600 bg-ocean-800 text-sand-300 focus:ring-sand-300/30 focus:ring-offset-0"
                    />
                    <span className="text-sm text-slate-200">{option}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        );

      case "date":
        return (
          <div>
            {label}
            {help}
            <input
              id={field.id}
              type="date"
              required={field.required}
              className="form-input w-full"
              value={(value as string) ?? ""}
              onChange={(e) => onChange(e.target.value)}
            />
          </div>
        );

      case "file": {
        const acceptedTypes = field.accepted_types?.length
          ? field.accepted_types
          : ["pdf", "doc", "docx", "jpg", "jpeg", "png"];

        const acceptValue = acceptedTypes.map((type) => `.${type}`).join(",");

        return (
          <div>
            {label}
            {help}

            <div className="rounded-xl border border-dashed border-white/15 bg-ocean-950/40 p-4">
              <input
                id={field.id}
                type="file"
                required={field.required}
                accept={acceptValue}
                className="block w-full cursor-pointer rounded-lg text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-sand-300 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-ink hover:file:bg-sand-400"
                onChange={(e) => onChange(e.target.files?.[0] ?? null)}
              />

              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                Allowed: {acceptedTypes.join(", ").toUpperCase()} • Max:{" "}
                {field.max_size_mb ?? 5}MB
              </p>
            </div>
          </div>
        );
      }

      default:
        return (
          <div>
            {label}
            {help}
            <input
              id={field.id}
              type={
                field.field_type === "email"
                  ? "email"
                  : field.field_type === "phone"
                  ? "tel"
                  : field.field_type === "number"
                  ? "number"
                  : field.field_type === "url"
                  ? "url"
                  : "text"
              }
              inputMode={field.field_type === "number" ? "decimal" : undefined}
              step={field.field_type === "number" ? "any" : undefined}
              minLength={field.min_length ?? undefined}
              maxLength={field.max_length ?? undefined}
              required={field.required}
              className="form-input w-full"
              placeholder={field.placeholder ?? ""}
              value={(value as string) ?? ""}
              onChange={(e) => onChange(e.target.value)}
            />
          </div>
        );
    }
  }
}

function ResultCard({
  type,
  title,
  message,
}: {
  type: "success" | "warning";
  title: string;
  message: string;
}) {
  const isSuccess = type === "success";

  return (
    <div className="border-2 border-ink bg-ocean-800 p-10 text-center shadow-[8px_8px_0_0_#e8c48a] sm:p-14">
      <div
        className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full ${
          isSuccess ? "bg-teal-500/15" : "bg-amber-500/15"
        }`}
      >
        {isSuccess ? (
          <svg
            className="h-8 w-8 text-sand-300"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m4.5 12.75 6 6 9-13.5"
            />
          </svg>
        ) : (
          <svg
            className="h-8 w-8 text-amber-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
            />
          </svg>
        )}
      </div>

      <h2 className="mb-3 font-display text-3xl text-white">
        {title}
      </h2>

      <p className="mx-auto max-w-md leading-relaxed text-slate-300">
        {message}
      </p>

      <a
        href="/opportunities"
        className="btn-line mt-8"
      >
        View Other Opportunities
      </a>
    </div>
  );
}