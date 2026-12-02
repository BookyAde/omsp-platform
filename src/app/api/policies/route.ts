import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";
import {
  requireAdmin,
  getAuthUser,
  badRequest,
  serverError,
} from "@/lib/server-utils";
import { isPolicyType } from "@/lib/policies";
import {
  MAX_POLICY_FILE_BYTES,
  convertDocxToHtml,
  isLikelyDocx,
} from "@/lib/policy-html";

// Admin list of every uploaded version, newest first.
export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  const admin = createAdminClient();

  const { data, error } = await admin
    .from("policy_documents")
    .select(
      "id, policy_type, version, effective_date, content_html, source_filename, status, published_at, created_at"
    )
    .order("created_at", { ascending: false });

  if (error) return serverError(error.message);

  return NextResponse.json(data ?? []);
}

// Upload a Word file, convert it, and save it as a draft.
export async function POST(req: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const user = await getAuthUser();
  const formData = await req.formData();

  const policyType = formData.get("policy_type");
  const version = String(formData.get("version") ?? "").trim();
  const effectiveDate = String(formData.get("effective_date") ?? "").trim();
  const file = formData.get("file");

  if (!isPolicyType(policyType)) {
    return badRequest("Choose a valid policy type.");
  }

  if (!version || version.length > 40) {
    return badRequest("Add a version label (up to 40 characters).");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) {
    return badRequest("Add a valid effective date.");
  }

  if (!(file instanceof File) || file.size === 0) {
    return badRequest("Upload a Word (.docx) file.");
  }

  if (file.size > MAX_POLICY_FILE_BYTES) {
    return badRequest("The file must be 5MB or smaller.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  if (!isLikelyDocx(file, buffer)) {
    return badRequest(
      "Only Word (.docx) files are supported. Save your document as .docx and try again."
    );
  }

  let contentHtml: string;

  try {
    contentHtml = await convertDocxToHtml(buffer);
  } catch (err) {
    console.error("Policy conversion failed:", err);
    return badRequest("That file could not be read. Check it opens in Word.");
  }

  if (!contentHtml) {
    return badRequest("The document appears to be empty.");
  }

  const admin = createAdminClient();

  const { data: duplicate } = await admin
    .from("policy_documents")
    .select("id")
    .eq("policy_type", policyType)
    .eq("version", version)
    .maybeSingle();

  if (duplicate) {
    return NextResponse.json(
      { error: `Version "${version}" already exists for this policy.` },
      { status: 409 }
    );
  }

  // Keep the original file for the record. Failing to store it should not
  // block the upload, since the converted content is what the site serves.
  const sourcePath = `${policyType}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}.docx`;

  const { error: uploadError } = await admin.storage
    .from("omsp-policies")
    .upload(sourcePath, buffer, {
      contentType: file.type || undefined,
      upsert: false,
    });

  if (uploadError) {
    console.error("Policy source upload failed:", uploadError.message);
  }

  const { data, error } = await admin
    .from("policy_documents")
    .insert({
      policy_type: policyType,
      version,
      effective_date: effectiveDate,
      content_html: contentHtml,
      source_filename: file.name,
      source_path: uploadError ? null : sourcePath,
      status: "draft",
      created_by: user?.id ?? null,
    })
    .select()
    .single();

  if (error) return serverError(error.message);

  return NextResponse.json(data, { status: 201 });
}
