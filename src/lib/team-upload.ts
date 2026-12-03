import type { SupabaseClient } from "@supabase/supabase-js";

export const TEAM_BUCKET = "team-images";
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export function validatePhoto(file: File): string | null {
  if (!TYPES.includes(file.type)) return "Use a JPG, PNG, WebP or AVIF photo.";
  if (file.size > MAX_BYTES) return "The photo is larger than 5 MB.";
  return null;
}

export async function uploadPhoto(admin: SupabaseClient, file: File): Promise<string> {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `team/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await admin.storage.from(TEAM_BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return admin.storage.from(TEAM_BUCKET).getPublicUrl(path).data.publicUrl;
}

export function photoPath(url: string | null): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${TEAM_BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : url.slice(i + marker.length);
}
