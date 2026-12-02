import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase";
import { requireAdmin, badRequest, serverError } from "@/lib/server-utils";
import { POLICY_META, isPolicyType } from "@/lib/policies";

type RouteContext = { params: { id: string } };

function refreshPublicPage(type: string) {
  if (isPolicyType(type)) {
    revalidatePath(POLICY_META[type].path);
  }
}

// Publish a draft or archived version, or archive the live one.
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const authError = await requireAdmin();
  if (authError) return authError;

  let body: { action?: string };

  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body.");
  }

  if (body.action !== "publish" && body.action !== "archive") {
    return badRequest('action must be "publish" or "archive".');
  }

  const admin = createAdminClient();

  const { data: doc, error: findError } = await admin
    .from("policy_documents")
    .select("id, policy_type, status")
    .eq("id", params.id)
    .single();

  if (findError || !doc) {
    return NextResponse.json({ error: "Policy not found." }, { status: 404 });
  }

  if (body.action === "publish") {
    const { error } = await admin.rpc("publish_policy_document", {
      p_id: params.id,
    });

    if (error) return serverError(error.message);
  } else {
    if (doc.status !== "published") {
      return badRequest("Only the published version can be archived.");
    }

    const { error } = await admin
      .from("policy_documents")
      .update({ status: "archived" })
      .eq("id", params.id);

    if (error) return serverError(error.message);
  }

  refreshPublicPage(doc.policy_type);

  return NextResponse.json({ success: true });
}

// Drafts can be deleted. Published and archived versions are kept as a record
// of what people agreed to.
export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const admin = createAdminClient();

  const { data: doc, error: findError } = await admin
    .from("policy_documents")
    .select("id, status, source_path")
    .eq("id", params.id)
    .single();

  if (findError || !doc) {
    return NextResponse.json({ error: "Policy not found." }, { status: 404 });
  }

  if (doc.status !== "draft") {
    return badRequest("Only drafts can be deleted.");
  }

  const { error } = await admin
    .from("policy_documents")
    .delete()
    .eq("id", params.id);

  if (error) return serverError(error.message);

  if (doc.source_path) {
    await admin.storage.from("omsp-policies").remove([doc.source_path]);
  }

  return NextResponse.json({ success: true });
}
