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
  number: "text",
  url: "text",
  link: "text",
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

    return {
      label: String(raw?.label ?? "").trim() || `Question ${index + 1}`,
      field_type,
      placeholder: raw?.placeholder ? String(raw.placeholder) : null,
      required: raw?.required === true,
      options,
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
