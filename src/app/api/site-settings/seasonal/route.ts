import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase";
import {
  requireAdmin,
  getAuthUser,
  badRequest,
  serverError,
} from "@/lib/server-utils";
import {
  SEASONAL_SETTINGS_KEY,
  isMonthDay,
  normalizeSeasonalSettings,
} from "@/lib/seasonal";
import { SEASONAL_CACHE_TAG } from "@/lib/seasonal-server";

const windowSchema = z.object({
  start_date: z.string().refine(isMonthDay, "Use a valid start date."),
  end_date: z.string().refine(isMonthDay, "Use a valid end date."),
  greeting: z.string().trim().max(140, "Keep each greeting under 140 characters."),
});

const seasonalSchema = z.object({
  mode: z.enum(["off", "auto", "on"]),
  forced_theme: z.enum(["christmas", "new_year"]),
  intensity: z.enum(["subtle", "festive"]),
  themes: z.object({
    christmas: windowSchema,
    new_year: windowSchema,
  }),
});

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  const admin = createAdminClient();

  const { data, error } = await admin
    .from("site_settings")
    .select("value")
    .eq("key", SEASONAL_SETTINGS_KEY)
    .maybeSingle();

  if (error) return serverError(error.message);

  return NextResponse.json(normalizeSeasonalSettings(data?.value));
}

export async function PUT(req: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;

  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body.");
  }

  const parsed = seasonalSchema.safeParse(body);

  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message ?? "Invalid settings.");
  }

  const user = await getAuthUser();
  const admin = createAdminClient();

  const value = parsed.data;

  const { error } = await admin.from("site_settings").upsert({
    key: SEASONAL_SETTINGS_KEY,
    value,
    updated_at: new Date().toISOString(),
    updated_by: user?.id ?? null,
  });

  if (error) return serverError(error.message);

  // Make the change show on the public site straight away.
  revalidateTag(SEASONAL_CACHE_TAG);
  revalidatePath("/", "layout");

  return NextResponse.json(normalizeSeasonalSettings(value));
}
