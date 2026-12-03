import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";
import { requireAdmin, badRequest, serverError, notFound } from "@/lib/server-utils";
import { uploadImages, validateImages } from "@/lib/gallery-upload";

// Add more photos to an existing gallery item.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const admin = createAdminClient();

  const { data: existing } = await admin
    .from("gallery_items")
    .select("image_url, image_urls")
    .eq("id", params.id)
    .single();

  if (!existing) return notFound("Gallery item not found.");

  const formData = await req.formData();
  const files = formData
    .getAll("images")
    .filter((f): f is File => f instanceof File && f.size > 0);

  const fileError = validateImages(files);
  if (fileError) return badRequest(fileError);

  const current: string[] =
    existing.image_urls && existing.image_urls.length > 0
      ? existing.image_urls
      : existing.image_url
      ? [existing.image_url]
      : [];

  if (current.length + files.length > 40) return badRequest("That would be more than 40 photos on one update.");

  let added: string[];
  try {
    added = await uploadImages(admin, files);
  } catch (err) {
    return serverError(err instanceof Error ? err.message : "Upload failed.");
  }

  const image_urls = [...current, ...added];

  const { data, error } = await admin
    .from("gallery_items")
    .update({ image_urls, image_url: image_urls[0], updated_at: new Date().toISOString() })
    .eq("id", params.id)
    .select()
    .single();

  if (error || !data) return serverError(error?.message ?? "Could not save photos.");

  return NextResponse.json(data);
}
