import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";
import { requireAdmin, badRequest, serverError, notFound } from "@/lib/server-utils";
import { photoPath, TEAM_BUCKET, uploadPhoto, validatePhoto } from "@/lib/team-upload";

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const admin = createAdminClient();
  const { data: existing } = await admin.from("team_members").select("id, image_url").eq("id", params.id).single();
  if (!existing) return notFound("Team member not found.");

  // team_members has no migration in the repo, so avoid assuming an updated_at column.
  const update: Record<string, unknown> = {};
  let newPhoto: File | null = null;
  let removePhoto = false;

  const type = req.headers.get("content-type") ?? "";

  if (type.includes("multipart/form-data")) {
    const fd = await req.formData();
    if (fd.has("name")) update.name = String(fd.get("name")).trim();
    if (fd.has("role")) update.role = String(fd.get("role")).trim();
    if (fd.has("display_order")) {
      const n = Number(fd.get("display_order"));
      update.display_order = Number.isFinite(n) ? Math.trunc(n) : 0;
    }
    if (fd.has("is_active")) update.is_active = fd.get("is_active") === "true";
    removePhoto = fd.get("remove_image") === "true";
    const f = fd.get("image");
    if (f instanceof File && f.size > 0) newPhoto = f;
  } else {
    let body: any;
    try {
      body = await req.json();
    } catch {
      return badRequest("Invalid request.");
    }
    if (typeof body.is_active === "boolean") update.is_active = body.is_active;
    if (typeof body.display_order === "number") update.display_order = Math.trunc(body.display_order);
  }

  if (("name" in update && !update.name) || ("role" in update && !update.role)) {
    return badRequest("Name and position can't be empty.");
  }

  if (newPhoto) {
    const bad = validatePhoto(newPhoto);
    if (bad) return badRequest(bad);
    try {
      update.image_url = await uploadPhoto(admin, newPhoto);
    } catch (e) {
      return serverError(e instanceof Error ? e.message : "Upload failed.");
    }
  } else if (removePhoto) {
    update.image_url = null;
  }

  if (Object.keys(update).length === 0) return badRequest("Nothing to change.");

  const { data, error } = await admin.from("team_members").update(update).eq("id", params.id).select().single();
  if (error || !data) return serverError(error?.message ?? "Could not save changes.");

  if ((newPhoto || removePhoto) && existing.image_url) {
    const old = photoPath(existing.image_url);
    if (old) await admin.storage.from(TEAM_BUCKET).remove([old]);
  }

  return NextResponse.json(data);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const admin = createAdminClient();
  const { data: existing } = await admin.from("team_members").select("image_url").eq("id", params.id).single();
  if (!existing) return notFound("Team member not found.");

  const { error } = await admin.from("team_members").delete().eq("id", params.id);
  if (error) return serverError(error.message);

  const old = photoPath(existing.image_url);
  if (old) await admin.storage.from(TEAM_BUCKET).remove([old]);

  return NextResponse.json({ success: true });
}
