/**
 * lib/ai-form.ts
 *
 * Cleans up a form configuration written by the AI assistant so it always
 * passes the form builder's validation. The model sometimes invents field
 * types such as "dropdown" or forgets the choices for a select field.
 */

export const ALLOWED_FIELD_TYPES = [
  "text",
  "textarea",
  "email",
  "phone",
  "select",
  "radio",
  "checkbox",
  "date",
  "file",
  "number",
  "url",
  "header",
] as const;

type FieldType = (typeof ALLOWED_FIELD_TYPES)[number];

const OPTION_TYPES = new Set<FieldType>(["select", "radio", "checkbox"]);

const TYPE_ALIASES: Record<string, FieldType> = {
  dropdown: "select",
  "drop-down": "select",
  drop_down: "select",
  choice: "select",
  single_select: "select",
  single_choice: "radio",
  multiple_choice: "checkbox",
  multi_select: "checkbox",
  multiselect: "checkbox",
  checkboxes: "checkbox",
  long_text: "textarea",
  longtext: "textarea",
  paragraph: "textarea",
  "text-area": "textarea",
  tel: "phone",
  telephone: "phone",
  mobile: "phone",
  number: "number",
  url: "url",
  link: "url",
  section: "header",
  heading: "header",
  info: "header",
  intro: "header",
  title: "header",
  string: "text",
  datetime: "date",
  upload: "file",
  attachment: "file",
};

function normaliseType(value: unknown): FieldType {
  const key = String(value ?? "").trim().toLowerCase();

  if ((ALLOWED_FIELD_TYPES as readonly string[]).includes(key)) {
    return key as FieldType;
  }

  return TYPE_ALIASES[key] ?? "text";
}

export function normaliseGeneratedFields(fields: unknown) {
  if (!Array.isArray(fields)) return [];

  return fields.map((raw: any, index: number) => {
    const field_type = normaliseType(raw?.field_type);

    let options: string[] | null = null;

    if (OPTION_TYPES.has(field_type)) {
      const cleaned = Array.isArray(raw?.options)
        ? raw.options
            .map((o: unknown) => String(o ?? "").trim())
            .filter(Boolean)
            .slice(0, 50)
        : [];

      // A choice field with no choices cannot be saved, so give it a
      // starting set the admin can edit.
      options = cleaned.length > 0 ? cleaned : ["Option 1", "Option 2"];
    }

    const isHeader = field_type === "header";
    const isText = field_type === "text" || field_type === "textarea";
    const whole = (v: unknown) => {
      const n = Math.floor(Number(v));
      return Number.isFinite(n) && n > 0 && n <= 100000 ? n : null;
    };

    let min_length = isText ? whole(raw?.min_length) : null;
    const max_length = isText ? whole(raw?.max_length) : null;
    if (min_length && max_length && min_length > max_length) min_length = null;

    return {
      label:
        String(raw?.label ?? "").trim().slice(0, 200) ||
        (isHeader ? "Section" : `Question ${index + 1}`),
      field_type,
      placeholder: !isHeader && raw?.placeholder ? String(raw.placeholder).slice(0, 200) : null,
      required: isHeader ? false : raw?.required === true,
      options,
      step: String(raw?.step ?? "").trim().slice(0, 100) || "General",
      help_text: raw?.help_text ? String(raw.help_text).trim().slice(0, 600) || null : null,
      min_length,
      max_length,
    };
  });
}

/** The builder's deadline input needs "YYYY-MM-DDTHH:mm", or nothing. */
export function normaliseDeadline(value: unknown): string | null {
  if (!value) return null;

  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return null;

  return date.toISOString().slice(0, 16);
}


// ─── Shapes the AI Form Studio returns ────────────────────────────────────────

export interface AIField {
  label: string;
  field_type: FieldType;
  required: boolean;
  placeholder: string | null;
  options: string[] | null;
  step: string;
  help_text: string | null;
  min_length: number | null;
  max_length: number | null;
}

export interface AISuggestedField extends AIField {
  reason: string;
}

export interface AIBlueprint {
  id: string;
  label: string;
  summary: string;
  title: string;
  slug: string;
  description: string;
  visibility: "public" | "private";
  requires_review: boolean;
  generate_qr: boolean;
  form_mode: "single_page" | "multi_step";
  theme: string;
  deadline: string | null;
  approval_email_enabled: boolean;
  approval_email_subject: string;
  approval_email_message: string;
  rejection_email_enabled: boolean;
  rejection_email_subject: string;
  rejection_email_message: string;
  fields: AIField[];
}

export interface AITitleSuggestion {
  title: string;
  slug: string;
}

function makeSlug(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
}

const text = (value: unknown, max: number, fallback = "") =>
  String(value ?? "").trim().slice(0, max) || fallback;

