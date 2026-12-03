import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";
import {
  requireAdmin,
  badRequest,
  serverError,
} from "@/lib/server-utils";
import { uploadImages, validateImages, GALLERY_CATEGORIES } from "@/lib/gallery-upload";

export async function GET() {
  const admin = createAdminClient();

  const { data, error } = await admin
    .from("gallery_items")
    .select("*")
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    return serverError(error.message);
  }

  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const admin = createAdminClient();
  const formData = await req.formData();

  const title = formData.get("title") as string;
  const description = formData.get("description") as string;
  const category = formData.get("category") as string;
  const isFeatured = formData.get("is_featured") === "true";

  const files = formData
    .getAll("images")
    .filter((file): file is File => file instanceof File && file.size > 0);

  if (!title?.trim()) {
    return badRequest("A title is required.");
  }

  const fileError = validateImages(files);
  if (fileError) {
    return badRequest(fileError);
  }

  let publicUrls: string[];
  try {
    publicUrls = await uploadImages(admin, files);
  } catch (err) {
    return serverError(err instanceof Error ? err.message : "Upload failed.");
  }

  const { data, error } = await admin
    .from("gallery_items")
    .insert({
      title: title.trim(),
      description: description?.trim() || null,
      category: (GALLERY_CATEGORIES as readonly string[]).includes(category) ? category : "general",
      image_url: publicUrls[0],
      image_urls: publicUrls,
      is_published: true,
      is_featured: isFeatured,
    })
    .select()
    .single();

  if (error) {
    return serverError(error.message);
  }

  return NextResponse.json(data);
}