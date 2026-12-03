import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";
import { requireAdmin, badRequest, serverError } from "@/lib/server-utils";
import { uploadPhoto, validatePhoto } from "@/lib/team-upload";

export async function POST(req: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const fd = await req.formData();
  const name = String(fd.get("name") ?? "").trim();
  const role = String(fd.get("role") ?? "").trim();
  const order = Number(fd.get("display_order") ?? 0);
  const photo = fd.get("image");

  if (!name || !role) return badRequest("Name and position are required.");
  if (name.length > 120 || role.length > 160) return badRequest("Name or position is too long.");

  const admin = createAdminClient();
  let imageUrl: string | null = null;

  if (photo instanceof File && photo.size > 0) {
    const bad = validatePhoto(photo);
    if (bad) return badRequest(bad);
    try {
      imageUrl = await uploadPhoto(admin, photo);
    } catch (e) {
      return serverError(e instanceof Error ? e.message : "Upload failed.");
    }
  }

  const { data, error } = await admin
    .from("team_members")
    .insert({
      name,
      role,
      image_url: imageUrl,
      display_order: Number.isFinite(order) ? Math.trunc(order) : 0,
      is_active: true,
    })
    .select()
    .single();

  if (error) return serverError(error.message);
  return NextResponse.json(data, { status: 201 });
}
