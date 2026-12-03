import type { SupabaseClient } from "@supabase/supabase-js";

export const GALLERY_BUCKET = "omsp-gallery";
export const GALLERY_CATEGORIES = [
  "general",
  "field_work",
  "academic_event",
  "conference",
  "training",
  "announcement",
] as const;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 12;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

export function validateImages(files: File[]): string | null {
  if (files.length === 0) return "Add at least one image.";
  if (files.length > MAX_FILES) return `Upload at most ${MAX_FILES} images at a time.`;
  for (const f of files) {
    if (!ALLOWED_TYPES.includes(f.type)) return `${f.name} is not a supported image (use JPG, PNG, WebP, GIF or AVIF).`;
    if (f.size > MAX_FILE_BYTES) return `${f.name} is larger than 10 MB.`;
  }
  return null;
}

export async function uploadImages(admin: SupabaseClient, files: File[]): Promise<string[]> {
  const urls: string[] = [];
  for (const file of files) {
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `gallery/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await admin.storage.from(GALLERY_BUCKET).upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type,
    });
    if (error) throw new Error(error.message);
    urls.push(admin.storage.from(GALLERY_BUCKET).getPublicUrl(path).data.publicUrl);
  }
  return urls;
}

export function storagePathFromUrl(url: string): string | null {
  const marker = `/storage/v1/object/public/${GALLERY_BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : url.slice(i + marker.length);
}
