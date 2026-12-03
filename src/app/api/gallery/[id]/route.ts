import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";
import { z } from "zod";
import {
  GALLERY_BUCKET,
  GALLERY_CATEGORIES,
  storagePathFromUrl,
} from "@/lib/gallery-upload";
import {
  requireAdmin,
  badRequest,
  serverError,
  notFound as notFoundResponse,
} from "@/lib/server-utils";

const patchSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).nullable(),
    category: z.enum(GALLERY_CATEGORIES),
    is_published: z.boolean(),
    is_featured: z.boolean(),
    // New order of the photos. Anything left out is removed.
    image_urls: z.array(z.string().url()).min(1).max(40),
  })
  .partial()
  .strict();

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const admin = createAdminClient();

  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return serverError("Invalid JSON body.");
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Some of those changes are not allowed or are invalid.");
  }

  const { data: existing } = await admin
    .from("gallery_items")
    .select("image_url, image_urls")
    .eq("id", params.id)
    .single();

  if (!existing) {
    return notFoundResponse("Gallery item not found.");
  }

  const update: Record<string, unknown> = { ...parsed.data, updated_at: new Date().toISOString() };
  let removedUrls: string[] = [];

  if (parsed.data.image_urls) {
    const current: string[] =
      existing.image_urls && existing.image_urls.length > 0
        ? existing.image_urls
        : existing.image_url
        ? [existing.image_url]
        : [];

    // Only photos that already belong to this item may be kept.
    if (!parsed.data.image_urls.every((u) => current.includes(u))) {
      return badRequest("Unknown image in the list.");
    }

    removedUrls = current.filter((u) => !parsed.data.image_urls!.includes(u));
    update.image_url = parsed.data.image_urls[0];
  }

  const { data, error } = await admin
    .from("gallery_items")
    .update(update)
    .eq("id", params.id)
    .select()
    .single();

  if (error || !data) {
    return serverError(error?.message ?? "Could not save changes.");
  }

  const paths = removedUrls.map(storagePathFromUrl).filter(Boolean) as string[];
  if (paths.length > 0) {
    await admin.storage.from(GALLERY_BUCKET).remove(paths);
  }

  return NextResponse.json(data);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const admin = createAdminClient();

  const { data: existingItem, error: fetchError } = await admin
    .from("gallery_items")
    .select("*")
    .eq("id", params.id)
    .single();

  if (fetchError || !existingItem) {
    return notFoundResponse("Gallery item not found.");
  }

  const imageUrls: string[] =
    existingItem.image_urls && existingItem.image_urls.length > 0
      ? existingItem.image_urls
      : existingItem.image_url
      ? [existingItem.image_url]
      : [];

  const pathsToDelete = imageUrls
    .map((url) => {
      const splitPath = url.split(
        "/storage/v1/object/public/omsp-gallery/"
      )[1];

      return splitPath || null;
    })
    .filter(Boolean) as string[];

  if (pathsToDelete.length > 0) {
    await admin.storage.from("omsp-gallery").remove(pathsToDelete);
  }

  const { error } = await admin
    .from("gallery_items")
    .delete()
    .eq("id", params.id);

  if (error) {
    return serverError(error.message);
  }

  return NextResponse.json({ success: true });
}