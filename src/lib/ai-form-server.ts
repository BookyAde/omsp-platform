/**
 * lib/ai-form-server.ts
 *
 * Server-only. Talks to Gemini for the AI Form Studio: three form versions to
 * choose from, title ideas, answer options, and improvement suggestions.
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import { ALLOWED_FIELD_TYPES } from "@/lib/ai-form";

// Tried in order. If the first is busy or returns something unusable, the
// next one is used so a single model hiccup never blocks an admin.
const MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];

function parseJson(raw: string): any {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();

  return JSON.parse(cleaned);
}

export async function generateJson(prompt: string, maxTokens = 8192) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("The AI is not configured (missing GEMINI_API_KEY).");

  const genAI = new GoogleGenerativeAI(key);
  let lastError: unknown = null;

  for (const modelName of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: {
            responseMimeType: "application/json",
            temperature: attempt === 0 ? 0.7 : 0.4,
            maxOutputTokens: maxTokens,
          },
        });

        const result = await model.generateContent(prompt);
        return parseJson(result.response.text());
      } catch (error) {
        lastError = error;
        console.error(`AI ${modelName} attempt ${attempt + 1} failed:`, error);
      }
    }
  }

  throw lastError ?? new Error("The AI did not respond.");
}

const CONTEXT = `You design forms for OMSP, the Organization of Marine Science Professionals, a community in Nigeria for marine science students and early-career professionals. Their forms cover membership, programmes and workshops, event registration, mentorship, research grants and volunteering.`;

const FIELD_RULES = `Question rules:
- "field_type" must be exactly one of: ${ALLOWED_FIELD_TYPES.filter((t) => t !== "header").join(", ")}. Use "select" for a dropdown. Never invent another type.
- Every select, radio and checkbox question needs an "options" array of 3 to 8 short choices. Other types use null.
- Use "number" for counts and amounts, and "url" for website, LinkedIn, ORCID or portfolio links.
- Use "email" for email addresses, "phone" for phone numbers, "date" for dates, "file" for uploads (CVs, certificates).
- Ask only what is needed. Put easy questions first. Mark a question required only if the form cannot be processed without it.
- Write labels as plain questions or short nouns, with no numbering.`;

export function variantsPrompt(description: string, today: string) {
  return `${CONTEXT}

The admin asked for: "${description}"
Today's date is ${today}.

Design THREE different versions of this form so the admin can choose. Return JSON in this exact shape:

{
  "variants": [
    {
      "id": "quick",
      "label": "Quick",
      "summary": "One sentence on who this version suits",
      "title": "Form title",
      "description": "Two sentence introduction shown above the form",
      "visibility": "public",
      "requires_review": true,
      "generate_qr": false,
      "form_mode": "single_page",
      "theme": "classic",
      "deadline": null,
      "fields": [
        { "label": "Personal Details", "field_type": "header", "required": false, "placeholder": null, "options": null, "step": "Personal Details", "help_text": "Tell us who you are. This takes about a minute." },
        { "label": "Full Name", "field_type": "text", "required": true, "placeholder": "Your full name", "options": null, "step": "Personal Details", "help_text": "As it appears on your certificates", "min_length": null, "max_length": null }
      ],
      "approval_email_subject": "...",
      "approval_email_message": "Hello {{name}}, ...",
      "rejection_email_subject": "...",
      "rejection_email_message": "Hello {{name}}, ..."
    }
  ]
}

The three versions differ in depth:
1. id "quick", label "Quick": at most 6 questions.
2. id "standard", label "Standard": 8 to 12 questions.
3. id "detailed", label "Detailed": 12 to 20 questions.

Sections and headers:
- Every question belongs to a named section ("step"). Put each question in the section that matches its topic. General questions such as "How did you hear about us?" go in the first section, or in the last one if it holds a closing or personal-details step. Never put a question under a section it does not belong to, for example not under "Supporting Documents" unless it asks for a document.
- Start every section with one field of "field_type": "header". Its "label" is the section heading and its "help_text" is one short, friendly line telling people what the section is for. A header is not a question: required false, options null. Do not count headers toward the question totals above.
- Use "help_text" on any other question that people may find unclear (for example the format wanted, or what to include). Skip it where the label is obvious.
- For free-text answers where length matters (a project summary, a motivation statement) set "min_length" and "max_length" in characters, such as 150 and 800. Leave them null elsewhere.

Always group questions into named sections ("step"), such as "Personal Details", "Education", "Experience", "Documents". Quick may use one or two sections, the others 2 to 5. The admin chooses later whether sections show as one page or as separate steps, so form_mode is only your suggestion: pick whichever suits the form, whatever its length. A long form can be a single page and a short one can be multi step.

${FIELD_RULES}
- Every version must include an email question.
- Set requires_review true when people are applying for something that needs a decision, false for simple registration or feedback.
- Set generate_qr true only for event check-in or registration forms.
- "theme" is how the public form looks. Choose one of: "classic" (deep ocean and sand, the OMSP default), "paper" (light and formal, good for fellowships and grants), "midnight" (near black, modern), "deepsea" (animated ocean waves, good for marine events and workshops), "aurora" (animated colour glow, good for launches and conferences). Use the same theme in all three versions unless a different one clearly suits that version.
- "deadline" is null unless the admin gave a date, then use ISO format like 2026-12-31T23:59.
- Email messages are warm and professional, 2 to 4 sentences, and use {{name}} for the applicant's name.
- The three versions must really differ in length and depth, not just wording.`;
}

export function titlesPrompt(description: string, current: string) {
  return `${CONTEXT}

Suggest 6 clear, professional names for this form.
What it is for: "${description || current}"
${current ? `Current title: "${current}"` : ""}

Return JSON: { "titles": [ { "title": "..." } ] }
Make each name distinct in angle (formal, friendly, short, descriptive). Keep each under 70 characters, with no quotation marks or emoji.`;
}

export function optionsPrompt(input: {
  label: string;
  fieldType: string;
  formTitle: string;
  existing: string[];
}) {
  return `${CONTEXT}

A form${input.formTitle ? ` called "${input.formTitle}"` : ""} has a ${input.fieldType} question: "${input.label}".
${input.existing.length ? `It already has these choices: ${input.existing.join(", ")}.` : ""}

Suggest 6 to 10 realistic answer choices that fit this question for a Nigerian marine science audience where relevant. Add "Other" as the last choice only if it makes sense. Do not repeat existing choices.

Return JSON: { "options": ["...", "..."] }`;
}

export function improvePrompt(input: {
  title: string;
  description: string;
  mode: string;
  fields: { label: string; field_type: string; step: string; required: boolean }[];
}) {
  const list = input.fields
    .map((f, i) => `${i + 1}. [${f.step}] ${f.label} (${f.field_type}${f.required ? ", required" : ""})`)
    .join("\n");

  return `${CONTEXT}

Review this form and suggest up to 6 questions it is missing, or that would clearly make it better.

Title: ${input.title || "(none yet)"}
Description: ${input.description || "(none)"}
Layout: ${input.mode}
Current questions:
${list || "(no questions yet)"}

${FIELD_RULES}
- Do not repeat anything already asked, even in different words.
- Put each suggestion in an existing step name where it fits, otherwise use "General".
- Add a short "reason" (under 15 words) saying why it helps.

Return JSON: { "suggestions": [ { "label": "...", "field_type": "text", "required": false, "placeholder": null, "options": null, "step": "General", "reason": "..." } ] }`;
}