/**
 * Turns one raw AI variant into a form that is safe to load into the builder.
 * Returns null when it is too thin to be worth showing.
 */
export function normaliseBlueprint(raw: any, index: number): AIBlueprint | null {
  if (!raw || typeof raw !== "object") return null;

  let fields = normaliseGeneratedFields(raw.fields).slice(0, 40) as AIField[];
  const questions = fields.filter((f) => f.field_type !== "header");
  if (questions.length < 2) return null;

  // Keep each step's questions together, in the order the steps first appear.
  const order: string[] = [];
  for (const f of fields) if (!order.includes(f.step)) order.push(f.step);
  fields = order.flatMap((name) => fields.filter((f) => f.step === name));

  // Approval emails and the duplicate check both need an email question.
  if (!fields.some((f) => f.field_type === "email")) {
    const at = fields.findIndex((f) => f.field_type !== "header");
    fields = [
      ...fields.slice(0, at + 1),
      {
        label: "Email Address",
        field_type: "email",
        required: true,
        placeholder: "you@example.com",
        options: null,
        step: fields[at].step,
        help_text: null,
        min_length: null,
        max_length: null,
      },
      ...fields.slice(at + 1),
    ];
  }

  // Section names are always kept so the admin can switch between a single
  // page and multi step at any time. The AI only suggests a layout.
  const steps = new Set(fields.map((f) => f.step));
  const wantsSteps = raw.form_mode === "multi_step" && steps.size > 1;

  // Every step opens with a header block, even if the AI forgot one.
  if (steps.size > 1) {
    const withHeader: AIField[] = [];
    for (const name of order) {
      const group = fields.filter((f) => f.step === name);
      if (group[0]?.field_type !== "header") {
        withHeader.push({
          label: name,
          field_type: "header",
          required: false,
          placeholder: null,
          options: null,
          step: name,
          help_text: null,
          min_length: null,
          max_length: null,
        });
      }
      withHeader.push(...group);
    }
    fields = withHeader;
  }

  const title = text(raw.title, 200, "Untitled form");
  const ids = ["quick", "standard", "detailed"];

  return {
    id: text(raw.id, 20, ids[index] ?? `v${index + 1}`),
    label: text(raw.label, 40, `Version ${index + 1}`),
    summary: text(raw.summary, 300),
    title,
    slug: makeSlug(text(raw.slug, 100) || title),
    description: text(raw.description, 2000),
    visibility: raw.visibility === "private" ? "private" : "public",
    requires_review: raw.requires_review === true,
    generate_qr: raw.generate_qr === true,
    form_mode: wantsSteps ? "multi_step" : "single_page",
    theme: ["classic", "paper", "midnight", "deepsea", "aurora"].includes(raw.theme) ? raw.theme : "classic",
    deadline: normaliseDeadline(raw.deadline),
    approval_email_enabled: raw.approval_email_enabled !== false,
    approval_email_subject: text(raw.approval_email_subject, 300, "Your application has been approved"),
    approval_email_message: text(
      raw.approval_email_message,
      8000,
      "Hello {{name}}, thank you for applying. We are pleased to confirm your application has been approved."
    ),
    rejection_email_enabled: raw.rejection_email_enabled === true,
    rejection_email_subject: text(raw.rejection_email_subject, 300, "Update on your application"),
    rejection_email_message: text(
      raw.rejection_email_message,
      8000,
      "Hello {{name}}, thank you for your interest. After careful review we are unable to proceed with your application at this time."
    ),
    fields,
  };
}

export function normaliseTitles(raw: any): AITitleSuggestion[] {
  const list = Array.isArray(raw?.titles) ? raw.titles : [];

  return list
    .map((t: any) => {
      const title = text(typeof t === "string" ? t : t?.title, 200);
      return title ? { title, slug: makeSlug(title) } : null;
    })
    .filter(Boolean)
    .slice(0, 8) as AITitleSuggestion[];
}

export function normaliseOptions(raw: any, existing: string[] = []): string[] {
  const list = Array.isArray(raw?.options) ? raw.options : [];
  const have = new Set(existing.map((o) => o.toLowerCase()));
  const out: string[] = [];

  for (const o of list) {
    const value = text(o, 200);
    if (value && !have.has(value.toLowerCase())) {
      have.add(value.toLowerCase());
      out.push(value);
    }
  }

  return out.slice(0, 12);
}

export function normaliseSuggestions(raw: any): AISuggestedField[] {
  const list = Array.isArray(raw?.suggestions) ? raw.suggestions : [];
  const fields = normaliseGeneratedFields(list.slice(0, 8));

  return fields
    .map((field, i) => ({
      ...(field as AIField),
      reason: text(list[i]?.reason, 200),
    }))
    .filter((f) => f.field_type !== "header");
}
