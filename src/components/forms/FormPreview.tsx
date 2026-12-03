import type { FormFieldDraft, FormStep } from "@/types";

interface FormPreviewProps {
  title:       string;
  description: string;
  fields:      FormFieldDraft[];
  formMode?:   "single_page" | "multi_step";
  steps?:      FormStep[];
}

export default function FormPreview({ title, description, fields, formMode = "single_page", steps = [] }: FormPreviewProps) {
  const multi = formMode === "multi_step";
  let questionNo = 0;
  return (
    <div className="glass-card p-8">
      {/* Preview badge */}
      <div className="flex items-center gap-2 mb-6 pb-4 border-b border-ocean-700/40">
        <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
        <span className="font-mono text-xs text-slate-500 uppercase tracking-wider">Preview Mode</span>
      </div>

      {/* Form header */}
      <div className="mb-8">
        <h2 className="font-display text-2xl font-bold text-white">{title}</h2>
        {description && (
          <p className="text-slate-300 mt-3 leading-relaxed text-sm">{description}</p>
        )}
      </div>

      {fields.length === 0 ? (
        <p className="text-slate-600 text-sm text-center py-8">
          Add fields in the Build tab to preview the form.
        </p>
      ) : (
        <div className="space-y-5">
          {fields.map((field, i) => {
            const stepName = field.step || "General";
            const startsStep = multi && (i === 0 || (fields[i - 1].step || "General") !== stepName);
            const meta = steps.find((s) => s.name === stepName);
            if (field.field_type !== "header") questionNo += 1;

            return (
              <div key={field.id} className="space-y-5">
                {startsStep && (
                  <div className="pt-2 border-t border-ocean-700/40">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-teal-400 mt-4">
                      {stepName}
                    </p>
                    {meta?.description && (
                      <p className="text-slate-400 text-xs mt-1">{meta.description}</p>
                    )}
                  </div>
                )}
                <PreviewField field={field} number={field.field_type === "header" ? 0 : questionNo} />
              </div>
            );
          })}

          <div className="pt-4">
            <div className="w-full py-3.5 rounded-lg bg-teal-500/20 border border-teal-500/30
                            text-teal-400 text-sm font-medium text-center cursor-not-allowed select-none">
              Submit (Preview Only)
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PreviewField({ field }: { field: FormFieldDraft; number?: number }) {
  if (field.field_type === "header") {
    return (
      <div className="border-l-4 border-teal-500/60 pl-4 py-1">
        <h3 className="font-display text-lg text-white">{field.label}</h3>
        {field.help_text && (
          <p className="text-slate-400 text-sm mt-1 whitespace-pre-line">{field.help_text}</p>
        )}
      </div>
    );
  }

  const labelEl = (
    <label className="form-label flex items-center gap-1">
      {field.label}
      {field.required && <span className="text-red-400 text-xs">*</span>}
    </label>
  );

  const help = field.help_text ? (
    <p className="text-slate-500 text-xs mb-2 whitespace-pre-line">{field.help_text}</p>
  ) : null;

  switch (field.field_type) {
    case "textarea":
      return (
        <div>
          {labelEl}
          {help}
          <textarea
            disabled rows={4}
            className="form-input resize-none cursor-not-allowed opacity-70"
            placeholder={field.placeholder ?? ""}
          />
        </div>
      );

    case "select":
      return (
        <div>
          {labelEl}
          {help}
          <select disabled className="form-input cursor-not-allowed opacity-70">
            <option value="">Select an option</option>
            {(field.options ?? []).map((opt) => (
              <option key={opt}>{opt}</option>
            ))}
          </select>
        </div>
      );

    case "radio":
      return (
        <div>
          {labelEl}
          {help}
          <div className="space-y-2 mt-1">
            {(field.options ?? []).map((opt) => (
              <label key={opt} className="flex items-center gap-2.5 cursor-not-allowed">
                <input type="radio" disabled
                  className="w-4 h-4 border-ocean-600 bg-ocean-800 text-teal-500 opacity-60" />
                <span className="text-slate-300 text-sm">{opt}</span>
              </label>
            ))}
          </div>
        </div>
      );

    case "checkbox":
      return (
        <div>
          {labelEl}
          {help}
          <div className="space-y-2 mt-1">
            {(field.options ?? []).map((opt) => (
              <label key={opt} className="flex items-center gap-2.5 cursor-not-allowed">
                <input type="checkbox" disabled
                  className="w-4 h-4 rounded border-ocean-600 bg-ocean-800 text-teal-500 opacity-60" />
                <span className="text-slate-300 text-sm">{opt}</span>
              </label>
            ))}
          </div>
        </div>
      );

    case "date":
      return (
        <div>
          {labelEl}
          {help}
          <input type="date" disabled className="form-input cursor-not-allowed opacity-70" />
        </div>
      );

    case "file": {
        const acceptedTypes = field.accepted_types?.length
          ? field.accepted_types
          : ["pdf", "doc", "docx", "jpg", "jpeg", "png"];

        const acceptValue = acceptedTypes.map((t) => `.${t}`).join(",");

        return (
          <div>
            {labelEl}
            {help}
          {help}

            <input
              type="file"
              disabled
              accept={acceptValue}
              className="form-input cursor-not-allowed opacity-70"
            />

            <p className="text-slate-600 text-xs mt-1.5">
              Allowed: {acceptedTypes.join(", ").toUpperCase()} • Max:{" "}
              {field.max_size_mb ?? 5}MB
            </p>
          </div>
        );
      }
    default: // text, email, phone
      return (
        <div>
          {labelEl}
          {help}
          <input
            type={field.field_type === "email" ? "email" : field.field_type === "phone" ? "tel" : field.field_type === "number" ? "number" : field.field_type === "url" ? "url" : "text"}
            disabled
            className="form-input cursor-not-allowed opacity-70"
            placeholder={field.placeholder ?? ""}
          />
        </div>
      );
  }
}
