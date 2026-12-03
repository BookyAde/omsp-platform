// src/app/api/ai/generate-form/route.ts
//
// The AI Form Studio endpoint. One route, four jobs chosen by "mode":
//   variants  three complete form versions to choose between
//   titles    name ideas for a form
//   options   answer choices for one question
//   improve   questions a draft form is missing

import { z } from "zod";
import { requireAdmin } from "@/lib/server-utils";
import {
  normaliseBlueprint,
  normaliseOptions,
  normaliseSuggestions,
  normaliseTitles,
} from "@/lib/ai-form";
import {
  generateJson,
  improvePrompt,
  optionsPrompt,
  titlesPrompt,
  variantsPrompt,
} from "@/lib/ai-form-server";

const inputSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("variants"),
    description: z.string().trim().min(15, "Please describe the form in a little more detail.").max(2000),
  }),
  z.object({
    mode: z.literal("titles"),
    description: z.string().trim().max(2000).default(""),
    title: z.string().trim().max(200).default(""),
  }),
  z.object({
    mode: z.literal("options"),
    label: z.string().trim().min(1).max(200),
    field_type: z.string().max(30),
    form_title: z.string().trim().max(200).default(""),
    existing: z.array(z.string().max(200)).max(50).default([]),
  }),
  z.object({
    mode: z.literal("improve"),
    title: z.string().trim().max(200).default(""),
    description: z.string().trim().max(2000).default(""),
    form_mode: z.string().max(20).default("single_page"),
    fields: z
      .array(
        z.object({
          label: z.string().max(200),
          field_type: z.string().max(30),
          step: z.string().max(100).default("General"),
          required: z.boolean().default(false),
        })
      )
      .max(100),
  }),
]);

export async function POST(request: Request) {
  // Only signed-in admins may use the AI. Anyone else would spend our quota.
  const authError = await requireAdmin();
  if (authError) return authError;

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = inputSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const input = parsed.data;

  try {
    if (input.mode === "variants") {
      const today = new Date().toISOString().slice(0, 10);
      const raw = await generateJson(variantsPrompt(input.description, today), 12000);

      const variants = (Array.isArray(raw?.variants) ? raw.variants : [])
        .map((v: unknown, i: number) => normaliseBlueprint(v, i))
        .filter(Boolean);

      if (variants.length === 0) {
        throw new Error("The AI returned nothing usable.");
      }

      return Response.json({ variants });
    }

    if (input.mode === "titles") {
      const raw = await generateJson(titlesPrompt(input.description, input.title), 2048);
      return Response.json({ titles: normaliseTitles(raw) });
    }

    if (input.mode === "options") {
      const raw = await generateJson(
        optionsPrompt({
          label: input.label,
          fieldType: input.field_type,
          formTitle: input.form_title,
          existing: input.existing,
        }),
        2048
      );

      return Response.json({ options: normaliseOptions(raw, input.existing) });
    }

    const raw = await generateJson(
      improvePrompt({
        title: input.title,
        description: input.description,
        mode: input.form_mode,
        fields: input.fields,
      }),
      4096
    );

    return Response.json({ suggestions: normaliseSuggestions(raw) });
  } catch (error) {
    console.error("AI Form Studio error:", error);

    return Response.json(
      { error: "The AI could not finish this just now. Please try again in a moment." },
      { status: 502 }
    );
  }
}
