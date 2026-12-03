import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createAdminClient } from "@/lib/supabase";
import { requireAdmin } from "@/lib/server-utils";

export const runtime = "nodejs";

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const fd = await req.formData().catch(() => null);
  const file = fd?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file received." }, { status: 400 });

  const ext = TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "Use a JPG, PNG, WebP or AVIF image." }, { status: 400 });
  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "The image must be under 5 MB." }, { status: 400 });
  }

  const admin = createAdminClient();
  const path = `events/${randomUUID()}.${ext}`;
  const { error } = await admin.storage.from("event-images").upload(path, file, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });
  if (error) return NextResponse.json({ error: "Upload failed." }, { status: 500 });

  const { data } = admin.storage.from("event-images").getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl });
}
