import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createAdminClient } from "@/lib/supabase";

export const runtime = "nodejs";

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  txt: "text/plain",
  csv: "text/csv",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
const DEFAULT_TYPES = ["pdf", "doc", "docx", "jpg", "jpeg", "png"];
const HARD_MAX_MB = 10;

// Small per-instance throttle. Not perfect on serverless, but it blunts casual abuse.
const hits = new Map<string, { n: number; t: number }>();
function throttled(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 10 * 60_000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  h.n += 1;
  return h.n > 20;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (throttled(ip)) {
    return NextResponse.json({ error: "Too many uploads. Please wait a few minutes." }, { status: 429 });
  }

  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }

  const formId = String(fd.get("form_id") ?? "");
  const fieldId = String(fd.get("field_id") ?? "");
  const file = fd.get("file");
  if (!formId || !fieldId || !(file instanceof File)) {
    return NextResponse.json({ error: "Missing upload details." }, { status: 400 });
  }

  const admin = createAdminClient();

  const { data: form } = await admin
    .from("forms")
    .select("id, status")
    .eq("id", formId)
    .eq("status", "published")
    .maybeSingle();
  if (!form) return NextResponse.json({ error: "This form is not accepting uploads." }, { status: 404 });

  const { data: field } = await admin
    .from("form_fields")
    .select("id, label, field_type, accepted_types, max_size_mb, is_active")
    .eq("id", fieldId)
    .eq("form_id", formId)
    .maybeSingle();
  if (!field || field.field_type !== "file" || field.is_active === false) {
    return NextResponse.json({ error: "That field does not accept files." }, { status: 400 });
  }

  const ext = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const allowed: string[] = (field.accepted_types?.length ? field.accepted_types : DEFAULT_TYPES).map((t: string) =>
    t.toLowerCase().replace(/^\./, "")
  );
  if (!ext || !allowed.includes(ext) || !MIME[ext]) {
    return NextResponse.json({ error: `"${field.label}" must be one of: ${allowed.join(", ").toUpperCase()}` }, { status: 400 });
  }

  const maxMb = Math.min(field.max_size_mb ?? 5, HARD_MAX_MB);
  if (file.size === 0 || file.size > maxMb * 1024 * 1024) {
    return NextResponse.json({ error: `"${field.label}" must not exceed ${maxMb}MB.` }, { status: 400 });
  }

  const path = `forms/${formId}/${fieldId}/${randomUUID()}.${ext}`;
  const { error } = await admin.storage.from("form-uploads").upload(path, file, {
    contentType: MIME[ext],
    cacheControl: "3600",
    upsert: false,
  });
  if (error) return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });

  return NextResponse.json({ path });
}
